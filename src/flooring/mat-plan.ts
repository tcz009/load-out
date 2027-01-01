import {POP_CARGO,F25,type CargoProfile,type Pt,type Solid,type Support} from '../plant/forklift-motion';
/** Flooring Crew, shift 1: a short matting road from the hardstanding out over
 * soft grass. One forklift, two crew, and the player on both. All in metres. */
/** What nobody has confirmed yet, one setting each. The list for Tommy is in docs/jobs/FLOORING-CREW.md. */
export const GUESS={/** mats on each pallet here; a real delivery is far more */perLoad:26,/** joined as you go, or 'patch' at a time later */join:'as you go',/** fasteners turned for each mat */keys:2,/** crew laying beside the player */crew:2,/** seconds from the start to the first vehicle */due:450,/** the most a tip can be */tip:30} as const;
export const COLS=4,ROWS=13,TILES=COLS*ROWS,LOADS=TILES/GUESS.perLoad;
/** The mats' own laying grid, and how thick one is, from the approved model. */
export const PITCH=1.118,THICK=.038,HALF_ROAD=COLS*PITCH/2,END=ROWS*PITCH;
export const rowOf=(i:number)=>Math.floor(i/COLS),colOf=(i:number)=>i%COLS;
export const tileSpot=(i:number):Pt=>({x:(colOf(i)-(COLS-1)/2)*PITCH,z:(rowOf(i)+.5)*PITCH});
/** The lips face out and to the right as it is laid, so a mat goes down after the ones behind it and to its left. */
export const needs=(i:number):number[]=>[...rowOf(i)?[i-COLS]:[],...colOf(i)?[i-1]:[]];
/** Where the hardstanding stops and the soft grass starts. */
export const YARD={x0:-9,x1:10.4,z0:-19,z1:0} as const;
/** A pallet with mats on it. Fork channels as measured on the approved pallet; the mats overhang it. */
export const MAT_CARGO:CargoProfile={...POP_CARGO,hx:.613,hz:.613,height:1,loaded:.15+GUESS.perLoad*THICK+.01};
export const PALLET_TOP=.15;
/** Machine origin to the middle of a load that is right home on the forks. */
export const REACH=F25.face+MAT_CARGO.hz;
/** The flatbed, parked along the yard with its cab to the road. */
const BED={y:1.113,hx:1.149,hz:2.17} as const;
export const TRUCK={x:8.1,z:-8,...BED} as const;
/** Pallets stand along the near edge of the bed, where the forks reach. */
export const slotOf=(k:number)=>({x:TRUCK.x-TRUCK.hx+MAT_CARGO.hz+.02,y:TRUCK.y,z:TRUCK.z+(k-(LOADS-1)/2)*1.5,yaw:Math.PI/2});
export const BED_TOP:Support={id:'truck',x:TRUCK.x,z:TRUCK.z,hx:TRUCK.hx,hz:TRUCK.hz,y:TRUCK.y,label:'truck bed'};
/** Middle of the left and right lanes: a pallet stands in one, the machine passes in the other. */
export const LANES=[-PITCH,PITCH] as const;
/** The forks are kept low, as they were driven: a full pallet then has its top mat at the chest, not over the crew's heads. Forks between these, and the machine stopped, and the crew can take mats straight off them. */
export const HAND_HEIGHT={low:F25.minTop,high:.42} as const;
/** Everything solid that never moves, and the only list the scene draws it from. */
export type Fixed=Solid&{art:'ped'|'bin'|'gate'|'none'};
const fence=(id:string,x:number,z:number,along:'x'|'z'):Fixed=>({id,art:'ped',x,z,hx:1.14,hz:.06,yaw:along==='x'?0:Math.PI/2,y1:1.1});
export const SITE:readonly Fixed[]=[
 {id:'the truck',art:'none',x:TRUCK.x,z:TRUCK.z-.11,hx:TRUCK.hx,hz:TRUCK.hz+.11,y0:0,y1:TRUCK.y},
 {id:'the truck',art:'none',x:TRUCK.x,z:TRUCK.z+3.42,hx:1.3,hz:1.25,y0:0,y1:2.7},
 ...Array.from({length:7},(_,i)=>fence('the barrier',YARD.x0-.2,-1.4-i*2.34,'z')),
 ...[-7.7,-5.36,5.4,7.74].map(x=>fence('the barrier',x,YARD.z0+.5,'x')),
 {id:'the bin',art:'bin',x:-8,z:-15.2,hx:.36,hz:.4,y1:1.1},{id:'the bin',art:'bin',x:-8,z:-14.2,hx:.36,hz:.4,y1:1.1},
];
/** The safety man: in through the gap in the fence, and on to the grass beside the road, never on it. `from` and `to`: mats down when they may turn up. `high`: a load above this away from the truck is too high to be moving about with. */
export const SAFETY={gate:{x:-3.1,z:-22},x:-3.75,ahead:1.6,from:6,to:24,high:1.35,truck:3.4} as const;
/** The first vehicle: a 7.5 tonne truck, in from the back of the yard and up the new road, stopping with every wheel still on the mats. Its speed is in metres a second. GUESS: what it is. */
export const FIRST={x:0,from:-27,to:END-3,pace:4.6} as const;
