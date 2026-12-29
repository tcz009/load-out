import type {Body,Goal} from './hand-drive';
import type {Handle} from './riverside-art';
import type {Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {POD_COUNT,TRUCK_COUNT,count,truckIds,truckOf,truckOrder,variantOf,type NyeState,type NyeVariant,type Place} from './nye-state';
/** Where everything stands on the Big Wheelie shift, and in what order it goes.
 * Metres, on made-up ground: x along the boarding platform, z out to the water.
 * From the back: four trucks, the queue rails, the platform, the wheel. */

/** GUESSES, waiting for an answer. Kept here so each is one change.
 * `wheel`: it stops with four pods at the platform, and goes on when all four are
 * done and everybody is out. `stop` is how long it takes to bring the next four round,
 * and can be changed here. `pushers` and `wheel` write down which answer is built: two
 * to a light, or a wheel that creeps round, would still have to be made. */
export const CHOICES={pushers:1,wheel:'stops',stop:4.4} as const;

/** The early crew have this many trucks off before you start, so the first shift is
 * mostly the wheel. 0 starts with all four full. */
export const EARLY=2;
export const LANES=4,GROUPS=POD_COUNT/LANES,ROW=1.45,PITCH=5.4;
/** The push bar on the back of every light, and how much room one takes up. */
export const BAR:Handle={back:.42,height:.98,half:.24},UNIT={w:.92,l:.66,r:.47} as const,GRIP=BAR.back+.4;
export const RAIL={from:-13.1,to:-1.2} as const;
export const laneOf=(id:number)=>id%LANES,groupOf=(id:number)=>Math.floor(id/LANES);
export const laneX=(k:number)=>(k-1.5)*2.2,bayX=(k:number)=>(k-1.5)*PITCH;
/** Lights stand to one side of their lane, so somebody can walk past them. */
export const unitX=(k:number)=>laneX(k)-.42,walkX=(k:number)=>laneX(k)+.55;
export const rowZ=(row:number)=>-2.05-row*ROW;
/** The curved front of the platform, where it drops away to the water. */
export const edgeZ=(x:number)=>6.2-Math.min(Math.abs(x),11)**2/160;
/** Nothing with wheels goes past the inside of the yellow line, bar through a pod's door. */
export const YELLOW=.34,DOOR=1.5;
/** Where a light waits for the wheel, and where it stands inside its pod. */
export const HOLD_Z=2.5,podZ=(x:number)=>edgeZ(x)+1.32,standZ=(k:number)=>edgeZ(bayX(k))+1.5;
export const DESK={x:12.3,z:1.6} as const,DESK_SPOT:Goal={x:11.35,z:1.6,yaw:Math.PI/2};
/** Three tagged spare cases beside the desk, for the shift where a pod drops out. */
export const SPARES=[7,15,23] as const,spareSpot=(i:number):Point=>[11.5,-3.1+i*1.05];
// ---- trucks ------------------------------------------------------------------
export const TRUCK={scale:.5,deck:.55,ramp:2.2,tail:-19.6,foot:-17.4,long:5.5,half:1.25} as const;
export const truckX=(t:number)=>(t-1.5)*3.3;
/** Place `p` on a truck, 0 nearest the tail; lights face in, bar towards the tail. */
export const truckSpot=(t:number,p:number):Point=>[truckX(t)+(p%2?.56:-.56),TRUCK.tail-.62-Math.floor(p/2)*1.15];
/** Where a light goes on its truck home: back rows first, and of each pair the far side
 * first, so nobody has to pass the one waiting at the ramp. */
export function bed(id:number,v:NyeVariant):number{const t=truckOf(id,v),ids=truckIds(t,v),j=ids.indexOf(id),pair=ids.slice(j-j%2,j-j%2+2),farRight=pair.every(i=>unitX(laneOf(i))<truckX(t)-.3);return farRight?7-j:(7-j)^1;}
/** In the gaps either side of the ramps, nearest first. */
export const waitSpots=(t:number):Point[]=>[0,1,2].flatMap(n=>[0,1,2,3,4].map(g=>[(g-2)*3.3,TRUCK.foot-.22-n*.78] as Point)).sort((a,b)=>far(t,a)-far(t,b));
const far=(t:number,p:Point)=>Math.abs(p[0]-truckX(t))*1.5-p[1];
// ---- the order of work --------------------------------------------------------
/** Off the trucks front rows first, on to them back rows first: ids climb both ways. */
export function order(s:NyeState):number[]{const v=variantOf(s);return s.phase==='unload'||s.phase==='pack'?truckOrder(s).flatMap(t=>truckIds(t,v)):Array.from({length:POD_COUNT},(_,i)=>i);}
/** The order they go back on the trucks. */
export const packOrder=(s:NyeState):number[]=>truckOrder(s).flatMap(t=>truckIds(t,variantOf(s)));
/** The lane, and the bay beyond it, that is the player's. */
export const yourLane=(s:NyeState)=>variantOf(s)==='split-loads'?0:3;
/** One off each truck and one back on, and every light in your own lane. */
/** One in four off and on the trucks: straight into it at the start, a breather before the packing. */
const SHARE={unload:1,pack:3} as const;
export const yours=(s:NyeState,id:number)=>s.phase==='unload'||s.phase==='pack'?truckIds(truckOf(id,variantOf(s)),variantOf(s)).indexOf(id)%4===SHARE[s.phase]:laneOf(id)===yourLane(s);
export type Spot={x:number;y:number;z:number;yaw:number};
/** Where a light rests: `place` is what the saved job says about it. */
export function restAt(s:NyeState,id:number,place:Place=s.stock[id]):Spot{
 const k=laneOf(id),g=groupOf(id),v=variantOf(s),t=truckOf(id,v),j=truckIds(t,v).indexOf(id);
 if(place==='staged')return {x:unitX(k),y:0,z:rowZ(g),yaw:0};
 if(place==='returned')return {x:unitX(k),y:0,z:rowZ(GROUPS-1-g),yaw:Math.PI};
 if(place==='pod')return {x:bayX(k),y:0,z:standZ(k),yaw:0};
 const [x,z]=truckSpot(t,place==='truck'?j:bed(id,v));return {x,y:TRUCK.deck,z,yaw:Math.PI};
}
/** The same count, in the order the work is really done. Older saves could leave
 * gaps in the line that nobody could push past. */
export function tidy(s:NyeState):NyeState{
 const to=({unload:'staged',pods:'pod',strike:'returned',pack:'packed'} as Partial<Record<string,Place>>)[s.phase];if(!to)return s;
 const n=count(s,to),stock=[...s.stock],from=stock.find(p=>p!==to)??to;order(s).forEach((id,i)=>{stock[id]=i<n?to:from;});return {...s,stock};
}
/** A new shift as the player finds it. */
export function freshStart(s:NyeState):NyeState{const stock=[...s.stock],early=truckOrder(s).slice(0,EARLY).flatMap(t=>truckIds(t,variantOf(s)));for(const id of early)stock[id]='staged';return {...s,stock,assisted:s.assisted+early.length};}
// ---- the wheel ----------------------------------------------------------------
export const RIM=POD_COUNT*PITCH/(2*Math.PI),LEVEL=RIM*(1-Math.cos(1.5*PITCH/RIM));
/** Where pod `p` hangs once the wheel has gone round by `turn` pods. The four at
 * the platform are level with it; the rest climb away on either side. */
export function podAt(p:number,turn:number):{x:number;y:number;z:number;s:number}{
 const s=((p-turn+14.5)%POD_COUNT+POD_COUNT)%POD_COUNT-14.5,a=(s-1.5)*PITCH/RIM,up=RIM*(1-Math.cos(a))-LEVEL,near=Math.abs(s-1.5)<=1.5,x=near?(s-1.5)*PITCH:Math.sign(a)*(1.5*PITCH-RIM*Math.sin(1.5*PITCH/RIM))+RIM*Math.sin(a);
 return {x,y:near||up<=0?0:up*up/(up+.35),z:podZ(x),s};
}
/** Which four are at the platform when the wheel stands still. */
export const groupHere=(turn:number)=>((Math.round(turn/LANES)%GROUPS)+GROUPS)%GROUPS;
/** Where the wheel stands for a save. */
export function turnFor(s:NyeState):number{
 if(s.phase==='pods'){const i=s.stock.findIndex(p=>p!=='pod');return (i<0?GROUPS-1:groupOf(i))*LANES;}
 if(s.phase==='strike'){const i=s.stock.findIndex(p=>p==='pod');return (GROUPS+(i<0?GROUPS-1:groupOf(i)))*LANES;}
 if(s.phase==='ready'||s.phase==='show')return (GROUPS-1)*LANES;
 return s.phase==='unload'?0:(2*GROUPS-1)*LANES;
}
// ---- what is solid --------------------------------------------------------------
const rail=(x:number):Block=>({x0:x-.05,x1:x+.05,z0:RAIL.from,z1:RAIL.to});
/** Kiosk, desk, lamp posts, belts and the cases at the side. Drawn from this same list. */
export const FURNITURE:readonly (Block&{kind:'desk'|'kiosk'|'lamp'|'belt'|'cases'})[]=[
 {kind:'desk',x0:DESK.x-.35,x1:DESK.x+.35,z0:DESK.z-.8,z1:DESK.z+.8},
 {kind:'kiosk',x0:13.4,x1:16.2,z0:-1.6,z1:3.4},
 ...[-6.4,6.4].map(x=>({kind:'lamp' as const,x0:x-.16,x1:x+.16,z0:-5.16,z1:-4.84})),
 ...[-12.6,12.6].map(x=>({kind:'belt' as const,x0:Math.min(x,x*1.004)-.07,x1:Math.max(x,x*1.004)+.07,z0:-12.5,z1:-4.6})),
 {kind:'cases',x0:-11.9,x1:-10.3,z0:-4.4,z1:.2},
];
export const RAILS:readonly Block[]=[0,1,2,3,4].map(i=>rail((i-2)*2.2));
/** Between the doors and past the end ones, the way to the wheel is shut. */
export const FRONT:readonly Block[]=[[-17,bayX(0)-DOOR/2],...[0,1,2].map(k=>[bayX(k)+DOOR/2,bayX(k+1)-DOOR/2]),[bayX(3)+DOOR/2,17]].map(([x0,x1])=>({x0,x1,z0:Math.max(edgeZ(x0),edgeZ(x1))-.12,z1:9.2}));
/** Back and sides of the four pods that are open. */
export const POD_WALLS:readonly Block[]=[0,1,2,3].flatMap(k=>{const x=bayX(k),z=edgeZ(x);return [{x0:x-1.7,x1:x+1.7,z0:z+2.5,z1:z+3},{x0:x-1.8,x1:x-1.5,z0:z,z1:z+2.6},{x0:x+1.5,x1:x+1.8,z0:z,z1:z+2.6}];});
export const doorBlock=(k:number):Block=>({x0:bayX(k)-DOOR/2,x1:bayX(k)+DOOR/2,z0:edgeZ(bayX(k))-.12,z1:edgeZ(bayX(k))+.3});
export const truckBlock=(t:number):Block=>({x0:truckX(t)-TRUCK.half-.05,x1:truckX(t)+TRUCK.half+.05,z0:TRUCK.tail-TRUCK.long-2.6,z1:TRUCK.tail});
export const rampBlock=(t:number):Block=>({x0:truckX(t)-1.06,x1:truckX(t)+1.06,z0:TRUCK.tail,z1:TRUCK.foot});
export const TRUCKS=Array.from({length:TRUCK_COUNT},(_,t)=>t);
/** Ground, ramp, truck bed or the little lip at a pod's door. */
export function groundAt(x:number,z:number):number{
 if(z<TRUCK.foot){for(const t of TRUCKS)if(Math.abs(x-truckX(t))<1.3)return z<=TRUCK.tail?TRUCK.deck:TRUCK.deck*(TRUCK.foot-z)/TRUCK.ramp;return 0;}
 if(z>4.5)for(let k=0;k<LANES;k++)if(Math.abs(x-bayX(k))<DOOR/2){const d=Math.abs(z-edgeZ(bayX(k))-.05);return d<.26?.04*(1-d/.26):0;}
 return 0;
}
/** Kept behind the yellow line, unless it is square in an open doorway. Says whether it was over. */
export function keepOff(b:Body,open:(bay:number)=>boolean,size:number):{body:Body;over:boolean}{
 for(let k=0;k<LANES;k++)if(open(k)&&Math.abs(b.x-bayX(k))<DOOR/2-size+.12)return {body:b,over:false};
 const most=edgeZ(b.x)-YELLOW-size*.55;return b.z>most?{body:{...b,z:most},over:true}:{body:b,over:false};
}
/** To the outer side of your pod and back from the edge, while the one before you brings theirs out. */
export const besidePod=(k:number):Point=>[bayX(k)+(k<2?-1.7:1.7),edgeZ(bayX(k))-2.1];
/** Off everybody's way while there is nothing to do: up the sides, in twos. */
export const post=(n:number,yard=false):Goal=>{if(yard)return {x:-9.4+(n%4)*1.35,z:-15.4-Math.floor(n/4)*1.2,yaw:Math.PI/2};const side=n%2?1:-1,i=Math.floor(n/2);return {x:side*(7.6+(i%2)*.9),z:-7.2-i*1.1,yaw:side>0?-Math.PI/2:Math.PI/2};};
/** Along the front to see it light up. */
export const watch=(n:number):Goal=>({x:-7.5+n*2.35,z:n?-.2+(n%2)*.5:2.3,yaw:0});
