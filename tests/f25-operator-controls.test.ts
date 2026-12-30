import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {articulateF25Controls,visualLever,type GameLever} from '../src/plant/f25-cab-controls';
import {F25SeatedOperator} from '../src/plant/f25-seated-operator';
import {DriverArm} from '../src/plant/driver-arm';
import {DRIVER_ARM} from '../src/plant/driver-arm-data';
import {handFrame} from '../src/render/jim-arm';
import {ManualForklift} from '../src/plant/manual-forklift';
import type {ForkInput,ForkPose,Lie} from '../src/plant/forklift-motion';
const source='public/assets/models/forklifts/counterbalance.glb';
const neutral:ForkInput={throttle:0,steer:0,lift:0};
const flat:Lie={y:0,pitch:0,roll:0};
// Exercise real prototype methods with only the rendering dependencies stubbed.
const cameraRig=(seatedActor:F25SeatedOperator|null,lie=flat)=>Object.assign(Object.create(ManualForklift.prototype),{seated:true,seatedActor,lie,operator:seatedActor?null:{actors:[{root:{visible:true}}]}}) as ManualForklift;
async function rig(){const b=readFileSync(source);const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const body=gltf.scene.getObjectByName('F25')!;const count=()=>body.children.filter((n):n is T.Mesh=>n instanceof T.Mesh).reduce((sum,n)=>sum+(n.geometry.getIndex()?.count??0)/3,0);const before=count(),controls=articulateF25Controls(body)!;expect(controls).toBeTruthy();return {body,controls,before,after:count()};}
describe('F25 existing model game-only hand controls',()=>{
 it('moves only the measured native control triangles; the solid wheel disc makes way for one open rim under both hands, no lever or body triangle is lost',async()=>{const {body,controls,before,after}=await rig();expect(controls.movedTriangles).toBe(228);expect(before-after).toBe(228);let moved=0;body.traverse(n=>{if(n instanceof T.Mesh&&n.name.startsWith('F25_native_'))moved+=(n.geometry.getIndex()?.count??0)/3;});expect(moved,'the three levers').toBe(168);const rims=controls.wheel.children.filter(n=>n.name==='F25_wheel_rim') as T.Mesh[];expect(rims).toHaveLength(1);const at=rims[0].geometry.getAttribute('position');for(let i=0;i<at.count;i++)expect(Math.hypot(at.getX(i),at.getZ(i)),'open in the middle').toBeGreaterThan(.14);for(const side of [1,-1] as const){const g=controls.wheelGrip(side).sub(controls.wheel.position);expect(Math.abs(Math.hypot(g.x,g.z)-.1655)+Math.abs(g.y-rims[0].position.y),'hand on the rim').toBeLessThan(.002);}expect(body.getObjectByName('F25_game_wheel')).toBe(controls.wheel);expect(controls.wheel.position.toArray()).toEqual([0,1.45,.27]);});
 it('preserves all input semantics even with multiple native game keys active',()=>{const i={...neutral,lift:1,tilt:-1,shift:1};expect(visualLever(i)).toBe('lift');expect(i).toEqual({...neutral,lift:1,tilt:-1,shift:1});expect(visualLever(neutral)).toBeNull();});
 it('hands follow wheel angle and each actual lever, then naturally return; fixed articulated arms and seated legs remain in cab',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls);const run=(p:Pick<ForkPose,'steer'|'speed'>,input:ForkInput,n=180)=>{for(let i=0;i<n;i++){controls.sync(p,input,1/60);operator.sync(p,1/60);const q=operator.snapshot();expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008),JSON.stringify(q)).toBe(true);}return operator.snapshot();};
  const left=run({steer:-.9,speed:1},neutral),right=run({steer:.9,speed:1},neutral);expect(left.wheel).toBeCloseTo(-.648);expect(right.wheel).toBeCloseTo(.648);expect(left.leftHand).not.toEqual(right.leftHand);expect(left.headYaw).not.toEqual(right.headYaw);
  for(const key of ['lift','tilt','shift'] as GameLever[])for(const sign of [-1,1]){const moved=run({steer:.3,speed:.4},{...neutral,[key]:sign});expect(moved.selected).toBe(key);expect(moved.active).toBe(key);expect(moved.levers[key]).toBeCloseTo(sign*.2,2);expect(moved.leftGripError).toBeLessThan(.002);expect(moved.rightGripError).toBeLessThan(.003);expect(moved.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008),JSON.stringify(moved)).toBe(true);}
  const returning=run({steer:0,speed:0},neutral,4);expect(returning.reach).toBeGreaterThan(0);expect(returning.reach).toBeLessThan(1);const rest=run({steer:0,speed:0},neutral);expect(rest.reach).toBe(0);expect(rest.selected).toBeNull();expect(rest.rightGripError).toBeLessThan(.001);expect(rest.levers).toEqual({lift:0,tilt:0,shift:0});operator.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(operator.root);expect(box.min.y).toBeGreaterThanOrEqual(.76);expect(box.max.y).toBeLessThan(2.27);expect(box.min.x).toBeGreaterThan(-.45);expect(box.max.x).toBeLessThan(.45);operator.setFirstPerson(true);expect(operator.snapshot()).toMatchObject({headVisible:false,bodyVisible:false,legsVisible:false});expect(operator.root.visible).toBe(true);operator.setFirstPerson(false);expect(operator.snapshot()).toMatchObject({headVisible:true,bodyVisible:true,legsVisible:true});operator.dispose();
 });
 it('each fist closes on what it holds, the watch is on the left only and neither arm is inside out',()=>{
  for(const side of [1,-1] as const){const arm=new DriverArm(side,0x34414b),g=arm.mesh.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),index=g.getIndex()!,count=Math.min(index.count,g.drawRange.count),v=(i:number)=>new T.Vector3().fromBufferAttribute(p,i);let same=0;
   for(let t=0;t<count;t+=3){const [a,b,c]=[0,1,2].map(k=>index.getX(t+k)),face=v(b).sub(v(a)).cross(v(c).sub(v(a)));if(face.dot(new T.Vector3().fromBufferAttribute(n,a))>=0)same++;}expect(same/(count/3)).toBeGreaterThan(.95);expect(count).toBe((side===1?DRIVER_ARM.indices:DRIVER_ARM.sleeve)*4);
   const grip=new T.Vector3(side*.15,1.47,.2);arm.pose(new T.Vector3(side*.19,1.6,-.15),grip,handFrame(new T.Vector3(0,0,1),new T.Vector3(-.6*side,-.8,0)),new T.Vector3(side*.45,-1,-.16));arm.mesh.updateMatrixWorld(true);let near=9;const q=new T.Vector3();for(let i=0;i<p.count;i++)near=Math.min(near,arm.mesh.applyBoneTransform(i,q.fromBufferAttribute(p,i)).distanceTo(grip));expect(near,'skin round the grip, not through it').toBeLessThan(.03);expect(near).toBeGreaterThan(.002);arm.dispose();}
 });
 it('from the seat every lever is within reach and no sleeve comes between the eyes and the hand',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls),eye=new T.Vector3(0,1.86,-.24),ray=new T.Raycaster();operator.setFirstPerson(true);
  for(const key of ['lift','tilt','shift'] as GameLever[])for(const sign of [-1,1]){for(let i=0;i<180;i++){controls.sync({steer:0},{...neutral,[key]:sign},1/60);operator.sync({steer:0,speed:0},1/60);}
   const q=operator.snapshot(),hand=new T.Vector3().fromArray(q.rightHand);expect(q.rightGripError).toBeLessThan(.003);expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.008)).toBe(true);
   operator.root.updateMatrixWorld(true);const mesh=operator.root.getObjectByName('F25_operator_arm_right') as T.SkinnedMesh;mesh.computeBoundingSphere();mesh.computeBoundingBox();
   ray.set(eye,hand.clone().sub(eye).normalize());const seen=ray.intersectObject(mesh,false)[0];expect(seen,key).toBeTruthy();expect(seen.faceIndex!*3,key+': skin is seen there, not cloth').toBeLessThan(DRIVER_ARM.skin*4);expect(seen.point.distanceTo(hand),key+' hand is what is seen').toBeLessThan(.17);}
  operator.dispose();
 });
 it('leans round a tall load with both hands still on the wheel, no arm stretched, and the head clear of the cab posts',async()=>{
  const {controls}=await rig(),operator=new F25SeatedOperator(controls);const head=()=>{operator.root.updateMatrixWorld(true);return new T.Box3().setFromObject(operator.root.getObjectByName('F25_operator_head')!);};let most=0;
  for(const side of [1,-1])for(const steer of [-1,-.5,0,.5,1]){operator.leanTo(side);let was=head().getCenter(new T.Vector3());
   for(let i=0;i<150;i++){controls.sync({steer},neutral,1/60);operator.sync({steer,speed:1},1/60);const q=operator.snapshot(),now=head().getCenter(new T.Vector3());most=Math.max(most,now.distanceTo(was)*60);was=now;expect(q.armLengths.every(([a,b])=>Math.abs(a-.29)<.008&&Math.abs(b-.215)<.012),side+' '+steer+' '+JSON.stringify(q.armLengths)).toBe(true);expect(q.leftGripError).toBeLessThan(.002);expect(q.rightGripError).toBeLessThan(.003);}
   const b=head();expect(b.getCenter(new T.Vector3()).x*side,'over to that side').toBeGreaterThan(.16);expect(Math.max(b.max.x,-b.min.x),'inside the posts').toBeLessThan(.56);expect(b.max.y).toBeLessThan(2.27);}
  expect(most,'metres a second the head moves').toBeLessThan(2.6);operator.leanTo(0);for(let i=0;i<240;i++)operator.sync({steer:0,speed:1},1/60);expect(Math.abs(head().getCenter(new T.Vector3()).x)).toBeLessThan(.01);operator.dispose();
 });
 it('empty seated cab can frame wheel grips and ahead; loaded camera retains existing law',async()=>{const {controls}=await rig();const dummy=cameraRig(new F25SeatedOperator(controls));const p:ForkPose={x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0};
  for(const aspect of [390/844,844/390,1.6]){const view=ManualForklift.prototype.view.call(dummy as unknown as ManualForklift,'cab',p,{yaw:0,pitch:0,zoom:1},0,aspect<.75?1.24:1),c=new T.PerspectiveCamera(view.fov*(aspect<.75?1.22:1),aspect,.05,200);c.position.copy(view.eye);c.lookAt(view.target);c.updateMatrixWorld(true);for(const side of [-1,1] as const){const q=controls.wheelGrip(side).project(c);expect(Math.abs(q.x),`aspect ${aspect} side ${side}`).toBeLessThan(1);expect(Math.abs(q.y)).toBeLessThan(1);}const forward=new T.Vector3(0,1,8).project(c);expect(Math.abs(forward.x)).toBeLessThan(1);expect(Math.abs(forward.y)).toBeLessThan(1);}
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
});
