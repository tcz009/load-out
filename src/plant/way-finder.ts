import {forward,line,overlaps,type Solid} from './forklift-motion';
import {lineUp,type LiftInput,type Rect,type Spot} from './platform-lift';
/** Finds a clear way across a real floor for any machine with a fixed back axle
 * and steered front wheels, and drives it with the same levers the player has.
 * Pure game maths in metres. The scissor lift and the cherry picker share it. */
export type Place={x:number;z:number;heading:number};
type Node=Place&{gear:1|-1;cost:number;from:Node|null;turn:number;rank:number};
export type Leg={gear:1|-1;points:Place[]};
export type Roller={
 maxSteer:number;wheelbase:number;/** back axle behind the middle */axle:number;
 /** wheel angles it tries */turns:readonly number[];/** metres tried at a time, and the grid it remembers */step:number;cell:number;
 /** nothing whose underside is above this can be met on the move */tall:number;/** furthest corner from the middle, for a quick no */span:number;
 /** footprint on the move */shape(p:Place,gap:number):Rect;
 /** how far ahead it looks along the way when it steers */reach:number;/** metres over which it slows to a stop */ease:number;
 /** longest straight run on to the mark, and how much wider than the scissor lift it may line up for it */run?:number;line?:number;
 /** what a change between forward and reverse costs, in metres of driving: 1.1 when left out */change?:number;/** and a metre backwards, next to one forwards: 1.7 when left out */back?:number;
 /** turning circles, in metres, for one flowing sweep all the way on to the mark: it tries that from everywhere it looks, which saves shuffling. Left out: straight runs only */sweep?:readonly number[];
 /** places it would rather not hang about in, like a walkway: 0 is fine, 1 is only to pass straight over */wary?(p:Place):number;
};
/** Move the fixed back axle by one arc: `go` is front wheel travel, `steer` its angle. */
export function rollBy(p:Place,go:number,steer:number,r:{wheelbase:number;axle:number}):Place{
 const turn=-go*Math.sin(steer)/r.wheelbase,rear=go*Math.cos(steer),bx=p.x-r.axle*Math.sin(p.heading),bz=p.z-r.axle*Math.cos(p.heading),mid=p.heading+turn/2,heading=p.heading+turn;
 const x=bx+rear*Math.sin(mid),z=bz+rear*Math.cos(mid);return {x:x+r.axle*Math.sin(heading),z:z+r.axle*Math.cos(heading),heading};
}
/** One sweep in one gear: round, straight, round the other way or the same, and a straight run in. In places of the middle, or null when it does not go. */
function* sweeps(k:Roller,from:Place,to:Spot,gear:1|-1):Generator<Place[],void,void>{
 const T=Math.PI*2,mod=(a:number)=>((a%T)+T)%T,turn=gear>0?0:Math.PI,rear=(p:Place)=>({x:p.x-k.axle*Math.sin(p.heading),z:p.z-k.axle*Math.cos(p.heading),h:p.heading+turn}),a=rear(from);
 for(const run of [2.4,1.2])for(const r of k.sweep??[]){const e=rear(to),ex=e.x-Math.sin(e.h)*run,ez=e.z-Math.cos(e.h)*run;
  for(const s1 of [1,-1])for(const s2 of [1,-1]){
   // Middles of the two circles; + turns its heading up.
   const cx=a.x+s1*r*Math.cos(a.h),cz=a.z-s1*r*Math.sin(a.h),dx=ex+s2*r*Math.cos(e.h)-cx,dz=ez-s2*r*Math.sin(e.h)-cz,d=Math.hypot(dx,dz),line=Math.atan2(dx,dz);let go=d,h=line;
   if(s1!==s2){if(d<2*r)continue;go=Math.sqrt(d*d-4*r*r);h=line+s1*Math.atan2(2*r,go);}
   const t1=mod(s1*(h-a.h)),t2=mod(s2*(e.h-h)),turned=(n:number)=>n>T-.02?0:n,w1=turned(t1),w2=turned(t2);if(w1+w2>Math.PI*1.25)continue;
   const out:Place[]=[];let x=a.x,z=a.z,hd=a.h;const put=()=>{const g=hd-turn;out.push({x:x+k.axle*Math.sin(g),z:z+k.axle*Math.cos(g),heading:g});};
   for(const [len,c] of [[w1*r,s1/r],[go,0],[w2*r,s2/r],[run,0]] as const){const n=Math.max(1,Math.round(len/.3)),l=len/n;if(len<.01)continue;for(let i=0;i<n;i++){const mid=hd+c*l/2,q=c?2*Math.sin(Math.abs(c)*l/2)/Math.abs(c):l;x+=q*Math.sin(mid);z+=q*Math.cos(mid);hd+=c*l;put();}}
   yield out;
  }}
}
const HEADS=24,/** how hard it heads for the mark: more is quicker to work out, less is a shorter drive */LEAN=1.8,/** how many more places it looks at once it has one way, for a better one */LOOK=900;
class Heap{private a:Node[]=[];get size(){return this.a.length;}
 push(n:Node){const a=this.a;let i=a.length;a.push(n);while(i){const p=i-1>>1;if(a[p].rank<=n.rank)break;a[i]=a[p];i=p;}a[i]=n;}
 pop(){const a=this.a,top=a[0],n=a.pop()!;if(a.length){let i=0;for(;;){let c=i*2+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1].rank<a[c].rank)c++;if(a[c].rank>=n.rank)break;a[i]=a[c];i=c;}a[i]=n;}return top;}}
const fits=(k:Roller,p:Place,solids:readonly Solid[],gap:number)=>{const r=k.shape(p,gap);for(const s of solids){const reach=Math.hypot(s.hx,s.hz)+k.span;if(Math.abs(s.x-p.x)>reach||Math.abs(s.z-p.z)>reach)continue;if(overlaps(r,{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0}))return false;}return true;};
/** Yields now and then, so a phone can spread the thinking over a few frames.
 * Returns the legs, forward and reverse, or null when there is no way. */
export function* findWay(k:Roller,from:Place,to:Spot,solids:readonly Solid[],gap=.13):Generator<void,Leg[]|null,void>{
 const STEP=k.step,wide=k.line??1,floor=solids.filter(s=>(s.y0??0)<k.tall),key=(p:Place)=>{const h=((Math.round(p.heading/(Math.PI*2)*HEADS)%HEADS)+HEADS)%HEADS;return (Math.round(p.x/k.cell)+100)*100000+(Math.round(p.z/k.cell)+100)*100+h;};
 const f=forward(to.heading),open=new Heap(),best=new Map<number,number>(),closed=new Set<number>();
 const ahead=(p:Place)=>{const e=lineUp(p,to);return Math.hypot(e.across,e.along)*1.02+Math.abs(e.yaw)*.55+Math.min(1.2,Math.abs(e.across))*.6;};
 // Already wedged close to something: allow the gap it has.
 const room=fits(k,from,floor,gap)?gap:fits(k,from,floor,.04)?.04:0;
 const start:Node={x:from.x,z:from.z,heading:from.heading,gear:1,cost:0,from:null,turn:0,rank:ahead(from)};open.push(start);let count=0,end:Node|null=null,best1:{cost:number;from:Node;gear:1|-1;path:Place[]}|null=null,since=0;
 while(open.size){
  const n=open.pop(),id=key(n)*2+(n.gear>0?1:0);if(closed.has(id))continue;closed.add(id);if(++count%30===0)yield;if(count>60000)break;
  if(k.sweep){if(best1&&++since>LOOK)break;
   for(const gear of [1,-1] as const)for(const path of sweeps(k,n,to,gear)){let d=0,q:Place=n;for(const p of path){d+=Math.hypot(p.x-q.x,p.z-q.z);q=p;}const cost=n.cost+d*(gear<0?k.back??1.7:1)+(gear!==n.gear&&n.from?(k.change??1.1)+7*(k.wary?.(n)??0):0);if(best1&&cost>=best1.cost)continue;if(path.every((p,i)=>fits(k,p,floor,i>path.length-9?Math.min(room,.05):room)))best1={cost,from:n,gear,path};}
   if(best1&&n.cost>=best1.cost)continue;}
  // Straight on to the mark, or straight back on to it, from anywhere on its line.
  const e=lineUp(n,to),run=Math.abs(e.along),easy=Math.min(1,run/(1.6*wide));if(run<(k.run??3.2)&&Math.abs(e.across)<.05+.1*easy*wide&&Math.abs(e.yaw)<.06+.12*easy){let ok=true;for(let s=0;s<run&&ok;s+=.2)ok=fits(k,{x:to.x+f.x*s*Math.sign(e.along),z:to.z+f.z*s*Math.sign(e.along),heading:to.heading},floor,Math.min(room,.05));if(ok&&(run>.5||n===start)){end=n;break;}}
  for(const gear of [1,-1] as const)for(const turn of k.turns){
   const m=rollBy(n,gear*STEP,turn,k);if(!fits(k,m,floor,room)||!fits(k,rollBy(n,gear*STEP/2,turn,k),floor,room))continue;
   const cost=n.cost+STEP*(gear<0?(k.back??1.7):1)*(1+Math.abs(turn)*.22)+(gear!==n.gear&&n.from?(k.change??1.1)+7*(k.wary?.(n)??0):0)+Math.abs(turn-n.turn)*.12+(fits(k,m,floor,room+.16)?0:.14)+(k.wary?.(m)??0)*.35,kk=key(m)*2+(gear>0?1:0);
   if(closed.has(kk)||(best.get(kk)??Infinity)<=cost)continue;best.set(kk,cost);open.push({...m,gear,turn,cost,from:n,rank:cost+LEAN*ahead(m)});
  }
 }
 if(best1&&(!end||best1.cost<=end.cost))end=best1.from;else best1=null;
 if(!end)return null;
 const nodes:Node[]=[];for(let n:Node|null=end;n;n=n.from)nodes.unshift(n);
 const legs:Leg[]=[];nodes.forEach((n,i)=>{const gear=i?n.gear:nodes[1]?.gear??1;let l=legs[legs.length-1];if(!l||l.gear!==gear){const last=l?.points[l.points.length-1];l={gear,points:last?[last]:[]};legs.push(l);}l.points.push({x:n.x,z:n.z,heading:n.heading});});
 if(best1){const l=legs[legs.length-1],end=best1.from,b=best1;if(!l||l.points.length<2&&legs.length<2)return [{gear:b.gear,points:[{x:from.x,z:from.z,heading:from.heading},...b.path]}];if(l.gear===b.gear)l.points.push(...b.path);else legs.push({gear:b.gear,points:[{x:end.x,z:end.z,heading:end.heading},...b.path]});return legs;}
 const last={x:to.x,z:to.z,heading:to.heading},tail=line(end,to,.3).slice(1,-1).map(p=>({x:p.x,z:p.z,heading:to.heading}));if(Math.hypot(end.x-to.x,end.z-to.z)>.03){const gear:1|-1=lineUp(end,to).along>0?-1:1,l=legs[legs.length-1];if(l&&(l.gear===gear||l.points.length<2)){l.gear=gear;l.points.push(...tail,last);}else legs.push({gear,points:[{x:end.x,z:end.z,heading:end.heading},...tail,last]});}
 return legs;
}
export function findWayNow(k:Roller,from:Place,to:Spot,solids:readonly Solid[],gap?:number){const g=findWay(k,from,to,solids,gap);for(;;){const r=g.next();if(r.done)return r.value;}}
/** Follows legs with the back axle, slowing into turns and stops. */
export class WayDriver{
 private leg=0;private at=0;done=false;
 constructor(readonly k:Roller,readonly legs:Leg[]){}
 /** Metres to the end of this leg. */
 private left(p:Place){const l=this.legs[this.leg],pts=l.points;let n=Math.hypot(pts[this.at].x-p.x,pts[this.at].z-p.z);for(let i=this.at;i+1<pts.length;i++)n+=Math.hypot(pts[i+1].x-pts[i].x,pts[i+1].z-pts[i].z);return n;}
 /** Places it will be in over the next few metres. */
 coming(metres:number){const pts=this.legs[this.leg]?.points??[];return pts.slice(this.at+1,this.at+2+Math.ceil(metres/this.k.step));}
 /** Every place still to come, this leg and the ones after it. */
 get rest():(Place&{gear:1|-1;leg:number})[]{return this.legs.slice(this.leg).flatMap((l,i)=>l.points.slice(i?1:this.at+1).map(q=>({...q,gear:l.gear,leg:this.leg+i})));}
 input(p:Place&{speed:number;steer:number}):LiftInput{
  const k=this.k,last=this.leg===this.legs.length-1;if(this.done||!this.legs.length){this.done=true;return {throttle:0,steer:0,lift:0};}
  const l=this.legs[this.leg],pts=l.points;while(this.at+1<pts.length&&Math.hypot(pts[this.at+1].x-p.x,pts[this.at+1].z-p.z)<=Math.hypot(pts[this.at].x-p.x,pts[this.at].z-p.z))this.at++;
  const end=pts[pts.length-1],f=forward(end.heading),past=((p.x-end.x)*f.x+(p.z-end.z)*f.z)*l.gear,left=this.left(p);
  if(this.at>=pts.length-2&&past>-.03||left<.05){if(Math.abs(p.speed)>.03)return {throttle:0,steer:p.steer/k.maxSteer,lift:0};if(last){this.done=true;return {throttle:0,steer:0,lift:0};}this.leg++;this.at=0;return {throttle:0,steer:0,lift:0};}
  // Aim the back axle at a point a little further along.
  const back=(q:Place)=>({x:q.x-k.axle*Math.sin(q.heading),z:q.z-k.axle*Math.cos(q.heading)}),r=back(p);let i=this.at;while(i+1<pts.length&&Math.hypot(back(pts[i]).x-r.x,back(pts[i]).z-r.z)<k.reach)i++;
  let goal=back(pts[i]);if(i===pts.length-1&&Math.hypot(goal.x-r.x,goal.z-r.z)<k.reach){const run=k.reach-Math.hypot(goal.x-r.x,goal.z-r.z);goal={x:goal.x+f.x*run*l.gear,z:goal.z+f.z*run*l.gear};}
  const dx=goal.x-r.x,dz=goal.z-r.z,s=Math.sin(p.heading),c=Math.cos(p.heading),across=dx*c-dz*s,d2=Math.max(.05,dx*dx+dz*dz);
  const want=Math.max(-k.maxSteer,Math.min(k.maxSteer,-Math.atan(2*across/d2*k.wheelbase))),off=Math.abs(want-p.steer);
  // Turn the wheels first, then roll: it can do that standing still.
  if(Math.abs(p.speed)<.05&&off>.3)return {throttle:0,steer:want/k.maxSteer,lift:0};
  const pace=Math.max(.14,Math.min(1,left/k.ease))*(1-.35*Math.min(1,Math.abs(want)/k.maxSteer))*(off>.35?.45:1);return {throttle:l.gear*pace,steer:want/k.maxSteer,lift:0};
 }
}
