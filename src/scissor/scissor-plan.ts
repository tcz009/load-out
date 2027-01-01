import type {Solid} from '../plant/forklift-motion';
import {validAim,type Aim,type FocusLamp,type FocusRule} from '../plant/lamp-focus';
import {LIFT,lineUp,type LiftPose,type Spot} from './scissor-motion';
/** Lamp Focus: the hall, the marks, the three shifts, the score and the save.
 * Pure data and arithmetic; the scene draws exactly what is written here. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
// GUESS: hall size, truss heights and the gaps between them are chosen for play.
export const HALL={x0:-11,x1:11,z0:-11,z1:17,h:8.6} as const;
export const STAGE={x:6,z0:-8.8,z1:-2.6,y:1} as const;
export type TrussId='A'|'B'|'C';
export const TRUSSES:Record<TrussId,{z:number;bottom:number}>={A:{z:.6,bottom:4.3},B:{z:4,bottom:5.05},C:{z:7.4,bottom:5.8}};
export const TRUSS_HALF=6,TRUSS_SIZE=.34;
/** Lamp centre under its truss. */
const HANG=.25;
export type Lamp=FocusLamp&{truss:TrussId};
const lamp=(id:number,truss:TrussId,x:number,mx:number,mz:number,pan:number,tilt:number,slip=0):Lamp=>({id,truss,x,y:TRUSSES[truss].bottom-HANG,z:TRUSSES[truss].z,deck:STAGE.y,mark:{x:mx,z:mz},off:{pan,tilt},slip});
export const LAMPS:readonly Lamp[]=[
 lamp(1,'A',2.6,1.7,-4.1,-.34,.1),lamp(2,'A',-2.6,-1.7,-4.1,.42,-.05),
 lamp(3,'B',-3.2,-3.9,-5.3,.3,.09,1),lamp(4,'C',-.4,0,-4.5,-.24,-.02,-1),
 lamp(5,'C',3.2,3.9,-5.3,-.26,.06,1),lamp(6,'B',1.4,0,-7,.33,.07,-1),
];
export const lampById=(id:number)=>LAMPS[id-1];
/** Colour washes already hung on the trusses: nobody touches them, but they are up there. */
export const WASHES:readonly {truss:TrussId;x:number;color:number}[]=([['A',-4.9,0x4d7dff],['A',-.9,0xb060ff],['A',.9,0xb060ff],['A',4.9,0x4d7dff],['B',-5,0xff7a3c],['B',5,0xff7a3c],['C',-3.6,0x36c6d8],['C',5.4,0x36c6d8]] as const).map(([truss,x,color])=>({truss,x,color}));
/** GUESS: the lift stands square to the stage, just behind the lamp. Both hands of the finished 3D rigger reach it from anywhere in here. */
export const REACH={ahead:.75,low:1.54,best:1.47,high:1.4,across:.28,along:.3,yaw:.25} as const;
export const lampSpot=(l:Lamp):Spot=>({x:l.x,z:l.z+REACH.ahead,heading:Math.PI});
/** GUESS: the lift lives on charge by the wall. */
export const BAY:Spot={x:9.35,z:6,heading:-Math.PI/2};
export const BAY_ROOM={across:.45,along:.55,yaw:.4} as const;
export const onSpot=(p:{x:number;z:number;heading:number},m:Spot,r:{across:number;along:number;yaw:number}=REACH)=>{const e=lineUp(p,m);return Math.abs(e.across)<=r.across&&Math.abs(e.along)<=r.along&&Math.abs(e.yaw)<=r.yaw;};
/** On the spot, and with a clear way up: any closer and the guard rail comes up under the lamp. */
export const LAMP_ROOM=.16;
export const tooClose=(p:{x:number;z:number;heading:number},s:Spot)=>onSpot(p,s)&&s.z-p.z>LAMP_ROOM;
export const underLamp=(p:{x:number;z:number;heading:number},s:Spot)=>onSpot(p,s)&&!tooClose(p,s);
/** Home on charge, either way round. */
export const inBay=(p:{x:number;z:number;heading:number})=>onSpot(p,BAY,BAY_ROOM)||onSpot(p,{...BAY,heading:BAY.heading+Math.PI},BAY_ROOM);
/** -1 too low, 0 in reach, 1 too high. */
export const reachSide=(floor:number,l:{y:number})=>floor<l.y-REACH.low?-1:floor>l.y-REACH.high?1:0;
/** The player's own lever, eased as the platform comes up to a lamp: the height both hands reach from is a hand's width, and a person needs the time to let go in it. */
export const gently=<I extends {lift:number}>(i:I,p:{x:number;z:number;heading:number;floor:number},s:Spot,l:{y:number}):I=>{if(!i.lift||!onSpot(p,s))return i;const side=reachSide(p.floor,l),off=side<0?l.y-REACH.low-p.floor:p.floor-l.y+REACH.high;return side?off<.35&&i.lift*side<0?{...i,lift:i.lift*.35}:i:{...i,lift:i.lift*.2};};
// ---- Shifts ---------------------------------------------------------------
export type BlockKind='case'|'tall'|'truss'|'low'|'sub';
export type Block={kind:BlockKind;x:number;z:number;yaw?:number};
/** Visible footprints of the props, half sizes in metres. */
export const BLOCK_SIZE:Record<BlockKind,{hx:number;hz:number;h:number}>={case:{hx:.765,hz:.47,h:.945},tall:{hx:.415,hz:.277,h:1.02},truss:{hx:1.5,hz:.35,h:.76},low:{hx:.765,hz:.47,h:.475},sub:{hx:.615,hz:.485,h:1.62}};
export type Walkway={from:{x:number;z:number};to:{x:number;z:number};wait:number;start:number};
export type ShiftPlan=FocusRule&{id:1|2|3;name:string;brief:string;lamps:readonly number[];blocks:readonly Block[];walk:Walkway|null;/** seconds until doors */doors:number|null};
const row=(kind:Block['kind'],x:number,z0:number,n:number,gap:number,yaw=0):Block[]=>Array.from({length:n},(_,i)=>({kind,x,z:z0+i*gap,yaw}));
export const SHIFTS:readonly ShiftPlan[]=[
 {id:1,name:'First focus',brief:'Two lamps on the front truss. Drive over, line up, go up and point them at their marks.',lamps:[1,2],ring:.62,spot:.2,creep:0,doors:null,walk:null,
  blocks:[...row('case',-7.8,3,3,.98),{kind:'low',x:-7.8,z:6.1},{kind:'case',x:6.6,z:10.8},{kind:'case',x:4.95,z:10.8},{kind:'tall',x:8,z:10.8},{kind:'truss',x:-3.2,z:11.4},{kind:'truss',x:.2,z:11.4},{kind:'sub',x:8.2,z:.2}]},
 {id:2,name:'Tight lane',brief:'The floor is full of cases and the crew are carrying across. Give way, and nudge the lamp as the clamp bites.',lamps:[3,4],ring:.55,spot:.2,creep:.014,doors:null,
  walk:{from:{x:1.35,z:1},to:{x:1.35,z:12.4},wait:4.5,start:0},
  // Two walls of cases with one 1.95 m gap between them. The long way round the back is open too.
  blocks:[...row('case',4.6,-.2,6,.97),...row('case',4.6,7.55,5,.97),{kind:'tall',x:-6.7,z:9.3},{kind:'tall',x:-7.7,z:9.3},{kind:'sub',x:-7,z:2.2},{kind:'truss',x:-6.2,z:12}]},
 {id:3,name:'Doors at seven',brief:'Last two lamps, and the doors are about to open. Smaller marks, the crew still crossing, and the clock is running.',lamps:[5,6],ring:.5,spot:.17,creep:.02,doors:150,
  walk:{from:{x:5.2,z:1.6},to:{x:5.2,z:10.8},wait:2.6,start:.3},
  blocks:[...row('case',6.95,7.8,4,.97),...row('case',6.95,1.2,4,.97),{kind:'truss',x:.2,z:10.7},{kind:'low',x:2.7,z:10.7},{kind:'sub',x:-1.9,z:3.4},{kind:'sub',x:-1.9,z:2.3},{kind:'tall',x:-2.3,z:9.2},{kind:'tall',x:3.5,z:3.4},{kind:'case',x:-5.9,z:9.6}]},
];
const wall=(id:string,x:number,z:number,hx:number,hz:number):Solid=>({id,x,z,hx,hz});
/** Everything the lift can meet, at the size it is drawn. */
export function solidsOf(shift:ShiftPlan):Solid[]{
 const {x0,x1,z0,z1}=HALL,cx=(x0+x1)/2,cz=(z0+z1)/2,out:Solid[]=[wall('wall-w',x0-.4,cz,.5,20),wall('wall-e',x1+.4,cz,.5,20),wall('wall-n',cx,z0-.4,20,.5),wall('wall-s',cx,z1+.4,20,.5),
  {id:'stage',x:0,z:(STAGE.z0+STAGE.z1)/2,hx:STAGE.x,hz:(STAGE.z1-STAGE.z0)/2},{id:'steps',...STEPS},{id:'desk',...DESK},{id:'charger',...CHARGER}];
 for(const t of ['A','B','C'] as const){out.push({id:'truss-'+t,x:0,z:TRUSSES[t].z,hx:TRUSS_HALF,hz:TRUSS_SIZE/2,y0:TRUSSES[t].bottom});}
 for(const l of LAMPS)out.push({id:'lamp-'+l.id,x:l.x,z:l.z,hx:.18,hz:.22,y0:l.y-.2});
 for(const [i,w] of WASHES.entries())out.push({id:'wash-'+i,x:w.x,z:TRUSSES[w.truss].z,hx:.2,hz:.2,y0:TRUSSES[w.truss].bottom-.5});
 shift.blocks.forEach((b,i)=>{const s=BLOCK_SIZE[b.kind];out.push({id:'case-'+i,x:b.x,z:b.z,hx:s.hx,hz:s.hz,yaw:b.yaw??0,y1:s.h});});return out;
}
/** Fixed things on the floor in every shift. */
export const STEPS={x:7.1,z:-3.5,hx:.75,hz:.9} as const;
export const DESK={x:0,z:14.7,hx:1.9,hz:.62} as const;
export const CHARGER={x:10.55,z:7.5,hx:.34,hz:.42} as const;
export const PERSON=.28;
// ---- The crew member who keeps crossing -------------------------------------
/** Walks the marked walkway end to end, waits, and walks back. They never walk
 * into the machine: if it is in the way they stop, and that is what costs.
 * GUESS: that the crew on foot always have the right of way here. */
export class Crosser{
 u=0;dir:1|-1=1;wait:number;blocked=false;private stood=0;/** they had to stop for the lift on this crossing */private cut=false;readonly length:number;
 constructor(readonly path:Walkway){this.length=Math.hypot(path.to.x-path.from.x,path.to.z-path.from.z);this.u=path.start*this.length;this.wait=path.start?0:2.5;}
 get x(){return this.path.from.x+(this.path.to.x-this.path.from.x)*this.u/this.length;}
 get z(){return this.path.from.z+(this.path.to.z-this.path.from.z)*this.u/this.length;}
 get heading(){const s=this.dir;return Math.atan2((this.path.to.x-this.path.from.x)*s,(this.path.to.z-this.path.from.z)*s);}
 get walking(){return this.wait<=0&&!this.blocked;}
 solid():Solid{return {id:'person',x:this.x,z:this.z,hx:PERSON,hz:PERSON,y1:1.85};}
 /** Point `ahead` metres further along the way they are going. */
 ahead(d:number){const u=clamp(this.u+this.dir*d,0,this.length)/this.length,a=this.path.from,b=this.path.to;return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};}
 /** Where they will be in `t` seconds if nothing stops them: on to the end, a wait there, and back. */
 at(t:number){let u=this.u,dir=this.dir,left=t-Math.max(0,this.wait);while(left>0){const run=dir>0?this.length-u:u,go=Math.min(run,left*WALK);u+=dir*go;left-=go/WALK;if(left>0){dir=dir>0?-1:1;left-=this.path.wait;}}u/=this.length;const a=this.path.from,b=this.path.to;return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};}
 /** They look before they set off, and give a machine that is on its way over the time to get across. */
 stay(seconds:number){if(this.wait>0)this.wait=Math.max(this.wait,seconds);}
 /** `inWay` answers whether the lift is in the way of a person at a point. Returns true when the lift has just cut them up. */
 step(dt:number,inWay:(x:number,z:number,gap:number)=>boolean){
  if(this.wait>0){this.wait-=dt;return false;}
  const near=[.2,.5].some(d=>{const p=this.ahead(d);return inWay(p.x,p.z,.12);});this.blocked=near;if(near){const first=!this.cut;this.cut=true;
   // Nobody is left pinned: after a moment they turn and step back out of the way.
   if((this.stood+=dt)>1.6){this.stood=0;this.dir=this.dir>0?-1:1;/* round first, then off: nobody walks backwards with a trunk */this.wait=ROUND;}return first;}this.stood=0;
  this.u+=this.dir*WALK*dt;if(this.u>=this.length||this.u<=0){this.u=clamp(this.u,0,this.length);this.dir=this.dir>0?-1:1;this.wait=this.path.wait;this.cut=false;}return false;
 }
}
export const WALK=1.15;
/** Seconds it takes to turn round on the spot. */
const ROUND=.8;
// ---- Score ----------------------------------------------------------------
export type Tally={bumps:number;cuts:number;raised:number;time:number};
export const emptyTally=():Tally=>({bumps:0,cuts:0,raised:0,time:0});
export type Line={text:string;points:number};
/** One hundred points, less what went wrong. The same list is shown to the player. */
export function score(shift:ShiftPlan,misses:readonly number[],t:Tally){
 const lines:Line[]=[];const lose=(text:string,points:number)=>{if(points>0)lines.push({text,points:-points});};
 misses.forEach((m,i)=>{const p=m<=shift.spot?0:Math.round(4+14*clamp((m-shift.spot)/(shift.ring-shift.spot),0,1));lose('Lamp '+shift.lamps[i]+' '+Math.round(m*100)+' cm off its mark',p);});
 lose(t.bumps+(t.bumps===1?' bump':' bumps'),Math.min(40,t.bumps*8));lose('Got in the crew\'s way '+(t.cuts===1?'once':t.cuts+' times'),Math.min(30,t.cuts*10));lose('Tried to travel with the platform up',Math.min(12,t.raised*4));
 if(shift.doors!==null&&t.time>shift.doors)lose('Doors opened '+Math.ceil(t.time-shift.doors)+' s before you were clear',16+Math.min(14,Math.floor((t.time-shift.doors)/10)*2));
 const total=Math.max(0,100+lines.reduce((n,l)=>n+l.points,0));return {total,lines,stars:(total>=86?3:total>=64?2:1) as 1|2|3};
}
// ---- Save -----------------------------------------------------------------
export const SAVE_KEY='loadout.scissor-lift.lamp-focus.v1';
export type Phase='brief'|'work'|'return'|'result';
export type FocusSave={v:1;shift:1|2|3;phase:Phase;/** lamps of this shift already clamped */done:number;pose:LiftPose;tally:Tally;misses:number[];/** where every finished lamp really points */aims:Record<string,Aim>;stars:[number,number,number]};
export const parked=():LiftPose=>({x:BAY.x,z:BAY.z,heading:BAY.heading,speed:0,steer:0,roll:0,floor:LIFT.down,rise:0});
export const freshSave=():FocusSave=>({v:1,shift:1,phase:'brief',done:0,pose:parked(),tally:emptyTally(),misses:[],aims:{},stars:[0,0,0]});
/** Start (or start again) one shift. Lamps focused in the others stay focused. */
export function beginShift(s:FocusSave,id:1|2|3):FocusSave{const aims={...s.aims};for(const n of SHIFTS[id-1].lamps)delete aims[n];return {...s,shift:id,phase:'brief',done:0,pose:parked(),tally:emptyTally(),misses:[],aims};}
export const unlocked=(s:FocusSave,id:number)=>id===1||s.stars[id-2]>0;
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
/** Anything that is not a whole, believable save starts afresh; earned stars are kept when they can be read. */
export function readSave(text:string|null):FocusSave{
 const fresh=freshSave();if(!text)return fresh;let o:Partial<FocusSave>;try{o=JSON.parse(text);}catch{return fresh;}if(!o||typeof o!=='object'||o.v!==1)return fresh;
 if(Array.isArray(o.stars)&&o.stars.length===3&&o.stars.every(n=>Number.isInteger(n)&&num(n,0,3)))fresh.stars=[...o.stars] as [number,number,number];
 const aims:Record<string,Aim>={};if(o.aims&&typeof o.aims==='object')for(const l of LAMPS){const a=o.aims[l.id];if(validAim(a))aims[l.id]={pan:a.pan,tilt:a.tilt};}
 fresh.aims=aims;const id=o.shift;if(id!==1&&id!==2&&id!==3||!unlocked(fresh,id))return fresh;
 const p=o.pose,t=o.tally,m=o.misses,ok=p&&num(p.x,HALL.x0,HALL.x1)&&num(p.z,HALL.z0,HALL.z1)&&num(p.heading,-7,7)&&num(p.floor,LIFT.down,LIFT.top)&&num(p.roll,-1e6,1e6)&&num(p.steer,-LIFT.maxSteer,LIFT.maxSteer)&&t&&num(t.bumps,0,1e4)&&num(t.cuts,0,1e4)&&num(t.raised,0,1e4)&&num(t.time,0,1e7)&&(o.phase==='brief'||o.phase==='work'||o.phase==='return'||o.phase==='result')&&Array.isArray(m)&&m.every(n=>num(n,0,99))&&Number.isInteger(o.done)&&num(o.done,0,SHIFTS[id-1].lamps.length)&&m.length===o.done;
 // Every lamp counted as done must also say where it points.
 if(!ok||SHIFTS[id-1].lamps.slice(0,o.done).some(n=>!aims[n])||(o.phase==='return'||o.phase==='result')&&o.done!==SHIFTS[id-1].lamps.length)return beginShift(fresh,id);
 return {v:1,shift:id,phase:o.phase!,done:o.done!,pose:{x:p.x,z:p.z,heading:p.heading,speed:0,steer:p.steer,roll:p.roll,floor:p.floor,rise:0},tally:{bumps:t.bumps,cuts:t.cuts,raised:t.raised,time:t.time},misses:[...m],aims,stars:fresh.stars};
}
