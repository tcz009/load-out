import {WHEEL,PUSHED,RefuseSim,IDLE,APART,type Input,type SimEvent} from '../src/refuse/refuse-sim';

import {penetration} from '../src/plant/forklift-motion';
import {pedestrianSegmentClear,pedestrianClear,pedestrianOutside,pedestrianRoute} from '../src/render/pedestrian-nav';
import {BODY,LORRY,TURNING,local} from '../src/refuse/refuse-plan';
import {follow,leverFor,lineOut,partsOf} from '../src/refuse/lorry-drive';
import {COMPLETE,finishTask,putLorry,startShift,initialRefuse,type RefuseState} from '../src/refuse/refuse-state';
/** Plays a whole shift through the same stick, button and lever a player has. */
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(n:number)=>Math.max(-1,Math.min(1,n));
export function bot(sim:RefuseSim):Input{
 const y=sim.you;if(!y)return IDLE;
 if(y.mode==='lever')return {...IDLE,lift:leverFor(sim.lift,sim.time)};
 if(y.mode==='drive'){const back=sim.state.stage==='reverse'&&!sim.comingIn,path=sim.comingIn?sim.wayIn:back?lineOut(sim.plan,sim.plan.run).reverse():lineOut(sim.plan,sim.plan.run+24),w=follow(sim.lorry.pose,path,back,back);return {...IDLE,throttle:w.throttle,steer:w.steer};}
 if(y.press!==null)return {...IDLE,spray:true};
 const bin=y.agent.with,at=bin??y.agent,goal=y.goal!,r=bin?TURNING:BODY+.12,solids=[...sim.solids(bin),...sim.people.filter(o=>o!==y.agent&&!o.gone).map(o=>({id:o.id,x:o.x,z:o.z,halfX:.2,halfZ:.2}))];
 const lead=bin?local(goal,0,-2):goal,close=Math.hypot(at.x-lead.x,at.z-lead.z)<.5||Math.hypot(at.x-goal.x,at.z-goal.z)<1.9&&(!!bin||pedestrianSegmentClear(at,goal,solids,BODY-.02)),to=close?goal:lead,from=pedestrianOutside(at,solids,r)??at,end=pedestrianOutside(to,solids,r)??to,route=close?null:pedestrianRoute(from,end,solids,r),aim=route&&route.length>1?route[1]:to;
 const d=Math.hypot(aim.x-at.x,aim.z-at.z),left=Math.hypot(goal.x-at.x,goal.z-at.z),want=left<.3?goal.yaw:Math.atan2(aim.x-at.x,aim.z-at.z),turn=turned(want-at.yaw);
 return {...IDLE,steer:clamp(-turn*(bin?2.4:2)),throttle:left<.16||d<.02?0:Math.abs(turn)>(bin?.3:.7)?0:clamp(left/(bin?1.4:.8)+.12)};
}
/** Somebody who only ever goes where the arrow on the ground points, as a player does. */
export function arrowBot(sim:RefuseSim):Input{
 const y=sim.you;if(!y||y.mode==='lever'||y.mode==='drive'||y.press!==null)return bot(sim);const at=y.agent.with??y.agent,g=y.goal!,off=y.fit.off,next=off<1.4?g:sim.nextStep()??g,turn=turned((off<.32?g.yaw:Math.atan2(next.x-at.x,next.z-at.z))-at.yaw);
 return {...IDLE,steer:Math.abs(turn)<.06?0:clamp(-turn*.8),throttle:off<.3||Math.abs(turn)>.6?0:Math.min(1,.35+off*.3)};
}
/** Drives the lorry only by what the banksman shows, with nothing but keys: hard over or straight, go or stop. */
export function bankedBot(sim:RefuseSim):Input{
 const s=sim.signal?.signal;if(sim.you?.mode!=='drive'||sim.comingIn||!s)return arrowBot(sim);
 return {...IDLE,throttle:s==='hold'?0:s==='forward'?1:-1,steer:s==='left'?-1:s==='right'?1:0};
}
/** The same player on a slow phone: they only see and answer every so many steps. */
export function slowly(who:(s:RefuseSim)=>Input,every:number){let n=0,last:Input=IDLE;return (s:RefuseSim)=>n++%every?last:last=who(s);}
/** And one whose answer comes late as well: they see it, and their hand follows `wait` steps after. */
export function lateHand(who:(s:RefuseSim)=>Input,every:number,wait:number){let n=0,now:Input=IDLE,next:Input=IDLE;return (s:RefuseSim)=>{if(s.you?.mode!=='drive'||s.state.stage!=='reverse')return who(s);if(n%every===0)next=who(s);if(n%every===wait)now=next;n++;return now;};}
export type Report={state:RefuseState;seconds:number;overlaps:string[];closest:number;events:SimEvent[];stages:Record<string,number>;byHand:number;stillest:number;trace:string[]};
/** Every person against every solid and each other, and the lorry against all of it, at every single step. */
export function overlapsOf(sim:RefuseSim):{bad:string[];closest:number}{
 const bad:string[]=[];let closest=9;const on=sim.people.filter(a=>!a.gone&&a.aboard===null),solids=sim.solids();
 for(const a of on){for(const s of solids){if(a.with&&s.id==='big-'+a.with.i)continue;if(!pedestrianClear(a,[s],BODY-.03))bad.push(a.id+' in '+s.id);}for(const o of on)if(o!==a){const d=Math.hypot(a.x-o.x,a.z-o.z);closest=Math.min(closest,d);if(d<APART-.04)bad.push(a.id+' in '+o.id);}}
 for(const b of sim.big){if(b.where==='lift')continue;const rect={x:b.x,z:b.z,hx:.63,hz:.55,yaw:b.yaw};for(const s of solids){if(s.id==='big-'+b.i||s.id==='lorry')continue;if(penetration(rect,{x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0})>.03)bad.push('big bin '+b.i+' in '+s.id);}
  if(sim.lorryHere){const p=partsOf(sim.lorry.pose)[0].rect;if(penetration(rect,{...p,...local(sim.lorry.pose,0,(LORRY.front-4.3)/2),hz:(LORRY.front+4.3)/2})>.03)bad.push('big bin '+b.i+' in lorry');}
  for(const a of on)if(a.with!==b&&!pedestrianClear(a,[{id:'b',x:b.x,z:b.z,halfX:.6,halfZ:.55,yaw:b.yaw}],BODY-.05))bad.push(a.id+' in moving bin '+b.i);}
 return {bad,closest};
}
export function play(n:number,hands:boolean,options:{from?:RefuseState;limit?:number;dt?:number;input?:(s:RefuseSim)=>Input;/** made once with the shift, then called after every step */watch?:(s:RefuseSim)=>(dt:number)=>void}={}):Report{
 let state=options.from??startShift({...initialRefuse(),hands},n);const sim=new RefuseSim(state),dt=options.dt??1/30,r:Report={state,seconds:0,overlaps:[],closest:9,events:[],stages:{},byHand:0,stillest:0,trace:[]};let still=0,mark='';const watch=options.watch?.(sim);
 sim.onEvent=e=>{r.events.push(e);if(e==='spill')state={...state,spills:state.spills+1};if(e==='knock'||e==='mind-crew')state={...state,knocks:state.knocks+1};sim.sync(state);};sim.onLorry=(p,bang)=>{state=putLorry({...state,bang:state.bang+Number(bang)},p);};
 sim.onDone=(id,byHand)=>{state=finishTask({...state,seconds:Math.round(r.seconds)},id,byHand);sim.sync(state);};
 while(state.stage!==COMPLETE&&r.seconds<(options.limit??900)){
  sim.input=hands?(options.input??bot)(sim):IDLE;const was=state.stage;sim.step(dt);watch?.(dt);r.seconds+=dt;r.stages[was]=(r.stages[was]??0)+dt;const o=overlapsOf(sim);r.closest=Math.min(r.closest,o.closest);for(const b of o.bad)if(r.overlaps.length<400)r.overlaps.push(b+' @'+r.seconds.toFixed(1)+' '+was);
  const staff=[...sim.cleaners,...sim.crew],now=staff.map(a=>a.x.toFixed(2)+a.z.toFixed(2)+a.act.u.toFixed(2)).join()+sim.lorry.pose.x.toFixed(2)+sim.lorry.pose.z.toFixed(2)+sim.lift.u.toFixed(2);still=now===mark?still+dt:0;mark=now;r.stillest=Math.max(r.stillest,still);
 }
 r.state=state;r.byHand=state.byHand;if(state.stage!==COMPLETE)r.trace=[state.stage+' '+state.done,...sim.people.filter(a=>a.role!=='public').map(a=>a.id+' '+a.x.toFixed(2)+','+a.z.toFixed(2)+' '+a.yaw.toFixed(2)+' '+a.act.kind+' stuck '+a.stuck.toFixed(1)+(a.script?' busy':'')),JSON.stringify(sim.you&&{...sim.you,agent:sim.you.agent.id}),JSON.stringify(sim.lorry.pose),JSON.stringify(sim.big.map(b=>[b.x.toFixed(2),b.z.toFixed(2),b.yaw.toFixed(2),b.where])),JSON.stringify(sim.lift)];return r;
}
