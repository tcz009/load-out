/** Where cars go: straight lanes, one smooth turn into a bay, and what that sweeps past. Pure geometry, no driving or timing.
 * Fictional game layouts; not traffic guidance. */
import {CARS,type CarKind} from './car-park-data';
export type {CarKind} from './car-park-data';
/** heading in radians, 0 faces +Z and quarter turn faces +X. */
export type Pose={x:number;z:number;heading:number};
/** A flat box. y0 and y1 default to full height. */
export type Area={x:number;z:number;hx:number;hz:number;yaw?:number;y0?:number;y1?:number};
export type Row={id:string;/** the lane's middle line */lane:Pose};
export type Bay={id:string;row:string;pose:Pose};
/** One sample of a drive. steer in degrees for the front wheels, driven: metres so far, going back counts down. */
export type CarStep=Pose&{steer:number;driven:number;reverse:boolean};
const RAD=Math.PI/180;
export const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const at=(p:Pose,x:number,z:number)=>{const c=Math.cos(p.heading),n=Math.sin(p.heading);return {x:p.x+x*c+z*n,z:p.z-x*n+z*c};};
/** Do two flat boxes overlap by more than a few millimetres, at any shared height? */
export function overlaps(a:Area,b:Area,slack=.005):boolean{
 if((a.y0??-9)>=(b.y1??99)||(b.y0??-9)>=(a.y1??99))return false;
 for(const q of [a,b])for(const k of [0,1]){const t=(q.yaw??0)+k*Math.PI/2,ux=Math.cos(t),uz=-Math.sin(t),half=(v:Area)=>{const c=Math.cos(v.yaw??0),n=Math.sin(v.yaw??0);return v.hx*Math.abs(c*ux-n*uz)+v.hz*Math.abs(n*ux+c*uz);};if(Math.abs((a.x-b.x)*ux+(a.z-b.z)*uz)>=half(a)+half(b)-slack)return false;}
 return true;
}
export const put=(p:Pose,b:Area):Area=>({...b,...at(p,b.x,b.z),yaw:(b.yaw??0)+p.heading});
/** A car as two boxes: the body, and the wider part with the mirrors, which passes over a cone. */
export const carBoxes=(kind:CarKind,p:Pose,room=0):Area[]=>{const c=CARS[kind],z=(c.nose+c.tail)/2,hz=(c.nose-c.tail)/2+room;return [put(p,{x:0,z,hx:c.body+room,hz,y0:0,y1:c.mirrorY}),put(p,{x:0,z,hx:c.mirrors+room,hz,y0:c.mirrorY,y1:c.top})];};
/** The car's own pose when it stands in a bay. */
export const carInBay=(kind:CarKind,bay:Pose):Pose=>({...at(bay,0,-CARS[kind].bay),heading:bay.heading});
/** Along the lane, one turn no tighter than the car allows, then straight into the bay. Null when the bay is too close to the lane. */
export function drivePark(kind:CarKind,lane:Pose,bay:Pose,run=6,gap=.1):CarStep[]|null{
 const c=CARS[kind],a=turn(bay.heading-lane.heading),size=Math.abs(a),d={x:Math.sin(lane.heading),z:Math.cos(lane.heading)},b={x:Math.sin(bay.heading),z:Math.cos(bay.heading)},end=at(carInBay(kind,bay),0,c.rear),cross=d.z*b.x-d.x*b.z;
 if(size<10*RAD||size>100*RAD)return null;
 // where the two middle lines meet, measured along each
 const ex=end.x-lane.x,ez=end.z-lane.z,along=(ez*b.x-ex*b.z)/cross,into=(d.z*ex-d.x*ez)/cross,R=c.turn,t=R*Math.tan(size/2);if(into<t-1e-6)return null;
 const side=Math.sign(a),out:CarStep[]=[],push=(x:number,z:number,h:number,steer:number,driven:number)=>out.push({x:x+Math.sin(h)*-c.rear,z:z+Math.cos(h)*-c.rear,heading:h,steer,driven,reverse:false}),from=along-t,arc=R*size,last=into-t,all=run+arc+last,n=Math.ceil(all/gap);
 for(let i=0;i<=n;i++){const s=all*i/n;if(s<run){const q=from-run+s;push(lane.x+d.x*q,lane.z+d.z*q,lane.heading,0,s);}else if(s<=run+arc){const q=(s-run)/R*side,h=lane.heading+q,cx=lane.x+d.x*from+side*R*Math.cos(lane.heading),cz=lane.z+d.z*from-side*R*Math.sin(lane.heading);push(cx-side*R*Math.cos(h),cz+side*R*Math.sin(h),h,side*c.lock,s);}else{const q=t+s-run-arc-into;push(end.x+b.x*q,end.z+b.z*q,bay.heading,0,s);}}
 return out;
}
/** Back out the way it came, then on along the lane. */
export function driveLeave(kind:CarKind,lane:Pose,bay:Pose,run=6,gap=.1):CarStep[]|null{
 const into=drivePark(kind,lane,bay,.01,gap);if(!into)return null;const total=into.at(-1)!.driven,back=into.map(p=>({...p,driven:p.driven-total,reverse:true})).reverse(),s=back.at(-1)!,n=Math.ceil(run/gap);
 return [...back,...Array.from({length:n},(_,i)=>({...s,...at(s,0,run*(i+1)/n),steer:0,driven:s.driven+run*(i+1)/n,reverse:false}))];
}
/** The first named thing a drive would touch, or null. */
export function firstHit<T extends Area&{id:string}>(kind:CarKind,path:readonly Pose[],things:readonly T[],room=.1):T|null{for(const p of path){const car=carBoxes(kind,p,room);for(const t of things)if(car.some(b=>overlaps(b,t)))return t;}return null;}
/** A row of bays along a lane, set back just far enough that any car can turn in and out beside full bays. Null when no distance works. */
export function makeRow(id:string,lane:Pose,count:number,o:{side?:'left'|'right';/** degrees between lane and bay, 45 to 90. 60 needs far less room than 90 */angle?:number;width?:number;/** metres along the lane to the first turn-off */first?:number;room?:number}={}):{row:Row;bays:Bay[];/** lane middle to bay centre */set:number}|null{
 const side=o.side==='right'?-1:1,angle=(o.angle??60)*RAD,width=o.width??2.7,first=o.first??8,heading=lane.heading+side*angle,b={x:Math.sin(heading),z:Math.cos(heading)},kinds=['hatchback','estate'] as const,R=Math.max(...kinds.map(k=>CARS[k].turn)),reach=Math.max(...kinds.map(k=>CARS[k].bay-CARS[k].rear));
 const bay=(i:number,set:number):Pose=>{const q=at(lane,0,first+i*width/Math.sin(angle));return {x:q.x+b.x*set,z:q.z+b.z*set,heading:turn(heading)};};
 for(let m=0;m<=5;m+=.1){const set=R*Math.tan(angle/2)+reach+m,full=[-2,-1,1,2].flatMap(i=>kinds.flatMap(k=>carBoxes(k,carInBay(k,bay(1+i,set))).map(q=>({...q,id:'n'}))));
  if(kinds.every(k=>{const p=drivePark(k,lane,bay(1,set));return p&&!firstHit(k,p,full,o.room??.15);}))return {row:{id,lane},bays:Array.from({length:count},(_,i)=>({id:id+(i+1),row:id,pose:bay(i,set)})),set};}
 return null;
}
