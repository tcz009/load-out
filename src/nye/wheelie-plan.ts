import type {Body,Goal} from './hand-drive';
export type {Goal};
import type {Handle} from './riverside-art';
import type {Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {POD_COUNT,TRUCK_COUNT,count,truckIds,truckOf,truckOrder,variantOf,type NyeState,type NyeVariant,type Place} from './nye-state';
/** Where everything stands on the Big Wheelie shift, and in what order it goes.
 * Metres, on made-up ground: x along the boarding platform, z out to the water.
 * From the back: four trucks, the queue rails, the platform, the wheel. */

/** GUESS: how fast the wheel creeps, in metres a second along the platform. It never stops
 * (rule 76). One number: everything that moves with a pod reads it from here. */
export const CREEP=.4;
/** GUESS, waiting for an answer: one person to a light. Two would still have to be made. */
export const PUSHERS=1;
/** How everybody gets about, in metres a second: on foot, and with a light. The second is a GUESS. */
export const PACE={walk:1.55,push:1.1} as const;
/** Twelve pods are left for this shift, both ways. The early crew have had this many lights off the trucks and this many of
 * those into pods before you start; and by the strike this many are out, with the first trucks already loaded. */
export const EARLY_OFF=30,EARLY_IN=20,EARLY_OUT=20,EARLY_HOME=16;
/** What makes one push different from the next: which of the player's lights has the stiff brake, and with how many
 * empty pods still to come one hangs back behind a full one. */
export const STIFF=2,BEHIND=7;
/** Eight lines of four, close behind the edge. */
export const LANES=8,GROUPS=POD_COUNT/LANES,ROW=1.4;
/** The push bar on the back of every light, and how much room one takes up. */
export const BAR:Handle={back:.42,height:.98,half:.24},UNIT={w:.92,l:.66,r:.47} as const,GRIP=BAR.back+.4;
/** Each truck's lights stand in two short lines straight out from its own ramp: which line, how far back, and which one is ahead. */
const nth=(id:number,v:NyeVariant)=>truckIds(truckOf(id,v),v).indexOf(id);
export const laneOf=(id:number,v:NyeVariant)=>truckOf(id,v)*2+nth(id,v)%2,groupOf=(id:number,v:NyeVariant)=>Math.floor(nth(id,v)/2),beforeOf=(id:number,v:NyeVariant)=>truckIds(truckOf(id,v),v)[nth(id,v)-2]??-1;
export const unitX=(k:number)=>(k-3.5)*1.9;
export const rowZ=(row:number)=>-1.6-row*ROW;
/** The front of the platform. Past it is a drop, and only a pod's own doorstep goes across. */
export const EDGE=6,GAP=.42,SILL=EDGE+GAP;
/** The wide yellow strip: nothing with wheels and nobody on foot goes on to it, bar through a doorway. */
export const YELLOW=.45,DOOR=1.5;
/** Our own pod: narrow, end on to the platform, in through the open end. Half its width, its length, where a
 * light stands in it and where its floor ends, from the doorstep in. */
export const POD={half:1.18,inside:.98,long:4.2,stand:1.95,back:3.75} as const;
export const STAND_Z=SILL+POD.stand;
/** Where a light waits for a pod to come along. */
export const WAIT_Z=EDGE-1.5;
/** Pod to pod, and how far to each side of the middle they run level. GUESS: the owner wants them spaced out a bit; this leaves
 * a bit more than a pod's width between them. The real thing is further apart still. The size of the wheel follows from it. */
export const PITCH=5.0,LEVEL=9;
/** A doorway is open from the first of these to the second, as it creeps from the player's right to their left. */
export const OPEN={from:7.2,to:-8.2} as const;
/** The player has the pods first, down to `x`. After that they belong to the crew further along. */
export const YOURS={at:4.2,to:1.3} as const;
/** Where the crew wait at the edge, first come first served. Spaced so that somebody stepping out of a pod
 * further along comes out between two of them. */
export const PLACES=[-1.3,-3.05,-4.8] as const;
export const DESK={x:12.3,z:1.6} as const,DESK_SPOT:Goal={x:11.35,z:1.6,yaw:Math.PI/2};
/** Three tagged spare cases beside the desk, for the shift where a pod drops out. */
export const SPARES=[7,15,23] as const,spareSpot=(i:number):Point=>[11.5,-3.1+i*1.05];
// ---- trucks ------------------------------------------------------------------
export const TRUCK={scale:.5,deck:.55,ramp:2.2,tail:-14.6,foot:-12.4,long:5.5,half:1.25} as const;
/** The open way across between the lines and the trucks. */
export const AISLE=TRUCK.foot+2.9;
export const truckX=(t:number)=>(t-1.5)*3.3;
/** Place `p` on a truck, 0 nearest the tail; lights face in, bar towards the tail. */
export const truckSpot=(t:number,p:number):Point=>[truckX(t)+(p%2?.56:-.56),TRUCK.tail-.62-Math.floor(p/2)*1.15];
/** Where a light goes on its truck home: back rows first, and of each pair the far side
 * first, so nobody has to pass the one waiting at the ramp. */
export function bed(id:number,v:NyeVariant):number{return (7-nth(id,v))^1;}
/** In the gaps either side of the ramps, nearest first. */
export const waitSpots=(t:number):Point[]=>[0,1,2].flatMap(n=>[0,1,2,3,4].map(g=>[(g-2)*3.3,TRUCK.foot-.22-n*.78] as Point)).sort((a,b)=>far(t,a)-far(t,b));
const far=(t:number,p:Point)=>Math.abs(p[0]-truckX(t))*1.5-p[1];
// ---- the order of work --------------------------------------------------------
/** Off the trucks front rows first, on to them back rows first: ids climb both ways. */
export function order(s:NyeState):number[]{const v=variantOf(s);return s.phase==='unload'||s.phase==='strike'||s.phase==='pack'?truckOrder(s).flatMap(t=>truckIds(t,v)):Array.from({length:POD_COUNT},(_,i)=>i);}
/** The order they go back on the trucks. */
export const packOrder=(s:NyeState):number[]=>truckOrder(s).flatMap(t=>truckIds(t,variantOf(s)));
/** A light or two of each truck: straight into it at the start, a breather before the packing. */
const SHARE={unload:[1,6],pack:[5,7]} as const;
/** Off and on the trucks. At the wheel nothing is shared out: whoever is at a doorway has it. */
export const yours=(s:NyeState,id:number)=>s.phase==='unload'||s.phase==='pack'?(SHARE[s.phase] as readonly number[]).includes(nth(id,variantOf(s))):false;
export type Spot={x:number;y:number;z:number;yaw:number};
/** Where a light rests: `place` is what the saved job says about it. */
export function restAt(s:NyeState,id:number,place:Place=s.stock[id]):Spot{
 const v=variantOf(s),k=laneOf(id,v),g=groupOf(id,v),t=truckOf(id,v),j=truckIds(t,v).indexOf(id);
 if(place==='staged')return {x:unitX(k),y:0,z:rowZ(g),yaw:0};
 if(place==='returned')return {x:unitX(k),y:0,z:rowZ(GROUPS-1-g),yaw:Math.PI};
 if(place==='pod')return {x:0,y:0,z:STAND_Z,yaw:0};
 const [x,z]=truckSpot(t,place==='truck'?j:bed(id,v));return {x,y:TRUCK.deck,z,yaw:Math.PI};
}
/** The same count, in the order the work is really done. Older saves could leave
 * gaps in the line that nobody could push past. */
export function tidy(s:NyeState):NyeState{
 const to=({unload:'staged',pods:'pod',strike:'returned',pack:'packed'} as Partial<Record<string,Place>>)[s.phase];if(!to)return s;
 const early=(p:Place)=>s.phase==='unload'&&p==='pod',n=count(s,to),stock=[...s.stock],from=stock.find(p=>p!==to&&!early(p))??to;order(s).filter(id=>!early(s.stock[id])).forEach((id,i)=>{stock[id]=i<n?to:from;});return {...s,stock};
}
/** A new shift as the player finds it. */
export function freshStart(s:NyeState):NyeState{const stock=[...s.stock],early=packOrder(s).slice(0,EARLY_OFF);for(const id of early)stock[id]='staged';for(const id of [...early].sort((a,b)=>a-b).slice(0,EARLY_IN))stock[id]='pod';return {...s,stock,assisted:s.assisted+early.length+EARLY_IN};}
/** The strike as the player finds it: the crew made a start while the sky was still going. */
export function lateStart(s:NyeState):NyeState{if(s.phase!=='strike'||s.stock.some(p=>p!=='pod'))return s;const out=new Set(packOrder(s).slice(0,EARLY_OUT));return {...s,stock:s.stock.map((p,id)=>out.has(id)?'returned':p),assisted:s.assisted+EARLY_OUT};}
// ---- the wheel ----------------------------------------------------------------
/** Half the wheel's height: 32 pods, this far apart, go once round it and meet at the top. */
export const RIM=(POD_COUNT*PITCH-2*LEVEL)/(2*Math.PI);
const around=(s:number)=>((s%POD_COUNT)+POD_COUNT)%POD_COUNT;
/** Where the doorway of pod `p` is along the platform once the wheel has crept `turn` pods. 0 is the middle. */
export const doorX=(p:number,turn:number)=>(around(p-turn+POD_COUNT/2)-POD_COUNT/2)*PITCH;
/** The way round: level along the platform, then up either side, and closed at the top. */
export function ringAt(u:number):{x:number;y:number}{const a=Math.max(0,Math.abs(u)-LEVEL)/RIM;return {x:Math.sign(u)*(Math.min(Math.abs(u),LEVEL)*(1+Math.cos(a))/2+RIM*Math.sin(a)),y:RIM*(1-Math.cos(a))};}
/** Where pod `p` hangs. */
export function podAt(p:number,turn:number):{x:number;y:number;z:number}{return {...ringAt(doorX(p,turn)),z:SILL};}
/** Somebody can get through this doorway now. */
export const isOpen=(x:number)=>x<OPEN.from&&x>OPEN.to;
/** The number on a pod. The first to come along is not number one: a wheel has no first pod. */
export const podNumber=(p:number)=>(p+11)%POD_COUNT+1;
// ---- what is solid --------------------------------------------------------------
/** Kiosk, desk, lamp posts, belts and the cases at the side. Drawn from this same list. */
export const FURNITURE:readonly (Block&{kind:'desk'|'kiosk'|'lamp'|'belt'|'cases'})[]=[
 {kind:'desk',x0:DESK.x-.35,x1:DESK.x+.35,z0:DESK.z-.8,z1:DESK.z+.8},
 {kind:'kiosk',x0:13.4,x1:16.2,z0:-1.6,z1:3.4},
 ...[-9.7,9.7].map(x=>({kind:'lamp' as const,x0:x-.16,x1:x+.16,z0:-6.36,z1:-6.04})),
 ...[-12.6,12.6].map(x=>({kind:'belt' as const,x0:Math.min(x,x*1.004)-.07,x1:Math.max(x,x*1.004)+.07,z0:-8.6,z1:-4.6})),
 {kind:'cases',x0:-11.9,x1:-10.3,z0:-4.4,z1:.2},
];
/** The whole front is shut to anybody on foot: the way over is with a pod, and only a pod's. */
export const FRONT:readonly Block[]=[{x0:-17,x1:17,z0:EDGE-YELLOW+.17,z1:20}];
export const truckBlock=(t:number):Block=>({x0:truckX(t)-TRUCK.half-.05,x1:truckX(t)+TRUCK.half+.05,z0:TRUCK.tail-TRUCK.long-2.6,z1:TRUCK.tail});
export const rampBlock=(t:number):Block=>({x0:truckX(t)-1.06,x1:truckX(t)+1.06,z0:TRUCK.tail,z1:TRUCK.foot});
export const TRUCKS=Array.from({length:TRUCK_COUNT},(_,t)=>t);
/** Ground, ramp or truck bed. */
export function groundAt(x:number,z:number):number{
 if(z<TRUCK.foot)for(const t of TRUCKS)if(Math.abs(x-truckX(t))<1.3)return z<=TRUCK.tail?TRUCK.deck:TRUCK.deck*(TRUCK.foot-z)/TRUCK.ramp;
 return 0;
}
/** Off everybody's way while there is nothing to do: up the sides, in twos, or in a row beside the truck being unloaded, the player nearest. */
export const post=(n:number,yard=-1):Goal=>{if(yard>=0){const x=truckX(yard),side=x>0?1:-1;return {x:x+side*(1.9+n*1.2),z:AISLE-.9,yaw:-side*Math.PI/2};}const side=n%2?1:-1,i=Math.floor(n/2);return {x:side*9.4,z:2.6-i*1.5,yaw:side>0?-Math.PI/2:Math.PI/2};};
/** Along the front to see it light up. */
export const watch=(n:number):Goal=>({x:-6.6+n*2.2,z:n?1.6+(n%2)*.5:3.2,yaw:0});
