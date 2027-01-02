import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,readCrewTemplate,type CrewSkin,type CrewSkinId} from '../src/render/crew-skin';
import type {AudioEngine} from '../src/game/audio';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** Measures one finished person in a small job, a step at a time. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),deg=(n:number)=>n*180/Math.PI,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const modelOf=async(f:string)=>(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+f)),''));
export const personOf=async(who:CrewSkinId)=>readCrewTemplate(await modelOf(CREW_SKINS[who]));
export const quiet={getCrewPlaybackState:()=>null,readCrewClip:async()=>null,playYard:async()=>true} as unknown as AudioEngine;
export const say=(...t:unknown[])=>process.stderr.write(t.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n');
export class PersonWatch{
 /** degrees a second */turn=0;/** metres a second */head=0;/** degrees off the way they walk, when not stepping back */away=0;/** how far a planted boot slid in one step, metres */slide=0;/** lowest and highest a boot that should be down was */sunk=0;/** how much lower than upright they walk */low=0;/** radians a wrist is bent */wrist=0;notes:Record<string,string>={};
 private yaw=NaN;private was=V(NaN);private at=V(NaN);private feet:Record<string,T.Vector3>={};private tall=0;private rest:Record<string,number>={};private flat:Record<string,boolean>={};
 constructor(private s:CrewSkin){s.root.updateWorldMatrix(true,true);this.tall=this.y('hips');for(const f of ['toeL','toeR'])this.rest[f]=this.y(f);}
 private bone(n:string){return this.s.root.getObjectByName(n)!.getWorldPosition(V());}
 private y(n:string){return this.bone(n).y;}
 private most(k:'turn'|'head'|'away'|'slide'|'sunk'|'low'|'wrist',v:number,note:string){if(v>this[k]){this[k]=v;this.notes[k]=note;}}
 see(dt:number,note='',back=false){
  const r=this.s.actor.root,h=this.bone('head');if(!Number.isNaN(this.yaw)){
   this.most('turn',deg(Math.abs(wrap(r.rotation.y-this.yaw)))/dt,note);this.most('head',h.distanceTo(this.was)/dt,note);const dx=r.position.x-this.at.x,dz=r.position.z-this.at.z,d=Math.hypot(dx,dz);
   if(d>dt*.3){if(!back)this.most('away',deg(Math.abs(wrap(Math.atan2(dx,dz)-r.rotation.y))),note);if(d>dt*.5)this.most('low',this.tall-this.y('hips'),note);}
   for(const f of ['toeL','toeR']){const p=this.bone(f),q=this.feet[f];this.most('sunk',this.rest[f]-p.y,note);const down=(this.s as unknown as {feet:Record<string,{down:boolean}>}).feet[f.slice(-1)].down,flat=down&&p.y<this.rest[f]+.004;if(q&&flat&&this.flat[f])this.most('slide',Math.hypot(p.x-q.x,p.z-q.z),note);this.flat[f]=flat;}}
  for(const k of ['L','R'] as const)if(this.s.grips[k].weight>=1&&this.s.grips[k].fingers)this.most('wrist',this.s.wrist(k),note);
  for(const f of ['toeL','toeR'])this.feet[f]=this.bone(f);this.yaw=r.rotation.y;this.was.copy(h);this.at.copy(r.position);
 }
 get all(){return {turn:+this.turn.toFixed(0),head:+this.head.toFixed(2),away:+this.away.toFixed(1),slide:+this.slide.toFixed(4),sunk:+this.sunk.toFixed(3),low:+this.low.toFixed(3),wrist:+this.wrist.toFixed(2),notes:this.notes};}
}

/** The real surfaces of some kit, as triangles in the world. */
export function surfaces(o:T.Object3D):T.Triangle[]{const out:T.Triangle[]=[];o.updateWorldMatrix(true,true);o.traverseVisible(n=>{if(!(n instanceof T.Mesh))return;const p=n.geometry.attributes.position,i=n.geometry.index,at=(k:number)=>V().fromBufferAttribute(p,i?i.getX(k):k).applyMatrix4(n.matrixWorld);for(let k=0;k<(i?i.count:p.count);k+=3)out.push(new T.Triangle(at(k),at(k+1),at(k+2)));});return out;}
/** How far each part of somebody is inside any of it, metres: below nothing is clear. A part is a round of this radius about a joint. */
const PARTS:[string,number,number][]=[['head',.12,.13],['chest',.12,.1],['spine',.11,0],['hips',.1,0],['upper_armL',.06,0],['upper_armR',.06,0],['forearmL',.04,0],['forearmR',.04,0],['shinL',.05,0],['shinR',.05,0]];
export function deepest(s:CrewSkin,tris:readonly T.Triangle[]){let deep=-9,what='';const q=V();for(const [n,r,up] of PARTS){const b=s.root.getObjectByName(n)!,p=b.localToWorld(V(0,up,0));for(const t of tris){t.closestPointToPoint(p,q);const d=r-q.distanceTo(p);if(d>deep){deep=d;what=n;}}}return {deep,what};}
