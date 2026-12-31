import {driveWay,type Berth} from '../plant/drive-plan';
import {F25,axle,forward,line,overlaps,wrapAngle,type AssistStep,type ForkInput,type Pt,type Solid} from '../plant/forklift-motion';
import {boxes,standing} from '../plant/traffic';
import {pedestrianClear} from '../render/pedestrian-nav';
import {SHAPE,EndJob,rollClear,setOff,type JobInput} from './end-job';
import {SEATS_HERE} from './end-bowl';
import {AHEAD,CARGO,CURTAINS,EMPTY,FLOOR,GUESS,LANE_A,LORRY,LOW,PARK,PIECES,REACH,ROW_Z,SITE,SPOT_Z,TRAVEL,bedSlot,slotX,spotX,stackSpot} from './end-plan';
import {LORRY_FRONT,homeAt,lorryEnd,ontoBed,shuttle,shuttleFrom,type Place} from './end-routes';
/** "Crew does it": the same stick, lever and button as the player, the same
 * lines and the same give and take as the other forklifts, and the one place
 * that knows what ought to happen next. */
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),STILL:ForkInput={throttle:0,steer:0,lift:0};
export type Task={do:'hand'|'fetch'|'row'|'out'|'load'|'spot'|'wait'|'none';/** which stillage, or how many lifts */k:number};
export function nextTask(j:EndJob):Task{
 const s=j.s,h=j.held;if(s.phase!=='work')return {do:'none',k:-1};
 if(h){const k=s.stillages.indexOf(h);return {do:!h.pieces.length?'spot':h.sorted?'load':'row',k};}
 const p=axle(j.motion.pose),near=(a:number,b:number)=>gap(s.stillages[a],p)-gap(s.stillages[b],p),pick=(l:number[])=>l.includes(j.eyed)?j.eyed:!j.plan&&s.aboard&&l.includes(j.fancy)?j.fancy:l.sort(near)[0],full=pick(j.ready4run()),out=pick(j.ready4out()),hands=j.left>0&&(s.mine<GUESS.hands||!s.aboard&&full===undefined&&out===undefined);
 if(!s.aboard&&(hands||j.my.job!=='idle'))return {do:'hand',k:s.mine};
 if(j.plan&&out!==undefined&&out===j.eyed)return {do:'out',k:out};if(full!==undefined)return {do:'fetch',k:full};if(out!==undefined)return {do:'out',k:out};
 return s.mine<GUESS.hands&&j.left>0?{do:'hand',k:s.mine}:{do:'wait',k:-1};
}
export const moveOf=(j:EndJob)=>{const t=nextTask(j);return !j.s.aboard&&j.mode!=='walk'?'hand'+j.s.mine:t.do+t.k;};
/** The shared way-finder on this floor. */
export function planDrive(j:EndJob,to:Berth,/** and off the ground the others have */off=false,/** take no notice of machines: the giving way sorts it out */alone=false,/** how long to go on looking: short, so a phone never stops to think */tries=off?1500:7000):AssistStep[]|null{
 const p=j.motion.pose,a=axle(p),held=j.held,m=j.motion.carrying,own=boxes(standing(p,m),SHAPE,.03),
  /** and hard up against one already, whatever room there is */beside=(q:ReturnType<typeof standing>)=>[.3,.15,.02,-.05].map(room=>boxes(q,SHAPE,room)).find(b=>!b.some(k=>own.some(o=>overlaps(k,o))))??[],solids:Solid[]=[...SITE,...CURTAINS,...SEATS_HERE,...j.stand(),...j.lorry(),...j.s.stillages.filter(l=>l!==held&&l.at==='floor').map(l=>({id:'a stillage',x:l.x,z:l.z,hx:CARGO.hx,hz:CARGO.hz,yaw:l.yaw})),/* room for a person, or as much as there really is if it is already up against them */(k=>({id:'the loader',x:j.loader.x,z:j.loader.z,hx:k,hz:k}))([.4,.24,.1].find(k=>!own.some(b=>overlaps(b,{x:j.loader.x,z:j.loader.z,hx:k,hz:k,yaw:0})))??0),...alone?[]:j.machines.filter(k=>k.job!=='away'&&(!k.drive||k.drive.held>4||!!k.kept)).flatMap(k=>/* the same room the giving way asks for, or it would be planned and never allowed */beside(standing(k.motion.pose,k.motion.carrying)).map(b=>({id:'parked',...b}))),...off?j.claims(j).flatMap(o=>o.filter((_,i)=>i<2||i%4===0||i===o.length-1).flatMap(q=>boxes(q,SHAPE,.16).map(b=>({id:'their way',...b})))):[]];
 return driveWay({x:a.x,z:a.z,h:p.heading},to,{solids,hx:m?CARGO.hx:.45,front:m?AHEAD+F25.frontAxle+CARGO.hz:F25.tip,/* The working floor, and as far out again as somebody has left it. */ok:(_o,b)=>b.x>Math.min(FLOOR.x0+2,a.x-.4)&&b.x<Math.max(36,a.x+.4)&&b.z>Math.min(-29.4,a.z-.4)&&b.z<Math.max(4,a.z+.4),haste:off?2.4:1.6,tries});
}
/** Left hard up against another machine: the shortest way to roll clear of it. */
export function roll(j:EndJob):AssistStep|null{
 const p=j.motion.pose,load=j.motion.carrying,solids=[...j.nearby(),...j.people().map(w=>({x:w.x,z:w.z,hx:.35,hz:.35,yaw:0}))].filter(o=>((o as Solid).y0??0)<2.2),way=rollClear(p,load,solids,.3,.24);
 return way&&{kind:'drive',path:way.path,reverse:way.reverse,speed:.7};
}
/** Out of everybody's way: beside the stand, past the lorry, and the far end of the rows. */
const ASIDE:readonly (readonly [number,number,number])[]=[[PARK.x,PARK.z,0],[6,-17.2,Math.PI/2],[30,-7,-Math.PI/2],[30,-12,0],[-14,-4,0],[-18,-10,0]];
export type Out={input:JobInput;press:boolean;lost:boolean};
export class EndAssist{
 private key='';private queue:(()=>AssistStep[]|null)[]=[];private wait=0;private tries=0;private jam=0;private last='';/** how long the machine has been held up without getting anywhere, and where that began */private held=0;private from:Pt={x:0,z:0};private outs=0;private going='';private bay=false;private gone=false;/** getting clear of a machine it touches, over ground already seen to be free */private rolling=false;
 /** Let go of the machine: the player has it. */
 drop(j:EndJob){j.plan=null;this.key='';this.queue=[];this.going='';this.gone=this.rolling=false;}
 private straight(j:EndJob,d:number,speed=1):AssistStep{const a=axle(j.motion.pose),f=forward(j.motion.pose.heading);return {kind:'drive',path:line(a,{x:a.x+f.x*d,z:a.z+f.z*d},.2),reverse:d<0,speed};}
 /** Out from wherever the forks are, and down to travelling height. */
 private prelude(j:EndJob):AssistStep[]{
  const m=j.motion,p=m.pose,l=j.target(),out:AssistStep[]=[];
  if(m.carrying){const y=p.fork-CARGO.slab;if(y>.6&&m.carried().z<LORRY.z+LORRY.hz+CARGO.hz+.2&&Math.abs(p.x-LORRY.x)<6)out.push({kind:'fork',top:Math.max(p.fork,LORRY.y+CARGO.slab+.1)},this.straight(j,-1.9));out.push({kind:'fork',top:TRAVEL});return out;}
  if(l){const e=m.entry(l);if(e.inserted>-.1&&Math.abs(e.across)<1.5)out.push(this.straight(j,-(Math.max(0,e.inserted)+.3)));}if(p.fork>EMPTY+.1)out.push({kind:'fork',top:EMPTY});return out;
 }
 private to(j:EndJob,p:Berth):AssistStep[]|null{const a=axle(j.motion.pose),h=j.motion.pose.heading;if(gap(a,p)<.3&&Math.abs(wrapAngle(h-p.h))<.06)return [];return planDrive(j,p,false,this.tries%3===2,this.tries<3?7000:20000);}
 private into(j:EndJob,mark:Pt,h:number,speed:number):AssistStep{const a=axle(j.motion.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z;return {kind:'drive',path:line({x:mark.x-f.x*d,z:mark.z-f.z*d},mark,.2),speed};}
 /** Nose in at one of the places along lane A, so the working lines can be used. */
 private berth(j:EndJob):'stand'|'row'|null{
  const p=j.motion.pose,a=axle(p),c=Math.cos(p.heading);if(Math.abs(c)<.99)return null;
  return c<0?a.z<LANE_A-2&&a.z>ROW_Z-.5?'row':null:a.z>LANE_A+2.4&&a.z<1?'stand':null;
 }
 /** Where it is, and where that place meets lane A. */
 private mouth(j:EndJob):readonly [Pt,Pt]{const p=j.motion.pose,a=axle(p),c=Math.cos(p.heading),q=shuttleFrom({x:a.x+Math.sin(p.heading)*AHEAD,z:a.z+Math.cos(p.heading)*AHEAD,yaw:c>0?p.heading:wrapAngle(p.heading-Math.PI),end:c>0?'stand':'row'});return [{x:a.x,z:a.z},q[1]];}
 /** On to a place from wherever the machine is: along the working lines when it is on one, or the way-finder first when somebody has left it anywhere. */
 private reach(j:EndJob,to:Place,then:AssistStep[],mark=homeAt(to)){
  const h=to.yaw??0,s=to.end==='stand'?1:-1,head=wrapAngle(to.end==='stand'?h:h+Math.PI),off={x:mark.x-Math.sin(h)*s*2.6,z:mark.z-Math.cos(h)*s*2.6,h:head};
  this.queue.push(()=>{
   const b=this.berth(j),a=axle(j.motion.pose);
   if(b){const [p,q]=this.mouth(j);if(Math.abs(q.x-mark.x)>.4)return [...shuttle(p,q,to,j.blind(j.held),mark),...then];if(b===to.end&&Math.abs(a.x-mark.x)<.1)return [this.straight(j,-1.6),this.into(j,mark,head,1.4),...then];}
   this.queue.splice(1,0,()=>this.to(j,off),()=>[this.into(j,mark,head,1.6),...then]);return [];
  });
 }
 private build(j:EndJob,t:Task){
  const out=j.motion.carrying?Math.max(0,j.motion.save().hold.z-REACH):0;this.gone=this.rolling=false;j.plan=null;j.eyed=t.do==='fetch'||t.do==='out'?t.k:-1;const l=j.s.stillages[t.k],yaw=l?wrapAngle(2*l.yaw)/2:0,pick:AssistStep[]=[{kind:'pick'},{kind:'fork',top:TRAVEL}],put:AssistStep[]=[{kind:'drop'},{kind:'fork',top:LOW}];this.queue=[()=>this.prelude(j)];this.bay=false;
  if(t.do==='fetch')this.reach(j,{x:l.x,z:l.z,yaw,end:'stand'},pick);
  if(t.do==='out')this.reach(j,{x:l.x,z:l.z,yaw,end:'row'},pick);
  if(t.do==='row'||t.do==='spot'){const n=t.do==='row'?j.dock:j.freeSpot();if(n<0){this.queue=[];return;}const to:Place=t.do==='row'?{x:slotX(n),z:ROW_Z,end:'row'}:{x:spotX(n),z:SPOT_Z,end:'stand'};this.reach(j,to,put,homeAt(to,AHEAD+out));}
  if(t.do==='load'){const n=j.freeBed();if(n<0||!j.lorryHere){this.queue=[];return;}const b=bedSlot(n);this.reach(j,{x:b.x,z:b.z,end:'row'},ontoBed(b,out),{x:b.x,z:LORRY_FRONT+out});}
 }
 private park(j:EndJob){this.bay=true;this.key='park';j.plan=null;this.queue=[()=>this.prelude(j)];this.reach(j,{x:PARK.x,z:PARK.z+AHEAD,end:'stand'},[]);}
 next(dt:number,j:EndJob):Out{
  const out:Out={input:{want:{x:0,z:0},drive:STILL},press:false,lost:false};this.wait-=dt;const press=(rest=.35)=>{if(this.wait<=0){out.press=true;this.wait=rest;this.going='';}},t=nextTask(j),s=j.s;
  if(t.do==='none'){j.plan=null;return out;}
  if(!s.aboard){j.plan=null;this.key='';
   if(j.mode!=='walk'||t.do==='hand'){this.hand(j,out,press);return out;}
   if(t.do==='wait'&&j.left>0){this.hand(j,out,press);return out;}
   const at=()=>j.steps().filter(q=>pedestrianClear(q,j.around(j.me,undefined,0))).sort((a,b)=>gap(a,j.me)-gap(b,j.me))[0]??null;
   this.walkTo(j,'cab',at,j.motion.pose,out);if(j.ready()?.act==='up'&&(!j.me.busy||j.steps().some(q=>gap(q,j.me)<.5)))press(.5);return out;}
  if(t.do==='hand'){if(j.ready()?.act==='down'){press(.6);return out;}if(!this.bay){this.park(j);}out.input.drive=this.machine(dt,j,out);return out;}
  if(t.do==='wait'){
   // Nothing for the forks: out of the lanes, and ready at the end of the filling line.
   if(!j.parkable()&&!this.bay){this.park(j);}out.input.drive=this.machine(dt,j,out);if(j.plan?.done)this.bay=false;return out;}
  const key=t.do+t.k;if(key!==this.key){this.key=key;this.tries=this.outs=0;this.build(j,t);}
  else if(!j.plan&&!this.queue.length&&this.wait<=0){this.wait=.4;this.build(j,t);}
  out.input.drive=this.machine(dt,j,out);return out;
 }
 /** Held up for good, whatever the reason. In turn: ours stand still and it looks for a way round them, off whatever it touches first; or it gets right out
  * of the way itself, never at the lorry end, where nobody else may come in as long as it is there, and lets them go first. */
 private wayOut(j:EndJob){
  this.jam=0;this.wait=0;this.tries=0;j.plan=null;j.holdOff();const off=roll(j);
  if(this.outs++%2)for(const [x,z,h] of ASIDE){if(lorryEnd({x,z})||gap(axle(j.motion.pose),{x,z})<4)continue;const way=planDrive(j,{x,z,h});if(way?.length){this.gone=true;this.queue=[()=>way,()=>{j.goOn();this.wait=9;this.gone=false;return [];}];return;}}
  if(this.key==='park')this.park(j);else this.build(j,nextTask(j));if(off){this.rolling=true;this.queue.unshift(()=>[off],()=>{this.rolling=false;return [];});}
 }
 private machine(dt:number,j:EndJob,out:Out):ForkInput{
  // Twenty seconds and not half a metre: whoever is shunting about beside it stands still for a moment and lets go of that ground, and it looks again.
  if(gap(j.motion.pose,this.from)>.5||!j.plan&&!this.queue.length){this.from={x:j.motion.pose.x,z:j.motion.pose.z};this.held=0;}else if((this.held+=dt)>20&&this.key&&(j.lorryHere||nextTask(j).do!=='load')){this.held=6;this.wayOut(j);return STILL;}
  while(!j.plan||j.plan.done){const make=this.queue[0];if(!make){j.plan=null;return STILL;}if(this.wait>0){j.plan=null;return STILL;}const steps=make();if(!steps){this.wait=.7;if(++this.tries>30)out.lost=true;j.plan=null;return STILL;}this.queue.shift();if(!steps.length){j.plan=null;continue;}j.plan=setOff('you',steps,j.motion.pose,j.motion.carrying);}
  const m=j.motion,p=m.pose,a=axle(p),d=j.plan,i=d.input(dt,m,j.target(),this.rolling?[]:j.claims(j),j.room(a),this.rolling?()=>true:j.openFor(null),this.rolling?[]:j.queue(null));
  // Each waiting for the other: this one gets right out of it, and starts again.
  if(d.by==='queue'&&d.held>12&&!this.gone&&j.machines.some(o=>o.drive?.by==='queue'&&o.drive.held>9&&gap(axle(o.motion.pose),a)<8)){const out=roll(j);if(out){this.gone=this.rolling=true;j.plan=null;this.queue=[()=>[out],()=>{this.rolling=false;this.wait=6;this.gone=false;return [];}];return STILL;}
   for(const [x,z,h] of ASIDE){/* sat at the lorry end it shuts everybody else out of it */if(lorryEnd({x,z}))continue;const way=planDrive(j,{x,z,h},true);if(way?.length){this.gone=true;j.plan=null;this.queue=[()=>way,()=>{this.wait=5;this.gone=false;return [];}];return STILL;}}this.gone=true;}
  // Held up a long time, or hard against something: look for another way, like anybody would.
  const now=[p.x,p.z,p.heading,p.fork].map(v=>v.toFixed(3)).join(),pushing=!d.held&&(Math.abs(i.throttle)>.08||!!i.lift);this.jam=now===this.last&&pushing?this.jam+dt:0;this.last=now;
  if(this.jam>1.5||d.held>(d.by==='person'?14:25)){this.jam=0;j.plan=null;const t=nextTask(j);if(this.key==='park')this.bay=false;else this.build(j,t);if(pushing)this.queue.unshift(()=>[this.straight(j,-1)]);return STILL;}
  return i;
 }
 private walkTo(j:EndJob,key:string,find:()=>Pt|null,face:Pt|null,out:Out){const me=j.me;if(me.route&&this.going===key)return;if(this.wait>0)return;this.going=key;const p=find();if(!p||!me.goTo(p,face,j.avoid(me))){this.wait=.35;this.going='';if(++this.tries>60)out.lost=true;}else this.tries=0;}
 private hand(j:EndJob,out:Out,press:(rest?:number)=>void){
  const me=j.me,p=j.my,r=j.ready();
  if(p.job==='carry'){
   const l=j.s.stillages[p.to],goal={x:l.x,z:l.z+stackSpot(l.kind,p.index).z};while(p.path.length>1&&gap(p.c,p.path[0])<.22)p.path.shift();const q=p.path.length>1?p.path[0]:goal,d=gap(p.c,q);
   if(p.path.length<2&&d<.06&&r?.act==='set'){press(.2);return;}const k=Math.min(1,Math.max(.1,d*(p.path.length>1?3:1.5)));out.input.want=d>.02?{x:(q.x-p.c.x)/d*k,z:(q.z-p.c.z)/d*k}:{x:0,z:0};return;}
  if(p.job!=='idle')return;if(this.wait>0)return;
  const c=j.choose(p,me);if(!c){if(!me.busy&&j.inWay(me,p)){this.going='';this.walkTo(j,'aside',()=>j.aside(me,p),{x:0,z:6},out);}return;}
  if(r?.act==='lift'&&j.nearPiece()===c.piece){press(.3);return;}
  this.walkTo(j,'piece'+c.piece,()=>[...j.hold2(c.piece)].sort((a,b)=>gap(a,me)-gap(b,me)).find(q=>pedestrianClear(q,j.around(me)))??null,{x:PIECES[c.piece].kind?j.hold2(c.piece)[0].x:0,z:9},out);if(me.arrived&&!r)this.going='';
 }
}
