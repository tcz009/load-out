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
import {BAY,LAMPS,LAMP_ROOM,REACH,SHIFTS,lampById,lampSpot,reachSide,solidsOf,underLamp} from '../src/scissor/scissor-plan';
import {LIFT,ScissorMotion,type LiftPose} from '../src/scissor/scissor-motion';
import {ScissorAssist} from '../src/scissor/scissor-assist';
import {LampHand,aimAt,found} from '../src/plant/lamp-focus';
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
  for(let i=0;i<300;i++){if(i>120&&i<166)yaw+=DT*4.1;else{x+=Math.sin(yaw)*DT*1.1;z+=Math.cos(yaw)*DT*1.1;}place(w,s,{x,z,yaw},0,trunkHeld(x,z,yaw,half).holds,0,DT);s.update(DT);if(i<30)continue;s.actor.root.updateWorldMatrix(true,true);const h=handsOf(s);most.gap=Math.max(most.gap,...h.gap);most.bend=Math.max(most.bend,...h.bend.map(deg));if(i%15)continue;const c=trunkHeld(x,z,yaw,half);for(const side of ['L','R']){let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:k}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let n=0;n<j.count;n++)if(part[j.getX(n)]&&k.getX(n)>.5){o.localToWorld(o.getVertexPosition(n,q)).sub(c.mid).applyAxisAngle(V(0,1,0),-yaw);const dx=Math.abs(q.x)-half.x,dy=Math.max(-half.y+.036-q.y,q.y-half.y),dz=Math.abs(q.z)-half.z,m=Math.max(dx,dy,dz);near=Math.min(near,m<0?m:Math.hypot(Math.max(dx,0),Math.max(dy,0),Math.max(dz,0)));}});most.deep=Math.min(most.deep,near);most.off=Math.max(most.off,near);}}
  s.dispose();crew.dispose();process.stderr.write('trunk '+JSON.stringify(most)+'\n');expect(most.gap).toBeLessThan(.015);expect(most.bend).toBeLessThan(45);expect(most.deep).toBeGreaterThan(-.005);expect(most.off).toBeLessThan(.02);
 },60000);
});
it('has an answer for a lamp away to the side or behind, and says it is out of reach',()=>{
 const tilt=new T.Group();for(const [x,z] of [[4,0],[-4,0],[0,-3],[.3,-9]]){tilt.position.set(x,2.5,z);tilt.updateMatrixWorld(true);const a=atLamp(tilt,{x:0,z:0,heading:0,floor:1.1},0);expect(a.ok).toBe(false);expect(Number.isFinite(a.x+a.z+a.yaw)).toBe(true);}
});
describe('the rigger on the scissor lift',()=>{
 it('has both hands on the levers, then on the lamp wherever it can be reached from, and never through the rail',async()=>{
  const crew=makeMojoCrew('crew',1),rig=await ScissorRig.create(crew.actors[0]),s=rig.skin=new CrewSkin(crew.actors[0],rigger),scene=new T.Scene();scene.add(rig.root);const bad:string[]=[],rows:string[]=[],lits=new Map(LAMPS.map(l=>[l.id,new LampRig(l,light,new T.Texture(),scene)] as const));let lamp=LAMPS[0],lit=lits.get(lamp.id)!,spot=lampSpot(lamp);const still={throttle:0,steer:0,lift:0};
  const pose=(x:number,z:number,yaw:number,floor:number):LiftPose=>({x:spot.x+x,z:spot.z+z,heading:spot.heading+yaw,speed:0,steer:0,roll:0,floor,rise:0});
  let moved=0,feet=0,first=true;const was=V(),run=(p:LiftPose,n:number,input=still)=>{for(let i=0;i<n;i++){rig.sync(DT,p,input,null,i*DT,true);s.update(DT);scene.updateMatrixWorld(true);const here=rig.platform.worldToLocal(crew.actors[0].root.position.clone());if(!first)moved=Math.max(moved,here.distanceTo(was)/DT);first=false;was.copy(here);feet=Math.max(feet,Math.abs(here.y));}};
  // How far the skin of each hand is from the round body of the lamp: less than nothing is inside it.
  let deep=9,off=0;const skin=()=>{for(const side of ['L','R']){let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:w}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let i=0;i<j.count;i++)if(part[j.getX(i)]&&w.getX(i)>.5){lit.tilt.worldToLocal(o.localToWorld(o.getVertexPosition(i,q)));if(q.z>-.23&&q.z<.157)near=Math.min(near,(Math.hypot(q.x,q.y)-.097)*1.15);}});deep=Math.min(deep,near);off=Math.max(off,near);if(near<-.018||near>.02)bad.push(side+' skin '+near.toFixed(3)+' '+rows.at(-1));}};
  const check=(what:string,bend:number)=>{const at=rig.lampWork as AtLamp|null,h=handsOf(s),gap=Math.max(...h.gap),b=Math.max(...h.bend.map(deg)),on=s.grips.L.weight>=1&&s.grips.R.weight>=1,l=what+' gap '+gap.toFixed(3)+' bend '+b.toFixed(0)+' on '+on+(at&&!at.ok?' out of reach by '+((at.reach-.552)*100).toFixed(0)+' cm':'');rows.push(l);if(!on||at&&!at.ok||gap>.02||b>bend)bad.push(l);};
  // A lever stands on the box for each hand, and its skin closes on that lever, not on the air.
  const rods=()=>{const sticks:T.Mesh[]=[];rig.platform.traverse(o=>{if(o instanceof T.Mesh&&o.geometry instanceof T.CapsuleGeometry&&!(o instanceof T.SkinnedMesh))sticks.push(o);});expect(sticks).toHaveLength(2);for(const side of ['L','R']){let near=9,round=0;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:w}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let i=0;i<j.count;i++)if(part[j.getX(i)]&&w.getX(i)>.5){o.localToWorld(o.getVertexPosition(i,q));for(const k of sticks){const l=k.worldToLocal(q.clone()),d=Math.hypot(l.x,l.z)-.013;if(l.y>0&&l.y<.13){near=Math.min(near,d);if(d<.02)round++;}}}});rows.push('lever '+side+' skin '+near.toFixed(4)+' points round it '+round);if(near>.005||near<-.005||round<20)bad.push(rows.at(-1)!);}};
  for(const throttle of [-1,0,1])for(const steer of [-1,1]){rig.lampWork=null;run(pose(0,0,0,LIFT.down),60,{throttle,steer,lift:0});check('levers '+throttle+' '+steer,48);rods();}
  let t=0,n=0;const at=(what:string,p:LiftPose,aim:{pan:number;tilt:number},frames=110)=>{lit.aim(aim);rig.lampWork=atLamp(lit.tilt,p,Math.PI-aim.pan,rig.lampWork as AtLamp|null);run(p,frames);check(what+' '+aim.pan.toFixed(2),52);skin();
   const rail=p.floor+LIFT.rail;for(const k of ['L','R']){const a=s.root.getObjectByName('forearm'+k)!.getWorldPosition(V()),b=s.root.getObjectByName('hand'+k)!.getWorldPosition(V());for(let u=0;u<=1;u+=.1){const q=rig.platform.worldToLocal(a.clone().lerp(b,u));if(Math.hypot(q.z-(LIFT.long-.045),q.y-(rail-p.floor-.03))<.055){bad.push('arm in the rail '+rows.at(-1));break;}}}
   const hat=s.root.getObjectByName('head')!.getWorldPosition(V());hat.y+=.1;const e=lit.tilt.worldToLocal(hat),away=Math.hypot(e.x,e.y,Math.max(0,-.2-e.z,e.z-.16));if(away<.2)bad.push('head in the lamp '+away.toFixed(2)+' '+rows.at(-1));};
  const pick=(id:number)=>{lamp=lampById(id);lit=lits.get(id)!;spot=lampSpot(lamp);};
  // Everywhere the lift may stand and lift to: three lamps, as they are found and as they end up.
  const grid=LAMPS.filter((_,i)=>i%2===0).slice(0,3);for(const l of grid){pick(l.id);for(const x of [-REACH.across,0,REACH.across])for(const z of [-LAMP_ROOM,-.06,0,.15,REACH.along])for(const yaw of [-REACH.yaw,0,REACH.yaw])for(const under of [REACH.low,REACH.best,REACH.high])for(const aim of [found(l),aimAt(l)]){n++;at(['lamp',l.id,x,z,yaw,under].join(' '),pose(x,z,yaw,l.y-under),aim);}}
  // And where the crew really stop, and a player who lifts as soon as the screen says so and stops as soon as it is in reach.
  const stops:string[]=[];for(const shift of SHIFTS)for(const id of shift.lamps){pick(id);const solids=solidsOf(shift),hand=new LampHand(lamp),a=new ScissorAssist(),m=new ScissorMotion(BAY.x,BAY.z,BAY.heading);let up=false;
   for(t=0;t<150&&!up;t+=1/40){const o=a.next(1/40,m,{spot,hand,shift,solids,crosser:null});m.step(1/40,o.input,solids);up=o.doing==='lamp'&&Math.abs(m.pose.rise)<.02&&o.input.lift===0;}
   if(!up)bad.push('crew never got to lamp '+id);at('crew shift '+shift.id+' lamp '+id,{...m.pose},found(lamp));at('crew shift '+shift.id+' lamp '+id,{...m.pose},aimAt(lamp));stops.push(rows.at(-1)!);
   for(const [x,z,yaw] of [[0,REACH.along,0],[-REACH.across,REACH.along,REACH.yaw],[REACH.across,REACH.along,-REACH.yaw],[REACH.across,0,0],[-REACH.across,0,0],[0,-LAMP_ROOM+.001,0]]){const h=new ScissorMotion(spot.x+x*.99,spot.z+z*.99,spot.heading+yaw*.99);expect(underLamp(h.pose,spot)).toBe(true);for(let i=0;i<1200&&reachSide(h.pose.floor,lamp)<0;i++)h.step(DT,{...still,lift:1},solids);for(let i=0;i<90;i++)h.step(DT,still,solids);if(reachSide(h.pose.floor,lamp))bad.push('player never in reach of lamp '+id);at('player shift '+shift.id+' lamp '+id+' '+x+' '+z,{...h.pose},found(lamp));at('player shift '+shift.id+' lamp '+id+' '+x+' '+z,{...h.pose},aimAt(lamp));}}
  process.stderr.write('positions '+n+'\n'+stops.join('\n')+'\nbad '+bad.length+'\n'+bad.slice(0,45).join('\n')+'\nfastest '+moved.toFixed(2)+' skin deepest '+deep.toFixed(3)+' furthest off '+off.toFixed(3)+'\n');s.dispose();crew.dispose();expect(bad).toEqual([]);expect(moved).toBeLessThan(.85);expect(feet).toBeLessThan(.001);expect(n).toBe(810);
 },600000);
});
