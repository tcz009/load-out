import {expect,it} from 'vitest';
import {FORKS,LAST,Thumb,letGoWrong,noseWay,setForks} from './e2e/restock-driver';
import {RestockYard} from '../src/site-service/restock-yard';
import {RestockHints} from '../src/site-service/restock-advice';
import {F25,axle,type AssistStep,type StillagePose} from '../src/plant/forklift-motion';
import {LOW_LIFT,PICK_Z,carryLegs,clearLegs,dropFor,returnLegs,type Leg} from '../src/site-service/restock-plan';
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
/** With the last pallet down the driver's work is over: once the machine stands clear of it the game takes it. On a slow
 * machine that was a few centimetres before the end of the way, and the test's thumb went on pushing for good. */
it('backing off the last pallet ends when the game takes the machine, and only well clear of it',()=>{
 let short=0;const way=clearLegs(LAST)[0],a0=way[0].path[0],d=dropFor(LAST),pallet={x:d.x,y:0,z:d.z,yaw:d.h} as StillagePose;
 for(const late of [1,2,3,4,5,6])for(const start of [0,.02,.05,.09,.13]){
  const m=new RestockYard().motion,thumb=new Thumb(steps(way));Object.assign(m.pose,{x:a0.x-Math.sin(d.h)*F25.frontAxle,z:a0.z-Math.cos(d.h)*(F25.frontAxle+start),heading:d.h,fork:.1});
  let clock=0,last=0,driving=true,now={throttle:0,steer:0},next=now;
  for(let frame=0;driving&&!thumb.done&&clock<60;frame++){
   if(frame%late===0){now=next;next=thumb.at({pose:{...m.pose},carrying:false},Math.max(.001,clock-last));last=clock;}
   for(let s=0;s<4&&driving;s++){m.step({...now,lift:0},.025,[],[],null);
    // The game's own rule for it, restockForkClear. It never takes a machine that rolls, or one with the stick pushed.
    if(m.entry(pallet).inserted<-.2&&Math.hypot(m.pose.x-d.x,m.pose.z-d.z)>3.45&&Math.abs(m.pose.speed)<1e-4){driving=false;expect(now.throttle).toBe(0);}}
   clock+=.1;
  }
  expect(driving,late+' '+start).toBe(false);if(!thumb.done)short++;expect(letGoWrong({pose:m.pose,carrying:false,phase:'store'}),late+' '+start).toBe('');
  // A machine that is stuck is still found out.
  const z=m.pose.z,at=(to:number,more={})=>letGoWrong({pose:{...m.pose,z:to},carrying:false,phase:'store',...more});
  expect(at(z-1)).toMatch(/m short/);expect(at(d.z+3)).toMatch(/not clear/);expect(at(z,{carrying:true})).toMatch(/still on/);expect(at(z,{phase:'clear'})).toMatch(/phase clear/);
 }
 expect(short,'taken before the thumb thought it was there').toBeGreaterThan(0);
});
/** The third pallet on the lift, and the machine wherever it is put. */
function atLift(pose:Partial<RestockYard['motion']['pose']>){
 const y=new RestockYard(),l=y.crew.lorry;Object.assign(l,{here:true,offset:0,lift:LOW_LIFT});Object.assign(y.crew.pallets[2],{x:0,y:LOW_LIFT,z:PICK_Z});y.offer(2);Object.assign(y.motion.pose,{x:0,z:3.6,heading:Math.PI,speed:0,steer:0},pose);
 const hints=new RestockHints();let clock=0,event='';
 const step=(i:{throttle?:number;steer?:number;lift?:number},seconds=.15)=>{for(let s=0;s<Math.round(seconds/.05);s++){y.motion.bump=null;const r=y.motion.step({throttle:0,steer:0,lift:0,...i},.05,y.nearby(),y.supports(),y.cargo);if(r.stillage)y.cargo=r.stillage;if(r.event)event=r.event;clock+=.05;hints.step(clock,y.motion.bump!==null,r.issue,y.motion.carrying?null:y.motion.entry(y.cargo!),Math.abs(y.motion.pose.speed)>.01);}};
 return {y,m:y.motion,step,clock:()=>clock,event:()=>event,said:()=>hints.text(clock,'',y.motion.entry(y.cargo!),false)};
}
/** GitHub run 53021163511, WebKit: the very spot where the machine stood for six minutes. */
it('forks above the openings stop at the pallet; the screen says so, and lowering them a touch lets the player in',()=>{
 const g=atLift({x:-.0146,z:3.0857,heading:3.1383,fork:.3892}),z=g.m.pose.z;
 g.step({throttle:.3},20);expect(z-g.m.pose.z).toBeLessThan(.05);expect(g.clock()).toBeCloseTo(20,1);expect(g.m.pose.fork).toBeCloseTo(.3892,4);
 expect(g.said()).toBe('Forks are too high for the openings. Lower them a touch.');
 g.step({lift:-1},.15);g.step({throttle:.3},8);expect(g.m.entry(g.y.cargo!).engaged).toBe(true);g.step({lift:1},.6);expect(g.event()).toBe('pickup');expect(g.m.carrying).toBe(true);
});
it('the browser tests set the forks to go in, however late the picture is',async()=>{
 const over:number[]=[];
 for(const late of [1,2,3,4])for(const start of [.0965,.12,.18,.5]){
  const g=atLift({fork:start});let held=0,next=0;
  // The lever and the picture are both late: `late` pictures go by before either is seen.
  const look=()=>{for(let n=0;n<late;n++)g.step({lift:held});held=next;return Promise.resolve({fork:g.m.pose.fork,clock:g.clock()});};
  await setForks({read:look,push:async v=>{next=v;}});
  expect(g.m.pose.fork,late+' '+start).toBeGreaterThanOrEqual(FORKS.low);expect(g.m.pose.fork,late+' '+start).toBeLessThanOrEqual(FORKS.high);
  const thumb=new Thumb(noseWay(axle(g.m.pose)));for(let n=0,last=g.clock();n<400&&!thumb.done;n++){const i=thumb.at({pose:{...g.m.pose},carrying:false},Math.max(.001,g.clock()-last));last=g.clock();g.step(i);}
  expect(thumb.done,late+' '+start+' '+JSON.stringify(g.m.pose)).toBe(true);
  // What the tests did before: hold the key until the height shows, and never look again.
  const o=atLift({fork:.0965});for(let n=0;o.m.pose.fork<=.234;n++)o.step({lift:1});for(let n=0;n<late;n++)o.step({lift:1});over.push(o.m.pose.fork);
 }
 console.log('held until seen, forks end at '+[...new Set(over.map(v=>v.toFixed(3)))].join(', '));expect(Math.max(...over)).toBeGreaterThan(.3755);
});
