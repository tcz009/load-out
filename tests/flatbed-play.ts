import * as T from 'three';
import {ForkliftFrenzy} from '../src/forklift/forklift-frenzy';
import {FORKLIFT_LEVELS,FLATBEDS,forkliftSpec} from '../src/forklift/forklift-data';
import {buildFlatbed,buildForklift} from '../src/forklift/forklift-rigs';
import {CargoState} from '../src/game/board';
import {CrewTurn} from '../src/plant/crew-turn';
import {Loader,type Hands} from '../src/forklift/flatbed-loader';
import {hits,machineBoxes,machineOf} from '../src/forklift/flatbed-yard';
import {FRENZY_TRUCK_X,frenzyJimSpot} from '../src/forklift/jim-spot';

// Labels are painted on canvases; nobody looks at them here.
const ctx:any=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):String(k).endsWith('Gradient')?()=>({addColorStop(){}}):()=>{},set:()=>true});
(globalThis as any).document??={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx}),createElementNS:()=>({style:{},addEventListener(){},removeEventListener(){}}),getElementById:()=>null};
export const DT=1/60;
/** The real driving, picking up and setting down of the job, without a screen or sound. */
export function game(n:number){
 const level=FORKLIFT_LEVELS[n]!,g=Object.create(ForkliftFrenzy.prototype) as any;
 Object.assign(g,{level,levelIndex:n,spec:forkliftSpec(level.forkliftId),scene:new T.Scene(),cargos:[],trucks:[],carry:null,seat:null,socketMark:null,lowering:false,resting:0,slack:0,settling:[],turn:new CrewTurn(),hands:null,banksman:null,carriedTargetTruck:-1,ghost:null,autoAssist:true,cameraMode:'follow',creepEnabled:false,mode:'play',finishing:false,damage:0,elapsed:0,hitCooldown:0,reactionIdle:0,said:'',
  input:{throttle:0,steer:0,lift:0,tilt:0,shift:0},jimDrive:null,jim:null,jimSpot:frenzyJimSpot(level.trucks.map(t=>FLATBEDS[t.flatbedId].grid)),
  fork:{x:-8.6,z:-6.4,heading:Math.PI/2,speed:0,steer:0,lift:0,tilt:0,shift:0,roll:0},
  audio:{playYard(){},play(){}},reactions:{impact:()=>true,recovered:()=>true},toast(t:string){g.said=t;},sayCues(){},haptic(){},updateHud(){},playCargoImpact(){}});
 const xs=FRENZY_TRUCK_X[level.trucks.length===1?1:2];
 level.trucks.forEach((t,i)=>{const spec=FLATBEDS[t.flatbedId],rig=buildFlatbed(spec);g.trucks.push({spec,rig,state:new CargoState(spec as any),x:xs[i],z:0});});
 g.rig=buildForklift(g.spec);g.spawnCargo();for(const t of g.trucks)t.rig.setDropsideOpen(true);return g;
}
export const tick=(g:any,input:object={})=>{Object.assign(g.input,{throttle:0,steer:0,lift:0,tilt:0,shift:0},input);/* here the turn is counted the machine's way, to its left */g.input.steer=-g.input.steer||0;g.input.shift=-g.input.shift||0;g.elapsed+=DT;g.stepForklift(DT);g.updateDropsides(DT);g.updateGhost();};
export function dice(seed:number){let n=seed*7919;return ()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};}


/** What is in front of the machine when it stops. */
export const stops=(g:any)=>{const p=g.pose(),m=machineOf(g.spec.id),f=g.forkHeight(),s=g.solids(),to={...p,x:p.x+Math.sin(p.heading)*.06,z:p.z+Math.cos(p.heading)*.06},hit=hits(m,{pose:p,forks:f},{pose:to,forks:f},g.seat,s);if(!hit)return ' nothing in front';
 const b=s.find((q:any)=>q.id===hit.id),l=g.seat&&machineBoxes(m,to,f,g.seat)[2]!;return ` ${hit.part} on ${g.cargos.find((c:any)=>c.uid===hit.id)?.typeId??hit.id} ${b.x.toFixed(1)},${b.z.toFixed(1)} ${b.y0.toFixed(2)}-${b.y1.toFixed(2)} half ${b.hw.toFixed(2)},${b.hd.toFixed(2)}${l?` load ${l.x.toFixed(2)},${l.z.toFixed(2)} from ${l.y0.toFixed(2)} yaw ${l.yaw.toFixed(2)} half ${l.hw.toFixed(2)},${l.hd.toFixed(2)} seat ${g.seat.across.toFixed(2)}`:''}`;};
export type Skill={/** how late their hands are, seconds */late:number;/** how long they look before the next move, seconds */look:number;/** how far off, as a part of the whole stick */off:number};
export const PLAYERS:Record<string,Skill>={steady:{late:.15,look:.5,off:.08},clumsy:{late:.4,look:1.2,off:.35}};
/** Somebody with a thumb on the stick who knows where they want to go: their hands are late and a bit off, and they press the big button when the line on screen says so. */
export function playShift(n:number,skill:Skill,seed:number,assist=true,look?:(g:any,who:Loader)=>void){
 const g=game(n),roll=dice(seed+n*13),limit=g.level.timeLimit??1200,who=new Loader(seed+n*13,99);g.autoAssist=assist;
 const queue:Hands[]=[],why:Record<string,number>={};let pause=0,part='',err=0,think=0,picks=0,moved=0;const wait=Math.round(skill.late/DT);
 while(g.elapsed<limit){
  if(g.isReadyToSend()&&!g.carry)return {done:true,t:g.elapsed,damage:g.damage,picks,moved,g};if(who.lost)break;
  const y=g.yard();
  // On the way they steer for where the machine will be by the time their hands have moved, as anybody does after a minute on it.
  if(who.part==='way'){const f=g.fork,heading=f.heading+f.speed/g.spec.wheelbase*Math.tan(f.steer*.58)*skill.late,mid=(f.heading+heading)/2;y.pose={...y.pose,heading,x:f.x+Math.sin(mid)*f.speed*skill.late,z:f.z+Math.cos(mid)*f.speed*skill.late};}
  // A person stops and looks before every new move.
  if(who.part!==part){part=who.part;if(part==='think'||part==='in'||part==='on'||part==='line')pause=skill.look;}
  if((pause-=DT)>0){tick(g,{});continue;}
  const want=who.step(y,DT);queue.push(want);
  if((think-=DT)<=0){think=.35;err=(roll()*2-1)*skill.off;}
  if(who.why){const w=who.why.replace(/ (off|still|at) .*/,'')+(who.why.includes('not over')?stops(g):'');why[w]=(why[w]??0)+1;who.why='';}
  if(g.said.includes('resting')&&!g.lowering&&g.heldUp&&g.carry){const l=g.carriedBox(),b=g.solids().find((q:any)=>q.id===g.heldUp.id),w=`${g.heldUp.part} of ${g.carry.typeId} on ${g.cargos.find((c:any)=>c.uid===g.heldUp.id)?.typeId??g.heldUp.id} by ${(l.hw+b.hw-Math.abs(l.x-b.x)).toFixed(1)},${(l.hd+b.hd-Math.abs(l.z-b.z)).toFixed(1)}`;why[w]=(why[w]??0)+1;g.heldUp=null;}
  const late=queue.length>wait?queue.shift()!:{throttle:0,steer:0,lift:0,press:false};
  if(want.press){const had=g.carry,box=had?null:g.aimed();g.primaryAction();if(!had&&g.carry){who.taken();picks++;const b=g.carriedBox();moved+=Math.hypot(b.x-box.x,b.z-box.z);queue.length=0;}}
  // The lever and the pedal are easy; the steering is what is late and off.
  tick(g,{throttle:g.lowering?0:want.throttle,lift:g.lowering?0:want.lift,steer:Math.max(-1,Math.min(1,late.steer+(Math.abs(want.throttle)>.05?err:0)))});look?.(g,who);
 }
 return {done:false,t:g.elapsed,why:`${who.lost?'lost':'time'} ${g.loadedCount()}/${g.requiredCount()} ${who.part} ${g.fork.x.toFixed(1)},${g.fork.z.toFixed(1)},${g.fork.heading.toFixed(1)} ${g.said} ${JSON.stringify(why)}`,damage:g.damage,picks,moved,g};
}
