import {pedestrianClear,pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
/** The forklift's way between its parking place and a carrier: nose first there,
 * and back the same way in reverse. Game movement only. */
export type ForkPose={x:number;z:number;yaw:number;roll:number};
export type ForkWay={/** metres, and more for the turns */length:number;at(along:number):ForkPose};
/** Beside the stage, clear of the pit, both carriers and the crew, and never
 * behind the buttons on a phone held sideways. */
export const FORK_PARK={x:6.9,z:-3.3,yaw:0} as const;
/** What it covers in its own frame: the body, then the forks ahead of it. */
export const FORK_FOOT=[{hx:.62,z0:-1.45,z1:1.45},{hx:.38,z0:1.45,z1:2.67}] as const;
const STEP=.05,/** a radian of turning takes as long as this many metres */BEND=1.1;
type Spot={x:number;z:number};
/** Metres between one thing and the forklift standing at a pose; 0 when they touch. */
function room(p:Spot&{yaw:number},b:PedestrianSolid){
 let least=9;const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),fc=Math.cos(p.yaw),fn=Math.sin(p.yaw);
 // Points all round the thing against the forklift, then the forklift's own corners against the thing.
 for(let i=0;i<=12;i++)for(const [lx,lz] of [[(i/6-1)*b.halfX,-b.halfZ],[(i/6-1)*b.halfX,b.halfZ],[-b.halfX,(i/6-1)*b.halfZ],[b.halfX,(i/6-1)*b.halfZ]]){const dx=b.x+lx*c+lz*n-p.x,dz=b.z-lx*n+lz*c-p.z,x=dx*fc-dz*fn,z=dx*fn+dz*fc;for(const f of FORK_FOOT)least=Math.min(least,Math.hypot(Math.max(0,Math.abs(x)-f.hx),Math.max(0,f.z0-z,z-f.z1)));}
 for(const f of FORK_FOOT)for(const x of [-f.hx,f.hx])for(const z of [f.z0,(f.z0+f.z1)/2,f.z1]){const dx=p.x+x*fc+z*fn-b.x,dz=p.z-x*fn+z*fc-b.z;least=Math.min(least,Math.hypot(Math.max(0,Math.abs(dx*c-dz*n)-b.halfX),Math.max(0,Math.abs(dx*n+dz*c)-b.halfZ)));}
 return least;
}
/** Ends at (x,z) facing the lorry (-x), lined up before the forks reach the
 * carrier. Of a few ways round it takes a short one with room all the way. */
export function forkWay(x:number,z:number,solids:readonly PedestrianSolid[]):ForkWay{
 const from={x:FORK_PARK.x,z:FORK_PARK.z},out={x:from.x,z:from.z+.8};let best:ForkWay|null=null,gap=-1,cost=0;
 for(const straight of [3.4,2.4,1.6,1.1])for(const wide of [1.2,.9,.72])for(const turn of [3.2,1.8,1.3])for(const slant of [0,1,1.5]){
  // Slanting in from the open side keeps the forks from swinging over a run beside the line.
  const lined={x:x+straight,z},entry=slant?{x:lined.x+2.4,z:z+slant}:lined;if(!pedestrianClear(lined,solids,wide)||!pedestrianClear(entry,solids,wide))continue;const mid=pedestrianRoute(out,entry,solids,wide);if(!mid)continue;
  const way=curve([from,...mid,...slant?[lined]:[],{x,z}],turn);let least=.15;for(let m=0;m<=way.length&&least>=gap;m+=.1){const p=way.at(m);for(const b of solids)least=Math.min(least,room(p,b));}
  const price=way.length+(straight<2?2:0);if(least>gap||least===gap&&price<cost){best=way;gap=least;cost=price;}
 }
 return best??curve([from,out,{x:x+1.6,z},{x,z}],1.5);
}
function curve(line:Spot[],turn:number):ForkWay{
 const raw:Spot[]=[];
 line.slice(1).forEach((b,i)=>{const a=line[i],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(l/STEP));if(l<1e-6)return;for(let k=0;k<n;k++)raw.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n});});raw.push(line.at(-1)!);
 // Corners become curves: every point is the mean of the way either side of it.
 let way=raw;const N=raw.length-1,reach=Math.round(turn/STEP/2);
 for(let pass=0;pass<2;pass++){const sx=[0],sz=[0];for(const p of way){sx.push(sx.at(-1)!+p.x);sz.push(sz.at(-1)!+p.z);}way=way.map((_,i)=>{const w=Math.min(reach,i,N-i),n=2*w+1;return {x:(sx[i+w+1]-sx[i-w])/n,z:(sz[i+w+1]-sz[i-w])/n};});}
 const yaw=way.map((_,i)=>{const a=way[Math.max(0,i-2)],b=way[Math.min(N,i+2)];return Math.atan2(b.x-a.x,b.z-a.z);}),spin=(i:number)=>Math.atan2(Math.sin(yaw[i]-yaw[i-1]),Math.cos(yaw[i]-yaw[i-1]));
 // Slower where it turns: the way is as long as it takes.
 const run=[0],far=[0];for(let i=1;i<=N;i++){const d=Math.hypot(way[i].x-way[i-1].x,way[i].z-way[i-1].z);far.push(far[i-1]+d);run.push(run[i-1]+d+BEND*Math.abs(spin(i)));}
 return {length:run[N],at(m){m=Math.max(0,Math.min(run[N],m));let i=1;while(i<N&&run[i]<m)i++;const f=run[i]>run[i-1]?(m-run[i-1])/(run[i]-run[i-1]):0,a=way[i-1],b=way[i];return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw:yaw[i-1]+spin(i)*f,roll:(far[i-1]+(far[i]-far[i-1])*f)/.3};}};
}
/** Seconds for it: pulls away and stops gently, a fast walk in between. */
export const forkSeconds=(way:ForkWay)=>way.length/1.75+.4;
