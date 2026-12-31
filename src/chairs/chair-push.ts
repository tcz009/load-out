import {pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {BIN_OUT,CARTS,HALL,TROLLEY_HOME,type Point} from './chair-plan';
import {MOVER,ahead,loose,turned,type ChairJob,type Input,type Rig} from './chair-job';
/** Somebody who knows how to push: the wheelie bin, or the chair stack mover.
 * "Crew does it" and the rest of the crew both steer with this, using the same
 * stick and button as the player. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const STILL:Input={x:0,z:0,act:false};
const CELL=.3,COLS=Math.ceil((HALL.x1-HALL.x0)/CELL)+1,ROWS=Math.ceil((HALL.z1-HALL.z0)/CELL)+1;
/** A way across the hall for something `r` wide, round everything solid, or null. It may start
 * in a tight place. With a `reach` it ends at the first clear floor that near to the mark. */
export function wayAcross(from:Point,to:Point,solids:readonly PedestrianSolid[],r:number,reach=0):Point[]|null{
 if(!reach&&pedestrianSegmentClear(from,to,solids,r))return [to];
 const at=(i:number):Point=>({x:HALL.x0+(i%COLS)*CELL,z:HALL.z0+Math.floor(i/COLS)*CELL}),index=(p:Point)=>clamp(Math.round((p.z-HALL.z0)/CELL),0,ROWS-1)*COLS+clamp(Math.round((p.x-HALL.x0)/CELL),0,COLS-1);
 const n=COLS*ROWS,free=new Int8Array(n),cost=new Float32Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),shut=new Uint8Array(n),start=index(from),goal=index(to),open=[start];cost[start]=0;
 const clear=(i:number)=>{if(!free[i]){const p=at(i);free[i]=pedestrianClear(p,solids,r)||gap(p,from)<r*.75&&pedestrianClear(p,solids,.05)||!reach&&gap(p,to)<CELL&&pedestrianClear(to,solids,r)?1:-1;}return free[i]>0;};
 while(open.length){
  let b=0;for(let k=1;k<open.length;k++)if(cost[open[k]]+gap(at(open[k]),to)<cost[open[b]]+gap(at(open[b]),to))b=k;const i=open.splice(b,1)[0];if(shut[i])continue;shut[i]=1;
  if(reach?gap(at(i),to)<=reach:i===goal){const l:Point[]=[reach?at(i):to];for(let k=prev[i];k>=0&&k!==start;k=prev[k])l.unshift(at(k));
   // Pull the string tight.
   const out:Point[]=[];let p=from,k=0;while(k<l.length){let far=k;for(let j=l.length-1;j>k;j--)if(pedestrianSegmentClear(p,l[j],solids,r)){far=j;break;}out.push(l[far]);p=l[far];k=far+1;}return out;}
  const cx=i%COLS,cz=Math.floor(i/COLS);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const x=cx+dx,z=cz+dz;if(!dx&&!dz||x<0||z<0||x>=COLS||z>=ROWS)continue;const j=z*COLS+x;if(shut[j]||!clear(j)||dx&&dz&&(!clear(cz*COLS+x)||!clear(z*COLS+cx)))continue;const c=cost[i]+Math.hypot(dx,dz)*CELL;if(c<cost[j]-1e-5){cost[j]=c;prev[j]=i;open.push(j);}}
 }
 return null;
}
/** A mover needs this much room to swing, its pusher included. */
const WIDE=1.02;
export class Pusher{
 private path:Point[]=[];private key='';private age=0;private out=0;private still=0;private last:Point={x:0,z:0};private side=0;private clock=0;private about=0;/** seconds spent backing out before this turn */private eased=0;private best=1e9;private grind=0;private goal='';private going=0;/** no way through for now: loose chairs shut it off */shut=false;
 next(dt:number,j:ChairJob,rig:Rig|null,waited=0):Input{
  const h=j.h,b=rig?rig.cart:h.bin;this.clock+=dt;
  if(gap(b,this.last)>.1||rig?.tipping||j.held>0&&rig===j.ride){this.last={x:b.x,z:b.z};this.still=0;}else this.still+=dt;const still=Math.max(waited,this.still);
  if(rig&&rig!==j.ride&&this.still>3.2&&this.side<=0){this.side=.8;this.still=0;this.key='';}if(this.side>0){this.side-=dt;const a=this.clock*4;return {x:Math.sin(a)*.7,z:Math.cos(a)*.7,act:false};}
  if(rig){
   // Hold it until the stack balances on the wheels, then ease off.
   if(rig.tipping){this.out=1.4;return rig.cart.tilt<MOVER.balance-.03?{...STILL,act:true}:STILL;}
   if(j.grip(rig)){this.out=1.4;return {...STILL,act:true};}
  }else if(j.offer())return {...STILL,act:true};
  const dock=rig?j.dock(rig):null,load=!!rig&&!!j.load(rig);
  // Out of the place it is in first, straight back.
  if(this.out>0){this.out-=dt;return {x:-Math.sin(b.yaw)*.9,z:-Math.cos(b.yaw)*.9,act:false};}
  // The crew take theirs back out of everybody's way when there is nothing more to move.
  const off=rig&&rig===j.ride&&!dock&&!load?j.wayOut():null;if(off!==null)return {x:Math.sin(off)*.9,z:Math.cos(off)*.9,act:false};
  // So does the player's, if it would be left standing in front of the bay with somebody else still to come.
  const home=!rig||load?null:rig!==j.ride?CARTS[j.rigs.indexOf(rig)-1]:h.stage==='chairs'&&h.crew.length&&b.x>3.8?TROLLEY_HOME:null;if(rig&&!dock&&(!home||gap(b,home)<.45))return load?STILL:{...STILL,letGo:true};
  // Boxed in on the way back and nothing on it: they leave it where it stands, or everybody would be waiting for them.
  this.going=rig&&rig!==j.ride&&!dock&&!load?this.going+dt:0;if(this.going>9)return {...STILL,letGo:true};
  const pose=dock?dock.pose:{...BIN_OUT},from=dock?dock.from:home??BIN_OUT,solids=j.solidsFor(rig);
  // No nearer for a good while: something is in the way. A chair gets moved; anything else, back off and come again.
  const far=gap(b,from),goal=(dock?.id??'home')+load;if(goal!==this.goal||far<this.best-.15){this.goal=goal;this.best=far;this.grind=0;}else this.grind+=dt;
  if(this.grind>8){this.grind=0;this.best=1e9;if(rig&&loose(h).some(c=>gap(c,b)<2.2)){this.shut=true;return {...STILL,letGo:true};}this.out=1.15;return STILL;}
  if(dock){const f=j.fit(dock,rig!);
   // At the place but facing away from it: come about on the spot in front, then go in.
   if(f.turn>1.2&&gap(b,from)<.9){const w=b.yaw+Math.sign(turned(pose.yaw-b.yaw)||1)*1.05;return {x:Math.sin(w)*.6,z:Math.cos(w)*.6,act:false};}
   if(f.turn<=1.2&&f.along<.3&&f.along>-1.7&&Math.abs(f.across)<.4){
    // Not lined up by the time the arms reach the chairs: back off and have another go.
    if(f.along>-.72&&(Math.abs(f.across)>.12||f.turn>.2)){this.out=.9;return STILL;}
    const lead=ahead(pose,0,.5),x=lead.x-b.x,z=lead.z-b.z,l=Math.hypot(x,z)||1,k=f.turn>.35?.3:clamp(-f.along*.6,.3,.65);return {x:x/l*k,z:z/l*k,act:false};}}
  this.age+=dt;const key=(rig?'t':'b')+from.x.toFixed(1)+from.z.toFixed(1);if(key!==this.key||this.age>.6){this.key=key;this.age=0;const way=(rig?[WIDE,.86,.6]:[.72,.58]).reduce<Point[]|null>((w,r)=>w??wayAcross(b,from,solids,r),null);this.path=way??[];if(!way&&still>1.5&&rig&&loose(h).length){this.shut=true;if(!load)return {...STILL,letGo:true};}}
  while(this.path.length>1&&gap(b,this.path[0])<.4)this.path.shift();const p=this.path[0];if(!p)return STILL;const x=p.x-b.x,z=p.z-b.z,l=Math.hypot(x,z)||1,d=Math.abs(turned(Math.atan2(x,z)-b.yaw)),k=clamp(1-d*.5,.3,1)*(this.path.length>1?.95:clamp(l*.8,.3,.95));
  // Facing the wrong way with a fair way to go: come about, do not walk it all the way backwards.
  if(d>1.5&&l>.7){
   /* Not with a stack or a wall within arm's length: whoever pushes would be swung in behind it. Straight back first, while there is room, a stride at most and not again half way round. */if(rig&&!load&&!this.about&&this.eased<1.4&&!pedestrianClear(b,solids,1.02)&&!j.blocks(rig,{...ahead(b,0,-.2),yaw:b.yaw})){this.eased+=dt;return {x:-Math.sin(b.yaw)*.8,z:-Math.cos(b.yaw)*.8,act:false};}
   this.about||=Math.sign(turned(Math.atan2(x,z)-b.yaw)||1);const w=b.yaw+this.about*1.2;return {x:Math.sin(w)*.7,z:Math.cos(w)*.7,act:false};}
  this.about=this.eased=0;return {x:x/l*k,z:z/l*k,act:false};
 }
}
