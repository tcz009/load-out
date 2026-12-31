import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
import {handsOf,place} from '../src/hoists/truss-cast';
import {TICKET_CREW,atLamp,halfOf,trunkHeld,type AtLamp} from '../src/plant/ticket-cast';
import {LAMPS,REACH,lampSpot} from '../src/scissor/scissor-plan';
import {LIFT,type LiftPose} from '../src/scissor/scissor-motion';
import {LampRig} from '../src/scissor/focus-venue';
import {ScissorRig} from '../src/scissor/scissor-rig';
/** The people of the two driven tickets, with their real hands on the real things. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,deg=(n:number)=>n*180/Math.PI,file=(f:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+f)),'');
vi.mock('../src/plant/native-plant',async real=>({...await real<object>(),loadPlantArt:async(f:string)=>(await file(f.replace(/^\.?\//,''))).scene}));
const who=async(id:CrewSkinId)=>readCrewTemplate(await file(CREW_SKINS[id]));
let jake:Awaited<ReturnType<typeof who>>,rigger:typeof jake,trunk:T.Object3D,light:T.Group;
beforeAll(async()=>{jake=await who('jake');rigger=await who('rigger');const m='assets/blueprint-kit/models/';trunk=(await file(m+'signal-audio-trunk.glb')).scene;trunk.scale.set(.74,.8,.8);light=(await file(m+'light-profile-static.glb')).scene as T.Group;},60000);
it('has nobody twice in one ticket',()=>{for(const l of [['terry',...TICKET_CREW.forklift],TICKET_CREW.scissor])expect(new Set(l).size).toBe(l.length);});
describe('the one who walks through',()=>{
 it('keeps both hands on the trunk, straight on and while they turn round',()=>{
  const half=halfOf(trunk),crew=makeMojoCrew('crew',1),s=new CrewSkin(crew.actors[0],jake),w=new CrewWalk(),most={gap:0,bend:0,deep:9,off:0};w.dt=DT;let x=0,z=0,yaw=0;
  for(let i=0;i<300;i++){if(i>120&&i<162)yaw+=DT*4.5;else{x+=Math.sin(yaw)*DT*1.1;z+=Math.cos(yaw)*DT*1.1;}place(w,s,{x,z,yaw},0,trunkHeld(x,z,yaw,half).holds,0,DT);s.update(DT);if(i<30)continue;s.actor.root.updateWorldMatrix(true,true);const h=handsOf(s);most.gap=Math.max(most.gap,...h.gap);most.bend=Math.max(most.bend,...h.bend.map(deg));if(i%15)continue;const c=trunkHeld(x,z,yaw,half);for(const side of ['L','R']){let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:k}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let n=0;n<j.count;n++)if(part[j.getX(n)]&&k.getX(n)>.5){o.localToWorld(o.getVertexPosition(n,q)).sub(c.mid).applyAxisAngle(V(0,1,0),-yaw);const dx=Math.abs(q.x)-half.x,dy=Math.max(-half.y+.036-q.y,q.y-half.y),dz=Math.abs(q.z)-half.z,m=Math.max(dx,dy,dz);near=Math.min(near,m<0?m:Math.hypot(Math.max(dx,0),Math.max(dy,0),Math.max(dz,0)));}});most.deep=Math.min(most.deep,near);most.off=Math.max(most.off,near);}}
  s.dispose();crew.dispose();process.stderr.write('trunk '+JSON.stringify(most)+'\n');expect(most.gap).toBeLessThan(.015);expect(most.bend).toBeLessThan(45);expect(most.deep).toBeGreaterThan(-.005);expect(most.off).toBeLessThan(.02);
 },60000);
});
describe('the rigger on the scissor lift',()=>{
 it('has both hands on the levers, then on the lamp wherever it can be reached from, and never through the rail',async()=>{
  const crew=makeMojoCrew('crew',1),rig=await ScissorRig.create(crew.actors[0]),s=rig.skin=new CrewSkin(crew.actors[0],rigger),scene=new T.Scene();scene.add(rig.root);const bad:string[]=[],rows:string[]=[],lamp=LAMPS[0],lit=new LampRig(lamp,light,new T.Texture(),scene),spot=lampSpot(lamp),still={throttle:0,steer:0,lift:0};
  const pose=(x:number,z:number,yaw:number,floor:number):LiftPose=>({x:spot.x+x,z:spot.z+z,heading:spot.heading+yaw,speed:0,steer:0,roll:0,floor,rise:0});
  let moved=0,feet=0,first=true;const was=V(),run=(p:LiftPose,n:number,input=still)=>{for(let i=0;i<n;i++){rig.sync(DT,p,input,null,i*DT,true);s.update(DT);scene.updateMatrixWorld(true);const here=rig.platform.worldToLocal(crew.actors[0].root.position.clone());if(!first)moved=Math.max(moved,here.distanceTo(was)/DT);first=false;was.copy(here);feet=Math.max(feet,Math.abs(here.y));}};
  // How far the skin of each hand is from the round body of the lamp: less than nothing is inside it.
  let deep=9,off=0,railed=0;const skin=()=>{for(const side of ['L','R']){let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:w}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let i=0;i<j.count;i++)if(part[j.getX(i)]&&w.getX(i)>.5){lit.tilt.worldToLocal(o.localToWorld(o.getVertexPosition(i,q)));if(q.z>-.23&&q.z<.157)near=Math.min(near,(Math.hypot(q.x,q.y)-.097)*1.15);}});if((rig.lampWork as AtLamp).rail[side==='R'?0:1])railed++;else{deep=Math.min(deep,near);off=Math.max(off,near);}}};
  const check=(what:string,bend:number)=>{const at=rig.lampWork as AtLamp|null,h=handsOf(s),gap=Math.max(...h.gap),b=Math.max(...h.bend.map(deg)),on=s.grips.L.weight>=1&&s.grips.R.weight>=1,l=what+' gap '+gap.toFixed(3)+' bend '+b.toFixed(0)+' on '+on+(at?.rail.some(Boolean)?' rail '+at.rail+' R,L '+h.gap.map(n=>n.toFixed(3)):'');rows.push(l);if(!on||gap>.015||b>bend)bad.push(l);};
  // A lever stands on the box for each hand, and its skin closes on that lever, not on the air.
  const rods=()=>{const sticks:T.Mesh[]=[];rig.platform.traverse(o=>{if(o instanceof T.Mesh&&o.geometry instanceof T.CapsuleGeometry&&!(o instanceof T.SkinnedMesh))sticks.push(o);});expect(sticks).toHaveLength(2);for(const side of ['L','R']){let near=9,round=0;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:w}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let i=0;i<j.count;i++)if(part[j.getX(i)]&&w.getX(i)>.5){o.localToWorld(o.getVertexPosition(i,q));for(const k of sticks){const l=k.worldToLocal(q.clone()),d=Math.hypot(l.x,l.z)-.013;if(l.y>0&&l.y<.13){near=Math.min(near,d);if(d<.02)round++;}}}});rows.push('lever '+side+' skin '+near.toFixed(4)+' points round it '+round);if(near>.005||near<-.005||round<20)bad.push(rows.at(-1)!);}};
  for(const throttle of [-1,0,1])for(const steer of [-1,1]){rig.lampWork=null;run(pose(0,0,0,LIFT.down),60,{throttle,steer,lift:0});check('levers '+throttle+' '+steer,48);rods();}
  for(const x of [-REACH.across,0,REACH.across])for(const z of [-REACH.along,0,REACH.along])for(const yaw of [-REACH.yaw,REACH.yaw])for(const under of [REACH.low,REACH.best,REACH.high])for(const aim of [{pan:0,tilt:.9},{pan:.5,tilt:.6},{pan:-.5,tilt:1.1}]){
   lit.aim(aim);const p=pose(x,z,yaw,lamp.y-under);rig.lampWork=atLamp(lit.tilt,p,Math.PI-aim.pan);run(p,110);skin();check(['lamp',x,z,yaw,under,aim.pan].join(' '),48);
   const rail=p.floor+LIFT.rail;for(const k of ['L','R'])if(!(rig.lampWork as AtLamp).rail[k==='R'?0:1]){const a=s.root.getObjectByName('forearm'+k)!.getWorldPosition(V()),b=s.root.getObjectByName('hand'+k)!.getWorldPosition(V());for(let u=0;u<=1;u+=.1){const q=rig.platform.worldToLocal(a.clone().lerp(b,u));if(Math.hypot(q.z-(LIFT.long-.045),q.y-(rail-p.floor-.03))<.055)bad.push('arm in the rail '+rows.at(-1));}}
  }
  process.stderr.write(rows.join('\n')+'\nfastest '+moved.toFixed(2)+' skin deepest '+deep.toFixed(3)+' furthest off '+off.toFixed(3)+' hands on the rail '+railed+'\n');s.dispose();crew.dispose();expect(bad).toEqual([]);expect(moved).toBeLessThan(.85);expect(feet).toBeLessThan(.001);expect(deep).toBeGreaterThan(-.005);expect(off).toBeLessThan(.02);expect(railed).toBeLessThan(12);
 },120000);
});
