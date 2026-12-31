import type {Body,Goal} from './hand-drive';
export type {Goal};
import type {Handle} from './riverside-art';
import type {Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {POD_COUNT,TRUCK_COUNT,count,truckIds,truckOf,truckOrder,variantOf,type NyeState,type NyeVariant,type Place} from './nye-state';
/** Where everything stands on the Big Wheelie shift, and in what order it goes.
 * Metres, on made-up ground: x along the boarding platform, z out to the water.
 * From the back: two lorries, the path under the trees, the block of lights, the platform, the wheel. */

/** GUESS: how fast the wheel creeps, in metres a second along the platform. It never stops
 * (rule 76). One number: everything that moves with a pod reads it from here. */
export const CREEP=.32;
/** How everybody gets about, in metres a second: on foot, and with a light. The second is a GUESS. */
export const PACE={walk:1.55,/** Back for the next one. */brisk:1.85,push:1.1} as const;
/** Ten pods are left going in and six coming out: the wheel is as slow as it is, so this is what keeps a shift under ten minutes. The early crew have had this many lights off the trucks and this many of
 * those into pods before you start; and by the strike this many are out, with the first trucks already loaded. */
export const EARLY_OFF=30,EARLY_IN=22,EARLY_OUT=26,EARLY_HOME=25;
/** One fewer on the shift where a pod stays dark: seeing to that and taking the spares home is work enough. */
export const earlyOut=(v:NyeVariant)=>EARLY_OUT+(v==='midnight-recovery'?3:0),earlyHome=(v:NyeVariant)=>EARLY_HOME+(v==='midnight-recovery'?2:0);
/** Which of the player's lights has the stiff brake. */
export const STIFF=2;
/** Where hands go on a light, which is pushed by the light itself (rule 81), and how much room one takes up. GUESS: the length,
 * judged by eye. It is the model's own (L in scripts/bake-wheel-light.py, and a test holds the two together), and the block, the
 * lorries and the lifts are all laid out from it. */
export const UNIT={w:.7,l:1.2,r:.37} as const,HOLD:Handle={back:.5,height:1.12,half:.15},GRIP=HOLD.back+.4;
/** Bent down (rule 84): two push on the back of the box, their hands this high and this far apart, and one draws it in by the
 * front edge of the board. How low that takes them is found by eye. */
export const LOW={height:.5,back:.41,hand:.06,crouch:.62,board:.333,pull:.2,pullCrouch:.95} as const;
/** Side by side behind it: this far each side of the middle, a bit closer in than one alone, and turned a little towards each other so the outside hand gets there. */
/** The two straps over the strobe: how far out, how high and how far forward on the light they are taken hold of; and how far in front of it somebody stands for them. */
export const STRAP={out:.285,height:.445,z:.312,hand:.045,stand:.34,crouch:.9,each:1.05} as const;
export const PAIR={side:.3,closer:.08,turn:.34} as const;
/** One tight block, all facing the same way (rule 82): eight across and four deep, in the order of their pods. Just
 * room to get in behind one, and the way out is straight ahead. */
export const LANES=8,GROUPS=POD_COUNT/LANES,ACROSS=UNIT.w+.25,ROW=UNIT.l+.55;
/** A light's place in the block: how far across, how far back, and which one is ahead of it. */
export const laneOf=(id:number)=>id%LANES,groupOf=(id:number)=>Math.floor(id/LANES),beforeOf=(id:number)=>id<LANES?-1:id-LANES;
export const unitX=(k:number)=>(k-3.5)*ACROSS;
export const rowZ=(row:number)=>-1.6-row*ROW;
/** On the way in they close up to the front, so the next one is never far from the edge. */
export const frontZ=(row:number)=>.2-row*ROW;
/** The visitors' own way up (rule 83): a gentle slope between handrails from the path to the back of the platform. GUESS: how high
 * and how long. `half` is the middle to the rail. It takes the place of the flat way up, so the block stands at the top of it. */
export const WALK={top:rowZ(GROUPS-1)-UNIT.l/2-1.55,foot:rowZ(GROUPS-1)-UNIT.l/2-11.55,drop:.8,half:1.9} as const;
/** How high the ground is this far out: the path, the walkway, the platform. */
export const levelAt=(z:number)=>-WALK.drop*Math.max(0,Math.min(1,(WALK.top-z)/(WALK.top-WALK.foot)));
/** 1 in the middle of the slope, 0 on the level: how much anybody pushing leans into it. */
export const slopeAt=(z:number)=>Math.max(0,Math.min(1,(WALK.top-z)/.8,(z-WALK.foot)/.8));
/** How much further back somebody stands to push up it, arms out straight. */
export const LEAN=.26;
/** The front of the platform. Past it is a drop, and only a pod's own doorstep goes across. */
export const EDGE=6,GAP=.42,SILL=EDGE+GAP;
/** The wide yellow strip: nothing with wheels and nobody on foot goes on to it, bar through a doorway. */
export const YELLOW=.45,DOOR=1.5;
/** Our own pod: end on to the platform, in through the open end. Half its width, its length, how far across and how far in a
 * light stands, and where its floor ends, from the doorstep in. The light goes right through to the far end, past the bench. */
export const POD={half:1.45,inside:1.25,long:6,side:.5,stand:4.15,back:5.45} as const,BENCH={x0:-.85,x1:-.42,z0:2.1,z1:3.4,high:.46} as const;
/** The line a light takes through a pod: in at the middle of the doorway, then over to its own side to miss the bench. */
export const laneX=(z:number)=>{const u=Math.max(0,Math.min(1,(z-SILL-.7)/1.4));return POD.side*u*u*(3-2*u);};
export const STAND_Z=SILL+POD.stand;
/** Where a light waits for a pod to come along. */
export const WAIT_Z=EDGE-1.5;
/** Pod to pod, and how far to each side of the middle they run level. GUESS: the owner wants them spaced out a bit; this leaves
 * a bit more than a pod's width between them. The real thing is further apart still. The size of the wheel follows from it. */
export const PITCH=5.9,LEVEL=9;
/** Two gangs of three do every other pod (rule 84). Where each lines up at the edge: the player’s, and the crew’s further up. */
export const GANGS=[.8,4.1] as const,SUPER:Goal={x:2.6,z:EDGE-1.25,yaw:0};
/** A doorway is open from the first of these to the second, as it creeps from the player's right to their left. */
export const OPEN={from:7.2,to:-8.2} as const;
/** The last places a light can still go in from, for the player and for the crew: any later and there is no time to get out again. */
export const LAST_IN=[-2.5,1.9] as const;
/** On the way out it is first come first served: how far along the player has them, and where the crew stand. Spaced so
 * that somebody stepping out of a pod further along comes out between two of them. */
export const OURS=1.3,PLACES=[-1.3,-3.05,-4.8] as const;
export const DESK={x:12.3,z:1.6} as const,DESK_SPOT:Goal={x:11.35,z:1.6,yaw:Math.PI/2};
/** Three tagged spare cases beside the desk, for the shift where a pod drops out. */
export const SPARES=[7,15,23] as const,spareSpot=(i:number):Point=>[11.5,-3.1+i*1.05];
// ---- lorries -------------------------------------------------------------------
/** The lorry and its tail lift are the ones from the restock job, at their real size (rule 82). GUESS: that it is a tail
 * lift. `floor` is the lorry's own floor, `low` the plate on the ground, `plate` how far out it goes and `lip` the flap on its end. */
export const LORRY={floor:1.212,low:.139,half:1.27,long:10.9,body:8.3,plate:1.97,lip:.25,hx:1.17,speed:.42} as const;
/** Where a lorry stands: the middle of it, and its back doors. */
export type Bay=Readonly<{x:number;tail:number}>;
/** Coming in, two side by side at the far end of the path (rule 82). */
export const FAR:readonly [Bay,Bay]=[{x:1.65,tail:-40},{x:-1.65,tail:-40}];
/** GUESS: going home the path is shut to the public, so they back right up it to the foot of the walkway. */
const TAIL=WALK.foot-6.1;export const TRUCK={tail:TAIL,foot:TAIL+LORRY.plate+LORRY.lip} as const;
export const truckX=(t:number)=>(t-1.5)*3.3;
export const nearBay=(t:number):Bay=>({x:truckX(t),tail:TRUCK.tail});
/** Which line of the block each gang takes from first: always from the far side, so it comes round behind the other one and never across it. */
const ORDER=[[3,6,5,7],[4,2,1,0]] as const;
/** The last lights off the lorries come to the front of the block as those ahead of them have gone. Which place is whose: the two
 * gangs take turn about, so one has the right half of the block and the other the left. */
export function queue(s:NyeState):number[]{
 const slot=Array.from({length:POD_COUNT},(_,i)=>i);if(s.phase!=='unload'&&s.phase!=='pods')return slot;
 const left=slot.filter(id=>s.stock[id]!=='pod'),rest=slot.filter(id=>s.stock[id]==='pod'),half=LANES/2,first=left.length%2?0:1;
 [...left,...rest].forEach((id,n)=>{const g=(n+first)%2,i=Math.floor(n/2);slot[id]=Math.floor(i/half)*LANES+ORDER[g][i%half];});return slot;
}
/** The open way across between the block and the lorries. */
export const AISLE=TRUCK.foot+2.9;
/** On the plate: where a light stands to be let down off a lorry, and to be taken up into one. */
export const PLATE={out:LORRY.plate-UNIT.l/2-.02,back:UNIT.l/2+.02} as const;
/** Place `p` in a lorry going home, 0 furthest in, in twos; hands towards the doors. */
export const placeIn=(b:Bay,p:number):Point=>[b.x+(p%2?.56:-.56),b.tail-2.22-(3-Math.floor(p/2))*(UNIT.l+.16)];
/** The last ones off, just inside the doors, facing out. */
export const lastOff=(n:number):Point=>[FAR[n].x,FAR[n].tail-1.05];
// ---- the path -----------------------------------------------------------------
/** From the lorries to the block: a wide walk along the water with bare trees and street lamps down both sides. */
export const PATH={from:FAR[0].tail+LORRY.plate+LORRY.lip,to:WALK.foot,trees:[-36,-29.5,-23],lamps:[-32.8,-26.2],side:7.5} as const;
/** Whoever is behind on the path keeps this far back. */
export const BEHIND=4.2;
// ---- the order of work --------------------------------------------------------
/** Off the trucks and back on by the truck; in and out of the pods in the order the pods come round. */
export function order(s:NyeState):number[]{const v=variantOf(s);return s.phase==='unload'||s.phase==='pack'?truckOrder(s).flatMap(t=>truckIds(t,v)):Array.from({length:POD_COUNT},(_,i)=>i);}
/** The order they go back on the trucks. */
export const packOrder=(s:NyeState):number[]=>truckOrder(s).flatMap(t=>truckIds(t,variantOf(s)));
/** What is still on the lorries, in order: the last is on the player's own lorry. Never more than two (see `caughtUp`). */
export const stillOn=(s:NyeState)=>order(s).filter(id=>s.stock[id]==='truck');
export type Spot={x:number;y:number;z:number;yaw:number};
/** Where a light rests: `place` is what the saved job says about it. */
export function restAt(s:NyeState,id:number,place:Place=s.stock[id]):Spot{
 const v=variantOf(s),k=laneOf(id),g=groupOf(id),t=truckOf(id,v);
 if(place==='staged')return {x:unitX(k),y:0,z:frontZ(g),yaw:0};
 if(place==='returned')return {x:unitX(k),y:0,z:rowZ(GROUPS-1-g),yaw:Math.PI};
 if(place==='pod')return {x:POD.side,y:0,z:STAND_Z,yaw:0};
 if(place==='truck'){const all=stillOn(s),n=all.length-1-all.indexOf(id),[x,z]=lastOff(n===1?1:0);return {x,y:levelAt(z)+LORRY.floor,z,yaw:0};}
 const [x,z]=placeIn(nearBay(t),truckIds(t,v).indexOf(id));return {x,y:levelAt(z)+LORRY.floor,z,yaw:Math.PI};
}
/** The same count, in the order the work is really done. Older saves could leave
 * gaps in the line that nobody could push past. */
export function tidy(s:NyeState):NyeState{
 const to=({unload:'staged',pods:'pod',strike:'returned',pack:'packed'} as Partial<Record<string,Place>>)[s.phase];if(!to)return s;
 const early=(p:Place)=>s.phase==='unload'&&p==='pod',n=count(s,to),stock=[...s.stock],from=stock.find(p=>p!==to&&!early(p))??to;order(s).filter(id=>!early(s.stock[id])).forEach((id,i)=>{stock[id]=i<n?to:from;});return {...s,stock};
}
/** Two on the lorries at the start and twelve to load at the end is what there is room for in the time. A shift saved with more
 * than that opens with the early crew further on, never the player further back. */
export function caughtUp(s:NyeState):NyeState{
 const [from,to,most]=s.phase==='unload'?['truck','staged',POD_COUNT-EARLY_OFF] as const:s.phase==='pack'?['returned','packed',POD_COUNT-earlyHome(variantOf(s))] as const:['truck','truck',99] as const,left=packOrder(s).filter(id=>s.stock[id]===from),over=left.slice(0,Math.max(0,left.length-most));if(!over.length)return s;
 const stock=[...s.stock];for(const id of over)stock[id]=to;return {...s,stock,assisted:s.assisted+over.length};
}
/** A new shift as the player finds it. */
export function freshStart(s:NyeState):NyeState{const stock=[...s.stock],early=packOrder(s).slice(0,EARLY_OFF);for(const id of early)stock[id]='staged';for(const id of [...early].sort((a,b)=>a-b).slice(0,EARLY_IN))stock[id]='pod';return {...s,stock,assisted:s.assisted+early.length+EARLY_IN};}
/** The strike as the player finds it: the crew made a start while the sky was still going. */
export function lateStart(s:NyeState):NyeState{if(s.phase!=='strike'||s.stock.some(p=>p!=='pod'))return s;return {...s,stock:s.stock.map((p,id)=>id<earlyOut(variantOf(s))?'returned':p),assisted:s.assisted+earlyOut(variantOf(s))};}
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
// ---- what is solid --------------------------------------------------------------
/** Kiosk, desk, lamp posts, belts and the cases at the side. Drawn from this same list. */
export const FURNITURE:readonly (Block&{kind:'desk'|'kiosk'|'lamp'|'belt'|'cases'|'tree'|'rail'})[]=[
 {kind:'desk',x0:DESK.x-.35,x1:DESK.x+.35,z0:DESK.z-.8,z1:DESK.z+.8},
 {kind:'kiosk',x0:13.4,x1:16.2,z0:-1.6,z1:3.4},
 ...[-9.7,9.7].map(x=>({kind:'lamp' as const,x0:x-.16,x1:x+.16,z0:-6.36,z1:-6.04})),
 ...[-12.6,12.6].map(x=>({kind:'belt' as const,x0:Math.min(x,x*1.004)-.07,x1:Math.max(x,x*1.004)+.07,z0:-8.6,z1:-4.6})),
 ...[-1,1].flatMap(n=>[...PATH.trees.map(z=>({kind:'tree' as const,x0:n*PATH.side-.2,x1:n*PATH.side+.2,z0:z-.2,z1:z+.2})),...PATH.lamps.map(z=>({kind:'lamp' as const,x0:n*(PATH.side-.6)-.16,x1:n*(PATH.side-.6)+.16,z0:z-.16,z1:z+.16}))]),
 // Belts along the edge at both ends, where no doors open.
 ...[-1,1].map(n=>({kind:'belt' as const,x0:n>0?11.6:-16.6,x1:n>0?16.6:-11.6,z0:EDGE-1.62,z1:EDGE-1.48})),
 {kind:'cases',x0:-11.9,x1:-10.3,z0:-4.4,z1:.2},
 // The handrails up the walkway, and the fence along the back of the platform either side of it.
 ...[-1,1].flatMap(n=>[{kind:'rail' as const,x0:n*WALK.half-.05,x1:n*WALK.half+.05,z0:WALK.foot,z1:WALK.top},{kind:'rail' as const,x0:n>0?WALK.half:-17,x1:n>0?17:-WALK.half,z0:WALK.top-.05,z1:WALK.top+.05}]),
];
/** The whole front is shut to anybody on foot: the way over is with a pod, and only a pod's. */
export const FRONT:readonly Block[]=[{x0:-17,x1:17,z0:EDGE-YELLOW+.17,z1:20}];
export const truckBlock=(b:Bay):Block=>({x0:b.x-LORRY.half-.03,x1:b.x+LORRY.half+.03,z0:b.tail-LORRY.long,z1:b.tail});
/** The plate, and the flap on the end of it. */
export const plateBlock=(b:Bay):Block=>({x0:b.x-LORRY.hx,x1:b.x+LORRY.hx,z0:b.tail,z1:b.tail+LORRY.plate+LORRY.lip});
export const TRUCKS=Array.from({length:TRUCK_COUNT},(_,t)=>t);
/** The ground, the plate of a tail lift, or a lorry's floor. `lift` is how high that plate is now. */
export function groundAt(x:number,z:number,lorries:readonly (Bay&{lift:number})[]=[]):number{
 const base=levelAt(z);
 for(const b of lorries){if(Math.abs(x-b.x)>LORRY.half||z>b.tail+LORRY.plate+LORRY.lip||z<b.tail-LORRY.body)continue;if(z<=b.tail)return base+LORRY.floor;const past=z-b.tail-LORRY.plate;return base+(past<=0?b.lift:b.lift>LORRY.low+.01?0:LORRY.low*(1-past/LORRY.lip));}
 return base;
}
/** Off everybody's way while there is nothing to do: up the sides, in twos. */
export const post=(n:number):Goal=>{const side=n%2?1:-1,i=Math.floor(n/2);return {x:side*9.4,z:2.6-i*1.5,yaw:side>0?-Math.PI/2:Math.PI/2};};
/** Along the front to see it light up. */
export const watch=(n:number):Goal=>({x:-6.6+n*2.2,z:n?1.2+(n%2)*.4:3.2,yaw:0});
