import {at,type Solid} from '../plant/forklift-motion';
import {SITE_WALK} from '../render/pedestrian-actors';
/** Cable Crew, by hand. Shift 1: the front of house run. Game maths in metres,
 * heading 0 faces +Z (towards the stage). No rendering and no storage here.
 *
 * The real order. KNOWN means the owner said so (28 December 2026):
 *  1 the truck comes in, 2 the kit comes off      not built yet
 *  3 the pull. Long cable travels in wheeled trunks, only some of the shorter
 *    ones on reels. A signal cable is pulled from either end; power from a
 *    generator probably starts at the generator. KNOWN
 *  4 the crossing. Really the ramps go down first and the cable into them, but
 *    often the cable is there and the ramps go in after. Either way every
 *    crossing is covered before the public come in. KNOWN
 *  5 tidy, 6 plug and test, 7 the show            not built yet
 *  8 cable back in the trunk in a figure of eight KNOWN, not built yet */
/** Every GUESS that is left, in one place. */
export const GUESS={
 /** ramp pieces have a lid that is pressed shut over the cable. The kit models do. */
 lids:true,
 /** a cable caught on a corner is freed by stepping back and flicking it over. */
 flick:true,
 /** joining two lengths. Not built: this run is one length. */
 joinLengths:false,
 /** seconds until the gates should open, and the tip for making it. */
 gates:240,tip:20,
} as const;
/** The shift. More crew on a longer run, up to however many are booked: KNOWN.
 * `booked` counts the player. Two is right for a short run; one short-handed
 * means nobody feeds and a heavier pull. More than two is for later shifts. */
export type ShiftData={id:1;name:string;booked:number;run:'signal'|'power'};
export const SHIFT:ShiftData={id:1,name:'Front of house run',booked:2,run:'signal'};
/** Everybody on this job walks at the pace of a person on a site, the player as well. A ramp piece in the arms slows them down. */
export const PACE={walk:SITE_WALK,/** rad/s: coming round like a person, not a top */turn:3,carry:.72} as const;
/** GUESS: all of this is chosen for how the pull feels, not measured on a real cable. */
export const PULL={
 /** metres of cable in the trunk */length:37,/** metres between points along it */link:.25,
 /** drag for each metre being dragged */weight:5.4,/** out of the trunk, with somebody feeding it, and without */fed:8,unfed:62,
 /** more than this and the player cannot shift it */most:300,/** walking pace with nothing on it */pace:.95,
 /** how a corner multiplies the drag, for each radian it is bent round it */corner:2.1,ground:.13,/** rubbing on a corner bites: this much worse for each metre dragged over it, up to a limit */bite:.4,bitten:1.8,/** and once it has caught, this much worse: it is not going to come */hooked:7,
 /** a tight cable slides sideways towards the corner when it is bent harder than the ground can hold */hold:20,slide:.06,
 /** how far a flick throws it clear, and how fast the flick runs down it */throw:1.15,flick:20,
} as const;
/** A cable this thick, kept this far off anything solid. */
export const CABLE={r:.021,gap:.05} as const;
export type EndId='foh'|'stage';
/** Where the run starts and finishes. Either way round. */
export const ENDS:Record<EndId,{x:number;z:number;name:string;short:string}>={foh:{x:-1.2,z:2.2,name:'front of house',short:'FOH'},stage:{x:-2.2,z:31.4,name:'the stage',short:'Stage'}};
export const other=(e:EndId):EndId=>e==='foh'?'stage':'foh';
/** The trunk is good anywhere in this ring round an end; the cable end likewise. */
export const RING=1.15;
/** The public way in, and the row of ramp pieces across it. */
export const PIECE={/** along the cable */len:1.02,/** across it */wide:.6,h:.16,top:.12,/** middle of the open lid, to the side of the channel */lid:.23} as const;
export const PATH={z0:18.4,z1:18.4+4*PIECE.len,x0:-11,x1:9.4,/** the taped line for the ramps */mark:-4.2} as const;
/** The road as it is drawn: a hand's breadth wider than its tiles either side, and this much above the grass. */
export const ROAD={y:.006,z0:PATH.z0-.15,z1:PATH.z1+.15} as const;
export const PIECES=4;
/** How many of them the second person carries. The player always has the rest to lay. */
export const MATE_LAYS=2;
/** Seconds from taking hold of a piece to having it up. */
export const pickTime=(from:number)=>.52+.15*(.86-from)/.72;
/** Seconds to get two hands down to something this high, or up from it, and how high piece i lies on the pallet. */
export const reachTime=(y:number)=>.2+.7*Math.max(0,Math.min(1,(1-y)/.86)),stackY=(i:number)=>.14+i*.165;
/** Seconds to set a ramp piece down, and to straighten up after it before walking off. */
export const PUT=1.17,UP=.05;
/** Getting down and up again: nobody drops into a crouch or springs out of one. Eased at both ends, `most` a second. */
export class Eased{
 private v=0;constructor(public now=0){}
 to(want:number,dt:number,time=.2,most=1.25){if(!(dt>0))return this.now;const w=2/time,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),far=Math.max(-most*time,Math.min(most*time,this.now-want)),t=(this.v+w*far)*dt,aim=this.now-far;this.v=(this.v-w*t)*e;this.now=aim+(far+t)*e;return this.now;}
}
export const slotSpot=(cx:number,i:number)=>({x:cx,z:PATH.z0+PIECE.len*(i+.5)});
/** The stack of ramp pieces on its pallet, by the generator. Each piece is carried from here straight to its place, once. That they come on a pallet, set down by a forklift, and are carried from there is KNOWN, 30 December 2026. */
export const STACK={x:-.6,z:24.3,yaw:0,hx:.62,hz:.42} as const;
/** How the trunk came off the buggy. */
export const TRUNK={x:3.4,z:25.6,heading:-1.1,hx:.33,hz:.62,h:.8,/** underside of the box, on its castors */base:.16,top:.74} as const;
export const TRUNK_BODY={hx:TRUNK.hx,hz:TRUNK.hz,top:TRUNK.h} as const;
export type Art='foh'|'delay'|'mats'|'genset'|'bin'|'ped'|'gate'|'stack'|'front';
export type Placed={id:string;art:Art;x:number;z:number;yaw:number;hx:number;hz:number};
const line=(id:string,art:Art,x0:number,z0:number,x1:number,z1:number,len:number,half:number):Placed[]=>{const d=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(d/len)),yaw=-Math.atan2(z1-z0,x1-x0);return Array.from({length:n},(_,i)=>{const u=(i+.5)/n;return {id:id+i,art,x:x0+(x1-x0)*u,z:z0+(z1-z0)*u,yaw,hx:d/n/2,hz:half};});};
/** Everything standing on the site: drawn from this list, and solid from this list. */
export const SITE:readonly Placed[]=[
 {id:'foh',art:'foh',x:0,z:-1.9,yaw:0,hx:2.3,hz:1.7},
 {id:'delay',art:'delay',x:-2.1,z:10.6,yaw:.16,hx:1.56,hz:.68},
 {id:'mats',art:'mats',x:.9,z:14.9,yaw:-.35,hx:1.22,hz:.62},
 {id:'genset',art:'genset',x:-2.7,z:27.2,yaw:.12,hx:1.69,hz:.86},
 {id:'bin-a',art:'bin',x:4.6,z:15.9,yaw:.3,hx:.28,hz:.37},{id:'bin-b',art:'bin',x:5.4,z:15.8,yaw:-.2,hx:.28,hz:.37},
 {id:'stack',art:'stack',x:STACK.x,z:STACK.z,yaw:STACK.yaw,hx:STACK.hx,hz:STACK.hz},
 ...line('front','front',-10.8,34,9.2,34,1.16,.3),
 ...line('west-a','ped',-11,-3.6,-11,PATH.z0-.2,2.2,.3),...line('west-b','ped',-11,PATH.z1+.2,-11,33.6,2.2,.3),
 ...line('east-a','ped',9.4,-3.6,9.4,PATH.z0-.2,2.2,.3),...line('east-b','ped',9.4,PATH.z1+.2,9.4,33.6,2.2,.3),
 ...line('back-a','ped',-11,-3.6,-2.6,-3.6,2.2,.3),...line('back-b','ped',2.6,-3.6,9.4,-3.6,2.2,.3),
 ...line('gate-in','gate',9.4,PATH.z0,9.4,PATH.z1,2.05,.1),...line('gate-out','gate',-11,PATH.z0,-11,PATH.z1,2.05,.1),
];
/** Where the two of them wait once it is covered: off the public's way, on the front of house side, watching the gates. */
export const clearSpots=(cx:number)=>{const x=Math.max(-8,Math.min(8.2,cx+3.1)),z=PATH.z0-1;return {me:{x:x-.95,z},mate:{x,z}};};
/** The gate leaf that is opened for them: its hinge, which way it lies when shut, and how far it swings in. */
export const LEAF={id:'gate-in1',x:9.4,z:PATH.z1,yaw:-Math.PI/2,turn:1.65,len:(PATH.z1-PATH.z0)/2} as const;
/** The lanes the public take, through the one leaf that is open. */
export const LANES=[20.88,21.44] as const;
export const siteSolids=():Solid[]=>SITE.map(s=>({id:s.id,x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw}));
/** The way the crew take it: wide round both corners and straight along the ramps. */
export const wideWay=(from:EndId,cx:number)=>{const way=[{x:-2.4,z:4.6},{x:-4.5,z:7.6},{x:cx-1.05,z:11.4},{x:cx-.85,z:PATH.z0-1.2},{x:cx-.8,z:PATH.z1+1},{x:cx-2,z:26},{x:cx-1.9,z:28.6},{x:-4.3,z:30.8}];return from==='foh'?way:way.reverse();};
/** The trunk stands open: which long side the cable leaves over, where, and where the feeder stands. */
export function feedPlaces(p:{x:number;z:number;heading:number},to:{x:number;z:number}){
 const l=at({x:0,z:0,heading:-p.heading},to.x-p.x,to.z-p.z),side=l.x<0?-1:1,end=l.z<0?1:-1;
 return {side,end,lip:at(p,side*TRUNK.hx,end*.34),hand:at(p,side*(TRUNK.hx+.06),end*.4),ground:at(p,side*(TRUNK.hx+.62),end*.22),stand:at(p,side*(TRUNK.hx+.1),end*(TRUNK.hz+.28))};
}
