import {WHO as FLOORING} from '../src/flooring/mat-cast';
import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {articulateF25Controls,PEDAL_PLATE,type GameLever} from '../src/plant/f25-cab-controls';
import {CrewForkDriver,F25SeatedOperator} from '../src/plant/f25-seated-operator';
import {DRIVERS} from '../src/plant/seated-driver';
import {RESTOCK_PEOPLE} from '../src/site-service/restock-cast';
import {CREW_SKINS,readCrewTemplate,WRIST,type CrewSkinId} from '../src/render/crew-skin';
import {TruckForklift,LORRY_CAB} from '../src/barrier/truck-forklift';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** An approved person at the controls of the F25: hands on what they hold, nothing through the cab, and turned round as far as the plain driver was. */
const none={throttle:0,steer:0,lift:0},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const IDS=(Object.keys(DRIVERS) as CrewSkinId[]).filter(k=>k!=='colin'/* too tall for this cab: Colin has the lorry's own forklift */);
const POSES:[string,{steer:number;speed:number},object,number?][]=[['straight',{steer:0,speed:0},{}],['full left',{steer:-1,speed:1},{}],['full right',{steer:1,speed:1},{}],['lift',{steer:0,speed:0},{lift:1}],['lower',{steer:0,speed:0},{lift:-1}],['tilt',{steer:0,speed:0},{tilt:1}],['shift',{steer:0,speed:0},{shift:1}],['reverse',{steer:0,speed:-1},{throttle:-1}],['reverse left',{steer:-1,speed:-1},{throttle:-1}],['reverse right',{steer:1,speed:-1},{throttle:-1}],['lean left',{steer:0,speed:1},{},1],['lean right',{steer:0,speed:1},{},-1]];
/** Depth inside each solid part of the cab, measured off the model. Cushions give a little; nothing else does. */
const box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number)=>(p:T.Vector3)=>Math.min(p.x-x0,x1-p.x,p.y-y0,y1-p.y,p.z-z0,z1-p.z);
const SOLID:Record<string,{in:(p:T.Vector3)=>number;most:number}>={
 roof:{in:box(-.55,.55,2.188,2.313,-.6,.7),most:0},cushion:{in:box(-.245,.245,.945,1.095,-.315,.115),most:.045},
 'seat back':{in:p=>Math.min(.21-Math.abs(p.x),p.y-1.1,1.685-p.y,-.255-(p.y-1.2)*.12-p.z,p.z+.42),most:.04},
 pad:{in:p=>{const y=p.y-1.45,z=p.z+.243,c=Math.cos(.12),n=Math.sin(-.12);return Math.min(.19-Math.abs(p.x),.2-Math.abs(y*c+z*n),.0375-Math.abs(z*c-y*n));},most:.035},
 hood:{in:p=>Math.min(.525-Math.abs(p.x),1.23-p.y-Math.max(0,p.z+.225)*1.25,-.141-p.z,p.y-1.11),most:.045},
 /* a centimetre of air all round it */column:{in:p=>Math.min(.046-Math.hypot(p.x,p.z-.27),1.44-p.y,p.y-.6),most:.002},
 rim:{in:p=>.0145-Math.hypot(Math.hypot(p.x,p.z-.27)-.1655,p.y-1.472),most:.008},
 plate:{in:p=>{const c=Math.cos(Math.atan(PEDAL_PLATE.slope)),d=(PEDAL_PLATE.y+(p.z-PEDAL_PLATE.z)*PEDAL_PLATE.slope-p.y)*c;return Math.min(d,.33-Math.abs(p.x),p.z-.16,.55-p.z,.05-d+.05);},most:.012},
};
async function rig(){const b=readFileSync('public/assets/models/forklifts/counterbalance.glb'),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const body=g.scene.getObjectByName('F25')!,controls=articulateF25Controls(body)!,driver=new F25SeatedOperator(controls);body.add(driver.root);return {body,controls,driver};}
const model=async(id:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[id])),''));
/** The lorry's own forklift, from the same point as its driver. */
const LORRY:Record<string,{in:(p:T.Vector3)=>number;most:number}>={
 roof:{in:box(-.31,.39,2.258,2.30,-.53,.35),most:.002},cushion:{in:box(-.23,.23,1.0,1.10,-.39,.05),most:.051/* sat well into it, out of sight */},'seat back':{in:box(-.23,.23,1.08,1.62,-.45,-.35),most:.04},
 floor:{in:box(-.34,.42,.735,.785,-.1,.52),most:.012},dash:{in:box(-.18,.18,.76,1.26,.43,.53),most:.002},'lever box':{in:box(-.335,-.175,.74,1.155,.23,.35),most:.008},engine:{in:box(-1.2,-.48,.73,1.29,-.4,.31),most:.002},
};
type Rig={what:string;root:T.Object3D;driver:F25SeatedOperator;solid:typeof SOLID;/** the driver's own place in the machine */from:T.Object3D;step:(p:{steer:number;speed:number},input:object)=>void;knob:()=>T.Vector3;lever:(k:GameLever)=>T.Vector3;foot:(k:GameLever)=>T.Vector3};
async function f25():Promise<Rig>{const {body,controls,driver}=await rig();return {what:'F25',root:body,driver,solid:SOLID,from:driver.root,step:(p,input)=>{controls.sync(p,{...none,...input},1/60);driver.sync(p,1/60);},knob:()=>controls.wheelKnob().at,lever:k=>controls.leverGrip(k),foot:k=>controls.joints[k].position.clone()};}
async function lorry():Promise<Rig>{const b=readFileSync('public/assets/site-service-kit/models/truck-forklift.glb'),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''),truck=new (TruckForklift as unknown as {new(art:T.Object3D):TruckForklift})(g.scene),c=(truck as unknown as {held:{wheelKnob:()=>{at:T.Vector3};leverGrip:(k:GameLever)=>T.Vector3}}).held,levers=(truck as unknown as {levers:Record<GameLever,T.Group>}).levers;truck.driver.root.visible=true;
 let rolled=0;return {what:'lorry',root:truck.root,driver:truck.driver,solid:LORRY,from:truck.driver.root,step:(p,input)=>{rolled+=p.speed/60;truck.pose({x:0,y:0,z:0,heading:0,fork:.2,reach:0,steer:p.steer*.8,rolled},1/60,0,undefined,{...none,...input});},knob:()=>c.wheelKnob().at,lever:k=>c.leverGrip(k),foot:k=>levers[k].position.clone().sub(truck.driver.root.position)};}
describe('an approved person in the seat',()=>{for(const id of [...IDS,'colin' as const])it(id+' holds the knob and the levers and is through nothing',async()=>{
 const r=await (id==='colin'?lorry():f25()),{driver,solid}=r,back=new T.Matrix4();driver.wear(id,await model(id),id==='colin'?LORRY_CAB:undefined);const skin=driver.driver!.skin,lines:string[]=[],bad:string[]=[],p=V();
 for(const [name,pose,input,lean] of POSES){
  driver.leanTo(lean??0);for(let i=0;i<200;i++){r.step(pose,input);}r.root.updateMatrixWorld(true);back.copy(r.from.matrixWorld).invert();
  const s=driver.snapshot(),knob=r.knob(),lever=r.lever((s.selected??'lift') as GameLever),off=[skin.fist('L',V()).applyMatrix4(back).distanceTo(knob),skin.fist('R',V()).applyMatrix4(back).distanceTo(lever)],bent=[skin.wrist('L'),skin.wrist('R')],deep:Record<string,[number,string]>={};let top=0;
  const shafts=(['lift','tilt','shift'] as GameLever[]).map(k=>({k,a:r.foot(k),b:r.lever(k)}));
  skin.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||!o.visible&&!/_Kit/.test(o.name))return;const n=o.geometry.getAttribute('position').count,kit=/_Kit/.test(o.name+o.parent?.name),line=V();for(let i=0;i<n;i++){o.getVertexPosition(i,p);o.localToWorld(p).applyMatrix4(back);top=Math.max(top,p.y);
   const put=(k:string,d:number)=>{if(d>(deep[k]?.[0]??0))deep[k]=[d,(kit?'kit ':'')+p.toArray().map(x=>x.toFixed(2)).join(',')];};for(const [k,v] of Object.entries(solid))put(k,v.in(p));
   for(const {k,a,b} of shafts){const t=line.copy(b).sub(a),u=T.MathUtils.clamp(p.clone().sub(a).dot(t)/t.lengthSq(),0,1);if(u*t.length()<t.length()-.075/* below the hand */)put('shaft '+k,.0125-p.distanceTo(t.multiplyScalar(u).add(a)));}}});
  lines.push(`${id} ${r.what} ${name}: off ${off.map(x=>(x*1000).toFixed(0))} mm, wrists ${bent.map(x=>T.MathUtils.radToDeg(x).toFixed(0))}, top ${top.toFixed(3)}, ${Object.entries(deep).map(([k,[d,at]])=>`${k} ${(d*1000).toFixed(0)}(${at})`).join(' ')}`);
  for(const [i,x] of off.entries())if(x>.03)bad.push(`${name}: hand ${i} ${(x*1000).toFixed(0)} mm off`);for(const b of bent)if(b>WRIST+.05)bad.push(`${name}: wrist ${b.toFixed(2)}`);
  for(const [k,[d,at]] of Object.entries(deep))if(d>(solid[k]?.most??.002))bad.push(`${name}: ${(d*1000).toFixed(0)} mm into the ${k} at ${at}`);
 }
 if(process.env.SEATED)writeFileSync(process.env.SEATED+'-'+id,lines.join('\n')+'\n');expect(bad).toEqual([]);driver.dispose();
},60000);});

/** Air between the skin of the right hand and the skin of the right leg, below nought when one is in the other. */
function air(skin:{root:T.Object3D}){const hand:T.Vector3[]=[],leg:{p:T.Vector3;n:T.Vector3}[]=[];skin.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||!o.visible||/_Kit|_Far/.test(o.name+o.parent?.name))return;const g=o.geometry,si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),nm=g.getAttribute('normal'),names=o.skeleton.bones.map((b:T.Bone)=>b.name);
 for(let i=0;i<si.count;i++){let h=0,l=0,bone=0,most=0;for(let k=0;k<4;k++){const n=names[si.getComponent(i,k)],w=sw.getComponent(i,k);if(w>most){most=w;bone=si.getComponent(i,k);}if(/^(hand|thumb|index|middle|ring|pinky).*R$/.test(n))h+=w;if(/^(thigh|shin)R$/.test(n))l+=w;}
  if(h<.5&&l<.5)continue;const p=o.localToWorld(o.getVertexPosition(i,V()));if(h>=.5)hand.push(p);else{const m=o.skeleton.bones[bone].matrixWorld.clone().multiply(o.skeleton.boneInverses[bone]).multiply(o.bindMatrix);leg.push({p,n:V().fromBufferAttribute(nm,i).transformDirection(m)});}}});
 let least=9;for(const h of hand){let d=9,s=1;for(const l of leg){const q=h.distanceTo(l.p);if(q<d){d=q;s=h.clone().sub(l.p).dot(l.n)<0?-1:1;}}least=Math.min(least,d*s);}expect(Math.min(hand.length,leg.length)).toBeGreaterThan(100);return least;}

/** How far each arm is out, as a share of its full length, at worst. New holds stay under 0.90. The ones over it were approved as they are: they may not grow. */
const OUT:Partial<Record<CrewSkinId,{L:number;R:number}>>={terry:{L:.90,R:.95},rigger:{L:.90,R:.955},colin:{L:.90,R:.925}};
describe('from lock to lock, on every lever, going forward and back',()=>{for(const [id,out] of Object.entries(OUT) as [CrewSkinId,{L:number;R:number}][])it(id+' keeps hold, stretches no further than was approved, and no arm goes near a leg or the belly',async()=>{
 const r=await (id==='colin'?lorry():f25()),{driver}=r;driver.wear(id,await model(id),id==='colin'?LORRY_CAB:undefined);const skin=driver.driver!.skin,at=(n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V()),bad:string[]=[],back=new T.Matrix4();
 const gap=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3)=>{const line=new T.Line3(c,d);let least=9;for(let i=0;i<=20;i++){const p=a.clone().lerp(b,i/20);least=Math.min(least,line.closestPointToPoint(p,true,V()).distanceTo(p));}return least;};
 for(const way of [1,-1])for(const steer of [-1,0,1])for(const [key,sign] of [['',1],['lift',-1],['lift',1],['tilt',-1],['tilt',1],['shift',-1],['shift',1]] as const){const what=`${way>0?'forward':'back'}, steer ${steer}, ${key} ${sign}: `;
  for(let i=0;i<150;i++)r.step({steer,speed:way},{throttle:way,...(key?{[key]:sign}:{})});r.root.updateMatrixWorld(true);back.copy(r.from.matrixWorld).invert();
  if(way>0){const free=air(skin);if(free<.01)bad.push(what+'right hand '+(free*1000).toFixed(0)+' mm from the right leg');}
  const lever=r.lever((driver.snapshot().selected??'lift') as GameLever);for(const [s,held] of [['L',r.knob()],['R',lever]] as const){
   const a=at('upper_arm'+s),b=at('forearm'+s),c=at('hand'+s),full=a.distanceTo(b)+b.distanceTo(c),far=a.distanceTo(c)/full,off=skin.fist(s,V()).applyMatrix4(back).distanceTo(held);
   if(off>.015)bad.push(what+s+' '+(off*1000).toFixed(0)+' mm off');if(far>out[s])bad.push(what+s+' arm '+far.toFixed(3)+' out');
   for(const leg of ['L','R']){const d=gap(b,c,at('thigh'+leg),at('shin'+leg));if(d<.14)bad.push(what+s+' forearm '+(d*1000).toFixed(0)+' mm from the middle of leg '+leg);}
   const belly=gap(b,c,at('spine'),at('chest'));if(belly<.2)bad.push(what+s+' forearm '+(belly*1000).toFixed(0)+' mm from the backbone');}}
 expect(bad).toEqual([]);driver.dispose();
},60000);});

describe('the driver on the move',()=>{
 it('keeps hold and never jumps while steering, lifting, reversing and leaning one after the other, and looks right round',async()=>{
  const r=await f25(),{driver}=r;driver.wear('terry',await model('terry'));const skin=driver.driver!.skin,head=skin.root.getObjectByName('head')!,was=V(),now=V();let quick=0,off=0,turned=0;
  const facing=()=>{const f=V(0,0,1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));return Math.atan2(f.x,f.z);};r.step({steer:0,speed:0},{});const rest=facing();
  for(let i=0;i<900;i++){const t=i/60,steer=Math.sin(t*1.3),back=t>6&&t<10;driver.leanTo(t>11?1:0);const s=t>2&&t<3?{lift:1}:t>3&&t<4?{shift:-1}:t>4&&t<5?{tilt:1}:{};r.step({steer,speed:back?-1:1},{throttle:back?-1:1,...s});r.root.updateMatrixWorld(true);
   head.getWorldPosition(now);if(i>30)quick=Math.max(quick,now.distanceTo(was)*60);was.copy(now);off=Math.max(off,skin.fist('L',V()).distanceTo(r.knob()));if(back)turned=Math.max(turned,Math.abs(facing()-rest));}
  expect(off,'left hand off the knob').toBeLessThan(.025);expect(quick,'metres a second the head moves').toBeLessThan(1.6);expect(turned,'radians round to look back').toBeGreaterThan(1.75);driver.dispose();
 },60000);
 it('shows only the arms from the seat, in the driver\'s own skin and sleeve, and the whole person from outside',async()=>{
  const {driver}=await f25(),plain=['torso','head'].map(n=>driver.root.getObjectByName('F25_operator_'+n)!),arm=()=>driver.root.getObjectByName('F25_operator_arm_left') as T.SkinnedMesh,before=arm().geometry;
  driver.wear('terry',await model('terry'));const mine=driver.driver!.root;expect(arm().geometry).not.toBe(before);
  driver.setFirstPerson(true);expect([mine.visible,arm().visible]).toEqual([false,true]);driver.setFirstPerson(false);expect([mine.visible,arm().visible]).toEqual([true,false]);
  for(const g of plain)g.traverse(o=>{if(o instanceof T.Mesh)expect(o.visible,'the plain figure is gone').toBe(false);});driver.dispose();
 },30000);
 it('a crew-driven copy of the truck holds the same knob and lever, and is the light figure when small',async()=>{
  const {controls}=await rig(),d=new CrewForkDriver('terry',await model('terry')),skin=(d as unknown as {operator:F25SeatedOperator}).operator.driver!.skin,held=()=>{for(let i=0;i<200;i++){controls.sync({steer:.4},{...none,lift:1},1/60);d.update({steer:.4,speed:1,lift:1},1/60);}d.root.updateMatrixWorld(true);};held();
  expect(skin.fist('L',V()).distanceTo(controls.wheelKnob().at)).toBeLessThan(.02);expect(skin.fist('R',V()).distanceTo(controls.leverGrip('lift'))).toBeLessThan(.02);
  const cam=new T.PerspectiveCamera(50,.46,.1,200),seen=(far:number,frame:number)=>{cam.position.set(0,1.5,far);cam.lookAt(0,1.5,0);cam.updateMatrixWorld(true);const m=[] as T.Mesh[];skin.root.traverse(o=>{if(o instanceof T.Mesh&&o.visible)m.push(o);});for(const o of m)(o.onBeforeRender as (...a:unknown[])=>void)({info:{render:{frame}},domElement:{height:844}},null,cam);return d.distant;};
  expect(seen(4,1)).toBe(false);expect(seen(40,2)).toBe(true);expect(seen(4,3)).toBe(false);d.dispose();
 },30000);
 it('nobody who drives is also on foot in the same job',()=>{
  // Flooring: the player drives and then gets down, so it is the same person in the seat and on foot, one at a time.
  expect(FLOORING.me).toBe('rigger');
  const jobs:Record<string,string[]>={'barrier/pit-team-shift':['terry','jake','maya'],'flooring/mat-shift':[...FLOORING.crew,'colin','sam'],'toilets/toilet-scene':['jim'],'site-service/restock-shift':[...RESTOCK_PEOPLE],'plant/forklift-ticket':[],'stadium-exterior/station-visuals':[],'barrier/steelshield-scene':['colin']};
  for(const [file,on] of Object.entries(jobs)){const who=/ManualForklift\.create\([^)]*'(\w+)'\)/.exec(readFileSync('src/'+file+'.ts','utf8'))?.[1];expect(who,file).toBeTruthy();expect(DRIVERS[who as CrewSkinId],file).toBeTruthy();expect(on,file).not.toContain(who);}
  // Trucks the crew drive: who sits in them, and which of the approved people that job has on foot.
  const crewed:Record<string,string[]>={'barrier/ped-direct-stock-scene':['terry'],'barrier/working-site-shift':['terry','maya','rosa','dj'],'barrier/logistics-shift':[]};
  for(const [file,on] of Object.entries(crewed)){const who=/new CrewForkDriver\('(\w+)'/.exec(readFileSync('src/'+file+'.ts','utf8'))?.[1];expect(who,file).toBe('rigger');expect(on,file).not.toContain(who);}
 });
 it('reads how a truck is driven off where it has got to, and does not spin the wheel when it is put somewhere else',async()=>{
  const d=new CrewForkDriver('rigger',await model('rigger')),wheel=()=>d.joints.wheel.rotation.y,at={x:0,z:0,heading:0,fork:.2};
  for(let i=0;i<120;i++){at.heading-=.3/60;at.x+=Math.sin(at.heading)/60;at.z+=Math.cos(at.heading)/60;d.follow(at,1/60);}expect(wheel(),'to the right, clockwise from above').toBeLessThan(-.2);
  for(let i=0;i<120;i++){at.fork+=.3/60;d.follow(at,1/60);}expect(Math.abs(wheel())).toBeLessThan(.02);expect(d.joints.lift.rotation.x,'on the lift lever').toBeGreaterThan(.15);
  const was=wheel();at.x+=30;d.follow(at,1/60);expect(Math.abs(wheel()-was)).toBeLessThan(.02);d.dispose();
 },30000);
});
