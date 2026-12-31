import {CELL_M,type Spot} from './jim-spot';
import {equipmentDef} from '../game/equipment';
import {FLATBEDS,FORKLIFT_LOADS,type ForkliftLevel} from './forklift-data';
import {TERRAIN_BANDS} from './terrain';

/** Everything here is plain numbers in metres, so the game and the tests stop at exactly the same edges. */
export interface Box{x:number;z:number;yaw:number;/** half across */hw:number;/** half along */hd:number;y0:number;y1:number;id:string}
/** Half the width, then how far the back, the face of the carriage and the fork tips are from the middle of the machine. */
export interface Machine{hw:number;rear:number;face:number;tip:number}
/** Measured on the drawn machines with the forks down. */
export const MACHINES:Record<string,Machine>={
 counterbalance:{hw:.7,rear:1.15,face:1.45,tip:2.66},
 'compact-electric':{hw:.66,rear:1.01,face:1.3,tip:2.51},
 'heavy-duty':{hw:.74,rear:1.25,face:1.54,tip:2.75},
 'rough-terrain':{hw:.91,rear:1.57,face:1.93,tip:3.14},
};
export const machineOf=(id:string)=>MACHINES[id]??MACHINES.counterbalance!;
const FORK_HALF=.35;
/** Top of the forks when they are right down, as drawn. */
export const FORKS_DOWN=.3175;
export interface Pose{x:number;z:number;heading:number;shift:number}
/** A load as it lies on the forks: how far its middle is ahead of the machine's, how far across, and how it is turned. */
export interface Seat{ahead:number;across:number;yaw:number;hw:number;hd:number;height:number}
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Side shift moves the forks this far each way. */
export const SHIFT_M=.3;
const ahead=(p:Pose,forward:number,across:number):Spot=>{const s=Math.sin(p.heading),c=Math.cos(p.heading);return {x:p.x+s*forward+c*across,z:p.z+c*forward-s*across};};
export const seatAt=(p:Pose,s:Seat)=>({...ahead(p,s.ahead,s.across+p.shift*SHIFT_M),yaw:p.heading+s.yaw});

/** The machine's own shapes. `forks` is the height of their top. */
export function machineBoxes(m:Machine,p:Pose,forks:number,carried:Seat|null):Box[]{
 const mid=ahead(p,(m.face-m.rear)/2,0),fork=ahead(p,(m.face+m.tip)/2,p.shift*SHIFT_M);
 const out:Box[]=[{...mid,yaw:p.heading,hw:m.hw,hd:(m.face+m.rear)/2,y0:0,y1:2.6,id:'body'},{...fork,yaw:p.heading,hw:FORK_HALF,hd:(m.tip-m.face)/2,y0:forks-.07,y1:forks,id:'forks'}];
 if(carried)out.push({...seatAt(p,carried),hw:carried.hw,hd:carried.hd,y0:forks,y1:forks+carried.height,id:'load'});
 return out;
}

/** How deep two shapes are in each other, 0 when they are clear. */
export function depth(a:Box,b:Box):number{
 if(a.y1<=b.y0+.01||b.y1<=a.y0+.01)return 0;
 const dx=b.x-a.x,dz=b.z-a.z;let least=Infinity;
 for(const h of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){
  const s=Math.sin(h),c=Math.cos(h),reach=(q:Box)=>q.hd*Math.abs(Math.cos(q.yaw-h))+q.hw*Math.abs(Math.sin(q.yaw-h));
  const over=reach(a)+reach(b)-Math.abs(dx*s+dz*c);if(over<=0)return 0;least=Math.min(least,over);
 }
 return least;
}

/** Which way the forks are going into this load, or null if they would hit it. A way out is always a way in. */
export function pocket(p:Pose,forks:number,load:Box):{heading:number;across:number;/** half the load along the forks */half:number;/** half across them */side:number;/** its near face from the middle of the machine */near:number}|null{
 const quarter=Math.round(wrap(p.heading-load.yaw)/(Math.PI/2)),heading=load.yaw+quarter*Math.PI/2,turned=quarter%2!==0;
 const half=turned?load.hw:load.hd,side=turned?load.hd:load.hw;
 // Long thin stock is picked up from its long side, and nothing is longer than the forks can hold.
 if(half>side&&side<.5||half>1.05)return null;
 const s=Math.sin(p.heading),c=Math.cos(p.heading),dx=load.x-p.x,dz=load.z-p.z;
 return {heading,across:dx*c-dz*s-p.shift*SHIFT_M,half,side,near:dx*s+dz*c-half};
}
const LOW=.3;
export function goesIn(p:Pose,forks:number,load:Box):boolean{
 const q=pocket(p,forks,load),up=forks-FORKS_DOWN-load.y0;return !!q&&Math.abs(wrap(p.heading-q.heading))<.3&&Math.abs(q.across)<.42&&up>-FORKS_DOWN&&up<LOW;
}

/** How far forks can move sideways in a pallet before they touch wood. */
const PLAY=.1;
const skew=(p:Pose,load:Box)=>{const h=p.heading-load.yaw;return Math.abs(wrap(h-Math.round(h/(Math.PI/2))*Math.PI/2));};
/** Straight back out of a pallet is always possible. */
const comesOut=(a:Pose,b:Pose,load:Box)=>skew(b,load)<=skew(a,load)+1e-6&&(b.x-a.x)*Math.sin(b.heading)+(b.z-a.z)*Math.cos(b.heading)<-1e-6;
/** The first thing this move would push further into, or null. Moving out of something is always free. */
export function hits(m:Machine,from:{pose:Pose;forks:number},to:{pose:Pose;forks:number},carried:Seat|null,solids:readonly Box[]):{part:string;id:string}|null{
 const was=machineBoxes(m,from.pose,from.forks,carried),now=machineBoxes(m,to.pose,to.forks,carried);
 for(let i=0;i<now.length;i++)for(const s of solids){
  const d=depth(now[i]!,s);if(d<=.004)continue;
  if(now[i]!.id==='forks'&&s.id.startsWith('ff-cargo')){
   // Nor can they be shifted sideways through its blocks.
   if(to.pose.shift!==from.pose.shift&&goesIn(from.pose,from.forks,s)){const a=Math.abs(pocket(from.pose,from.forks,s)!.across),b=pocket(to.pose,to.forks,s);if(!b||Math.abs(b.across)>Math.max(PLAY,a)+1e-6)return {part:'forks',id:s.id};}
   if(goesIn(to.pose,to.forks,s)||comesOut(from.pose,to.pose,s))continue;
   // Forks that are in a pallet cannot be swung round in it.
   if(goesIn(from.pose,from.forks,s)&&skew(to.pose,s)>skew(from.pose,s))return {part:'forks',id:s.id};
  }
  if(d<=depth(was[i]!,s)+1e-5)continue;
  return {part:now[i]!.id,id:s.id};
 }
 return null;
}

/** Would the load go deeper into anything with the machine at `to` and the load held as `next`? */
export function loadCaught(m:Machine,from:Pose,to:Pose,forks:number,seat:Seat,next:Seat,solids:readonly Box[],/** metres it may rub */rub=.004):Box|null{
 const was=machineBoxes(m,from,forks,seat)[2]!,now=machineBoxes(m,to,forks,next)[2]!;
 for(const s of solids){const d=depth(now,s);if(d>rub&&d>depth(was,s)+1e-5)return s;}
 return null;
}

/** How far a load has to go to the machine's left (+) or right (-) to pass right beside `s`. */
export function pastIt(load:Box,s:Box,heading:number):[number,number]{
 // Measured square to its side: a long neighbour is no wider for a machine that stands a bit crooked.
 const side=s.yaw+Math.round((heading-s.yaw)/(Math.PI/2))*Math.PI/2,wide=(b:Box)=>b.hw*Math.abs(Math.cos(b.yaw-side))+b.hd*Math.abs(Math.sin(b.yaw-side)),mid=(s.x-load.x)*Math.cos(side)-(s.z-load.z)*Math.sin(side),room=wide(load)+wide(s)-.002,lean=Math.cos(heading-side);return [(mid-room)/lean,(mid+room)/lean];
}

export const touching=(m:Machine,p:Pose,forks:number,carried:Seat|null,solids:readonly Box[])=>machineBoxes(m,p,forks,carried).some(b=>solids.some(s=>depth(b,s)>.004&&!(b.id==='forks'&&s.id.startsWith('ff-cargo')&&goesIn(p,forks,s))));

/** Inside faces of the kerbs round the yard, and the cones by them. */
export const KERB={x0:-13.72,x1:14.02,z0:-9.22,z1:10.02} as const;
export const CONES:readonly (readonly [number,number])[]=[[-3.1,-8.95],[-3.1,9.75],[-12.9,-8.2],[-13.2,9.6],[13.1,-8.2]];
const kerbs=():Box[]=>{const h=.42,mx=(KERB.x0+KERB.x1)/2,mz=(KERB.z0+KERB.z1)/2,w=(KERB.x1-KERB.x0)/2+1,d=(KERB.z1-KERB.z0)/2+1;
 return [{x:KERB.x0-1,z:mz,yaw:0,hw:1,hd:d,y0:0,y1:h,id:'kerb'},{x:KERB.x1+1,z:mz,yaw:0,hw:1,hd:d,y0:0,y1:h,id:'kerb'},{x:mx,z:KERB.z0-1,yaw:0,hw:w,hd:1,y0:0,y1:h,id:'kerb'},{x:mx,z:KERB.z1+1,yaw:0,hw:w,hd:1,y0:0,y1:h,id:'kerb'}];};
const cones=():Box[]=>CONES.map(([x,z])=>({x,z,yaw:0,hw:.2,hd:.2,y0:0,y1:.6,id:'cone'}));
export const EDGES:readonly Box[]=[...kerbs(),...cones()];

export interface Lying{x:number;z:number;yaw:number}
/** The front of the row of stock. It stands along the far side with room for a machine to line up on any of it. */
export const ROW_Z=7.1;
/** Where every load of a shift stands: one row, fronts in line, long side out, in the order of the lists. */
export function yardRow(level:Pick<ForkliftLevel,'trucks'|'terrain'>,lorryX:readonly number[]):Lying[]{
 const loads=level.trucks.flatMap((t,truck)=>t.cargo.flatMap(e=>Array.from({length:e.count},()=>{const [w,,d]=equipmentDef(FORKLIFT_LOADS[e.loadId]!.equipmentType).dims,turn=d>w;return {truck,yaw:turn?Math.PI/2:0,wide:Math.max(w,d)*CELL_M,deep:Math.min(w,d)*CELL_M};})));
 const out:Lying[]=[],put=(list:typeof loads,x0:number,x1:number,right:number)=>{
  // The widest machine has to fit in front of the end ones too.
  const spare=(l?:{wide:number})=>l?Math.max(0,.95-l.wide/2):0;
  // A machine needs more than its own width by the kerb, or nobody can straighten up there.
  const all=list.reduce((a,l)=>a+l.wide,0)+.6*(list.length-1),by=Math.max(0,Math.min(.75,x1-all-(KERB.x0+.05+spare(list[0]))));x0=Math.max(x0,KERB.x0+.05+spare(list[0])+by);x1-=Math.max(0,spare(list.at(-1))-.4);
  const sum=list.reduce((a,l)=>a+l.wide,0),gap=list.length>1?Math.min(1.15,(x1-x0-sum)/(list.length-1)):0;
  // Near the lorry when there is room to choose, but never past the far side of soft ground.
  let x=Math.max(x0,Math.min(right,x1)-sum-gap*(list.length-1));
  for(const l of list){out[loads.indexOf(l)]={x:x+l.wide/2,z:ROW_Z+l.deep/2,yaw:l.yaw};x+=l.wide+gap;}
 };
 const side=(i:number)=>FLATBEDS[level.trucks[i]!.flatbedId]!.grid[0]*CELL_M/2+.37;
 const soft=level.terrain?Math.min(...TERRAIN_BANDS[level.terrain].map(b=>b.x0))-.2:-1.4,left=-13.2;
 if(level.trucks.length===1){put(loads,left,lorryX[0]!-side(0)-.5,soft);return out;}
 // Two lorries: what fits for the second one stands in the lane between them, the rest with the first one's.
 const lane:[number,number]=[lorryX[0]!+side(0)+.05,lorryX[1]!-side(1)-.05],/** the widest machine fits in front of the end ones */end=(l?:{wide:number})=>l?Math.max(.3,1-l.wide/2):0,second=loads.filter(l=>l.truck===1),between:typeof loads=[];
 for(const l of [...second].sort((a,b)=>b.wide-a.wide)){const row=second.filter(q=>q===l||between.includes(q));if(row.reduce((a,q)=>a+q.wide+.45,-.45)+end(row[0])+end(row.at(-1))<=lane[1]-lane[0])between.push(l);}
 put(loads.filter(l=>!between.includes(l)),left,lorryX[0]!-side(0)-.5,soft);const row=second.filter(l=>between.includes(l));put(row,lane[0]+end(row[0]),lane[1]-end(row.at(-1)),99);return out;
}
export const loadBox=(id:string,typeId:string,at:Lying,y=0):Box=>{const [w,h,d]=equipmentDef(typeId).dims;return {x:at.x,z:at.z,yaw:at.yaw,hw:w*CELL_M/2,hd:d*CELL_M/2,y0:y,y1:y+h*CELL_M,id};};
