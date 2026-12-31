import {F25,TRAVEL,ForkliftMotion,route,type AssistStep,type ForkPose,type Pt,type Solid} from '../plant/forklift-motion';
import {reverseRun,reverseSteps} from '../plant/reverse-run';
import type {Gait} from '../nye/hand-drive';
import {SITE_WALK} from '../render/pedestrian-actors';
import {LOADS} from './toilet-load';
import {DEEP,HALF,RUN_UP,type Kind,type Point,type Spot,type Unit} from './toilet-plan';
/** Trips on the forklift for whoever lets the toilet crew drive: only the same
 * stick and lever a player has. And what the machine may not drive through. */
const AXLE=F25.frontAxle,HOME_IN=1.1;
/** A site walk, slower with a load on. The player goes no faster than anybody else; `aside` is only for getting out from under a machine. */
export const PACE={walk:SITE_WALK,block:1.25,panel:1.2,pair:1.05,roll:1.35,pay:1.1,hose:1.3,turn:3.2,aside:2.2} as const;
export const GAIT={walk:{forward:PACE.walk,back:.9,turn:2.3},block:{forward:PACE.block,back:.8,turn:2},panel:{forward:PACE.panel,back:.8,turn:1.5},pair:{forward:PACE.pair,back:.8,turn:1.4},hose:{forward:PACE.hose,back:.7,turn:2},pay:{forward:PACE.pay,back:.7,turn:1.6}} as const satisfies Record<string,Gait>;
/** Height the forks go in at, and carry at. */
export const PICK=.106,CARRY=PICK+TRAVEL.load;
export const homeFor=(u:Unit):ForkPose=>({x:u.stock.x,z:u.stock.z-RUN_UP,heading:0,speed:0,steer:0,roll:0,fork:PICK,tilt:0,shift:0});
/** How far behind a unit's middle the machine stands with the forks home. */
export const standOff=(kind:Kind)=>LOADS[kind].hz+F25.tip-HOME_IN;
/** How the crew take one across: Tommy, 28 December 2026, is that they turn round
 * and reverse the whole way, then nose in for the last bit. 'forwards' is the
 * old way, load first. */
export const CREW_CARRY:'reverse'|'forwards'='reverse';
/** From home behind this unit, on to its mark, and back to home behind the next.
 * With `solids`, everything else on the ground, it goes across in reverse
 * wherever there is room to turn at both ends; without them, forwards. */
export function trip(u:Unit,mark:Spot,next?:Unit,solids?:readonly Solid[]):AssistStep[]{
 const back=standOff(u.kind),sx=u.stock.x,pick=u.stock.z-back+AXLE,set=mark.z-back+AXLE,home=u.stock.z-RUN_UP+AXLE,nx=(next??u).stock.x,p=(x:number,z:number):Pt=>({x,z}),ahead=back-AXLE,ways=solids?[.2,.12]:[],round=ways.reduce<ReturnType<typeof reverseRun>>((r,room)=>r??reverseRun(p(sx,pick),p(mark.x,set),0,LOADS[u.kind],ahead,solids!,room),null);
 return [{kind:'fork',top:PICK},{kind:'drive',path:route([p(sx,home),p(sx,pick-1.5)]),speed:2.8,forks:{top:TRAVEL.empty,end:PICK,by:1.6}},{kind:'fork',top:PICK},{kind:'drive',path:route([p(sx,pick-1.5),p(sx,pick)]),speed:.8},{kind:'pick'},{kind:'fork',top:CARRY},
  ...round?reverseSteps(round):[{kind:'drive' as const,path:route([p(sx,pick),p(sx,pick+2.4),p(mark.x,set-4.4),p(mark.x,set)]),speed:1.9}],{kind:'drop'},{kind:'fork',top:PICK},
  {kind:'drive',path:route([p(mark.x,set),p(mark.x,set-4.4),p(sx,pick+3),p(sx,pick-2.4),p(nx,home+1.4),p(nx,home)]),reverse:true,speed:1.9,forks:{top:TRAVEL.empty,from:1.6,end:PICK,by:1.8}}];
}
/** Where the machine stands, by its front wheels, to go straight in from behind: to pick a loose one up, or to nose on to a mark. */
export const behind=(kind:Kind,at:Spot,room:number):Pt&{h:number}=>{const h=Math.cos(at.yaw)<0?Math.atan2(Math.sin(at.yaw+Math.PI),Math.cos(at.yaw+Math.PI)):at.yaw,d=standOff(kind)-AXLE+room;return {x:at.x-Math.sin(h)*d,z:at.z-Math.cos(h)*d,h};};
/** In to a loose one, wherever it was left, and up to carrying height. */
export const collect=(kind:Kind,at:Spot):AssistStep[]=>[{kind:'fork',top:PICK},{kind:'drive',path:route([behind(kind,at,1.6),behind(kind,at,0)]),speed:.8},{kind:'pick'},{kind:'fork',top:CARRY}];
/** The last bit from behind the mark, and back to behind the next one. */
export function lastBit(u:Unit,mark:Spot,next?:Unit):AssistStep[]{const all=trip(u,mark,next),set=behind(u.kind,mark,0);return [{kind:'drive',path:route([behind(u.kind,mark,LAST),set]),speed:1.6},...all.slice(all.findIndex(q=>q.kind==='drop'))];}
export const LAST=4.4;
/** A unit as it stands this minute; `set` once it is on its mark. */
export type Standing=Readonly<{kind:Kind;at:Spot;set:boolean}>;
/** Everything the machine can hit: the other units, and the edges of the ground.
 * Plastic walls give a little, so a neat gap in the row can still be driven. */
export function yardSolids(units:readonly Standing[],room=hedges):Solid[]{
 return [...units.map((u):Solid=>{const inset=u.set?.035:0;return {id:u.set?'a toilet in the row':'a toilet waiting to go',x:u.at.x,z:u.at.z,hx:HALF[u.kind]-inset,hz:DEEP[u.kind]-inset,yaw:u.at.yaw,y1:2.35};}),...room];
}
/** Hedges round the ground. */
export const hedges:readonly Solid[]=[{id:'the hedge',x:-22,z:-16,hx:.3,hz:28},{id:'the hedge',x:24,z:-16,hx:.3,hz:28},{id:'the hedge',x:1,z:-43,hx:23,hz:.3},{id:'the path',x:1,z:9.6,hx:23,hz:.3}];
/** The one the player is going for: whatever stands nearest in front of the forks. */
export function pickTarget<L extends {unit:Unit;at:Spot}>(m:ForkliftMotion,loose:readonly L[]):L|undefined{
 const p=m.pose,s=Math.sin(p.heading),c=Math.cos(p.heading);
 return loose.map(o=>{const dx=o.at.x-p.x,dz=o.at.z-p.z,along=dx*s+dz*c,across=Math.abs(dx*c-dz*s);return {o,score:along<.6?99:Math.max(0,along-2)+across*2.2};}).sort((a,b)=>a.score-b.score)[0]?.o;
}

// ---- on foot ---------------------------------------------------------------
type Box=Readonly<{x0:number;x1:number;z0:number;z1:number}>;
const within=(p:Point,b:Box)=>p[0]>b.x0&&p[0]<b.x1&&p[1]>b.z0&&p[1]<b.z1;
function cuts(p:Point,q:Point,b:Box):boolean{let lo=0,hi=1;for(const [s,d,a,c] of [[p[0],q[0]-p[0],b.x0,b.x1],[p[1],q[1]-p[1],b.z0,b.z1]]){if(Math.abs(d)<1e-6){if(s<=a||s>=c)return false;continue;}const u=(a-s)/d,w=(c-s)/d;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));}return hi-lo>1e-3;}
/** Shortest walk through these corners that goes round every box, however many
 * stand together. A leg that starts or ends inside a box may cross that one. */
export function wayRound(corners:readonly Point[],boxes:readonly Box[]):Point[]{
 const e=.02,out:Point[]=[corners[0]],nodes=boxes.flatMap((b):Point[]=>[[b.x0-e,b.z0-e],[b.x1+e,b.z0-e],[b.x1+e,b.z1+e],[b.x0-e,b.z1+e]]).filter(p=>!boxes.some(b=>within(p,b)));
 const open=(p:Point,q:Point)=>!boxes.some(b=>!within(p,b)&&!within(q,b)&&cuts(p,q,b)),far=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 for(const q of corners.slice(1)){
  const p=out.at(-1)!;if(!open(p,q)){
   const all=[p,...nodes,q],best=all.map((_,i)=>i?Infinity:0),from=all.map(()=>-1),left=new Set(all.keys());
   while(left.size){let i=-1;for(const k of left)if(i<0||best[k]<best[i])i=k;if(best[i]===Infinity||i===all.length-1)break;left.delete(i);for(const k of left){const n=best[i]+far(all[i],all[k]);if(n<best[k]&&open(all[i],all[k])){best[k]=n;from[k]=i;}}}
   const way:Point[]=[];for(let k=from[all.length-1];k>0;k=from[k])way.unshift(all[k]);out.push(...way);
  }
  out.push(q);
 }
 return out;
}
