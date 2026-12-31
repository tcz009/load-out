import {bedPlace,overBed,setDownAt,pickState,steerFor,type Line,type Lorry} from './flatbed-load';
import {canFetch,findPacking,toMove,type ToLoad} from './flatbed-pack';
import {Follow,findWay,type Leg,type Place,type Slow} from './flatbed-way';
import {FORKS_DOWN,SHIFT_M,machineBoxes,type Box,type Machine,type Pose,type Seat} from './flatbed-yard';
import type {Vec3,Yaw} from '../game/types';

export interface Stock{uid:string;typeId:string;truck:number;box:Box;on:boolean;/** nothing stands on it */free:boolean}
/** What the driver can see: the same things the player can. */
export interface Yard{pose:Pose;speed:number;forks:number;machine:Machine;seat:Seat|null;carry:{uid:string;typeId:string;truck:number}|null;lowering:boolean;solids:readonly Box[];lorries:readonly Lorry[];stock:readonly Stock[];floor:number;turn:number}
export interface Hands{throttle:number;steer:number;lift:number;press:boolean}
/** Straight run up to a load or a bed, to come in square. */
const RUNS=[1.35,.85,.45],/** and after a miss */LONGER=[2.6,1.9,1.35,.85,.45];
type Part='think'|'way'|'in'|'out'|'raise'|'on'|'down'|'off'|'drop'|'line';
const quarter=(yaw:number)=>((Math.round(yaw/(Math.PI/2))%4)+4)%4 as Yaw;
/** Loads the lorries with nothing but the stick, the lift lever and the big button. */
export class Loader{
 part:Part='think';/** the load it is after or has on the forks */load:string|null=null;/** nothing left to do */done=false;/** no way on from here */lost=false;
 private follow:Follow|null=null;private next:Part='think';private at=0;private still=0;/** seconds without moving on the way */private idle=0;private put:Vec3|null=null;private line:Line|null=null;private fails=0;private again=0;private seed:number;private plan:Slow<void>|null=null;
 /** Milliseconds it may still think in this picture. */
 spare=Infinity;
 constructor(seed=1,private readonly patience=9){this.seed=seed*7919;}
 private roll=()=>{this.seed=(this.seed*1103515245+12345)&0x7fffffff;return this.seed/0x7fffffff;};
 private away:Place|null=null;private way:1|-1=-1;/** loads put back on the ground to start again */private drops=0;/** loads moved along to make room */private moved=0;/** a load on the lorry that has to move next */private first:string|null=null;/** no use going on: put down what is on the forks, then stop */private giving=false;/** has backed up to line up again on this try */private lined=false;private from=0;
 /** Takes over from wherever the machine was left. */
 begin(y:Yard){this.fails=0;this.drops=0;this.moved=0;this.first=null;this.giving=false;this.again=0;this.lost=this.done=false;this.go(this.free(y)?'think':'off');return this;}
 /** All loaded: over to `to`, out of the lorry's way. */
 leave(to:Place){this.away=to;}
 private go(part:Part){this.plan=null;if(part==='think')this.lined=false;this.part=part;this.at=0;this.still=0;this.idle=0;}
 /** why the last try was given up, for the tests */why='';private failed(note=''){this.why=note+this.part+(this.next?'>'+this.next:'')+(this.follow?' off '+this.follow.off.toFixed(1):'')+' still '+this.still.toFixed(1)+' at '+this.at.toFixed(1);this.fails++;this.again=0;this.follow=null;this.go('off');}
 step(y:Yard,dt:number):Hands{
  if(this.part==='raise')this.from=y.pose.x;this.at+=dt;const h:Hands={throttle:0,steer:0,lift:0,press:false},p=y.pose,moving=Math.abs(y.speed)>.05;
  switch(this.part){
   case 'think':{
    // Stand still first: the way is worked out from where the machine stands.
    if(moving&&this.at<2)break;
    const plan=this.plan??=this.think(y),from=performance.now();while(this.plan===plan&&!plan.next().done)if(performance.now()-from>=this.spare)break;
    if(this.spare<Infinity)this.spare=Math.max(0,this.spare-(performance.now()-from));break;}
   case 'way':{
    const f=this.follow!,d=f.step(p,y.speed);h.throttle=d.throttle;h.steer=d.steer;
    // The load rides low until it is nearly there.
    const high=y.carry&&f.left<1.6?this.high(y):/* rule 70: a bit off the ground on the move */y.carry||f.left>1.6?FORKS_DOWN+.12:FORKS_DOWN;h.lift=this.to(y.forks,high);
    // Not where they meant to be: round again, sooner than going in crooked.
    if(f.over)this.go(f.off>.3&&this.again++<2?'think':this.next);else if(this.stuck(h,moving,dt)||f.off>1.1||(this.idle=moving?0:this.idle+dt)>2.5)this.failed();
    break;}
   case 'in':{
    const load=y.stock.find(s=>s.uid===this.load);if(!load||!this.line){this.go('think');break;}
    h.lift=this.to(y.forks,load.on?load.box.y0+.16:FORKS_DOWN);if(load.on&&Math.abs(y.forks-load.box.y0-.16)>.05&&this.gap(y,load.box)<.25)break;
    if(pickState(y.machine,p,y.forks,load.box)==='ready'){h.press=Math.abs(y.speed)<2;break;}
    h.throttle=.32;h.steer=steerFor(p,this.line);if(this.at>18||this.stuck(h,moving,dt))this.failed();
    break;}
   case 'out':h.throttle=-.7;h.lift=this.to(y.forks,y.carry&&this.at>.3?Math.max(y.forks,FORKS_DOWN+.12):y.forks);if(this.at>1.3&&this.free(y)||this.at>3)this.go('think');break;
   case 'raise':h.lift=this.to(y.forks,this.high(y));if(!h.lift||this.at>4){const l=y.seat&&machineBoxes(y.machine,p,y.forks,y.seat)[2]!;
    // Going in crooked or off to one side never fits: back up straight and line up again first.
    this.go(l&&this.line&&!this.lined&&(Math.abs(p.z-this.line.z)>.09||Math.abs(p.heading-Math.PI/2)>.05)?'line':'on');}break;
   case 'line':{
    this.lined=true;h.lift=this.to(y.forks,this.high(y));if(!this.line||this.at>7||this.at>.5&&(!moving&&(this.still+=dt)>.4)||this.close(y,-1)||p.x<this.from-1.9||Math.abs(p.z-this.line.z)<.03&&Math.abs(p.heading-Math.PI/2)<.02){this.go('on');break;}
    const across=p.z-this.line.z;
    h.throttle=-.3;h.steer=Math.max(-1,Math.min(1,-(Math.PI/2-Math.atan(across*1.1)-p.heading)*2.4));break;}
   case 'on':{
    const lorry=y.carry&&y.lorries[y.carry.truck],load=y.seat&&machineBoxes(y.machine,p,y.forks,y.seat)[2]!;if(!lorry||!load||!this.put||!this.line){this.go('think');break;}
    h.lift=this.to(y.forks,this.high(y));const want=bedPlace(lorry,this.put,lorry.state.dimsOf(y.carry!.typeId,1,quarter(load.yaw))),togo=want.x-load.x;
    h.throttle=togo>.04?Math.min(.3,.14+togo*.35):togo<-.07&&this.at<10?-.2:0;h.steer=steerFor(p,this.line);
    if(togo<=.04&&!h.throttle||h.throttle>0&&this.at>.6&&!moving&&(this.still+=dt)>.35){h.throttle=0;if(moving)break;
     const at=overBed(lorry,load)?setDownAt(lorry,y.carry!.typeId,load,y.forks):null;if(at&&'place' in at){h.press=true;this.go('down');}else this.failed((at&&'why' in at?at.why:'not over the bed')+` ${togo.toFixed(2)} short, ${(want.z-load.z).toFixed(2)} aside `);}
    else if(this.at>16)this.failed(`slow, ${togo.toFixed(2)} short `);
    break;}
   case 'down':if(!y.carry){this.fails=0;this.again=0;this.load=null;this.go('off');}else if(this.at>5)this.failed();else if(!y.lowering&&this.at>.4&&!h.press){h.press=true;this.at=.1;this.still+=1;if(this.still>4)this.failed();}break;
   case 'drop':h.lift=0;if(!y.carry){this.load=null;this.go('off');}else if(this.at>8)this.failed();else if(!y.lowering&&!moving&&this.at>.3){h.press=true;this.at=.01;if((this.still+=1)>4)this.failed();}break;
   // Back out, unless there is only room ahead.
   case 'off':if(this.at<=dt)this.way=this.close(y,-1)&&!this.close(y,1)?1:-1;h.throttle=.7*this.way;if(this.at>1.1&&(this.free(y)||this.at>2.6))this.go('think');break;
   
  }
  // Something close ahead: ease off, so that a touch is only ever a touch.
  if(Math.abs(h.throttle)>.28&&this.close(y,Math.sign(h.throttle)))h.throttle=.28*Math.sign(h.throttle);
  return h;
 }
 private close(y:Yard,way:number){const d=way*(.5+.35*Math.abs(y.speed)),s=Math.sin(y.pose.heading),c=Math.cos(y.pose.heading);
  return [d/2,d].some(k=>machineBoxes(y.machine,{...y.pose,x:y.pose.x+s*k,z:y.pose.z+c*k},y.forks,y.seat).some(b=>y.solids.some(q=>Math.hypot(q.x-b.x,q.z-b.z)<Math.hypot(q.hw,q.hd)+Math.hypot(b.hw,b.hd)&&near(b,q))));}
 private to(now:number,want:number){const d=want-now;return Math.abs(d)<.03?0:Math.max(-1,Math.min(1,d*8));}
 private high(y:Yard){const lorry=y.lorries[y.carry!.truck]!;return this.put?bedPlace(lorry,this.put,lorry.state.dimsOf(y.carry!.typeId,1,quarter(y.seat!.yaw+Math.PI/2))).base+.17:1.4;}
 private stuck(h:Hands,moving:boolean,dt:number){this.still=Math.abs(h.throttle)>.05&&!moving?this.still+dt:0;return this.still>.9;}
 private gap(y:Yard,b:Box){return Math.hypot(b.x-y.pose.x,b.z-y.pose.z)-Math.min(b.hw,b.hd)-y.machine.tip;}
 /** Clear of everything, with room to turn. */
 private free(y:Yard){const m={...y.machine,hw:y.machine.hw+.12,tip:y.machine.tip+.3},boxes=machineBoxes(m,y.pose,y.forks,y.seat);
  return !y.solids.some(s=>boxes.some(b=>Math.hypot(s.x-b.x,s.z-b.z)<Math.hypot(s.hw,s.hd)+Math.hypot(b.hw,b.hd)&&near(b,s)));}
 private *think(y:Yard):Slow<void>{
  this.line=null;if(this.giving&&!y.carry){this.lost=true;return;}
  // Nobody walks off with a load up on the forks: down with it first.
  if(this.fails>this.patience){if(y.carry&&!this.giving){this.giving=true;this.fails=this.patience-3;yield* this.setAside(y);return;}this.lost=true;return;}
  const on=(truck:number):ToLoad[]=>y.stock.filter(s=>s.on&&s.free&&s.truck===truck).map(s=>({uid:s.uid,typeId:s.typeId,yaw:quarter(s.box.yaw)}));
  if(this.away){const to=this.away;yield* this.drive(y,()=>to,'off');return;}
  const left=(truck:number,also?:string):ToLoad[]=>y.stock.filter(s=>s.truck===truck&&(!s.on||s.uid===also)&&s.uid!==y.carry?.uid).map(s=>({uid:s.uid,typeId:s.typeId,yaw:quarter(s.on?s.box.yaw:s.box.yaw+Math.PI/2)}));
  if(y.carry){
   const t=y.carry.truck,lorry=y.lorries[t]!,mine:ToLoad={uid:y.carry.uid,typeId:y.carry.typeId,yaw:quarter(y.seat!.yaw+Math.PI/2)};
   // This one goes on now, wherever leaves room for the others.
   let plan:Vec3|null=null,least=Infinity;const seen=new Set<string>();for(let k=0;k<14&&least>0;k++){const way=yield* findPacking(lorry,[mine],0,2,this.roll,1,seen);if(!way)break;seen.add(String(way.puts[0]!.pos));const s=lorry.state.clone();s.place({uid:mine.uid,typeId:mine.typeId,pos:way.puts[0]!.pos,up:1,yaw:mine.yaw});const rest=yield* findPacking({...lorry,state:s},left(t),y.floor+4,2,this.roll,25);if(!rest)continue;
    // The first way that leaves everything a bit of play; if there is none, the least tight.
    const tight=way.tight+rest.tight;if(tight<least){least=tight;plan=way.puts[0]!.pos;}}
   // No play however it goes on: something on the lorry has to move along first, so this one waits on the ground.
   if(least>0&&!this.giving&&this.moved<3&&(this.first=yield* toMove(lorry,[mine,...left(t)],on(t),plan?least:99,this.roll))){this.moved++;yield* this.setAside(y);return;}
   plan??=(yield* findPacking(lorry,[mine],0,2,this.roll,4))?.puts[0]!.pos??null;this.put=plan;if(!plan){yield* this.setAside(y);return;}
   const at=bedPlace(lorry,plan,lorry.state.dimsOf(mine.typeId,1,mine.yaw)),z=at.z+y.seat!.across+y.pose.shift*SHIFT_M,near=lorry.x-Math.max(lorry.state.W*.25,lorry.board??0),half=Math.abs(Math.cos(y.seat!.yaw))*y.seat!.hd+Math.abs(Math.sin(y.seat!.yaw))*y.seat!.hw;
   this.line={x:lorry.x,z,heading:Math.PI/2};yield* this.drive(y,run=>({x:near-Math.max(y.seat!.ahead+half,y.machine.tip)-run,z,heading:Math.PI/2}),'raise');return;
  }
  let want:Stock|null=y.stock.find(s=>s.uid===this.first&&s.on&&s.free)??null;this.first=null;
  if(!want)for(const [t,lorry] of y.lorries.entries()){
   const todo=left(t);if(!todo.length&&(y.floor<=0||(yield* findPacking(lorry,[],y.floor,2,this.roll,1))))continue;
   const plan=todo.length?yield* findPacking(lorry,todo,y.floor+4,2,this.roll):null;
   if(plan){
    const move=plan.tight&&this.moved<3?yield* toMove(lorry,todo,on(t),plan.tight,this.roll):null;if(move)this.moved++;
    want=y.stock.find(s=>s.uid===(move??plan.puts[0]!.uid))!;break;}
   // It will not all go on like this: one has to come off again.
   for(const s of y.stock.filter(s=>s.on&&s.free&&s.truck===t&&canFetch(lorry,s.uid)).sort(()=>this.roll()-.5)){const state=lorry.state.clone();state.remove(s.uid);if(yield* findPacking({...lorry,state},left(t,s.uid),y.floor+2,2,this.roll,40)){want=s;break;}}
   want??=y.stock.filter(s=>s.on&&s.free&&s.truck===t&&canFetch(lorry,s.uid)).sort(()=>this.roll()-.5)[0]??y.stock.find(s=>!s.on&&s.truck===t)??null;break;
  }
  if(!want){this.done=true;return;}
  this.load=want.uid;const b=want.box;
  if(want.on){this.line={x:b.x,z:b.z,heading:Math.PI/2};yield* this.drive(y,run=>({x:y.lorries[want.truck]!.x-Math.max(y.lorries[want.truck]!.state.W*.25,y.lorries[want.truck]!.board??0)-y.machine.tip-run,z:b.z,heading:Math.PI/2}),'in');}
  else{const deep=Math.abs(Math.cos(b.yaw))*b.hd+Math.abs(Math.sin(b.yaw))*b.hw;this.line={x:b.x,z:b.z,heading:0};yield* this.drive(y,run=>({x:b.x,z:b.z-deep-y.machine.tip-run,heading:0}),'in');}
 }
 /** There is no room left for what is on the forks: it goes back on the ground, and then something else has to move first. */
 private *setAside(y:Yard):Slow<void>{
  if(++this.drops>4&&!this.giving){this.fails=this.patience+1;yield* this.think(y);return;}
  const m={...y.machine,hw:y.machine.hw+.35,tip:y.machine.tip+.3,rear:y.machine.rear+.6},seat={...y.seat!,hw:y.seat!.hw+.35,hd:y.seat!.hd+.35},spots:(Place&{far:number})[]=[];
  for(let x=-12;x<=12.5;x+=1.2)for(let z=-7;z<=7.5;z+=1.2){const p={x,z,heading:0},b=machineBoxes(m,{...p,shift:0},FORKS_DOWN,seat);if(!y.solids.some(s=>b.some(q=>near(q,s))))spots.push({...p,far:Math.hypot(x-y.pose.x,z-y.pose.z)});}
  for(const to of spots.sort((a,b)=>a.far-b.far).filter((_,i)=>i%3===0).slice(0,6)){yield* this.drive(y,()=>to,'drop');if((this.part as Part)==='way')return;}
  this.failed('nowhere to put it down ');
 }
 private *drive(y:Yard,to:(run:number)=>Place,next:Part):Slow<void>{
  let legs:Leg[]|null=null;for(const run of this.fails?LONGER:RUNS)if(legs=yield* findWay({x:y.pose.x,z:y.pose.z,heading:y.pose.heading},to(run),{machine:y.machine,seat:y.seat,forks:Math.min(y.forks,FORKS_DOWN+.14),solids:y.solids,turn:y.turn,care:this.fails>1}))break;
  if(!legs){this.why=`no way to ${next} from ${y.pose.x.toFixed(1)},${y.pose.z.toFixed(1)},${y.pose.heading.toFixed(1)} `;this.fails++;this.go('off');return;}
  this.follow=new Follow(legs);this.next=next;this.go('way');
 }
 /** Called when a load has just been taken. */
 taken(){this.fails=0;this.again=0;this.go('out');}
}
const near=(a:Box,b:Box)=>{if(a.y1<=b.y0||b.y1<=a.y0)return false;const dx=b.x-a.x,dz=b.z-a.z;for(const h of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){const s=Math.sin(h),c=Math.cos(h),r=(q:Box)=>q.hd*Math.abs(Math.cos(q.yaw-h))+q.hw*Math.abs(Math.sin(q.yaw-h));if(r(a)+r(b)<Math.abs(dx*s+dz*c))return false;}return true;};
