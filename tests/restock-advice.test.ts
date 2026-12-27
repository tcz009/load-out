import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {WARN_SECONDS,RestockHints,restockRearView} from '../src/site-service/restock-advice';
import {ForkliftMotion,POP_CARGO,type StillagePose,type Support} from '../src/plant/forklift-motion';
const LINE='Line up with the pallet openings, then raise the forks.',BLOCKED='Something is in the way. Stop and check the camera.',HOME='Forks home. Raise the pallet.';
/** The real machine at the real tail lift, with the scene's own bookkeeping. */
function shift(){
 const f=new ForkliftMotion(0,4,Math.PI,POP_CARGO),s:Support={id:'tail lift',x:0,z:-.905,hx:1.16,hz:.64,y:.139,label:'tail lift'},deck=[{...s,y0:.001,y1:s.y}],pallet:StillagePose={x:0,z:-.905,y:s.y,yaw:Math.PI};
 let time=0;const hints=new RestockHints();
 const drive=(input:{throttle?:number;lift?:number},until:()=>boolean,max=1200)=>{for(let i=0;i<max&&!until();i++){f.bump=null;const r=f.step({throttle:0,steer:0,lift:0,...input},1/60,deck,[s],pallet);time+=1/60;hints.step(time,f.bump!==null,r.issue,f.entry(pallet));}};
 const advice=()=>hints.text(time,LINE,f.entry(pallet),false);
 return {f,pallet,drive,advice,wait:(n:number)=>drive({},()=>false,Math.round(n*60))};
}
describe('Fizzy Pop Run advice is true when it shows',()=>{
 it('says the forks are home only while they are home',()=>{
  const {f,pallet,drive,advice,wait}=shift();expect(advice()).toBe(LINE);
  drive({lift:1},()=>f.pose.fork>.234);drive({throttle:1},()=>f.entry(pallet).engaged);wait(.6);
  expect(f.entry(pallet).engaged).toBe(true);expect(advice()).toBe(HOME);
  drive({throttle:-1},()=>f.entry(pallet).inserted<-.4);wait(.5);expect(f.carrying).toBe(false);expect(advice()).toBe(LINE);
 });
 it('names the height when the forks are stopped above the openings, then lets go of it',()=>{
  const {f,pallet,drive,advice,wait}=shift();drive({lift:1},()=>f.pose.fork>.55);drive({throttle:1},()=>f.bump!==null);wait(1);
  expect(f.entry(pallet).engaged).toBe(false);expect(advice()).toBe('Forks are too high for the openings. Lower them a touch.');
  drive({throttle:-1},()=>f.entry(pallet).inserted<-1);wait(WARN_SECONDS);expect(advice()).toBe(LINE);
 });
 it('drops a blocked warning soon after the machine is clear',()=>{
  const h=new RestockHints();h.step(1,true,undefined,null);expect(h.text(1.1,LINE,null,false)).toBe(BLOCKED);expect(h.text(1+WARN_SECONDS+.01,LINE,null,false)).toBe(LINE);
  h.step(9,true,undefined,null);h.clear();expect(h.text(9,LINE,null,false)).toBe(LINE);
 });
 it('puts a refused lever first, and says too low as well as too high',()=>{
  const h=new RestockHints(),low={inserted:0,level:-.1,across:0,yaw:0,engaged:false};
  expect(h.text(1,LINE,low,false)).toBe('Forks are too low for the openings. Raise them a touch.');
  h.step(1,false,'Level the forks before lifting.',low);expect(h.text(1,LINE,low,false)).toBe('Level the forks before lifting.');
  expect(h.text(9,LINE,{...low,level:0,inserted:1,engaged:true},true)).toContain('Not checked in.');
 });
});
describe('Fizzy Pop Run REAR view',()=>{
 const part={load:[1.66,2.68,.61,.1,1.46],machine:[-1.4,1.6,.6,0,2.1]} as const;
 for(const [name,aspect] of [['upright phone',390/844],['desktop',1280/720]] as const)it('keeps the load, the machine and the way back in the picture on '+name,()=>{
  for(const heading of [Math.PI,.4]){
   const v=restockRearView({x:0,z:0,heading},aspect),c=new T.PerspectiveCamera(v.fov,aspect,.08,120),f=new T.Vector3(Math.sin(heading),0,Math.cos(heading)),side=new T.Vector3(f.z,0,-f.x);
   c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld();const see=(a:number,l:number,y:number)=>new T.Vector3(0,y,0).addScaledVector(f,a).addScaledVector(side,l).project(c);
   for(const [a,b,h,y0,y1] of Object.values(part))for(const z of [a,b])for(const l of [-h,h])for(const y of [y0,y1]){const q=see(z,l,y);expect(Math.abs(q.x)).toBeLessThan(.95);if(aspect<1){/* Clear of the text above and the levers below. */expect(q.y).toBeLessThan(.56);expect(q.y).toBeGreaterThan(-.6);}}
   expect(Math.abs(see(-5,0,0).x)).toBeLessThan(.95);
  }
 });
});
