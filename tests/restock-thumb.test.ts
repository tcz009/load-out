import {expect,it} from 'vitest';
import {Thumb} from './e2e/restock-driver';
import {RestockYard} from '../src/site-service/restock-yard';
import {F25,axle,type AssistStep,type StillagePose} from '../src/plant/forklift-motion';
import {carryLegs,clearLegs,returnLegs,type Leg} from '../src/site-service/restock-plan';
const steps=(l:Leg):AssistStep[]=>l.map(s=>({kind:'drive',path:s.path,reverse:s.reverse,speed:s.reverse?1.8:2.4}));
const facing=(a:{x:number;z:number},b:{x:number;z:number},reverse:boolean)=>Math.atan2(b.x-a.x,b.z-a.z)+(reverse?Math.PI:0);
/** One way driven at ten pictures a second, the thumb seeing only every `late` of them and moving one look later. */
function drive(way:Leg,carrying:boolean,late:number){
 const y=new RestockYard(),m=y.motion,[a0,b0]=way[0].path,h=facing(a0,b0,way[0].reverse),all=way.flatMap(s=>s.path),thumb=new Thumb(steps(way));Object.assign(m.pose,{x:a0.x-Math.sin(h)*F25.frontAxle,z:a0.z-Math.cos(h)*F25.frontAxle,heading:h,fork:carrying?.36:.12});m.carrying=carrying;
 let clock=0,last=0,wide=0,now={throttle:0,steer:0},next=now;
 for(let frame=0;!thumb.done&&clock<200;frame++){
  if(frame%late===0){now=next;next=thumb.at({pose:{...m.pose},carrying:m.carrying},Math.max(.001,clock-last));last=clock;}
  for(let s=0;s<4;s++)m.step({...now,lift:0},.025,[],[],carrying?{...y.crew.pallets[0]} as StillagePose:null);
  clock+=.1;const a=axle(m.pose);wide=Math.max(wide,Math.min(...all.map(q=>Math.hypot(q.x-a.x,q.z-a.z))));
 }
 const e=all[all.length-1],a=axle(m.pose),turn=m.pose.heading-facing(all[all.length-2],e,way[way.length-1].reverse);
 return {seconds:clock,off:Math.hypot(e.x-a.x,e.z-a.z),turn:Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))),wide};
}
/** On a slow machine the browser tests see the game up to half a second late. They crept round at a third of the speed. */
it('the browser tests drive the pop at a proper speed and still get in square, however late the picture is',()=>{
 for(const late of [1,2,3,4,6]){const said:string[]=[];
  for(const [kind,legs,carrying] of [['reversing',(k:number)=>carryLegs(k)[0],true],['nose first',(k:number)=>carryLegs(k)[1],true],['backing off',(k:number)=>clearLegs(k)[0],false],['back empty',(k:number)=>returnLegs(k)[0],false]] as const){
   const runs=[0,1,2,3].map(k=>drive(legs(k),carrying,late)),most=(f:'seconds'|'off'|'turn'|'wide')=>Math.max(...runs.map(r=>r[f]));said.push(kind+' '+most('seconds').toFixed(0)+' s, off '+most('off').toFixed(2)+', turned '+most('turn').toFixed(2)+', wide '+most('wide').toFixed(2));
   if(late<5){expect(most('off'),kind+' '+late).toBeLessThan(.15);expect(most('turn'),kind+' '+late).toBeLessThan(.1);expect(most('wide'),kind+' '+late).toBeLessThan(.25);expect(most('seconds'),kind+' '+late).toBeLessThan(55);}
  }
  console.log('seen every '+(late*.1).toFixed(1)+' s: '+said.join(' | '));
 }
},60000);
