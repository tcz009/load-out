import * as T from 'three';
import {Veil,thinning} from './wheelie-veil';
import type {AudioEngine} from '../game/audio';
import {handsOf,takeHold,type Hold} from '../hoists/truss-cast';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import type {Actor} from '../site-service/crew-verbs';
import {headTorch} from './wheelie-art';
import {HOLD,LOW,DESK_SPOT,EDGE,PITCH,STRAP} from './wheelie-plan';
import type {WheelieShift} from './wheelie-shift';
/** The people of Big Wheelie as the approved 3D crew, one of each: the player, three on the lights, one
 * inside the pods, one at the doorway, one watching the edge, security. Jim is not here: he comes at the end. */
export const WHO=['terry','colin','rigger','jake','maya','rosa','sam','lee'] as const satisfies readonly CrewSkinId[];
/** No hard hats on this job: nothing goes on overhead, and a head torch does for everybody. These would have one. */
const HATS=new Set<string>(['maya','sam','jake','rigger']);
/** How far above the head joint each one wears a head torch: over the brim of a hat, or up on the forehead. */
const LAMP:Record<typeof WHO[number],number>={terry:.25,colin:.33,rigger:.25,jake:.27,maya:.26,rosa:.27,sam:.25,lee:.29};
export type WheelieModels=readonly CrewTemplate[];
/** Nobody near the camera is a stand-in, so without them all the job does not open. */
export async function loadWheelieCrew():Promise<WheelieModels>{const all=await Promise.all(WHO.map(loadCrewSkin));if(all.some(m=>!m))throw Error('Crew models could not be loaded');return all as CrewTemplate[];}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DOWN=V(0,-1,0);
/** Where a palm goes on a light, coming from the front end or the back: found on the light itself. */
/** The light is left turned a little to one side, so the middle of its back is this far across. */
const TURNED=.09;
type Palm={at:T.Vector3;palm:T.Vector3};
function palmOn(unit:T.Object3D,x:number,y:number,end=1):Palm{
 unit.updateMatrixWorld(true);let hit:T.Intersection|undefined;for(let k=1;k>=.4&&!hit;k-=.1)hit=new T.Raycaster(V(x*k,y,2*end),V(0,0,-end)).intersectObject(unit,true).find(h=>h.object instanceof T.Mesh);if(!hit)throw Error('Nothing to push on the light at '+x+','+y);
 const n=hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);if(n.z*end<0)n.negate();return {at:hit.point.clone(),palm:n.negate()};
}
/** Part of the way from one place on it to another, as a hand slides down from the lamp to the box. */
const between=(a:Palm,b:Palm,u:number):Palm=>({at:a.at.clone().lerp(b.at,u),palm:a.palm.clone().lerp(b.palm,u).normalize()});
type Pair=readonly [Palm,Palm];
export class WheelieCast{
 readonly crew:CrewCast;private readonly skins=new Map<Actor,CrewSkin>();private readonly thin=new Map<Actor,{value:number}>();/** Lamp and radio: gone with whoever wears them. */private readonly worn=new Map<Actor,T.Object3D[]>();readonly veil=new Veil();private readonly fronts:Pair;private readonly backs:Pair;/** For one of two, on the left (1) and right (-1) of it: high on the lamp, low on the box. */private readonly high:Record<string,Pair>={};private readonly low:Record<string,Pair>={};private turn:number;
 constructor(private readonly shift:WheelieShift,models:WheelieModels,audio:AudioEngine,unit:T.Object3D,world:T.Object3D){
  this.crew=new CrewCast(audio);/* Everybody pushing has the light itself (rule 81); whoever draws it in has the front edge of the board. */const pair=(m:number,by:number,y:number,end:number):Pair=>[palmOn(unit,m+by,y,end),palmOn(unit,m-by,y,end)];this.fronts=pair(0,LOW.pull,LOW.board,1);this.backs=pair(TURNED,.115,HOLD.height,-1);
  for(const n of [-1,1]){this.high[n]=pair(n*.115+TURNED*.5,LOW.hand,HOLD.height,-1);this.low[n]=pair(n*.115,LOW.hand,LOW.height,-1);}this.turn=shift.turn;
  shift.all.forEach((a,i)=>{world.add(a.root);this.crew.add(WHO[i],a,models[i],i+1);const skin=this.crew.skin(WHO[i])!;if(HATS.has(WHO[i]))skin.root.traverse(o=>{if(/_Kit/.test(o.name))o.traverse(c=>{c.visible=false;});});this.skins.set(a,skin);this.thin.set(a,thinning(skin.root));this.worn.set(a,[]);this.torch(skin,LAMP[WHO[i]]);if(WHO[i]==='sam')this.radio(skin);});
 }
 private wears(skin:CrewSkin,o:T.Object3D){for(const [a,k] of this.skins)if(k===skin)this.worn.get(a)!.push(o);}
 skin(a:Actor){return this.skins.get(a)!;}
 /** Night work: a lamp on a strap, round the hat or the head, following whatever is really there. */
 private torch(skin:CrewSkin,y:number){
  const root=skin.actor.root;root.updateMatrixWorld(true);const head=skin.root.getObjectByName('head')!,at=head.getWorldPosition(V()).add(V(0,y,0)),N=16,far:number[]=[];
  for(let i=0;i<N;i++){const f=V(Math.sin(i/N*2*Math.PI),0,Math.cos(i/N*2*Math.PI)).applyQuaternion(root.quaternion),h=new T.Raycaster(at.clone().addScaledVector(f,.8),f.clone().negate(),0,.8).intersectObject(skin.root,true).find(h=>h.object.visible);far.push(h?.8-h.distance:.13);}
  const at2=(i:number)=>far[(i+N)%N],reach=far.map((d,i)=>Math.max(d,(at2(i-1)+at2(i+1))/2)+.006),all=new T.Group(),lamp=headTorch();
  const ring=new T.CatmullRomCurve3(reach.map((d,i)=>V(Math.sin(i/N*2*Math.PI)*d,0,Math.cos(i/N*2*Math.PI)*d)),true).getPoints(48),spots:number[]=[],faces:number[]=[];
  ring.forEach((q,i)=>{spots.push(q.x,-.011,q.z,q.x,.011,q.z);if(i<48){const a=i*2;faces.push(a,a+2,a+1,a+1,a+2,a+3);}});
  const strap=new T.BufferGeometry();strap.setAttribute('position',new T.Float32BufferAttribute(spots,3));strap.setIndex(faces);strap.computeVertexNormals();all.add(new T.Mesh(strap,new T.MeshStandardMaterial({color:0x20262d,roughness:.8,side:T.DoubleSide})));
  lamp.children.forEach(c=>c.position.add(V(0,-1.665,-.135)));lamp.position.z=reach[0]+.012;all.add(lamp);
  root.add(all);all.position.copy(root.worldToLocal(at));root.updateMatrixWorld(true);head.attach(all);this.wears(skin,all);
 }
 /** Whoever watches it all has a radio clipped to the front of the coat. */
 private radio(skin:CrewSkin){
  const root=skin.actor.root;root.updateMatrixWorld(true);const chest=skin.root.getObjectByName('chest')!,out=V(0,0,1).applyQuaternion(root.quaternion),from=chest.getWorldPosition(V()).add(V(.1,.02,0).applyQuaternion(root.quaternion)).addScaledVector(out,.8),hit=new T.Raycaster(from,out.clone().negate(),0,.9).intersectObject(skin.root,true).find(h=>h.object.visible);if(!hit)return;
  const all=new T.Group(),black=new T.MeshStandardMaterial({color:0x14171b,roughness:.55}),put=(g:T.BufferGeometry,x:number,y:number,z:number)=>{const m=new T.Mesh(g,black);m.position.set(x,y,z);all.add(m);};put(new T.BoxGeometry(.056,.105,.032),0,0,.012);put(new T.CylinderGeometry(.006,.008,.1,8),.018,.1,.01);put(new T.CylinderGeometry(.008,.008,.014,10),-.014,.058,.01);
  const led=new T.Mesh(new T.CircleGeometry(.004,8),new T.MeshBasicMaterial({color:0x58ff8a}));led.position.set(-.016,.04,.0285);all.add(led);root.add(all);all.position.copy(root.worldToLocal(hit.point.clone()));root.updateMatrixWorld(true);chest.attach(all);this.wears(skin,all);
 }
 /** What each hand holds, right hand first, in the world. */
 private grips(a:Actor):[Hold,Hold]|null{
  const s=this.shift,t=s.touching(a);if(!t||a.posture.reach<.5)return null;const yaw=a.root.rotation.y,left=V(Math.cos(yaw),0,-Math.sin(yaw)),ahead=V(Math.sin(yaw),0,Math.cos(yaw));
  const sides=(hs:[Hold,Hold]):[Hold,Hold]=>hs[0].at.dot(left)>hs[1].at.dot(left)?[hs[1],hs[0]]:hs;
  if(t.on==='light'||t.on==='front'){const k=s.kit[t.id];k.updateMatrixWorld(true);const n=t.on==='light'?Math.sign(t.side??0):0,on:Pair=t.on==='front'?this.fronts:n?[between(this.high[n][0],this.low[n][0],t.low??0),between(this.high[n][1],this.low[n][1],t.low??0)]:this.backs;return sides(on.map(p=>({pose:'Flat' as const,at:k.localToWorld(p.at.clone()),palm:p.palm.clone().transformDirection(k.matrixWorld)})) as [Hold,Hold]);}
  if(t.on==='strap'){const k=s.kit[t.id];k.updateMatrixWorld(true);return sides([-1,1].map(n=>({pose:'Flat' as const,at:k.localToWorld(V((t.side??1)*STRAP.out+n*STRAP.hand,STRAP.height+(t.low??0)*.05,STRAP.z+(t.low??0)*.05)),palm:V(0,-1,.35).normalize().transformDirection(k.matrixWorld),from:ahead.clone().negate()})) as [Hold,Hold]);}
  if(t.on==='case'){const c=s.spares[t.id];c.updateMatrixWorld(true);return sides([-1,1].map(x=>({pose:'Flat' as const,at:c.localToWorld(V(x*.262,.2,0)),palm:V(-x,0,0).transformDirection(c.matrixWorld)})) as [Hold,Hold]);}
  if(t.on==='plug'){const c=s.spares[t.id];return sides([-.12,.12].map(x=>({pose:'Flat' as const,at:c.position.clone().add(V(x,.452,-.05)),palm:DOWN.clone(),from:ahead.clone().negate()})) as [Hold,Hold]);}
  if(t.on==='desk')return sides([-.14,.14].map(z=>({pose:'Flat' as const,at:V(DESK_SPOT.x+.5,.95,DESK_SPOT.z+z),palm:DOWN.clone(),from:ahead.clone().negate()})) as [Hold,Hold]);
  return null;
 }
 /** Once a frame, after everybody has been moved and posed, and stood where they are drawn. */
 update(dt:number,camera:T.PerspectiveCamera,dots:number){
  this.veil.update(dt,camera.position,this.shift.me,this.shift.all);for(const [a,l] of this.thin){l.value=this.veil.at(a);for(const o of this.worn.get(a)!)o.visible=l.value>.6;}
  const s=this.shift,creep=-(s.turn-this.turn)*PITCH;this.turn=s.turn;
  for(const [a,skin] of this.skins){
   if(a.root.position.z>EDGE&&Math.abs(creep)<1)skin.carried(creep,0,(_,z)=>z<EDGE);
   takeHold(skin,this.grips(a),dt);this.hail(a,skin,dt);
  }
  this.crew.update(dt,camera,dots);
 }
 /** An open hand, up for stop or drawing them on: the arm does the rest. */
 private hail(a:Actor,skin:CrewSkin,dt:number){
  const t=this.shift.touching(a),on=t?.on==='stop'||t?.on==='come',g=skin.grips.L;if(!on){return;}
  const p=a.hands[1].position;g.at.copy(p);g.fingers=V(0,1,t.on==='stop'?0:.25).normalize();g.along.set(-1,0,0);if(t.on==='come'){g.along.set(-.35,0,-1).normalize();}g.curl=.05;g.elbow=null;g.weight=Math.min(1,g.weight+dt*12);
 }
 /** For checking: how far each hand is from what it holds, right one first. */
 hands(a:Actor){return handsOf(this.skin(a));}
 dispose(){this.crew.dispose();this.skins.clear();}
}
