import {overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
import {PushMotion,type PushPose} from './truss-push';
import {HALL,HOOK,lengthAt,underRun} from './truss-plan';
import {ScissorAssist} from '../scissor/scissor-assist';
import {STOP} from './truss-rigging';
import {STILL,type JobInput,type TrussJob} from './truss-job';
/** "Crew does it": works the same controls the player has, no faster. The tests
 * and the browser player use it too, so what it can finish, a person can. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type Move={throttle:number;steer:number;time:number;/** where it should have got to */to?:PushPose};
/** Far enough back, on the open side of the hoists, and near enough to facing the run, to come in on a line. */
const lined=(p:PushPose,x:number,run=0)=>p.z>-.35&&p.x-x>Math.min(6.5,2.1+run+2.4*Math.abs(p.z))&&Math.abs(wrapAngle(p.heading+Math.PI/2))<.8;
const CELL=.4,WIDE=.5;
/** How far it is to walk from anywhere on the floor to the place to line up from, round everything in the way. */
function walkMap(goal:{x:number;z:number},solids:readonly Solid[]){
 const nx=Math.ceil((HALL.x1-HALL.x0)/CELL),nz=Math.ceil((HALL.z1-HALL.z0)/CELL),far=new Float32Array(nx*nz).fill(Infinity),shut=new Uint8Array(nx*nz);
 for(let i=0;i<nx*nz;i++){const x=HALL.x0+(i%nx+.5)*CELL,z=HALL.z0+(Math.floor(i/nx)+.5)*CELL;if(solids.some(s=>overlaps({x,z,hx:WIDE,hz:WIDE,yaw:0},{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0})))shut[i]=1;}
 const cell=(x:number,z:number)=>Math.max(0,Math.min(nx-1,Math.floor((x-HALL.x0)/CELL)))+nx*Math.max(0,Math.min(nz-1,Math.floor((z-HALL.z0)/CELL)));
 // Out from the goal, one ring at a time. A shut cell can still be left, at a price: the trolley may be standing in one.
 const start=cell(goal.x,goal.z);far[start]=0;let ring=[start];while(ring.length){const next:number[]=[];for(const i of ring)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const cx=i%nx+dx,cz=Math.floor(i/nx)+dz;if(cx<0||cz<0||cx>=nx||cz>=nz)continue;const j=cx+nx*cz,d=far[i]+Math.hypot(dx,dz)*CELL*(shut[j]?6:1);if(d<far[j]-1e-4){far[j]=d;next.push(j);}}ring=next;}
 return (x:number,z:number)=>far[cell(x,z)];
}
/** Works out short pushes, pulls and turns, best first, until one after another they get the trolley lined up. It is
 * done a little at a time, so the picture never stops while the crew think. */
class WayOut{
 private seen=new Set<string>();private open:{pose:PushPose;moves:Move[];nudged:number;cost:number}[]=[];private map:(x:number,z:number)=>number;private tried=0;/** begun from standing still */settled=false;moves:Move[]|null=null;
 constructor(readonly from:PushMotion,private x:number,readonly solids:readonly Solid[],private run:number){this.map=walkMap({x:x+3,z:0},solids);this.seen.add(this.cell(from.pose));this.open.push({pose:{...from.pose,speed:0,turn:0},moves:[],nudged:0,cost:0});}
 private cell(p:PushPose){/* finer than the shortest push, which is .24 m from a standstill */return [p.x*5,p.z*5,wrapAngle(p.heading)*6].map(Math.round).join();}
 /** True once it has finished: `moves` is the way, or empty if there is none. */
 think(nodes:number){
  for(let n=0;n<nodes&&!this.moves;n++){
   if(!this.open.length||this.tried++>2500){this.moves=[];break;}
   const a=this.open.splice(this.open.reduce((b,o,i)=>o.cost<this.open[b].cost?i:b,0),1)[0],reach=this.from.length/2+2,by=this.solids.filter(s=>Math.hypot(s.x-a.pose.x,s.z-a.pose.z)<reach+Math.hypot(s.hx,s.hz));
   // Keep a hand's width off everything wherever there is room for it.
   const wide=by.map(s=>({...s,hx:s.hx+.05,hz:s.hz+.05})),room=new PushMotion(this.from.length,a.pose).clear(wide)?wide:by;
   for(const throttle of [-.6,.6,0])for(const steer of [0,-1,1]){
    if(this.moves||!throttle&&!steer)continue;const m=new PushMotion(this.from.length,a.pose);/* wedged in, a gentle nudge or two is how it is worked loose; out in the open it touches nothing */const soft=a.moves.length<6?.24:0;for(let i=0;i<14&&!m.events.some(e=>e.hit>soft);i++)m.step(.06,{throttle,steer},room);if(m.events.some(e=>e.hit>soft))continue;const nudged=a.nudged+m.events.length;
    const moves=[...a.moves,{throttle,steer,time:.84,to:m.pose}];if(lined(m.pose,this.x,this.run)){this.moves=moves;break;}const k=this.cell(m.pose);if(!this.seen.has(k)){this.seen.add(k);this.open.push({pose:m.pose,moves,nudged,cost:moves.length*.2+nudged*1.5+this.map(m.pose.x,m.pose.z)+.5*Math.abs(wrapAngle(m.pose.heading+Math.PI/2))});}
   }
  }
  return !!this.moves;
 }
}
export class TrussAssist{
 private driver=new ScissorAssist();private drove='';/** no clear way for the lift from here */lost=false;private pause=0;private did=-1;
 private wait=0;private calm=0;/** seconds pushing without moving */private stuck=0;private pushing:PushMotion|null=null;private moves:Move[]=[];private jams=0;private way:WayOut|null=null;private mine:PushMotion|null=null;/** a longer run-up each time the last one missed */private run=0;
 next(dt:number,job:TrussJob):JobInput{
  const s=job.step,out:JobInput={...STILL,drag:{x:0,y:0},swing:{pan:0,tilt:0}};this.wait=Math.max(0,this.wait-dt);if(!s||job.setting>0)return out;
  if(s.do==='rig'||s.do==='park'){
   const at=job.rigPart,go=at==='drive'||!at,key=job.save.step+(go?'drive':'');if(key!==this.drove){this.drove=key;this.driver=new ScissorAssist();}
   if(go){const o=this.driver.next(dt,job.lift,{spot:job.mark,hand:null,shift:null,solids:job.liftSolids,crosser:null,...s.do==='rig'?{stop:STOP}:{}});this.lost=o.lost;out.throttle=o.input.throttle;out.steer=o.input.steer;out.all=o.input.lift;return out;}
   if(at!=='hands'){out.all=at==='up'?1:-1;return out;}
   const h=job.hands!;if(h.did!==this.did){this.did=h.did;this.pause=.35;}if((this.pause-=dt)>0)return out;const w=h.way(),free=h.doing==='shackle'||h.doing==='hook',v=h.doing==='pin'?.3:h.doing==='over'?.42:.24;
   // Free in the hand: straight for its place, slower as it gets there.
   out.drag=free?{x:clamp(w.x*2.6,-.34,.34)*dt,y:clamp(w.y*2.6,-.34,.34)*dt}:{x:w.x*v*dt,y:w.y*v*dt};return out;
  }
  if(s.do==='lay'){
   const p=job.push!.pose,x=lengthAt(job.plan,s.length),half=job.plan.lengths[s.length]/2;
   // Aim at a point on the line ahead of the nose, then ease up to the run.
   const ahead={x:Math.max(x-1,p.x-2.1),z:0},want=Math.atan2(ahead.x-p.x,ahead.z-p.z),turn=wrapAngle(want-p.heading),left=p.x-x;
   out.steer=clamp(-turn*2.6,-1,1);out.throttle=Math.abs(turn)>.9?.12:clamp(left/1.7,.3,.85)*(1-.4*Math.min(1,Math.abs(turn)));
   // Taken over in an awkward spot, or up against something: work out a way back to where it can be lined up, and drive that first.
   if(this.pushing!==job.push){this.pushing=job.push;const jam=this.stuck>0;this.run=this.mine!==job.push?0:jam?(this.run+.6)%3:this.run;this.mine=job.push;this.jams=jam?this.jams+1:0;this.stuck=0;this.moves=[];this.way=null;
    // Somebody walking by may be what is in the way, and may be gone in a moment: plan round them only every other time.
    if(jam||!lined(p,x))this.way=new WayOut(job.push!,x,(this.jams%2?job.solids:job.solids.filter(s=>s.id!=='person')).map(s=>({...s})),this.run);
   }
   // Stand still and think, a little in each picture.
   if(this.way){out.throttle=out.steer=0;if(Math.abs(p.speed)>.01||Math.abs(p.turn)>.01)return out;if(!this.way.settled){this.way=new WayOut(job.push!,x,this.way.solids,this.run);this.way.settled=true;}if(!this.way.think(5))return out;this.moves=this.way.moves!;this.way=null;if(!this.moves.length)this.moves=[{throttle:this.jams%4>1?.7:-.7,steer:0,time:1.2}];}
   if(this.moves.length){const m=this.moves[0];if((m.time-=dt)<=0){this.moves.shift();
    // Pushed a little off the way it worked out: think again from here, before it matters.
    if(m.to&&this.moves.length&&(Math.hypot(m.to.x-p.x,m.to.z-p.z)>.22||Math.abs(wrapAngle(m.to.heading-p.heading))>.16)){this.pushing=null;return out;}}out.throttle=m.throttle;out.steer=m.steer;this.stuck=m.throttle&&Math.abs(p.speed)<.02?this.stuck+dt:0;if(this.stuck>.9)this.pushing=null;return out;}
   // Give way: whoever is about to walk across goes first.
   for(const w of job.walkers)if(job.active(w)){const nose=p.x-half,gap=nose-w.who.x,tail=p.x+half+.8;if(gap>-.2&&gap<1.9&&tail>w.who.x){const near=[0,.6,1.2,2,2.8,3.6].some(d=>Math.abs((w.who.walking?w.who.ahead(d):w.who).z-p.z)<1.05);if(near||w.who.wait>0&&w.who.wait<2.6&&Math.abs(w.who.z-p.z)<4.5)out.throttle=0;}}
   this.stuck=out.throttle>0&&Math.abs(p.speed)<.02?this.stuck+dt:0;if(this.stuck>.9)this.pushing=null;
   return out;
  }
  if(s.do==='pin'){
   const h=job.pin!;if(h.stage==='aim'){out.drag={x:clamp(-h.at.x*3,-.2,.2)*dt,y:clamp(-h.at.y*3,-.2,.2)*dt};this.wait=.3;}
   else if(h.stage==='drive')out.tap=h.blow<=0&&this.wait<=0&&Math.min(h.swing,1-h.swing)<h.rule.sweet*.6;
   else if(h.stage==='clip'&&h.blow<=0&&this.wait<=0)out.clip=true;return out;
  }
  if(s.do==='hook'){const h=job.hook!;return this.slide(dt,out,h.mark-h.at,h.miss);}
  if(s.do==='cable'){out.drag.x=1.1*dt;return out;}
  if(s.do==='lamp'){
   const w=job.light!;if(!w.hand)return this.slide(dt,out,w.slide.mark-w.slide.at,w.slide.miss);
   const a=job.wanted!,lim=.5*dt;out.swing={pan:clamp(a.pan-w.hand.want.pan,-lim,lim),tilt:clamp(a.tilt-w.hand.want.tilt,-lim,lim)};out.hold=w.hand.miss<job.plan.focus.spot*.6||w.hand.clamp>0&&w.hand.miss<job.plan.focus.ring;return out;
  }
  // Every motor up together, and each one trimmed towards the others as it goes.
  const r=job.rig,q=job.target,mean=r.hoists.reduce((n,h)=>n+h.hook,0)/r.hoists.length,near=job.walkers.some(w=>job.active(w)&&(underRun(job.plan,w.who,.25)||w.who.walking&&job.held<=0&&[.4,.9,1.5,2,2.6].some(d=>underRun(job.plan,w.who.ahead(d),.1))||w.who.wait>0&&w.who.wait<1.2&&job.held<=0));
  if(near){this.calm=.4;if(job.canCall&&!job.under)out.call=true;return out;}if((this.calm-=dt)>0)return out;
  const goal=q.at+.012,to=goal-mean,taking=r.hoists.some((_,i)=>!r.taut(i));
  // Close to the line, let go of the big lever and set each motor on its own.
  if(Math.abs(to)>.16||taking&&mean<q.at-.3){out.all=clamp(to*2.4,-.86,.86)*(Math.abs(to)<.5?.75:1);out.levers=r.hoists.map(h=>clamp((mean-h.hook)*5,-.4,.4));}
  else{const e=r.hoists.map(h=>goal-h.hook);if(e.some(n=>Math.abs(n)>.022))out.levers=e.map(n=>{const l=Math.abs(n)<=.012?0:clamp(n*4.5,-.6,.6);return l&&Math.abs(l)<.16?Math.sign(l)*.16:l;});}
  return out;
 }
 private slide(dt:number,out:JobInput,to:number,miss:number){out.drag.x=clamp(to*3,-.7,.7)*dt;out.hold=miss<HOOK.spot*.6;return out;}
}
