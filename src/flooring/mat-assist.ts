import {comingAt} from '../plant/banksman';
import {F25,TRAVEL,ForkliftAssist,axle,forward,line,overlaps,wrapAngle,type AssistStep,type ForkInput,type Pt,type Solid} from '../plant/forklift-motion';
import {pedestrianClear} from '../render/pedestrian-nav';
import {MatJob,type JobInput,type Load} from './mat-job';
import {COLS,GUESS,LANES,MAT_CARGO,PITCH,REACH,ROWS,SITE,TILES,TRUCK,YARD,slotOf,tileSpot} from './mat-plan';
/** "Crew does it": the same stick, lever and button as the player, and the one
 * place that knows what ought to happen next. */
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Front axle to the middle of a load that is home on the forks. */
export const AHEAD=REACH-F25.frontAxle;
export const CARRY=.36;
export type Task={do:'fetch'|'bring'|'empty'|'home'|'hand'|'none';k:number;/** where to set it down, once there is laid ground for it */spot?:Pt|null};
/** The lane the next full pallet goes down in: left, right, left. */
const laneFor=(j:MatJob)=>LANES[Math.max(0,j.s.loads.filter(l=>l.at!=='truck'||l.left<GUESS.perLoad).length-1)%2];
const WANT=[0,2] as const;
/** The furthest laid ground the full pallet on the forks can be driven to and stood on. */
export function setSpot(j:MatJob):Pt|null{
 const n=Math.max(0,j.s.loads.filter(l=>l.at!=='truck'||l.left<GUESS.perLoad).length-1),first=laneFor(j),spare=j.s.loads.reduce((a,l)=>a+(l.at==='down'?l.left:0),0);
 for(const x of [first,-first])for(let r=ROWS-2;r>=0;r--){
  const c=x<0?0:COLS-2,on=[r,r+1].every(q=>[c,c+1].every(k=>j.s.tiles[q*COLS+k]>0)),z=(r+1)*PITCH;if(!on)continue;
  if(j.s.loads.some(l=>l.at==='down'&&Math.abs(l.x-x)<1.35&&l.z<z+1.3))break;
  if(x!==first&&spare>0)break;if(z<WANT[Math.min(n,1)]&&spare>2)break;
  if(j.crew.some(h=>Math.abs(h.walk.x-x)<.95&&Math.abs(h.walk.z-z)<.95))continue;return {x,z};
 }
 return null;
}
/** What ought to happen next, whoever does it. */
export function nextTask(j:MatJob):Task{
 const s=j.s,h=j.held;if(s.phase!=='work')return {do:'none',k:-1};
 if(h){const k=s.loads.indexOf(h);return h.left?{do:'bring',k,spot:setSpot(j)}:{do:'home',k};}
 const down=s.loads.filter(l=>l.at==='down'),empty=down.find(l=>!l.left&&!l.on),full=s.loads.reduce((a,l,i)=>l.at==='truck'&&l.left?i:a,-1),left=TILES-s.tiles.filter(Boolean).length;
 // Down with a mat in reach, you stay and lay. The empties are fetched for the last few, so the crew and the machine finish together.
 if(empty&&!s.aboard&&left>8&&down.some(l=>l.left>1))return {do:'hand',k:s.mine};
 if(empty)return {do:'empty',k:s.loads.indexOf(empty)};if(full>=0&&down.length<2)return {do:'fetch',k:full};
 return left||j.laid<TILES?{do:'hand',k:s.mine}:{do:'none',k:-1};
}
export const moveOf=(j:MatJob)=>{if(!j.s.aboard&&j.mode!=='walk')return 'hand'+j.s.mine;const t=nextTask(j);return t.do+t.k;};
type P={x:number;z:number;h:number};
/** Shortest way there and back a real machine can steer, forwards and in
 * reverse, clear of everything solid and never off firm ground. */
export function planDrive(j:MatJob,from:P,to:P,carrying:boolean):AssistStep[]|null{for(const step of [.45,.37,.52]){const way=search(j,from,to,carrying,step);if(way)return way;}return null;}
function search(j:MatJob,from:P,to:P,carrying:boolean,L:number):AssistStep[]|null{
 const R=2.9,D=L/R,solids:Solid[]=[...SITE,...j.s.loads.filter(l=>l.at==='down').map(l=>({id:'a pallet',x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw}))];
 const pose=(p:P)=>{const f=forward(p.h);return {x:p.x-f.x*F25.frontAxle,z:p.z-f.z*F25.frontAxle,heading:p.h,speed:0,steer:0,roll:0,fork:.3,tilt:0,shift:0};},front=carrying?REACH+MAT_CARGO.hz:F25.tip,start=j.soft(pose(from));
 const free=(p:P,room:number)=>{const o=pose(p),f=forward(p.h),mid=(F25.rear+F25.face)/2,nose=(F25.face+front)/2,a={x:o.x+f.x*mid,z:o.z+f.z*mid,hx:F25.half+room,hz:(F25.face-F25.rear)/2+room,yaw:p.h},b={x:o.x+f.x*nose,z:o.z+f.z*nose,hx:(carrying?MAT_CARGO.hx:.36)+room,hz:(front-F25.face)/2+room,yaw:p.h};
  return a.x>YARD.x0+1&&a.z>YARD.z0+1.6&&j.soft(o)<=start+1e-6&&!solids.some(s=>{const r={x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0};return overlaps(a,r)||overlaps(b,r);});};
 type N=P&{g:number;f:number;up:N|null;dir:1|-1;turn:number};const key=(p:P)=>Math.round(p.x/.3)+','+Math.round(p.z/.3)+','+((Math.round(p.h/D)%Math.round(2*Math.PI/D)+Math.round(2*Math.PI/D))%Math.round(2*Math.PI/D));
 const guess=(p:P)=>Math.max(gap(p,to),Math.abs(wrapAngle(p.h-to.h))*R),done=(p:P)=>Math.abs(wrapAngle(p.h-to.h))<.12&&Math.abs((p.x-to.x)*Math.cos(to.h)-(p.z-to.z)*Math.sin(to.h))<.16&&Math.abs((p.x-to.x)*Math.sin(to.h)+(p.z-to.z)*Math.cos(to.h))<.4;
 const heap:N[]=[],push=(n:N)=>{let i=heap.push(n)-1;while(i){const u=(i-1)>>1;if(heap[u].f<=n.f)break;heap[i]=heap[u];i=u;}heap[i]=n;},pop=()=>{const top=heap[0],n=heap.pop()!;if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=n.f)break;heap[i]=heap[c];i=c;}heap[i]=n;}return top;};
 const best=new Map<string,number>(),closed=new Set<string>();push({...from,g:0,f:guess(from),up:null,dir:1,turn:0});let end:N|null=null;
 for(let tries=0;heap.length&&tries<60000;tries++){
  const n=pop();if(done(n)){end=n;break;}const id=key(n);if(closed.has(id))continue;closed.add(id);
  for(const dir of [1,-1] as const)for(const turn of [0,1,-1]){
   const h=n.h+dir*turn*D,m=forward(n.h+dir*turn*D/2),p={x:n.x+m.x*L*dir,z:n.z+m.z*L*dir,h},q=key(p);if(closed.has(q)||!free(p,n.g<1?.02:.14))continue;
   const g=n.g+L*(dir<0?1.08:1)+(n.up&&dir!==n.dir?1.6:0)+(turn!==n.turn?.12:0)+(turn?.05:0);if(g>=(best.get(q)??Infinity)-1e-6)continue;best.set(q,g);push({...p,g,f:g+guess(p),up:n,dir,turn});}
 }
 if(!end)return null;const nodes:N[]=[];for(let n:N|null=end;n;n=n.up)nodes.unshift(n);
 const steps:AssistStep[]=[];for(let i=1;i<nodes.length;){const dir=nodes[i].dir,path:Pt[]=[{x:nodes[i-1].x,z:nodes[i-1].z}];while(i<nodes.length&&nodes[i].dir===dir){path.push({x:nodes[i].x,z:nodes[i].z});i++;}steps.push({kind:'drive',path,reverse:dir<0,speed:dir<0?1.8:2.6});}
 return steps;
}
type Out={input:JobInput;press:boolean;lost:boolean};
const STILL:ForkInput={throttle:0,steer:0,lift:0};
export class MatAssist{
 private key='';private queue:(()=>AssistStep[]|null)[]=[];private run:ForkliftAssist|null=null;private wait=0;private tries=0;private held=0;private going='';private last='';private jam=0;
 private straight(j:MatJob,d:number,speed=1):AssistStep{const a=axle(j.motion.pose),f=forward(j.motion.pose.heading);return {kind:'drive',path:line(a,{x:a.x+f.x*d,z:a.z+f.z*d},.2),reverse:d<0,speed};}
 /** Out from wherever the forks are, and down to travelling height. */
 private prelude(j:MatJob):AssistStep[]{
  const m=j.motion,p=m.pose,l=j.target(),out:AssistStep[]=[];if(m.carrying){if(l!.y>.6&&l!.x>TRUCK.x-TRUCK.hx-MAT_CARGO.hz-.2)out.push({kind:'fork',top:TRUCK.y+.1+.12},this.straight(j,-1.5));out.push({kind:'fork',top:CARRY});return out;}
  if(l){const e=m.entry(l);if(e.inserted>-.1&&Math.abs(e.across)<.6)out.push(this.straight(j,-(Math.max(0,e.inserted)+.3)));}if(Math.abs(p.fork-TRAVEL.empty)>.06)out.push({kind:'fork',top:TRAVEL.empty});return out;
 }
 private to(j:MatJob,p:P):AssistStep[]|null{const a=axle(j.motion.pose),h=j.motion.pose.heading;if(gap(a,p)<.35&&Math.abs(wrapAngle(h-p.h))<.09)return [];return planDrive(j,{x:a.x,z:a.z,h},p,j.motion.carrying);}
 /** Straight on to a mark, from in front of it. */
 private into(j:MatJob,mark:Pt,h:number,speed:number):AssistStep{const a=axle(j.motion.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z,s={x:mark.x-f.x*d,z:mark.z-f.z*d};return {kind:'drive',path:line(s,mark,.2),speed};}
 private build(j:MatJob,t:Task){
  const l=j.s.loads[t.k],Q=Math.PI/2,bed=(z:number)=>({stage:{x:TRUCK.x-TRUCK.hx-3.9,z,h:Q},mark:{x:slotOf(0).x-AHEAD,z}});this.queue=[()=>this.prelude(j)];this.run=null;
  if(t.do==='fetch'){const b=bed(l.z);this.queue.push(()=>this.to(j,b.stage),()=>[{kind:'fork',top:l.y+MAT_CARGO.slab-.012},this.into(j,b.mark,Q,.8),{kind:'pick'}]);}
  if(t.do==='bring'){
   if(!t.spot){const x=laneFor(j);this.queue.push(()=>this.to(j,{x,z:-3.6,h:0}),()=>[this.into(j,{x,z:-3.35},0,.8),{kind:'fork',top:.9}]);}
   else{const q=t.spot;this.queue.push(()=>Math.abs(axle(j.motion.pose).x-q.x)<.12&&Math.abs(wrapAngle(j.motion.pose.heading))<.06&&axle(j.motion.pose).z<q.z-AHEAD-.5?[]:this.to(j,{x:q.x,z:Math.min(-2.4,q.z-AHEAD-1),h:0}),()=>[this.into(j,{x:q.x,z:q.z-AHEAD},0,2),{kind:'drop'}]);}
  }
  if(t.do==='empty'){const n=Math.round(-l.yaw/Math.PI)*Math.PI+l.yaw,h=wrapAngle(n),f=forward(h);this.queue.push(()=>this.to(j,{x:l.x-f.x*(AHEAD+3.1),z:l.z-f.z*(AHEAD+3.1),h}),()=>[{kind:'fork',top:Math.max(F25.minTop,l.y+MAT_CARGO.slab-.012)},this.into(j,{x:l.x-f.x*AHEAD,z:l.z-f.z*AHEAD},h,.8),{kind:'pick'}]);}
  if(t.do==='home'){const k=[...j.s.loads.keys()].reverse().find(k=>!j.s.loads.some(o=>o.at==='truck'&&Math.abs(o.z-slotOf(k).z)<1.24))??0,b=bed(slotOf(k).z);this.queue.push(()=>this.to(j,b.stage),()=>[{kind:'fork',top:TRUCK.y+MAT_CARGO.slab+.1},this.into(j,b.mark,Q,.8),{kind:'drop'}]);}
 }
 next(dt:number,j:MatJob):Out{
  const out:Out={input:{want:{x:0,z:0},drive:STILL},press:false,lost:false};this.wait-=dt;const press=(rest=.35)=>{if(this.wait<=0){out.press=true;this.wait=rest;this.going='';}};
  const t=nextTask(j),busy=!j.s.aboard&&j.mode!=='walk';
  if(t.do==='none'||t.do==='hand'||busy){
   this.key='';if(t.do==='none'&&!busy)return out;if(j.s.aboard){const m=j.motion;if(j.ready()?.act==='down'){press(.6);return out;}
    // Parked properly before anybody climbs down.
    if(this.key!==''||!this.queue.length&&!this.run){this.queue=[()=>this.prelude(j),()=>{const a=axle(m.pose);return a.z>-1.2&&j.stands(a)?this.to(j,{x:LANES[1],z:-3.4,h:0})??[]:[];}];}
    out.input.drive=this.machine(dt,j,out);return out;}
   this.queue=[];this.run=null;this.hand(dt,j,out,press);return out;
  }
  if(!j.s.aboard){this.walkTo(j,'cab',()=>j.steps().filter(q=>pedestrianClear(q,j.around('me'))).sort((a,b)=>gap(a,j.me)-gap(b,j.me))[0]??null,j.motion.pose,out);if(j.ready()?.act==='up'&&(!j.me.busy||gap(j.me,j.steps()[0])<.5||gap(j.me,j.steps()[1])<.5))press(.5);this.key='';return out;}
  if(t.do==='bring'&&this.key==='bring'+t.k+'set')t.spot??={x:0,z:0};
  const key=t.do+t.k+(t.spot?'set':'');
  // Once it is on the way to a place to set it down, it does not change its mind.
  if(key!==this.key){this.key=key;this.tries=0;this.build(j,t);}
  out.input.drive=this.machine(dt,j,out);return out;
 }
 private machine(dt:number,j:MatJob,out:Out):ForkInput{
  if(this.wait>0)return STILL;
  while(!this.run||this.run.done){const make=this.queue[0];if(!make){this.run=null;return STILL;}const steps=make();if(!steps){this.wait=.6;if(++this.tries>8)out.lost=true;return STILL;}this.queue.shift();this.run=new ForkliftAssist(steps);}
  const m=j.motion,i=this.run.input(m,j.target(),dt),p=m.pose;
  if(Math.abs(i.throttle)>.05){const soon={...p,speed:Math.sign(i.throttle)*Math.max(.7,Math.abs(p.speed)),steer:i.steer},near=j.crew.some(h=>comingAt(soon,m.carrying?MAT_CARGO:null,AHEAD,h.walk,.9,.27));if(near&&this.held<3.5){this.held+=dt;this.jam=0;return {...STILL,steer:i.steer};}if(!near)this.held=Math.max(0,this.held-dt);}
  // Hard up against something and going nowhere: back straight out and line up again, like anybody would.
  const now=[p.x,p.z,p.heading,p.fork].map(v=>v.toFixed(3)).join();this.jam=now===this.last&&(i.throttle||i.lift)?this.jam+dt:0;this.last=now;if(this.jam>1.5&&this.key){this.jam=0;this.build(j,nextTask(j));if(p.speed===0)this.queue.unshift(()=>[this.straight(j,-1.2)]);return STILL;}
  return i;
 }
 private walkTo(j:MatJob,key:string,find:()=>Pt|null,face:Pt,out:Out){const me=j.me;if(me.route&&this.going===key)return;if(this.wait>0)return;this.going=key;const p=find();if(!p||!me.goTo(p,face,j.around('me'))){this.wait=.35;this.going='';if(++this.tries>24)out.lost=true;}else this.tries=0;}
 private hand(_dt:number,j:MatJob,out:Out,press:(rest?:number)=>void){
  const me=j.me,m=j.mode,r=j.ready();
  if(m==='kick'){if(r)press(.4);return;}if(m==='join'){if(r&&j.put!.turn<.97)out.input.hold=true;return;}
  if(m==='carry'){if(j.hands>=TILES)return;if(me.arrived&&me.facing&&r?.act==='put'){press(.2);return;}const i=j.hands;this.walkTo(j,'lay'+i,()=>j.before(i,me,j.around('me')),tileSpot(i),out);if(me.arrived&&me.facing&&!r)this.going='';return;}
  if(!j.openTiles().length){return;}const at=tileSpot(j.openTiles()[0]),l=j.s.loads.filter(o=>j.usable(o)).sort((a,b)=>gap(a,at)-gap(b,at))[0];if(!l)return;
  if(me.arrived&&r?.act==='take'){press(.4);return;}this.walkTo(j,'take'+j.s.loads.indexOf(l),()=>j.beside(l,me,at,j.around('me')),l,out);if(me.arrived&&!r)this.going='';
 }
}
