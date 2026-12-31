import * as T from 'three';
import {expect,it} from 'vitest';
import {NyeScene} from '../src/nye/nye-scene';
import {POD_COUNT,initialNye,NYE_VARIANTS} from '../src/nye/nye-state';
import {wheelieHand} from '../src/nye/wheelie-hand';
import {POD,SILL,freshStart} from '../src/nye/wheelie-plan';
import {WheelieShift} from '../src/nye/wheelie-shift';
import {Veil,covered,THIN} from '../src/nye/wheelie-veil';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/30;
/** The job's own camera over a shift, with nothing drawn. */
function eyes(shift:WheelieShift,w:number,h:number){
 const c=Object.create(NyeScene.prototype);Object.assign(c,{shift,host:{clientWidth:w,clientHeight:h},camera:new T.PerspectiveCamera(55,w/h,.1,170),moon:new T.DirectionalLight(),eyeAt:V(0,6,-20),lookAt:V(0,1,0),framed:false,look:0,time:0,showAt:-1,knot:V(),facing:V(),floor:0,leaving:false,leftAt:-99,leftPod:0,passed:-1,door:0,doorAt:0,room:9,roomAt:0,overview:false,reduced:false});
 return {at:c.camera.position as T.Vector3,step(dt:number){c.time+=dt;c.view(dt);}};
}
it('somebody right in front hides the player, somebody beside or behind them does not',()=>{
 const eye={x:0,y:2,z:-4},me={x:0,y:0,z:0};expect(covered(eye,me,{x:0,y:0,z:-1})).toBeGreaterThan(.8);expect(covered(eye,me,{x:1,y:0,z:-1})).toBe(0);expect(covered(eye,me,{x:0,y:0,z:1})).toBe(0);
});
it('nobody hides more than a quarter of the player for longer than 0.3 seconds, on any shift, either way up, steady or slow',()=>{
 for(const {id} of NYE_VARIANTS)for(const slow of [0,2]){
  const s=new WheelieShift(freshStart(initialNye(id))),views=([[390,844],[844,390]] as const).map(([w,h])=>({name:w+'x'+h,eye:eyes(s,w,h),veil:new Veil(),run:0,worst:0,at:0,bare:0}));let tick=0,wait=0,live=0;s.onEvent=e=>{if(e==='yours'||e==='grab')wait=slow;};
  while(s.time<800&&s.state.phase!=='complete'){
   wait-=DT;s.hand=wait>0?{throttle:0,steer:0,spray:false}:wheelieHand(s.you,tick++);s.step(DT);if(s.state.phase==='show'){if(s.time-live>10)s.endShow();continue;}live=s.time;
   for(const v of views){v.eye.step(DT);v.veil.update(DT,v.eye.at,s.me,s.all);let share=0,without=0;for(const a of s.all){if(a===s.me||!a.root.visible)continue;const n=covered(v.eye.at,s.me.root.position,a.root.position);without+=n;if(v.veil.at(a)>.45)share+=n;}
    if(without>.25)v.bare+=DT;v.run=share>.25?v.run+DT:0;if(v.run>v.worst){v.worst=v.run;v.at=s.time;}}}
  expect(s.state.phase,id).toBe('complete');for(const v of views){const said=id+(slow?' slow ':' steady ')+v.name+' at '+v.at.toFixed(1);expect(v.worst,said).toBeLessThanOrEqual(.3);/* It is doing something: without it they are hidden for a good while. */expect(v.bare,said).toBeGreaterThan(5);}s.dispose();}
 expect(THIN).toBeLessThan(.2);
},240000);
it('keeps every light, lorry and person on the wheel\'s side of the river, with 32 pods',()=>{
 expect(POD_COUNT).toBe(32);
 const s=new WheelieShift(freshStart(initialNye('classic'))),river=SILL+POD.long;let steps=0;
 while(s.state.phase!=='show'&&steps<40*700){s.hand=wheelieHand(s.you,steps++);s.step(1/40);if(steps%20)continue;
  for(const o of [...s.kit,...s.all.map(a=>a.root)])expect(o.position.z).toBeLessThan(river);}
 expect(s.state.phase).toBe('show');
});
