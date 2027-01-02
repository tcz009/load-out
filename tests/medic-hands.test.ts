import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {CREW_SKINS,readCrewTemplate} from '../src/render/crew-skin';
import {MedicPeople} from '../src/medic/medic-people';
import {MedicSim} from '../src/medic/medic-sim';
import {BOTTLE} from '../src/medic/medic-plan';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** The whole piece with the real Nia, sixty pictures a second, measured from her drawn skin to the drawn arm and bottle. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,MM=1000,DEG=180/Math.PI;
const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:0,height:0,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});
type Spot={m:T.SkinnedMesh;i:number};
function patch(root:T.Object3D,bones:RegExp,every=1):Spot[]{const out:Spot[]=[];root.traverse(o=>{const m=o as T.SkinnedMesh;if(!m.isSkinnedMesh||/_Far|_Kit/.test(m.name)||/_Far/.test(m.parent?.name??''))return;const at=m.geometry.attributes.skinIndex,by=m.geometry.attributes.skinWeight;for(let i=0;i<at.count;i++){let w=0;for(let c=0;c<4;c++)if(bones.test(m.skeleton.bones[at.getComponent(i,c)].name))w+=by.getComponent(i,c);if(w>.6)out.push({m,i});}});return out.filter((_,i)=>i%every===0);}
const places=(l:Spot[])=>l.map(({m,i})=>m.localToWorld(m.applyBoneTransform(i,V().fromBufferAttribute(m.geometry.attributes.position as T.BufferAttribute,i))));
/** Millimetres outside a round thing from a to b, its thickness going from r0 to r1. Less than nothing is inside it. */
const off=(p:T.Vector3,a:T.Vector3,b:T.Vector3,r0:number,r1=r0)=>{const d=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(d)/d.lengthSq()));return (p.distanceTo(a.clone().addScaledVector(d,t))-(r0+(r1-r0)*t))*MM;};
async function play(spoil?:(p:MedicPeople)=>void,dt=DT){
 const doc=globalThis as unknown as {document?:unknown},was=doc.document;doc.document={createElement:blank,createElementNS:blank};
 try{
  const model=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS.medic,import.meta.url))),'')),sim=new MedicSim(),scene=new T.Scene(),people=new MedicPeople(scene,{getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as never,sim,model),camera=new T.PerspectiveCamera();camera.position.set(0,40,60);spoil?.(people);
  let frame=0;const skin=people.cast.skin('medic')!,fingers=(s:string)=>patch(skin.root,new RegExp('^(index|middle|ring|pinky|thumb)[123]'+s+'$')),R=fingers('R'),seen:Record<string,{gap:number;deep:number;n:number}>={},log:string[]=[],note=(k:string,v:number[])=>{const near=Math.min(...v);if(process.env.SHOW&&frame%12===0)log.push(k.slice(0,40)+' '+sim.at.toFixed(2)+' near '+near.toFixed(1)+' inside '+v.filter(x=>x<-2).length+'/'+v.length+' wrist '+skin.wrist('L').toFixed(2)+' '+skin.wrist('R').toFixed(2)+' L '+skin.grips.L.at.toArray().map(x=>x.toFixed(2))+' f '+skin.grips.L.fingers?.toArray().map(x=>x.toFixed(2))+' R '+skin.grips.R.at.toArray().map(x=>x.toFixed(2))+' f '+skin.grips.R.fingers?.toArray().map(x=>x.toFixed(2)));const _=0,r=seen[k]??={gap:0,deep:0,n:0};r.gap=Math.max(r.gap,near);r.deep=Math.max(r.deep,-near);r.n++;};
  const worst={turn:0,head:0,theirs:0,slide:0,bottle:0,seat:9,wrist:0},when:Record<string,string>={},most=(k:keyof typeof worst,v:number)=>{if(v>worst[k]){worst[k]=v;when[k]=sim.phase+' '+sim.at.toFixed(2);}};let heading=sim.nia.heading,head:T.Vector3|null=null,theirs:T.Vector3|null=null,body=V(),soles:{x:number;z:number}[]|null=null,bottle:T.Vector3|null=null,t=0;
  while(sim.phase!=='done'&&t<140){
   const c=sim.crew(),before=sim.phase,dark=sim.bottle;sim.step(dt,c.want,c.hold,c.press,sim.heading);t+=dt;people.update(dt,t,camera,800,dt);scene.updateMatrixWorld(true);const cut=before==='later'&&dark!=='none'&&sim.bottle==='none',g=people.guests,i=people.dizzy,now=V(sim.nia.x,0,sim.nia.z);if(sim.phase==='later'&&sim.bottle!=='none'&&sim.at>.6)continue;
   if(!cut){most('turn',Math.abs(Math.atan2(Math.sin(sim.nia.heading-heading),Math.cos(sim.nia.heading-heading)))*DEG/dt);}heading=sim.nia.heading;
   const h=skin.root.getObjectByName('head')!.getWorldPosition(V());if(head&&!cut)most('head',h.clone().sub(now).distanceTo(head.clone().sub(body))/dt);head=h;body=now;
   const m=new T.Matrix4();(g.group.getObjectByName('guest-head') as T.InstancedMesh).getMatrixAt(i,m);const o=V(0,1.55,0).applyMatrix4(m);if(theirs&&!cut&&before!=='dance'&&before!=='wave')most('theirs',o.distanceTo(theirs)/dt-(sim.led?sim.speed:0));theirs=o;
   const S=[0,1].map(k=>g.sole(i,k as 0|1));if(soles&&!cut)S.forEach((s,k)=>{if(s.down&&(soles![k] as {down?:boolean}).down)most('slide',Math.hypot(s.x-soles![k].x,s.z-soles![k].z)*MM);});soles=S;
   if(bottle&&sim.bottle!=='none'&&!cut)most('bottle',people.bottle.position.distanceTo(bottle)/dt);bottle=people.bottle.position.clone();
   if(++frame%3)continue;const a=g.arms[i][0];
   if(sim.arm>=1&&['lead','settle','lower'].includes(sim.phase)){note('arm in '+sim.phase,places(R).map(p=>off(p,a.elbow,a.wrist,.046,.034)));most('wrist',skin.wrist('R'));}
   const up=V(0,BOTTLE.h/2,0).applyQuaternion(people.bottle.quaternion),lo=people.bottle.position.clone().sub(up),hi=people.bottle.position.clone().add(up);hi.lerp(lo,.24);
   if(sim.bottle==='nia'||sim.bottle==='both'){note('her hand on the bottle in '+sim.phase,places(R).map(p=>off(p,lo,hi,BOTTLE.r)));most('wrist',skin.wrist('R'));}
   if(sim.bottle==='both'||sim.bottle==='guest'&&sim.phase==='drink')note('their hand on the bottle',[off(a.hand,lo,hi,BOTTLE.r)-33]);
   if(sim.down>=1&&sim.phase==='water'){const q=new T.Matrix4();(g.group.getObjectByName('guest-hips') as T.InstancedMesh).getMatrixAt(i,q);const pos=(g.group.getObjectByName('guest-hips') as T.InstancedMesh).geometry.attributes.position;let low=9;for(let n=0;n<pos.count;n++)low=Math.min(low,V().fromBufferAttribute(pos as T.BufferAttribute,n).applyMatrix4(q).y);worst.seat=low*MM;}
  }
  if(process.env.SHOW)console.log(log.join('\n'));return {seen,worst,when,done:sim.phase==='done',t};
 }finally{doc.document=was;}
}
describe('Nia’s hands',()=>{
 it('are on their arm and on the bottle, and everybody moves like a person',async()=>{
  const r=await play();if(process.env.SHOW)console.log(JSON.stringify(r,(_,v)=>typeof v==='number'?+v.toFixed(2):v,1));expect(r.done).toBe(true);
  for(const [k,v] of Object.entries(r.seen)){expect(v.gap,k+' gap').toBeLessThan(20);expect(v.deep,k+' inside').toBeLessThan(5);}
  expect(Object.keys(r.seen).length).toBeGreaterThan(5);expect(r.worst.turn).toBeLessThan(240);expect(r.worst.head).toBeLessThan(1.8);expect(r.worst.theirs).toBeLessThan(1.8);expect(r.worst.slide).toBeLessThan(1);expect(r.worst.bottle).toBeLessThan(3);expect(Math.abs(r.worst.seat-15)).toBeLessThan(25);
 },60000);
 it('would be caught seven centimetres off',async()=>{const r=await play(p=>{const u=p.cast.update.bind(p.cast);p.cast.update=(...a:Parameters<typeof u>)=>{const g=p.cast.skin('medic')!.grips.R;if(g.weight)g.at.y+=.07;u(...a);};});expect(Object.values(r.seen).some(v=>v.gap>=20||v.deep>=5)).toBe(true);},60000);
});
