import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import {CREW_SKINS,CrewSkin,WRIST,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {handBones,handOf,handPose,type HoldName} from '../src/render/hand-holds';
import {WALKERS,handsOf,place,takeHold} from '../src/hoists/truss-cast';
import {LIFT} from '../src/scissor/scissor-motion';
import {at} from '../src/plant/forklift-motion';
import {handUp,holdsAt,leversAt,standAt} from '../src/hoists/truss-holds';
import {TrussJob} from '../src/hoists/truss-job';
import {HAMMER,carried,onGround,placeHammer} from '../src/hoists/truss-ground';
import {BEAMS,LIFT_TOP,SHIFTS,TRUSS,beginShift,freshSave,stepsOf,type TrussSave} from '../src/hoists/truss-plan';
import {MATE,PARTS,RAIL,RigHands,markOf} from '../src/hoists/truss-rigging';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,deg=(r:number)=>r*180/Math.PI;
let rigger:CrewTemplate,jake:CrewTemplate;
const body=async(id:'rigger'|'jake')=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS[id],import.meta.url))),''));
beforeAll(async()=>{rigger=await body('rigger');jake=await body('jake');});
/** Shortest way between two pieces, a to b and c to d. */
function between(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),uu=u.dot(u)||1e-9,vv=v.dot(v)||1e-9,uv=u.dot(v),uw=u.dot(w),vw=v.dot(w),k=uu*vv-uv*uv,clamp=T.MathUtils.clamp;let i=k>1e-9?clamp((uv*vw-vv*uw)/k,0,1):0;const j=clamp((uv*i+vw)/vv,0,1);i=clamp((uv*j-uw)/uu,0,1);return a.clone().addScaledVector(u,i).distanceTo(c.clone().addScaledVector(v,j));}
/** Of a box, how far a point is outside it. */
const outside=(p:T.Vector3,b:T.Box3)=>b.distanceToPoint(p);
function onLift(){
 const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,rigger),gait=new CrewWalk(),job=new TrussJob({...beginShift(freshSave(),1),phase:'work'}),m=markOf(job.plan.hoists[0]),x0=job.plan.hoists[0];gait.dt=DT;Object.assign(job.lift.pose,{x:m.x,z:m.z,heading:m.heading,floor:LIFT_TOP});
 let kit:T.SkinnedMesh|null=null;skin.root.traverse(o=>{if(o instanceof T.SkinnedMesh&&/_Kit/.test(o.name))kit=o;});const k=kit as unknown as T.SkinnedMesh,hb=k.skeleton.bones.findIndex(b=>b.name==='head'),j=k.geometry.getAttribute('skinIndex'),w=k.geometry.getAttribute('skinWeight'),hat:number[]=[];for(let i=0;i<j.count;i+=5)if(j.getX(i)===hb&&w.getX(i)>.95)hat.push(i);
 const bone=(n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V());
 return {a,skin,job,x0,bone,hat:()=>hat.map(i=>k.localToWorld(k.getVertexPosition(i,V()))),frame(){place(gait,skin,{...standAt(job),floor:job.lift.pose.floor},0,job.rigPart==='hands'?holdsAt(job):leversAt(job.lift.pose,{throttle:0,steer:0}),job.hands?.doing==='over'?.06:.12,DT,true);skin.update(DT);a.root.updateWorldMatrix(true,true);},end(){skin.dispose();crew.dispose();}};
}
describe('the 3D rigger at the beam',()=>{
 it('has real hands on real things all the way through, with straight enough wrists and nothing through anything',()=>{
  const p=onLift(),beam=new T.Box3(V(p.x0-BEAMS.half,BEAMS.y+BEAMS.under,-4),V(p.x0+BEAMS.half,BEAMS.y+BEAMS.top,4)),rail=[V(p.x0+RAIL.x,BEAMS.y+RAIL.y,-.5),V(p.x0+RAIL.x,BEAMS.y+RAIL.y,.5)] as const,rows:string[]=[],all={gap:0,bend:0,rail:9,beam:9,hat:9,face:9};
  for(let did=0;did<PARTS.length;did++)for(let n=0;n<=10;n++){
   const u=n/10,h=p.job.hands=new RigHands(did,u);if(PARTS[did]==='shackle'||PARTS[did]==='hook'){const f=h.at,to=PARTS[did]==='shackle'?{x:0,y:-.22}:{x:0,y:-.296};h.at={x:f.x+(to.x-f.x)*u,y:f.y+(to.y-f.y)*u};}
   for(let t=0;t<40;t++)p.frame();const q=handsOf(p.skin),row={gap:Math.max(...q.gap),bend:deg(Math.max(...q.bend)),rail:9,beam:9,hat:Math.min(...p.hat().map(v=>outside(v,beam))),face:9};
   const face=p.bone('head').add(V(0,.1,0));for(const s of ['L','R']){const e=p.bone('forearm'+s),wr=p.bone('hand'+s),sh=p.bone('upper_arm'+s);row.rail=Math.min(row.rail,between(e,wr,...rail),between(sh,e,...rail));for(let i=0;i<=8;i++){row.beam=Math.min(row.beam,outside(e.clone().lerp(wr,i/8),beam));row.beam=Math.min(row.beam,outside(sh.clone().lerp(e,i/8),beam));}row.face=Math.min(row.face,between(e,wr,face,face.clone().add(V(0,.05,0))),p.skin.fist(s as 'L',V()).distanceTo(face));}
   all.gap=Math.max(all.gap,row.gap);all.bend=Math.max(all.bend,row.bend);for(const k of ['rail','beam','hat','face'] as const)all[k]=Math.min(all[k],row[k]);
   if(n%2===0)rows.push(PARTS[did]+' '+u+' '+Object.entries(row).map(([k,v])=>k+' '+v.toFixed(3)).join(' ')+' R '+q.gap[0].toFixed(3)+'/'+deg(q.bend[0]).toFixed(0)+' L '+q.gap[1].toFixed(3)+'/'+deg(q.bend[1]).toFixed(0));}
  console.log(rows.join('\n')+'\n'+JSON.stringify(all));p.end();
  expect(all.gap).toBeLessThan(.012);expect(all.bend).toBeLessThan(45);/* half an arm and half a tube */expect(all.rail).toBeGreaterThan(.055);expect(all.beam).toBeGreaterThan(.035);expect(all.hat).toBeGreaterThan(.03);expect(all.face).toBeGreaterThan(.19);
 },60000);
 it('takes the chain from the mate over the rail',()=>{
  const p=onLift(),crew=makeMojoCrew('crew',1),mate=new CrewSkin(crew.actors[0],jake),g2=new CrewWalk(),l=p.job.lift.pose,gait=new CrewWalk(),rows:string[]=[],most={rigger:0,jake:0,rail:9,bend:0,jakeBend:0};l.floor=LIFT.down;gait.dt=g2.dt=DT;
  for(let i=0;i<60*5&&p.job.mate.pass<1;i++){p.job.mate.step(DT,l,true);const w=p.job.mate,h=handUp(p.job),s=standAt(p.job);
   place(gait,p.skin,{...h.up?.stand??s,floor:l.floor,steps:!!h.up},0,h.up?h.up.holds:leversAt(l,{throttle:0,steer:0}),h.up?.lean??.04,DT,true);p.skin.update(DT);p.a.root.updateWorldMatrix(true,true);
   place(g2,mate,{x:w.x,z:w.z,yaw:w.yaw},0,h.mate,h.mate?.06:0,DT,true);mate.update(DT);mate.actor.root.updateWorldMatrix(true,true);
   {const a=handsOf(p.skin),b=handsOf(mate),rail=[at(l,-.587,LIFT.long-.045),at(l,.587,LIFT.long-.045)].map(q=>V(q.x,l.floor+LIFT.rail-.03,q.z)),arm=Math.min(...['L','R'].map(s=>between(p.bone('forearm'+s),p.bone('hand'+s),rail[0],rail[1])));
    /* once the hand has arrived */if(w.pass>.46&&w.pass<.69){most.rigger=Math.max(most.rigger,...a.gap);most.bend=Math.max(most.bend,...a.bend.map(deg));most.rail=Math.min(most.rail,arm);}if(w.pass>.1&&w.pass<MATE.taken){most.jake=Math.max(most.jake,...b.gap);most.jakeBend=Math.max(most.jakeBend,...b.bend.map(deg));}
    if(i%8===0)rows.push(w.pass.toFixed(2)+' hook '+h.hook.toArray().map(n=>n.toFixed(2))+' rigger '+a.gap.map(n=>n.toFixed(3))+' '+a.bend.map(n=>deg(n).toFixed(0))+' arm-rail '+arm.toFixed(3)+' jake '+b.gap.map(n=>n.toFixed(3))+' '+b.bend.map(n=>deg(n).toFixed(0))+' at '+w.x.toFixed(2)+','+w.z.toFixed(2));}}
  console.log(rows.join('\n')+JSON.stringify(most));mate.dispose();crew.dispose();p.end();
  expect(most.rigger).toBeLessThan(.012);expect(most.jake).toBeLessThan(.015);expect(most.bend).toBeLessThan(45);expect(most.jakeBend).toBeLessThan(65);expect(most.rail).toBeGreaterThan(.035);
 },60000);
});
describe('the two of them on the floor',()=>{
 const off=[.01,.01,.01,.01],low=[1.35,1.35,1.35,1.35],work=(id:1|2,step:number,o:object={})=>{const n=SHIFTS[id-1].hoists.length;return new TrussJob({...beginShift(freshSave(),id),phase:'work',step,...'hooks' in o?{hookMiss:off.slice(0,n)}:{},...o,...'hooks' in o?{hooks:low.slice(0,n)}:{}} as TrussSave);},step=(id:1|2,what:string,n=0)=>stepsOf(SHIFTS[id-1]).findIndex(q=>q.do===what)+n;
 const jobs:Record<string,()=>TrussJob>={
  pushing:()=>work(1,step(1,'lay')),lowering:()=>{const j=work(1,step(1,'lay'));j.setting=.5;return j;},down:()=>{const j=work(1,step(1,'lay'));j.setting=.99;return j;},
  ...Object.fromEntries([0,1,2,3].flatMap(n=>[['pin '+n+' held',()=>work(1,step(1,'pin',n))],...[.75,.5,.25,0].map(k=>['pin '+n+' on its way '+k,()=>{const j=work(1,step(1,'pin',n));j.pin!.at.x*=k;j.pin!.at.y*=k;return j;}] as [string,()=>TrussJob]),['pin '+n+' hit',()=>work(1,step(1,'pin',n),{pin:.4})],['pin '+n+' struck',()=>{const j=work(1,step(1,'pin',n),{pin:.4});j.pin!.blow=.2;return j;}],['pin '+n+' clip',()=>work(1,step(1,'pin',n),{pin:1})]])),
  hoist:()=>work(1,step(1,'hook')),light:()=>work(2,step(2,'lamp'),{hooks:[]}),cable:()=>work(2,step(2,'cable'),{hooks:[],lamps:SHIFTS[1].lamps.map(l=>({x:l.x,aim:{pan:0,tilt:.7},miss:.01}))}),control:()=>work(1,step(1,'fly'),{hooks:[]})};
 it('hold what they have in every step, with nobody bent double or standing in the truss',()=>{
  const crew=makeMojoCrew('crew',2),me=new CrewSkin(crew.actors[0],rigger),mate=new CrewSkin(crew.actors[1],jake),rows:string[]=[],bad:string[]=[];
  for(const [name,f] of Object.entries(jobs)){const j=f(),g=onGround(j,.16),tool=new T.Object3D();for(const [who,s,q] of [['rigger',me,g.me],['jake',mate,g.mate]] as const){const w=new CrewWalk();w.dt=DT*2;takeHold(s,null,0);for(let i=0;i<40;i++){place(w,s,q,q.crouch,q.holds,q.lean,DT*2,q.asGiven);s.update(DT*2);}s.actor.root.updateWorldMatrix(true,true);const h=handsOf(s),gap=Math.max(...h.gap),bend=deg(Math.max(...h.bend));
   rows.push(name+' '+who+' '+gap.toFixed(3)+' '+bend.toFixed(0));if(gap>.012||bend>(name.startsWith('pin')?50:48))bad.push(rows.at(-1)!);
   // The hammer's head stays out of the legs, through the whole swing.
   if(who==='rigger'&&/hit|struck|clip/.test(name)){placeHammer(j,tool);for(const e of [-.075,.075])for(const [a,b,r] of [['thighL','shinL',.085],['thighR','shinR',.085],['shinL','footL',.065],['shinR','footR',.065]] as const){const at=tool.localToWorld(V(-.3,HAMMER.y,e)),l=new T.Line3(s.root.getObjectByName(a)!.getWorldPosition(V()),s.root.getObjectByName(b)!.getWorldPosition(V())),room=l.closestPointToPoint(at,true,V()).distanceTo(at)-r-.03;if(room<0)bad.push(name+' hammer in '+a+' '+room.toFixed(3));}}
   if(!/push|lower|down|control/.test(name))for(const b of ['hips','shinL','shinR','footL','footR'])if(Math.abs(s.root.getObjectByName(b)!.getWorldPosition(V()).z)<TRUSS.half+.05)bad.push(name+' '+who+' '+b+' in the truss');}}
  console.log(rows.join('\n'));me.dispose();mate.dispose();crew.dispose();expect(bad).toEqual([]);
 },60000);
 it('carry a box between both hands when they walk through',async()=>{
  const load=async(file:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+file,import.meta.url))),''),box=(await load('assets/blueprint-kit/models/signal-audio-trunk.glb')).scene;box.scale.set(.74,.8,.8);const half=new T.Box3().setFromObject(box).getSize(V()).multiplyScalar(.5),bad:string[]=[];
  for(const id of WALKERS){const crew=makeMojoCrew('crew',1),s=new CrewSkin(crew.actors[0],readCrewTemplate(await load(CREW_SKINS[id]))),w=new CrewWalk();w.dt=DT*2;for(let i=0;i<60;i++){const z=i*DT*2*1.1,c=carried(1,z,0,half);place(w,s,{x:1,z,yaw:0},0,c.holds,0,DT*2);s.update(DT*2);if(i<20)continue;s.actor.root.updateWorldMatrix(true,true);const h=handsOf(s),gap=Math.max(...h.gap),bend=deg(Math.max(...h.bend));if(gap>.012||bend>48)bad.push(id+' '+i+' '+gap.toFixed(3)+' '+bend.toFixed(0));}s.dispose();crew.dispose();}
  expect(bad,JSON.stringify(half)).toEqual([]);
 },60000);
});

describe('a job asks for one of the shared holds by name',()=>{
 it.each(['lever','tool','bar','pinch'] as const)('%s: that hand, its middle on the point given, and a plain fist again as soon as it is not asked for',hold=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,jake),gait=new CrewWalk();gait.dt=DT;
  const on=(x:number,name?:HoldName)=>({at:V(x,1.12,.42),pose:'Grip_Handle' as const,thumb:V(-Math.sign(x),0,0),from:V(0,-.3,-1),...(name?{hold:name}:{})}),run=(name?:HoldName)=>{for(let i=0;i<90;i++){place(gait,skin,{x:0,z:0,yaw:0},0,[on(.17,name),on(-.17,name)],0,DT);skin.update(DT);a.root.updateMatrixWorld(true);}};
  const turned=(s:'L'|'R')=>{const pose=handPose(handOf(skin.root,s),hold);return Math.max(...handBones(s).map((n,i)=>skin.root.getObjectByName(n)!.quaternion.angleTo(pose.turns[i])));};
  run();const plain=turned('R');expect(plain).toBeGreaterThan(.15);run(hold);
  for(const [s,x] of [['L',.17],['R',-.17]] as const){expect(turned(s),s+' fingers').toBeLessThan(.02);expect(skin.fist(s,V()).distanceTo(V(x,1.12,.42)),s+' off the point').toBeLessThan(.005);expect(skin.wrist(s)).toBeLessThan(WRIST+.05);}
  run();expect(turned('R')).toBeCloseTo(plain,2);skin.dispose();crew.dispose();
 });
});
