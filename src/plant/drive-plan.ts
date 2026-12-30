import {F25,forward,overlaps,wrapAngle,type AssistStep,type ForkPose,type Pt,type Solid} from './forklift-motion';
/** Shortest way there and back a real machine can steer, forwards and in
 * reverse, clear of everything solid. Any job on the shared forklift can ask;
 * the answer is only a line for the ordinary stick to follow. */
export type Berth={x:number;z:number;/** the way it faces */h:number};
export type DriveAsk={solids:readonly Solid[];/** half the width of what is on the forks, and how far its front is from the machine's own origin */hx:number;front:number;/** Is this a place the job lets a machine be? */ok:(pose:ForkPose,body:Pt)=>boolean;/** what a metre forwards costs, when going backwards is the better way */ahead?:number;/** above 1 it looks less far afield: quicker to answer, and the way it finds may be a little longer */haste?:number;tries?:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export function driveWay(from:Berth,to:Berth,ask:DriveAsk):AssistStep[]|null{if(!opening(to,ask))return null;for(const step of [.45,.37,.52]){const way=search(from,to,ask,step);if(way)return way;}return null;}
type P=Berth;
/** The machine and its load standing at a place, as two boxes. */
const boxesAt=(p:P,{hx,front}:DriveAsk,room:number)=>{const f=forward(p.h),o={x:p.x-f.x*F25.frontAxle,z:p.z-f.z*F25.frontAxle},mid=(F25.rear+F25.face)/2,nose=(F25.face+front)/2;return [{x:o.x+f.x*mid,z:o.z+f.z*mid,hx:F25.half+room,hz:(F25.face-F25.rear)/2+room,yaw:p.h},{x:o.x+f.x*nose,z:o.z+f.z*nose,hx:hx+room,hz:(front-F25.face)/2+room,yaw:p.h}];};
/** Can it stand there at all? If something is in the place there is no way to it, and looking for one takes seconds. */
function opening(to:P,ask:DriveAsk){const f=forward(to.h);return [0,-.35,.35].some(d=>[0,-.14,.14].some(e=>{const b=boxesAt({x:to.x+f.x*d+f.z*e,z:to.z+f.z*d-f.x*e,h:to.h},ask,.01);return !ask.solids.some(s=>b.some(q=>overlaps(q,{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0})));}));}
function search(from:P,to:P,{solids,hx,front,ok,ahead=1,haste=1,tries:most=60000}:DriveAsk,L:number):AssistStep[]|null{
 const R=2.9,D=L/R,pose=(p:P):ForkPose=>{const f=forward(p.h);return {x:p.x-f.x*F25.frontAxle,z:p.z-f.z*F25.frontAxle,heading:p.h,speed:0,steer:0,roll:0,fork:.3,tilt:0,shift:0};};
 const free=(p:P,room:number)=>{const o=pose(p),f=forward(p.h),mid=(F25.rear+F25.face)/2,nose=(F25.face+front)/2,a={x:o.x+f.x*mid,z:o.z+f.z*mid,hx:F25.half+room,hz:(F25.face-F25.rear)/2+room,yaw:p.h},b={x:o.x+f.x*nose,z:o.z+f.z*nose,hx:hx+room,hz:(front-F25.face)/2+room,yaw:p.h};
  return ok(o,a)&&!solids.some(s=>{const r={x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0};return overlaps(a,r)||overlaps(b,r);});};
 type N=P&{g:number;f:number;up:N|null;dir:1|-1;turn:number};const key=(p:P)=>Math.round(p.x/.3)+','+Math.round(p.z/.3)+','+((Math.round(p.h/D)%Math.round(2*Math.PI/D)+Math.round(2*Math.PI/D))%Math.round(2*Math.PI/D));
 const guess=(p:P)=>haste*Math.max(gap(p,to),Math.abs(wrapAngle(p.h-to.h))*R),done=(p:P)=>Math.abs(wrapAngle(p.h-to.h))<.12&&Math.abs((p.x-to.x)*Math.cos(to.h)-(p.z-to.z)*Math.sin(to.h))<.16&&Math.abs((p.x-to.x)*Math.sin(to.h)+(p.z-to.z)*Math.cos(to.h))<.4;
 const heap:N[]=[],push=(n:N)=>{let i=heap.push(n)-1;while(i){const u=(i-1)>>1;if(heap[u].f<=n.f)break;heap[i]=heap[u];i=u;}heap[i]=n;},pop=()=>{const top=heap[0],n=heap.pop()!;if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=n.f)break;heap[i]=heap[c];i=c;}heap[i]=n;}return top;};
 const best=new Map<string,number>(),closed=new Set<string>();push({...from,g:0,f:guess(from),up:null,dir:1,turn:0});let end:N|null=null;
 for(let tries=0;heap.length&&tries<most;tries++){
  const n=pop();if(done(n)){end=n;break;}const id=key(n);if(closed.has(id))continue;closed.add(id);
  for(const dir of [1,-1] as const)for(const turn of [0,1,-1]){
   const h=n.h+dir*turn*D,m=forward(n.h+dir*turn*D/2),p={x:n.x+m.x*L*dir,z:n.z+m.z*L*dir,h},q=key(p);if(closed.has(q)||!free(p,n.g<1?.02:.14))continue;
   const g=n.g+L*(dir<0?1.08:ahead)+(n.up&&dir!==n.dir?1.6:0)+(turn!==n.turn?.12:0)+(turn?.05:0);if(g>=(best.get(q)??Infinity)-1e-6)continue;best.set(q,g);push({...p,g,f:g+guess(p),up:n,dir,turn});}
 }
 if(!end)return null;const nodes:N[]=[];for(let n:N|null=end;n;n=n.up)nodes.unshift(n);
 const steps:AssistStep[]=[];for(let i=1;i<nodes.length;){const dir=nodes[i].dir,path:Pt[]=[{x:nodes[i-1].x,z:nodes[i-1].z}];while(i<nodes.length&&nodes[i].dir===dir){path.push({x:nodes[i].x,z:nodes[i].z});i++;}steps.push({kind:'drive',path,reverse:dir<0,speed:dir<0?1.8:2.6});}
 return steps;
}
