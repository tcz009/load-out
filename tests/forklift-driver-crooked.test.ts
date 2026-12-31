import {describe,expect,it} from 'vitest';
import {type AssistStep} from '../src/plant/forklift-motion';
import {PED_CARGO,StationDrive,approachFor,bayFor} from '../src/stadium-exterior/station-drive';
import {exteriorStep,initialExterior} from '../src/stadium-exterior/exterior-plan';
import {LET_GO,type Held} from './e2e/forklift-driver';
import * as moves from './e2e/station-moves';
import {SLOW,type Machine,drive,leg,seen,small} from './forklift-driver-model';
// The hand driving checks are in three files only so that they run side by side.
/* How slow a picture the driver can cope with, from the crooked start of the Pit Team browser test with keys that come up
 * to two pictures late, 200 starts each. Before the channels were mended (see forklift-channel-free.test.ts) and the driver
 * learnt to pull away forwards too: 0 stuck at 10 pictures a second, 11 at 5, 71 at 3.3. Since then: 0, 0 and 29.
 * So under about 4 pictures a second it is not reliable: there a red browser test may be the driver. Its message says so,
 * and it still fails. */
describe('hand driving on a slow picture',()=>{
 it('Pit Team keys from a crooked start in front of the dolly, at any pace',async()=>{
  for(const span of [1/60,.034,.07,.135,.2,.29])for(const late of [0,1])for(const at of [[-8.72,5.069,1.493],[-8.601,4.965,1.998],[-12.5,4.7,1.5]] as const){const r=await leg('collect',true,span,late,at);expect(r.ok,[span,late,at,r.why].join(' ')).toBe(true);}
 },120000);
 for(const [name,frame,late] of SLOW)it('stadium station deliveries on '+name,()=>{
  let s=initialExterior(),st=new StationDrive(s);const m=st.forklift,view=()=>({fork:m.pose,cargo:st.cargo,bay:bayFor(st.activeTag),approach:approachFor(st.activeTag)});
  const w:Machine={clock:0,look:()=>seen(m,st.cargo,w.clock),frame:(h,t)=>{small(t,dt=>{const a=st.step(s,true,h,dt);if(a)s=exteriorStep(s,a).state;});w.clock+=t;}};
  const by=(plan:(v:moves.StationView)=>AssistStep[],keys:boolean,done:()=>boolean)=>expect(drive(w,()=>plan(view()),keys,frame,late,done,120,d=>!!d&&moves.missed(view(),d.step),PED_CARGO),plan.name+' '+JSON.stringify([m.pose,st.cargo,st.issue])).toBe(true),until=(h:Partial<Held>,done:()=>boolean)=>{const end=w.clock+120;while(!done()&&w.clock<end)w.frame({...LET_GO,...h},frame);expect(done(),JSON.stringify([s.transport,st.vehicle(s),st.canDrive(s,true),st.truck,st.localGap,st.board,st.closing,st.issue,w.clock,end])).toBe(true);},still=()=>moves.stopped(view());
  for(let n=0;n<2;n++){
   s=exteriorStep(s,{type:'spot'}).state;until({},()=>st.board>=.999);
   by(moves.collect,true,()=>m.carrying);by(moves.alongYard,true,()=>m.pose.fork>.46&&st.cargo.z>-10.6&&still());by(moves.ontoVan,true,()=>st.loaded);by(moves.clearOfVan,true,()=>!!st.closing||s.transport==='flatbed');
   until({},()=>s.transport==='flatbed');until({throttle:1},()=>s.transport!=='flatbed');if(s.transport==='crossing')s=exteriorStep(s,{type:'hold'}).state;until({throttle:1},()=>st.vehicle(s)==='arena');s=exteriorStep(s,{type:'spot'}).state;until({},()=>st.board>=.999);
   by(moves.collect,true,()=>m.carrying);by(moves.offVan,true,()=>m.pose.fork<.46&&st.cargo.z<4.62&&still());const bay=view().bay,approach=view().approach;by(moves.toStripe,true,()=>st.cargo.z<=approach.z+.05&&still());by(moves.intoBay,false,()=>st.cargo.z<bay.z+.2&&still());
   expect(Math.abs(st.cargo.x-bay.x)).toBeLessThan(.65);expect(Math.abs(st.cargo.z-bay.z)).toBeLessThan(.8);
   until({lift:-1},()=>!m.carrying&&st.cargo.y===0);by(moves.outOfBay,true,()=>!!st.closing||st.done);until({},()=>st.done);
   if(!n){expect(st.startReturn(s)).toBe(true);until({throttle:-1},()=>!st.returning);}
  }
 },60000);
});
