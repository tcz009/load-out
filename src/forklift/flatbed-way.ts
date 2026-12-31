import {depth,machineBoxes,wrap,type Box,type Machine,type Pose,type Seat} from './flatbed-yard';

/** A stretch of driving in one direction. */
export interface Leg{back:boolean;path:(Place&{/** steering that belongs to the bend up to here */turn:number})[]}
export interface Place{x:number;z:number;heading:number}
export interface WayAsk{machine:Machine;seat:Seat|null;/** height of the forks on the way */forks:number;solids:readonly Box[];/** tightest circle it can turn in, metres */turn:number;/** it went wrong before: a wider berth, if there is one */care?:boolean}
const STEP=.5,CELL=.4;
/** The shortest way there these machines can steer, forwards and in reverse, clear of everything solid. Null when there is none. */
export const wayTo=(from:Place,to:Place,ask:WayAsk):Leg[]|null=>atOnce(findWay(from,to,ask));
/** The same, a little at a time: it stops for breath so that a phone can draw a picture in between. */
export function* findWay(from:Place,to:Place,ask:WayAsk):Slow<Leg[]|null>{return (ask.care?yield* search(from,to,ask,.8,.38):null)??(yield* search(from,to,ask,.3,.2))??(yield* search(from,to,ask,.8,.13))??(yield* search(from,to,ask,1.2,.06));}
export type Slow<R>=Generator<void,R,void>;
export function atOnce<R>(work:Slow<R>):R{for(;;){const n=work.next();if(n.done)return n.value;}}
/** How far it is to `to` from anywhere, going round things instead of through them. */
function distances(to:Place,{solids,machine,forks}:WayAsk):(p:{x:number;z:number})=>number{
 const G=.5,X0=-14,Z0=-9.5,W=57,H=40,far=new Float32Array(W*H).fill(1e6),shut=new Uint8Array(W*H),r=machine.hw*.9;
 for(const s of solids){if(s.y0>=forks+.5)continue;const c=Math.cos(s.yaw),n=Math.sin(s.yaw),e=Math.hypot(s.hw,s.hd)+r;
  for(let j=Math.max(0,Math.floor((s.z-e-Z0)/G));j<=Math.min(H-1,Math.ceil((s.z+e-Z0)/G));j++)for(let i=Math.max(0,Math.floor((s.x-e-X0)/G));i<=Math.min(W-1,Math.ceil((s.x+e-X0)/G));i++){const dx=X0+i*G-s.x,dz=Z0+j*G-s.z;if(Math.hypot(Math.max(0,Math.abs(dx*c-dz*n)-s.hw),Math.max(0,Math.abs(dx*n+dz*c)-s.hd))<r)shut[j*W+i]=1;}}
 const at=(p:{x:number;z:number})=>Math.max(0,Math.min(H-1,Math.round((p.z-Z0)/G)))*W+Math.max(0,Math.min(W-1,Math.round((p.x-X0)/G)));
 // Out from the goal in rings, a few times over until nothing gets shorter.
 let ring=[at(to)];far[ring[0]!]=0;while(ring.length){const next:number[]=[];for(const k of ring){const i=k%W,j=(k-i)/W;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){if(!a&&!b||i+a<0||i+a>=W||j+b<0||j+b>=H)continue;const q=(j+b)*W+i+a,d=far[k]!+G*(a&&b?1.414:1);if(shut[q]||d>=far[q]!-1e-4)continue;far[q]=d;next.push(q);}}ring=next;}
 return p=>{const d=far[at(p)]!;return d<1e5?Math.max(0,d-.5):0;};
}
/** `tight` is how far it may squeeze past things before it has to keep its distance. */
function* search(from:Place,to:Place,ask:WayAsk,tight:number,room:number):Slow<Leg[]|null>{
 const D=STEP/ask.turn,TURNS=Math.round(2*Math.PI/D),wide=(room:number):Machine=>({hw:ask.machine.hw+room,rear:ask.machine.rear+room,face:ask.machine.face,tip:ask.machine.tip+(ask.seat?0:room)}),snug=wide(0),easy=wide(room);
 const seat=(room:number)=>ask.seat&&{...ask.seat,hw:ask.seat.hw+room,hd:ask.seat.hd+room},snugSeat=seat(0),easySeat=seat(room);
 const long=Math.max(ask.machine.tip,ask.seat?ask.seat.ahead+Math.hypot(ask.seat.hw,ask.seat.hd):0)+room,near=ask.solids.filter(s=>s.y0<ask.forks+(ask.seat?.height??0)||s.y0<2.6).map(s=>({s}));
 // A long wall is far away long before its middle is, so it is measured to its edge.
 const reach=(q:{s:Box},p:Place)=>{const c=Math.cos(q.s.yaw),n=Math.sin(q.s.yaw),dx=p.x-q.s.x,dz=p.z-q.s.z,x=Math.max(0,Math.abs(dx*c-dz*n)-q.s.hw),z=Math.max(0,Math.abs(dx*n+dz*c)-q.s.hd);return x*x+z*z<long*long;};
 const clear=(p:Place,far:boolean)=>{let b:Box[]|null=null;for(const q of near){if(!reach(q,p))continue;b??=machineBoxes(far?easy:snug,{...p,shift:0},ask.forks,far?easySeat:snugSeat);for(const m of b)if(depth(m,q.s)>.004)return false;}return true;};
 if(!clear(to,false))return null;
 type N=Place&{g:number;f:number;up:N|null;dir:1|-1;turn:number};
 const key=(p:Place)=>Math.round(p.x/CELL)*1e6+Math.round(p.z/CELL)*1e3+((Math.round(p.heading/D)%TURNS)+TURNS)%TURNS;
 const round=distances(to,ask),guess=(p:Place)=>1.3*Math.max(round(p),Math.hypot(p.x-to.x,p.z-to.z),Math.abs(wrap(p.heading-to.heading))*ask.turn);
 const there=(p:Place)=>{const c=Math.cos(to.heading),s=Math.sin(to.heading),dx=p.x-to.x,dz=p.z-to.z;return Math.abs(wrap(p.heading-to.heading))<.14&&Math.abs(dx*c-dz*s)<.2&&Math.abs(dx*s+dz*c)<.35;};
 const heap:N[]=[],push=(n:N)=>{let i=heap.push(n)-1;while(i){const u=(i-1)>>1;if(heap[u]!.f<=n.f)break;heap[i]=heap[u]!;i=u;}heap[i]=n;},pop=()=>{const top=heap[0]!,n=heap.pop()!;if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1]!.f<heap[c]!.f)c++;if(heap[c]!.f>=n.f)break;heap[i]=heap[c]!;i=c;}heap[i]=n;}return top;};
 const best=new Map<number,number>(),closed=new Set<number>();push({x:from.x,z:from.z,heading:from.heading,g:0,f:guess(from),up:null,dir:1,turn:0});let end:N|null=null;
 for(let tries=0;heap.length&&tries<9000;tries++){
  if(tries%24===23)yield;const n=pop();if(there(n)){end=n;break;}const id=key(n);if(closed.has(id))continue;closed.add(id);
  for(const dir of [1,-1] as const)for(const turn of [0,1,-1]){
   const mid=n.heading+dir*turn*D/2,p={x:n.x+Math.sin(mid)*STEP*dir,z:n.z+Math.cos(mid)*STEP*dir,heading:n.heading+dir*turn*D},q=key(p);if(closed.has(q))continue;
   const g=n.g+STEP*(dir<0?1.1:1)+(n.up&&dir!==n.dir?1.5:0)+(turn!==n.turn?.12:0)+(turn?.05:0);if(g>=(best.get(q)??Infinity)-1e-6||!clear(p,n.g>=tight))continue;
   best.set(q,g);push({...p,g,f:g+guess(p),up:n,dir,turn});}
 }
 if(!end)return null;
 const nodes:N[]=[];for(let n:N|null=end;n;n=n.up)nodes.unshift(n);
 const legs:Leg[]=[];for(let i=1;i<nodes.length;){const dir=nodes[i]!.dir,path=[{x:nodes[i-1]!.x,z:nodes[i-1]!.z,heading:nodes[i-1]!.heading,turn:nodes[i]!.turn}];while(i<nodes.length&&nodes[i]!.dir===dir){path.push({x:nodes[i]!.x,z:nodes[i]!.z,heading:nodes[i]!.heading,turn:nodes[i]!.turn});i++;}legs.push({back:dir<0,path});}
 return legs;
}

/** Drives along the legs with the ordinary stick. */
export class Follow{
 private leg=0;private at=0;
 constructor(private readonly legs:Leg[]){}
 get over(){return this.leg>=this.legs.length;}
 /** Metres left on the last stretch, or far when there are more to come. */
 get left(){const l=this.legs[this.leg];if(!l||this.leg<this.legs.length-1)return l?99:0;let d=0;for(let i=this.at+1;i<l.path.length;i++)d+=Math.hypot(l.path[i]!.x-l.path[i-1]!.x,l.path[i]!.z-l.path[i-1]!.z);return d;}
 /** How far the machine has strayed from its line. */
 off=0;
 step(p:Pose,speed:number):{throttle:number;steer:number}{
  const l=this.legs[this.leg];if(!l)return {throttle:0,steer:0};
  const {path}=l,s=Math.sin(p.heading),c=Math.cos(p.heading),way=l.back?-1:1;
  // On to the next piece once the machine is past the end of this one.
  const past=(i:number)=>{const q=path[i]!;return ((q.x-p.x)*Math.sin(q.heading)+(q.z-p.z)*Math.cos(q.heading))*way;};
  while(this.at<path.length-2&&past(this.at+1)<.02)this.at++;
  const a=path[this.at]!,b=path[this.at+1]??a,togo=past(this.at+1),t=Math.max(0,Math.min(1,1-togo/(Math.hypot(b.x-a.x,b.z-a.z)||1)));
  if(this.at>=path.length-2&&togo<.05){if(Math.abs(speed)<.12){this.leg++;this.at=0;}return {throttle:0,steer:0};}
  const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,heading=a.heading+(b.heading-a.heading)*t,across=(x-p.x)*c-(z-p.z)*s;this.off=Math.abs(across);
  const want=wrap(heading+way*Math.atan(across*1.3)-p.heading),later=path[Math.min(path.length-1,this.at+(t>.6?2:1))]!.turn;
  let rest=togo;for(let k=this.at+2;k<path.length;k++)rest+=Math.hypot(path[k]!.x-path[k-1]!.x,path[k]!.z-path[k-1]!.z);
  const go=Math.max(.14,Math.min(later?.45:.65,rest*.26+.08))*(1-.5*Math.min(1,Math.abs(want)));
  return {throttle:way*go,steer:Math.max(-1,Math.min(1,later*.92+way*want*2.4))};
 }
}
