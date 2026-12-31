import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {articulateF25Controls,visualLever,type F25CabControls,type GameLever} from '../src/plant/f25-cab-controls';
import {F25SeatedOperator} from '../src/plant/f25-seated-operator';
import {DriverArm} from '../src/plant/driver-arm';
import {DRIVER_ARM} from '../src/plant/driver-arm-data';
import {ManualForklift} from '../src/plant/manual-forklift';
import {ForkliftMotion,type ForkInput,type ForkPose,type Lie} from '../src/plant/forklift-motion';
const source='public/assets/models/forklifts/counterbalance.glb';
import {TruckForklift} from '../src/barrier/truck-forklift';
const neutral:ForkInput={throttle:0,steer:0,lift:0};
const flat:Lie={y:0,pitch:0,roll:0};
// Exercise real prototype methods with only the rendering dependencies stubbed.
const cameraRig=(seatedActor:F25SeatedOperator|null,lie=flat)=>Object.assign(Object.create(ManualForklift.prototype),{seated:true,seatedActor,lie,operator:seatedActor?null:{actors:[{root:{visible:true}}]}}) as ManualForklift;
async function rig(){const b=readFileSync(source);const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const body=gltf.scene.getObjectByName('F25')!;const count=()=>body.children.filter((n):n is T.Mesh=>n instanceof T.Mesh).reduce((sum,n)=>sum+(n.geometry.getIndex()?.count??0)/3,0);const before=count(),controls=articulateF25Controls(body)!;expect(controls).toBeTruthy();return {body,controls,before,after:count()};}
describe('F25 existing model game-only hand controls',()=>{
 it('moves only the measured native control triangles; the solid wheel disc makes way for one open rim, no lever or body triangle is lost',async()=>{const {body,controls,before,after}=await rig();expect(controls.movedTriangles).toBe(228);expect(before-after).toBe(228);let moved=0;body.traverse(n=>{if(n instanceof T.Mesh&&n.name.startsWith('F25_native_'))moved+=(n.geometry.getIndex()?.count??0)/3;});expect(moved,'the three levers').toBe(168);const rims=controls.wheel.children.filter(n=>n.name==='F25_wheel_rim') as T.Mesh[];expect(rims).toHaveLength(1);const at=rims[0].geometry.getAttribute('position');for(let i=0;i<at.count;i++)expect(Math.hypot(at.getX(i),at.getZ(i)),'open in the middle').toBeGreaterThan(.14);for(const side of [1,-1] as const){const g=controls.wheelGrip(side).sub(controls.wheel.position);expect(Math.abs(Math.hypot(g.x,g.z)-.1655)+Math.abs(g.y-rims[0].position.y),'hand on the rim').toBeLessThan(.002);}expect(body.getObjectByName('F25_game_wheel')).toBe(controls.wheel);expect(controls.wheel.position.toArray()).toEqual([0,1.45,.27]);});
 it('preserves all input semantics even with multiple native game keys active',()=>{const i={...neutral,lift:1,tilt:-1,shift:1};expect(visualLever(i)).toBe('lift');expect(i).toEqual({...neutral,lift:1,tilt:-1,shift:1});expect(visualLever(neutral)).toBeNull();});
 it('one hand goes round with the steering knob, the other with each actual lever, then comes back to rest; fixed articulated arms and seated legs remain in cab',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls);const run=(p:Pick<ForkPose,'steer'|'speed'>,input:ForkInput,n=180)=>{for(let i=0;i<n;i++){controls.sync(p,input,1/60);operator.sync(p,1/60);const q=operator.snapshot();expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008),JSON.stringify(q)).toBe(true);}return operator.snapshot();};
  const left=run({steer:-.9,speed:1},neutral),right=run({steer:.9,speed:1},neutral);expect(left.wheel).toBeCloseTo(.648);expect(right.wheel).toBeCloseTo(-.648);expect(left.leftHand).not.toEqual(right.leftHand);expect(left.headYaw).not.toEqual(right.headYaw);
  for(const key of ['lift','tilt','shift'] as GameLever[])for(const sign of [-1,1]){const moved=run({steer:.3,speed:.4},{...neutral,[key]:sign});expect(moved.selected).toBe(key);expect(moved.active).toBe(key);expect(moved.levers[key]).toBeCloseTo(sign*.2,2);expect(moved.leftGripError).toBeLessThan(.002);expect(moved.rightGripError).toBeLessThan(.003);expect(moved.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008),JSON.stringify(moved)).toBe(true);}
  const returning=run({steer:0,speed:0},neutral,4);expect(returning.selected,'stays on the lever a moment').toBe('shift');expect(returning.reach).toBe(1);const rest=run({steer:0,speed:0},neutral);expect(rest.reach).toBe(0);expect(rest.selected).toBeNull();expect(rest.rightGripError,'the palm rests on the nearest lever, not on the wheel').toBeLessThan(.001);expect(new T.Vector3().fromArray(rest.rightHand).distanceTo(controls.leverGrip('lift'))).toBeLessThan(.001);expect(rest.levers).toEqual({lift:0,tilt:0,shift:0});operator.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(operator.root);expect(box.min.y).toBeGreaterThanOrEqual(.76);expect(box.max.y).toBeLessThan(2.27);expect(box.min.x).toBeGreaterThan(-.45);expect(box.max.x).toBeLessThan(.45);operator.setFirstPerson(true);expect(operator.snapshot()).toMatchObject({headVisible:false,bodyVisible:false,legsVisible:false});expect(operator.root.visible).toBe(true);operator.setFirstPerson(false);expect(operator.snapshot()).toMatchObject({headVisible:true,bodyVisible:true,legsVisible:true});operator.dispose();
 });
 it('the wheel, the hand on it and the face go the way the truck really turns, forward and in reverse, in both forklifts',async()=>{
  const lorry=readFileSync('public/assets/site-service-kit/models/truck-forklift.glb'),art=(await new GLTFLoader().parseAsync(lorry.buffer.slice(lorry.byteOffset,lorry.byteOffset+lorry.byteLength),'')).scene,truck=new (TruckForklift as unknown as {new(art:T.Object3D):TruckForklift})(art),{controls}=await rig(),mine=new F25SeatedOperator(controls),held=(truck as unknown as {held:F25CabControls}).held;
  // Anticlockwise from above is above 0: how far the knob, and the palm on it, have gone round the middle of the wheel since it stood straight.
  const round=(now:T.Vector3,was:T.Vector3,hub:T.Vector3)=>{const a=now.clone().sub(hub),b=was.clone().sub(hub);return Math.atan2(b.z*a.x-b.x*a.z,b.x*a.x+b.z*a.z);},hubs=[controls.wheel.position,(truck as unknown as {parts:Map<string,T.Object3D>}).parts.get('SteeringWheel')!.position.clone().sub(truck.driver.root.position)];
  for(const way of [1,-1])for(const steer of [-1,1]){const m=new ForkliftMotion(0,0,0),input={...neutral,throttle:way,steer};let rolled=0;
   const show=(i:ForkInput,n:number)=>{for(let k=0;k<n;k++){if(i.throttle)m.step(i,1/60,[],[],null);rolled+=m.pose.speed/60;controls.sync(m.pose,i,1/60);mine.sync(m.pose,1/60);truck.pose({x:0,y:0,z:0,heading:0,fork:.2,reach:0,steer:-m.pose.steer*m.chassis.maxSteer,rolled},1/60,0,undefined,i);}
    return [[controls.wheelKnob().at,new T.Vector3().fromArray(mine.snapshot().leftHand),mine.snapshot()],[held.wheelKnob!().at,new T.Vector3().fromArray(truck.driver.snapshot().leftHand),truck.driver.snapshot()]] as const;};
   m.pose.steer=0;const was=show(neutral,240),now=show(input,60),turned=m.pose.heading;expect(Math.abs(turned)).toBeGreaterThan(.05);
   // Going back the same lock swings the truck's nose the other way.
   for(const [k,name] of ['the F25','the lorry\'s own'].entries()){const what=name+' '+way+' '+steer,goes=Math.sign(turned)*way;
    expect(round(now[k][0],was[k][0],hubs[k])*goes,what+': the knob').toBeGreaterThan(.2);expect(round(now[k][1],was[k][1],hubs[k])*goes,what+': the hand').toBeGreaterThan(.2);
    if(way>0)expect((now[k][2].headYaw+now[k][2].backYaw-was[k][2].headYaw-was[k][2].backYaw)*goes,what+': the face').toBeGreaterThan(.05);}}
  mine.dispose();truck.driver.dispose();
 });
 it('the watch is on the left only and neither arm is inside out, on the wheel or on a knob',()=>{
  for(const side of [1,-1] as const){const arm=new DriverArm(side,0x34414b),g=arm.mesh.geometry,index=g.getIndex()!,count=Math.min(index.count,g.drawRange.count);expect(count).toBe(side===1?DRIVER_ARM.indices:DRIVER_ARM.cloth);expect(count/3).toBeLessThanOrEqual(6000);
   for(const knob of [0,1]){const v=(name:'position'|'normal',i:number)=>new T.Vector3().fromBufferAttribute(g.getAttribute(name),i).addScaledVector(new T.Vector3().fromBufferAttribute(g.morphAttributes[name]![0],i),knob);let same=0;
    for(let t=0;t<count;t+=3){const [a,b,c]=[0,1,2].map(k=>index.getX(t+k)),face=v('position',b).sub(v('position',a)).cross(v('position',c).sub(v('position',a)));if(face.dot(v('normal',a))>=0)same++;}expect(same/(count/3)).toBeGreaterThan(.95);}arm.dispose();}
 });
 it('the left hand is shut round the steering knob from lock to lock and the right one round its lever; no finger goes into either, nothing touches the wheel, and the wrists stay nearly straight',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls),p=new T.Vector3(),deg=T.MathUtils.radToDeg,seen:string[]=[],levers=['lift','tilt','shift'] as GameLever[];
  for(const back of [false,true])for(const [steer,key] of [[0],[-1],[-.5],[.5],[1],[0,'lift'],[0,'tilt'],[0,'shift'],[-1,'lift'],[1,'tilt']] as [number,GameLever?][])for(const sign of key?[-1,1]:[1]){
   for(let i=0;i<200;i++){controls.sync({steer},{...neutral,throttle:back?-1:0,...(key?{[key]:sign}:{})},1/60);operator.sync({steer,speed:back?-1:0},1/60);}operator.root.updateMatrixWorld(true);const s=operator.snapshot(),ball=controls.wheelKnob();
   expect(s.leftGripError,'palm on the knob').toBeLessThan(.001);expect(s.rightGripError).toBeLessThan(.001);
   for(const side of [1,-1] as const){const mesh=operator.root.getObjectByName('F25_operator_arm_'+(side===1?'left':'right')) as T.SkinnedMesh,bend=deg(s.wristBends[side===1?1:0]),on=key??'lift';let deep=9,touching=0,wheel=9,next=9;
    for(let i=0;i<DRIVER_ARM.vertices;i++){mesh.getVertexPosition(i,p);const q=p.clone().sub(controls.wheel.position);wheel=Math.min(wheel,Math.hypot(Math.hypot(q.x,q.z)-.1655,q.y-.022)-.0145);if(i>=DRIVER_ARM.hand)continue;
     const gapTo=(at:T.Vector3,up:T.Vector3,low:number)=>{const v=p.clone().sub(at),h=v.dot(up),out=Math.sqrt(Math.max(0,v.lengthSq()-h*h))-.0245;return Math.max(out,h-.024,low-h);};
     const gap=side===1?gapTo(ball.at,ball.up,-.026):gapTo(controls.leverGrip(on),controls.leverUp(on),-.044);deep=Math.min(deep,gap);if(gap<.004)touching++;
     if(side===-1)for(const k of levers)if(k!==on)next=Math.min(next,gapTo(controls.leverGrip(k),controls.leverUp(k),-.044));}
    const what=(back?'reversing ':'')+steer+' '+(key??'')+sign+(side===1?' left':' right');seen.push(what+': bend '+bend.toFixed(0)+' deepest '+(deep*1000).toFixed(1)+' mm, touching '+touching+', to the rim '+(wheel*1000).toFixed(1)+(side===-1?', to the next lever '+(next*1000).toFixed(1):''));
    expect(bend,what).toBeLessThan(35);expect(deep,what+' inside what is held').toBeGreaterThan(-.0025);expect(touching,what).toBeGreaterThan(side===1?20:40);expect(wheel,what+' in the rim').toBeGreaterThan(-.0025);if(side===-1)expect(next,what+' in the next lever').toBeGreaterThan(0);}}
  if(process.env.HANDS)writeFileSync(process.env.HANDS,seen.join('\n'));operator.dispose();
 });
 it('turns back and head over the shoulder to reverse, at a speed a person could, and round again to stop or go forward, with the left hand never off the knob',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls);let most=0,was=0;const step=(throttle:number,speed:number,steer=0)=>{controls.sync({steer},{...neutral,throttle},1/60);operator.sync({steer,speed},1/60);const s=operator.snapshot(),yaw=s.headYaw+s.backYaw;most=Math.max(most,Math.abs(yaw-was)*60);was=yaw;expect(s.leftGripError).toBeLessThan(.001);expect(Math.max(...s.shoulderSlip),'the arm stays in its shoulder').toBeLessThan(.045);return {...s,yaw};};
  for(let i=0;i<120;i++)step(1,2);let s=step(1,2);expect(Math.abs(s.yaw)).toBeLessThan(.2);most=0;was=s.yaw;
  // The turn starts with the press, the truck needs a moment to get going: the face is well round before it has rolled a hand's width.
  const m=new ForkliftMotion(0,0,0),seen:string[]=[];for(let i=0;i<18;i++){m.step({...neutral,throttle:-1},1/60,[],[],null);s=step(-1,m.pose.speed);if(i%3===2)seen.push(`${((i+1)/60).toFixed(2)} s: face ${T.MathUtils.radToDeg(s.yaw).toFixed(0)} deg, rolled ${(m.pose.z*100).toFixed(1)} cm`);if(m.pose.z<-.05)expect(s.yaw,seen.at(-1)).toBeLessThan(-1);}if(process.env.HANDS)writeFileSync(process.env.HANDS+'.look',seen.join('\n'));
  for(let i=0;i<60;i++)s=step(-1,-1.2,Math.sin(i/9));expect(s.lookingBack).toBe(true);expect(s.yaw,'well over the shoulder').toBeLessThan(-1.45);expect(s.backYaw,'the back turns too').toBeLessThan(-.3);
  for(let i=0;i<20;i++)s=step(0,0);expect(s.lookingBack,'looks a moment longer').toBe(true);for(let i=0;i<100;i++)s=step(0,0);expect(Math.abs(s.yaw),'faces front stood still').toBeLessThan(.1);
  for(let i=0;i<60;i++)step(-1,-1);for(let i=0;i<60;i++)s=step(1,1);expect(Math.abs(s.yaw),'faces front going forward').toBeLessThan(.2);expect(most,'radians a second the face turns').toBeLessThan(6);operator.dispose();
 });
 it('neither arm goes through the driver, the seat or the truck, steering, on a lever or reversing',async()=>{
  const {body,controls}=await rig(),operator=new F25SeatedOperator(controls),p=new T.Vector3(),ray=new T.Raycaster(),parts=new Set(Object.values(controls.joints).flatMap(g=>[g,...g.children]));body.updateMatrixWorld(true);
  const to=(q:T.Vector3,a:T.Vector3,b:T.Vector3)=>new T.Line3(a,b).closestPointToPoint(q,true,new T.Vector3()).distanceTo(q);
  const solid:T.Mesh[]=[];body.traverse(o=>{if(o instanceof T.Mesh&&!parts.has(o as never)&&!parts.has(o.parent as never))solid.push(o);});for(const m of solid)for(const q of [m.material].flat())q.side=T.DoubleSide;
  const chest=operator.root.getObjectByName('F25_operator_torso')!.children[0] as T.Mesh;(chest.material as T.Material).side=T.DoubleSide;
  for(const throttle of [0,-1])for(const [steer,key] of [[0],[-1],[1],[0,'lift'],[0,'tilt'],[0,'shift']] as [number,GameLever?][])for(const sign of key?[-1,1]:[1]){
   for(let i=0;i<200;i++){controls.sync({steer},{...neutral,throttle,...(key?{[key]:sign}:{})},1/60);operator.sync({steer,speed:throttle},1/60);}body.updateMatrixWorld(true);operator.root.updateMatrixWorld(true);
   for(const side of ['left','right']){const mesh=operator.root.getObjectByName('F25_operator_arm_'+side) as T.SkinnedMesh,arm=(operator as unknown as {arms:DriverArm[]}).arms.find(a=>a.mesh===mesh)!,what=`${side} ${steer} ${key??''}${sign} ${throttle}`,mid=arm.elbow.clone().lerp(arm.wrist,.5);
    for(let i=0;i<DRIVER_ARM.vertices;i+=9){mesh.getVertexPosition(i,p);if(i>=DRIVER_ARM.hand&&to(p,arm.elbow,arm.wrist)>=to(p,arm.elbow,arm.shoulder))continue;/* the upper arm belongs in the shoulder */const d=p.clone().sub(mid),far=d.length();ray.set(mid,d.normalize());ray.far=far;
     const hit=ray.intersectObjects([...solid,chest],false)[0];/* A sleeve may press on the vest, not sink in it. */if(hit)expect(far-hit.distance,what+' in '+(hit.object===chest?'the driver':hit.object.name)+' '+hit.point.toArray().map(x=>x.toFixed(2))).toBeLessThan(hit.object===chest?.015:.001);}}}
  operator.dispose();
 });
 it('from the seat every lever is within reach and no sleeve comes between the eyes and the hand',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls),eye=new T.Vector3(0,1.86,-.24),ray=new T.Raycaster();operator.setFirstPerson(true);
  for(const key of ['lift','tilt','shift'] as GameLever[])for(const sign of [-1,1]){for(let i=0;i<180;i++){controls.sync({steer:0},{...neutral,[key]:sign},1/60);operator.sync({steer:0,speed:0},1/60);}
   const q=operator.snapshot(),hand=new T.Vector3().fromArray(q.rightHand);expect(q.rightGripError).toBeLessThan(.003);expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008)).toBe(true);
   operator.root.updateMatrixWorld(true);const mesh=operator.root.getObjectByName('F25_operator_arm_right') as T.SkinnedMesh;mesh.computeBoundingSphere();mesh.computeBoundingBox();
   ray.set(eye,hand.clone().sub(eye).normalize());const seen=ray.intersectObject(mesh,false)[0];expect(seen,key).toBeTruthy();expect(seen.faceIndex!*3,key+sign+': skin is seen there, not cloth '+seen.point.toArray().map(x=>x.toFixed(2))+' hand '+hand.toArray().map(x=>x.toFixed(2))).toBeLessThan(DRIVER_ARM.skin);expect(seen.point.distanceTo(hand),key+' hand is what is seen').toBeLessThan(.17);}
  operator.dispose();
 });
 it('leans round a tall load with a hand still on the knob, no arm stretched, and the head clear of the cab posts',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls);const head=()=>{operator.root.updateMatrixWorld(true);return new T.Box3().setFromObject(operator.root.getObjectByName('F25_operator_head')!);};let most=0;
  for(const side of [1,-1])for(const steer of [-1,-.5,0,.5,1]){operator.leanTo(side);let was=head().getCenter(new T.Vector3());
   for(let i=0;i<150;i++){controls.sync({steer},neutral,1/60);operator.sync({steer,speed:1},1/60);const q=operator.snapshot(),now=head().getCenter(new T.Vector3());most=Math.max(most,now.distanceTo(was)*60);was=now;expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.012),side+' '+steer+' '+JSON.stringify(q.armLengths)).toBe(true);expect(q.leftGripError).toBeLessThan(.002);expect(q.rightGripError).toBeLessThan(.003);}
   const b=head();expect(b.getCenter(new T.Vector3()).x*side,'over to that side').toBeGreaterThan(.16);expect(Math.max(b.max.x,-b.min.x),'inside the posts').toBeLessThan(.56);expect(b.max.y).toBeLessThan(2.27);}
  expect(most,'metres a second the head moves').toBeLessThan(2.6);operator.leanTo(0);for(let i=0;i<240;i++)operator.sync({steer:0,speed:1},1/60);expect(Math.abs(head().getCenter(new T.Vector3()).x)).toBeLessThan(.01);operator.dispose();
 });
 it('empty seated cab can frame the steering knob, the nearest lever and the way ahead; loaded camera retains existing law',async()=>{const {controls}=await rig();const dummy=cameraRig(new F25SeatedOperator(controls));const p:ForkPose={x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0};
  for(const aspect of [390/844,844/390,1.6]){const view=ManualForklift.prototype.view.call(dummy as unknown as ManualForklift,'cab',p,{yaw:0,pitch:0,zoom:1},0,aspect<.75?1.24:1),c=new T.PerspectiveCamera(view.fov*(aspect<.75?1.22:1),aspect,.05,200);c.position.copy(view.eye);c.lookAt(view.target);c.updateMatrixWorld(true);for(const side of [-1,1] as const){const q=(side===1?controls.wheelKnob().at:controls.leverGrip('lift')).project(c);expect(Math.abs(q.x),`aspect ${aspect} side ${side}`).toBeLessThan(1);expect(Math.abs(q.y)).toBeLessThan(1);}const forward=new T.Vector3(0,1,8).project(c);expect(Math.abs(forward.x)).toBeLessThan(1);expect(Math.abs(forward.y)).toBeLessThan(1);}
 });
 it('loaded cab camera is identical to the established view despite the new operator',async()=>{
  const {controls}=await rig(),old=cameraRig(null),now=cameraRig(new F25SeatedOperator(controls));
  for(const aspect of [390/844,844/390,1.6])for(const fork of [.3,1.4]){const p:ForkPose={x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork,tilt:0,shift:0};const look={yaw:.13,pitch:.09,zoom:1},far=aspect<.75?1.24:1;
   const a=ManualForklift.prototype.view.call(old as unknown as ManualForklift,'cab',p,look,1,far),b=ManualForklift.prototype.view.call(now as unknown as ManualForklift,'cab',p,look,1,far);
   expect(a.eye.distanceTo(b.eye)).toBeLessThan(1e-8);expect(a.target.distanceTo(b.target)).toBeLessThan(1e-8);expect(a.fov).toBe(b.fov);
  }
 });
 it('parked or transported lift never shows a seated person, even when switching cameras; mounted cameras preserve ramp pose',async()=>{
  const {controls}=await rig(),actor=new F25SeatedOperator(controls),p:ForkPose={x:2,z:3,heading:.6,speed:0,steer:0,roll:0,fork:.25,tilt:0,shift:0},look={yaw:0,pitch:0,zoom:1};
  const level=cameraRig(actor),ramp=cameraRig(actor,{y:.7,pitch:.08,roll:-.05});
  level.seat(false);for(const view of ['chase','cab','forks','top'] as const){level.view(view,p,look);expect(actor.root.visible).toBe(false);expect(level.operatorVisible).toBe(false);}
  level.seat(true);level.view('cab',p,look);expect(actor.root.visible).toBe(true);expect(level.operatorVisible).toBe(false);expect(actor.snapshot().bodyVisible).toBe(false);level.setOperatorVisible(true);expect(actor.root.visible).toBe(true);expect(level.operatorVisible).toBe(true);
  const a=level.view('chase',p,look),b=ramp.view('chase',p,look);expect(b.eye.y-a.eye.y).toBeCloseTo(.7,6);expect(b.target.y-a.target.y).toBeCloseTo(.7,6);
  const c=level.view('cab',p,look),d=ramp.view('cab',p,look);expect(d.eye.distanceTo(c.eye)).toBeGreaterThan(.4);expect(d.target.distanceTo(c.target)).toBeGreaterThan(.4);actor.dispose();
 });
 it('keeps the wrists nearly straight on the tipped wheel of the lorry\'s own forklift too',async()=>{
  const b=readFileSync('public/assets/site-service-kit/models/truck-forklift.glb'),gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  const truck=new (TruckForklift as unknown as {new(art:T.Object3D):TruckForklift})(gltf.scene);
  for(const seated of [true,false])for(const steer of [0,-.9,.9]){truck.driver.setFirstPerson(seated);for(let i=0;i<60;i++)truck.pose({x:0,y:0,z:0,heading:0,fork:.2,reach:0,steer,rolled:0},1/60,0);
   const s=truck.driver.snapshot();if(process.env.HANDS)console.log('truck',steer,s.wristBends.map(b=>Math.round(T.MathUtils.radToDeg(b))));for(const bend of s.wristBends)expect(T.MathUtils.radToDeg(bend),'truck '+steer).toBeLessThan(35);}
 });
});
