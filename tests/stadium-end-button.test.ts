import {expect,it} from 'vitest';
import {EndAssist} from '../src/stadium/end-assist';
import {EndJob,SHAPE,freshSave} from '../src/stadium/end-job';
import {boxes,standing} from '../src/plant/traffic';
import {overlaps} from '../src/plant/forklift-motion';
const DT=1/40;
/** The player leaves their machine askew in the lane, just where one of ours is trying to get by with a load. "Next move" and "Whole job" have to
 * get the shift going again from there, always. One of ours used to shunt to and fro for good, and the button waited for it for good. */
it.each([[304,8.01,-7.4,.4,30],[341,4.9,-6.4,-2.9,0]] as const)('lets the crew button get the shift going again from anywhere in the lane: %d s, %d, %d, %d',(at,x,z,heading,sat)=>{
 const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist(),ours=()=>j.machines.some(m=>m.firm==='ours'&&(m.job==='out'||m.job==='run'));
 while(j.s.phase==='work'&&(j.s.time<at||!j.s.aboard||j.motion.carrying||!ours()||j.motion.pose.fork>.3)&&j.s.time<at+90){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
 expect([j.s.phase,j.s.aboard,j.motion.carrying,ours()]).toEqual(['work',true,false,true]);
 Object.assign(j.motion.pose,{x,z,heading,speed:0,steer:0,fork:.12});const own=boxes(standing(j.motion.pose,false),SHAPE,.02);expect(j.nearby().filter(o=>(o.y0??0)<2.2&&own.some(b=>overlaps(b,{...o,yaw:o.yaw??0})))).toEqual([]);
 a.drop(j);for(let t=0;t<sat;t+=DT)j.step(DT,{});
 const b=new EndAssist(),from=j.s.time,told=()=>[j.left,j.out,j.s.mine,j.s.aboard,...j.s.stillages.map(l=>l.at+l.pieces.length+l.sorted)].join();let was=told(),since=from,worst=0,touched=-1;
 while(j.s.phase==='work'&&j.s.time<from+400&&worst<90){const o=b.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];if(told()!==was){was=told();since=j.s.time;if(touched<0)touched=j.bumpLog.length;}worst=Math.max(worst,j.s.time-since);}
 expect(j.s.phase,'nothing moved on for '+worst.toFixed(0)+' s').toBe('result');/* and once it is going again nothing touches anything */expect(j.bumpLog.slice(touched)).toEqual([]);
},60000);
/** Both seen for real, with the machines stood just like this: the player loaded and hard up against the load of one of ours, and the player sat at the lorry end
 * while one of ours with a load waited in the lane to go in there. */
it.each([['hard up against another load',true,[-1.61,-9.27,3.138],[-3.56,-7.75,-2.42]],['at the lorry end, with ours waiting to go in',false,[30.777,-7.18,-1.377],[7.22,-7.89,1.89]]] as const)('lets the crew button get the shift going again: %s',(_,loaded,cab,crew)=>{
 let met=0;for(const at of [150,200,250,300,350]){const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist(),m=j.machines[0],there=()=>j.s.aboard&&j.motion.carrying===loaded&&(!loaded||!!j.held?.sorted)&&m.job==='out'&&m.motion.carrying&&j.motion.pose.fork<.6&&m.motion.pose.fork<.6;
  while(j.s.phase==='work'&&(j.s.time<at||!there())&&j.s.time<at+120){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}if(j.s.phase!=='work'||!there())continue;
  const put=(q:typeof j.motion,[x,z,heading]:readonly [number,number,number])=>Object.assign(q.pose,{x,z,heading,speed:0,steer:0});put(j.motion,cab);put(m.motion,crew);const own=j.footprint();if(j.nearby().some(o=>(o.y0??0)<2.2&&own.some(b=>overlaps(b,{...o,yaw:o.yaw??0}))))continue;met++;a.drop(j);for(let t=0;t<15;t+=DT)j.step(DT,{});
  const b=new EndAssist(),from=j.s.time;while(j.s.phase==='work'&&j.s.time<from+500){const o=b.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];}expect(j.s.phase,'from '+at+' s').toBe('result');}
 expect(met).toBeGreaterThan(0);
},120000);
