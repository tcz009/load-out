import {expect,it} from 'vitest';
import * as T from 'three';
import {RestockHints} from '../src/site-service/restock-advice';
import {RestockShift} from '../src/site-service/restock-shift';
import {ManualForklift} from '../src/plant/manual-forklift';
import {ForkliftMotion,F25,POP_CARGO} from '../src/plant/forklift-motion';

// Use the real update, input, camera and collision code without mounting WebGL or playing audio.
function delivery(z=1.24,height=.236){
 const motion=new ForkliftMotion(0,z,Math.PI,POP_CARGO);motion.pose.fork=height;
 const camera=new T.PerspectiveCamera(48,390/844,.08,120);
 const fork=Object.assign(Object.create(ManualForklift.prototype),{sync(){},sound(){},seated:true,seatedActor:{root:{},setFirstPerson(){}}});
 const shift=Object.assign(Object.create(RestockShift.prototype),{
  motion,camera,fork,hints:new RestockHints(),time:2,carryView:0,view:'chase',liftY:.139,solids:[],pallets:[],stageIndex:0,
  cargo:{x:0,z:-.905,y:.139,yaw:Math.PI},room:{stores:{truck:{}},pallets:{},jobs:{one:{picked:true}}},job:'one',
  keys:new Set<string>(),held:new Map<number,string>(),thumb:{id:-1,steer:0,throttle:0},
  renderer:{render(){}},audio:{playYard(){}},publish(){}
 });
 shift.phaseTo('pickup','Line up');
 const tick=(frames=1)=>{for(let i=0;i<frames;i++)shift.update(1/60)};
 return {shift,motion,tick,camera};
}
it('clears a real obstruction when reversing away',()=>{
 const {shift,tick}=delivery(4);shift.solids.push({id:'wall',x:0,z:1,hx:2,hz:.2,y1:3});
 const hint=()=>shift.hints.text(shift.time,shift.note,shift.waitingEntry,false);
 shift.keys.add('w');tick(60);expect(hint()).toContain('in the way');
 shift.keys.clear();shift.keys.add('s');tick(12);expect(hint()).not.toContain('in the way');
});
for(const control of ['keyboard','touch'])it('keeps '+control+' lift through pickup until release',()=>{
 const {shift,tick,motion}=delivery();
 if(control==='keyboard')shift.keys.add('r');else shift.held.set(7,'up');
 tick(45);expect(motion.carrying).toBe(true);expect(motion.pose.fork).toBeGreaterThan(.40);
 shift.keys.delete('r');shift.held.delete(7);const h=motion.pose.fork;tick(10);expect(motion.pose.fork).toBe(h);
 shift.keys.add('r');shift.phaseTo('clear');expect(shift.readInput().lift).toBe(0);
});
for(const loaded of [false,true])it.each([
 {key:'z',button:'shift-left',sign:1},
 {key:'c',button:'shift-right',sign:-1},
])((loaded?'loaded':'empty')+' F25 moves $button relative to the driver',({key,button,sign})=>{
 for(const touch of [false,true]){
  const {shift,motion,tick}=delivery(loaded?1.24:4);
  if(loaded){shift.keys.add('r');tick(45);shift.keys.clear();}
  expect(motion.carrying).toBe(loaded);
  const startX=shift.cargo.x;
  if(touch)shift.held.set(7,button);else shift.keys.add(key);
  tick(10);
  // This fixture faces -Z, so driver-left (+shift) moves a held pallet toward -X.
  expect.soft(motion.pose.shift*sign,touch?button:key).toBeGreaterThan(0);
  expect(shift.cargo.x-startX).toBeCloseTo(loaded?-motion.pose.shift:0,6);
  shift.keys.clear();shift.held.clear();
  const held=motion.pose.shift;tick(10);
  expect(motion.pose.shift).toBe(held);
 }
});
for(const view of ['cab','forks'])it('frames '+view+' working points between portrait overlays',()=>{
 for(const z of [3,1.75,1.24]){
  const {shift,camera,tick}=delivery(z);shift.view=view;tick();camera.updateMatrixWorld();
  const inside=(side:number,ahead:number,y:number)=>{
   const q=new T.Vector3(-side,y,z-ahead).project(camera);
   expect(Math.abs(q.x),JSON.stringify({view,z,side,ahead,q})).toBeLessThan(.97);
   expect(q.y).toBeGreaterThan(-.61);expect(q.y).toBeLessThan(.53);expect(Math.abs(q.z)).toBeLessThan(1);
  };
  for(const side of [-POP_CARGO.tineAt,POP_CARGO.tineAt])for(const ahead of [F25.face,F25.tip])inside(side,ahead,.236);
  if(view==='cab'){
   // F25 wheel centre and rubber envelope from f25-cab-controls.
   const wheel=new T.Box3(new T.Vector3(-.19,1.425,z-.46),new T.Vector3(.19,1.475,z-.08));
   for(const side of [-POP_CARGO.tineAt,POP_CARGO.tineAt]){
    const direction=new T.Vector3(-side,.236,z-F25.face).sub(camera.position).normalize();
    expect(new T.Ray(camera.position,direction).intersectsBox(wheel)).toBe(false);
   }
  }
 }
});
