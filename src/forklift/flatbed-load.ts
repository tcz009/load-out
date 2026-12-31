import {CELL_M} from './jim-spot';
import {FLEET_BED_TOP} from './flatbed-sizes';
import {equipmentDef} from '../game/equipment';
import type {CargoState} from '../game/board';
import type {Vec3,Yaw} from '../game/types';
import {FORKS_DOWN,SHIFT_M,pocket,wrap,type Box,type Machine,type Pose} from './flatbed-yard';

/** A lorry as the driving sees it: where it stands, what is on it and how high its bed is there. */
export interface Lorry{x:number;state:CargoState;deck:(z:number,depth:number)=>number;/** how far out the side board hangs when it is down */board?:number;/** how far past the side board the forks get, in metres */forks?:number}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const halfWide=(l:Lorry)=>l.state.W*CELL_M/2,halfLong=(l:Lorry)=>l.state.D*CELL_M/2;
/** Where a place on the bed is in the yard. */
export function bedPlace(l:Lorry,pos:Vec3,dims:Vec3){
 const z=(pos[2]+dims[2]/2)*CELL_M-halfLong(l),base=l.deck(z,dims[2]*CELL_M)+pos[1]*CELL_M;
 return {x:l.x+(pos[0]+dims[0]/2)*CELL_M-halfWide(l),y:base+dims[1]*CELL_M/2,z,base};
}
/** The bed, the cab with its mirrors, and every load on it. */
export function lorryBoxes(l:Lorry):Box[]{
 const w=halfWide(l),d=halfLong(l),out:Box[]=[{x:l.x,z:d+1.575,yaw:0,hw:w+.37,hd:1.575,y0:0,y1:3.4,id:'cab'}];
 // One box for each height of bed.
 let from=0;for(let i=1;i<=l.state.D;i++){const at=(k:number)=>l.deck((k+.5)*CELL_M-d,CELL_M);if(i<l.state.D&&Math.abs(at(i)-at(from))<.01)continue;
  const z0=from*CELL_M-d-(from?0:.15),z1=i*CELL_M-d;out.push({x:l.x,z:(z0+z1)/2,yaw:0,hw:w,hd:(z1-z0)/2,y0:0,y1:at(from),id:'bed'});from=i;}
 if(l.board)out.push({x:l.x-(w+l.board)/2,z:0,yaw:0,hw:(l.board-w)/2,hd:d,y0:.55,y1:1.05,id:'bed'});
 for(const p of l.state.pieces){const dims=l.state.dimsOfPiece(p),q=bedPlace(l,p.pos,dims);out.push({x:q.x,z:q.z,yaw:0,hw:dims[0]*CELL_M/2,hd:dims[2]*CELL_M/2,y0:q.base,y1:q.base+dims[1]*CELL_M,id:p.uid});}
 return out;
}

/** Whether the forks can fetch a load standing here back from the open side: nothing may go down where it could never come off again. */
export function fetchable(l:Lorry,pos:Vec3,dims:readonly number[]){
 const [x,y,z]=pos,[w,h,d]=dims as [number,number,number];if(l.forks!==undefined&&(x+w/2)*CELL_M+Math.max(0,(l.board??0)-halfWide(l))>l.forks)return false;
 for(let a=0;a<x;a++)for(let b=z;b<z+d;b++)for(let c=y;c<y+h&&c<l.state.H;c++)if(l.state.getCell(a,c,b))return false;return true;
}
/** What the forks of a machine reach past the board, with a little to spare. */
export const forkReach=(m:Machine)=>m.tip-m.face-.08;

export interface SetDown{pos:Vec3;yaw:Yaw;x:number;y:number;z:number;/** the top of whatever it will stand on */base:number}
export type SetDownTry={place:SetDown}|{why:string};
/** Which quarter turn a load lies at, or null when it is too far off square. */
const quarterOf=(yaw:number)=>{const k=Math.round(yaw/(Math.PI/2));return Math.abs(wrap(yaw-k*Math.PI/2))>.42?null:((k%4)+4)%4 as Yaw;};
export const overBed=(l:Lorry,load:Box)=>Math.abs(load.x-l.x)<halfWide(l)+.1&&Math.abs(load.z)<halfLong(l)+.1;
/** The free place right under the load, as the player holds it. `reach` is how far off it may be, in cells. */
export function setDownAt(l:Lorry,typeId:string,load:Box,forks:number,reach=1):SetDownTry{
 const yaw=quarterOf(load.yaw);if(yaw===null)return {why:'Square up to the bed first.'};
 const dims=l.state.dimsOf(typeId,1,yaw),x=(load.x-l.x+halfWide(l))/CELL_M-dims[0]/2,z=(load.z+halfLong(l))/CELL_M-dims[2]/2;
 let best:SetDown|null=null,far=reach+.001,why='No room there. Try another part of the bed.',seen=9;
 for(let px=Math.floor(x-reach);px<=Math.ceil(x+reach);px++)for(let pz=Math.floor(z-reach);pz<=Math.ceil(z+reach);pz++){
  const off=Math.hypot(px-x,pz-z);if(off>=Math.max(far,best?0:seen))continue;
  if(px<0||pz<0||px+dims[0]>l.state.W||pz+dims[2]>l.state.D)continue;
  // Down onto the highest thing underneath.
  let top=0;for(let a=px;a<px+dims[0];a++)for(let b=pz;b<pz+dims[2];b++)for(let y=top;y<l.state.H;y++)if(l.state.getCell(a,y,b))top=Math.max(top,y+1);
  const pos:Vec3=[px,top,pz],at=bedPlace(l,pos,dims);if(at.base>forks+.06){if(off<seen){seen=off;why='Raise the forks a bit more.';}continue;}
  if(l.forks!==undefined&&(px+dims[0]/2)*CELL_M+Math.max(0,(l.board??0)-halfWide(l))>l.forks){if(off<seen){seen=off;why='Too far over: the forks could never fetch it back.';}continue;}
  const check=l.state.canPlace(typeId,pos,1,yaw);
  if(!check.ok){if(off<seen){seen=off;why=check.reason;}continue;}
  if(off<far){far=off;best={pos,yaw,...at};}
 }
 return best?{place:best}:{why};
}

export type PickState='ready'|'high'|'low'|'square'|'across'|'in'|'off';
/** What is still wrong with the forks for this load. */
export function pickState(m:Machine,p:Pose,forks:number,load:Box):PickState{
 const q=pocket(p,forks,load);if(!q||q.near<-.2||q.near>m.tip+3)return 'off';
 if(Math.abs(wrap(p.heading-q.heading))>.22)return 'square';
 if(Math.abs(q.across)>.26)return 'across';
 const up=forks-FORKS_DOWN-load.y0;if(up>.3)return 'high';if(up<-FORKS_DOWN)return 'low';
 return q.near+q.half>m.tip-.05?'in':'ready';
}
/** The load the player is driving at: ahead, roughly in line, and one the forks can go into from here. */
export function aimedAt(m:Machine,p:Pose,forks:number,loads:readonly Box[]):Box|null{
 let best:Box|null=null,least=Infinity;
 for(const l of loads){const q=pocket(p,forks,l);if(!q)continue;const on=q.near-m.face,turn=Math.abs(wrap(p.heading-q.heading));
  if(on<-.6||on>7||turn>1||Math.abs(q.across)>.6+Math.max(0,on)*.8)continue;
  const cost=Math.abs(q.across)*1.6+Math.max(0,on)*.5+turn+Math.abs(clamp(forks-FORKS_DOWN,0,9)-l.y0);if(cost<least){least=cost;best=l;}}
 return best;
}

/** A line to arrive on: through this point, facing this way. */
export interface Line{x:number;z:number;heading:number}
export const loadLine=(p:Pose,load:Box):Line|null=>{const q=pocket(p,0,load);return q&&{x:load.x,z:load.z,heading:q.heading};};
/** Square onto the bed at the point the player is heading for. The point is theirs; only the angle and the last few inches are helped. */
export function bedLine(l:Lorry,p:Pose,load:Box,spot:SetDown|null):Line|null{
 // The load may sit off the middle of the forks: it is the load that has to line up.
 const off=(load.x-p.x)*Math.cos(p.heading)-(load.z-p.z)*Math.sin(p.heading),w=halfWide(l),d=halfLong(l),s=Math.sin(p.heading),c=Math.cos(p.heading),side=p.x<l.x?1:-1;
 if(Math.abs(p.x-l.x)>w&&s*side>.55){
  const run=(l.x-side*w-p.x)/s;if(run<0||run>8)return null;
  const half=Math.abs(Math.cos(load.yaw))*load.hd+Math.abs(Math.sin(load.yaw))*load.hw,z=clamp(p.z+c*run-side*off,half-d,d-half);if(Math.abs(p.z+c*run)>d+.8)return null;
  return {x:l.x,z:(spot&&Math.abs(spot.z-load.z)<.3?spot.z:z)+side*off,heading:side*Math.PI/2};
 }
 if(p.z<-d&&c>.55){const run=(-d-p.z)/c;if(run>8||Math.abs(p.x+s*run-l.x)>w+.5)return null;return {x:(spot&&Math.abs(spot.x-load.x)<.3?spot.x:clamp(p.x+s*run+off,l.x-w+.5,l.x+w-.5))-off,z:0,heading:0};}
 return null;
}
/** Steering that arrives on the line. + turns the way heading grows. */
export function steerFor(p:Pose,line:Line):number{
 const across=(line.x-p.x)*Math.cos(line.heading)-(line.z-p.z)*Math.sin(line.heading);
 return clamp(wrap(line.heading+clamp(Math.atan(across/1.5),-.85,.85)-p.heading)*2.2,-1,1);
}
/** The player's own steering with a hand on it. A thumb that is only a bit off is put right; a clear steer away from the line is always obeyed. */
export function helped(player:number,line:number):number{
 const away=player*line<=0?clamp((Math.abs(player)-.45)/.25,0,1):0,mine=.25+.75*away;return player*mine+line*(1-mine);
}
/** How far to one side `to` is of `from`, in metres, as the driver sees it. */
export const besides=(p:Pose,from:{x:number;z:number},to:{x:number;z:number})=>(to.x-from.x)*Math.cos(p.heading)-(to.z-from.z)*Math.sin(p.heading);

const lean=(l:Lorry)=>{const m=l.state.metrics(),W=l.state.W/2,D=l.state.D/2;return {x:(m.centre.x-W)/W,z:(m.centre.z-D)/D};};
/** 100 with the weight in the middle. A truck loads from one side, so a lean across the bed counts half as much as one towards an end. */
export const balanceOf=(l:Lorry)=>{if(!l.state.pieces.length)return 100;const q=lean(l);return Math.round(Math.max(0,1-Math.hypot(q.x*.5,q.z))*100);};
export {FLEET_BED_TOP};
export const canTurn=(typeId:string)=>equipmentDef(typeId).rotation!=='none';
