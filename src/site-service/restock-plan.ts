import {F25,POP_CARGO,route,type CargoProfile,type Pt,type StillagePose} from '../plant/forklift-motion';
import {SEAT_EYE} from '../plant/seat-eye';
export const GOODS_IN_HALF=1.15;
// ---- the site, in metres. The lorry stays on the service road along x 0, tail to the south ----
/** A pallet is dropped at one of two bars, off a site track with a gateway, a
 * crossing point and a bend at either end. GUESS, all of it, until Tommy says:
 * how far the bars are, that there are two, and which pallet goes to which. */
export type Drop=Readonly<{id:'one'|'two';name:string;/** middle of the yellow bay */x:number;z:number;/** the way the machine faces as it puts one down */h:number}>;
export const DROPS:Readonly<Record<Drop['id'],Drop>>={one:{id:'one',name:'BAR 1',x:-17,z:2.2,h:Math.PI},two:{id:'two',name:'BAR 2',x:-20,z:16.5,h:0}};
/** What is different each time: the easy way to either bar first, then the coffee
 * van has pulled on past them, so the machine has to be swung round before it. */
export const RUNS:readonly Readonly<{drop:Drop;van:boolean}>[]=[{drop:DROPS.one,van:false},{drop:DROPS.two,van:false},{drop:DROPS.two,van:true},{drop:DROPS.one,van:true}];
export const dropFor=(k:number):Drop=>RUNS[Math.max(0,Math.min(RUNS.length-1,k))].drop;
/** All four corners of this actual pallet must be inside its marked bay at
 * floor level. A tilted or partly outside pallet is not handed over. */
export function insideGoodsIn(s:StillagePose,at:Pick<Drop,'x'|'z'>){
 if(s.y>.025||Math.abs(s.pitch??0)>.005)return false;
 const c=Math.abs(Math.cos(s.yaw)),n=Math.abs(Math.sin(s.yaw));
 const hx=c*POP_CARGO.hx+n*POP_CARGO.hz,hz=n*POP_CARGO.hx+c*POP_CARGO.hz;
 return Math.abs(s.x-at.x)+hx<=GOODS_IN_HALF-.05&&Math.abs(s.z-at.z)+hz<=GOODS_IN_HALF-.05;
}
/** A short row beside each bay, far end first. Every pallet goes straight in
 * from the bay, so nothing is turned round or pushed past one already there. */
export const RESTOCK_STORAGE=[[-13.5,2.2],[-16.5,16.5],[-17.75,16.5],[-14.75,2.2]] as const;
export const RESTOCK_BAR={x:-15,z:-1.8,hx:2.75,hz:1.45,yaw:0} as const;
/** The second bar: a pagoda with its counter along the front. */
export const SECOND_BAR={x:-20,z:23.4,hx:3.96,hz:3.96} as const;
/** The cold store, across the road from the site and clear of a machine turning there. */
export const RESTOCK_COLD={x:10.6,z:1.4,hx:3.094,hz:1.226} as const;
/** The track across the site, west from the lorry road. */
export const TRACK={z:9,half:3,from:-2.4,to:-37} as const;
/** The fence between the road and the site, and the way through it: four metres for a machine 1.4 wide. */
export const GATE={x:-5.2,half:2.1,leaf:2.74} as const;
/** Where people cross the track, between the barriers. They wait at `edge` either side of its middle. */
export const CROSSING={x:-11.3,half:.9,edge:2.95,/** a machine stops with its near end this far from the middle of it */line:2.1} as const;
/** The coffee van: where it stands first, and where it pulls on to. Nose east. */
export const VAN={hx:3.41,hz:1.52,z:9,from:-33,to:-25} as const;
type Box=Readonly<{id:string;x:number;z:number;hx:number;hz:number;y1:number}>;
const NORTH=-9,SOUTH=29,WEST=-39,EAST=14.4,BOTTOM=19;
const alongX=(id:string,x0:number,x1:number,z:number,y1=2,deep=.1):Box=>({id,x:(x0+x1)/2,z,hx:(x1-x0)/2,hz:deep,y1}),alongZ=(id:string,x:number,z0:number,z1:number,y1=2):Box=>({id,x,z:(z0+z1)/2,hx:.1,hz:(z1-z0)/2,y1});
/** The fence round the site. Drawn from these, and solid by these. */
export const FENCES:readonly Box[]=[
 alongZ('site fence by the road, north',GATE.x,NORTH+.12,TRACK.z-GATE.half),alongZ('site fence by the road, south',GATE.x,TRACK.z+GATE.half,SOUTH-.12),
 alongX('site fence, north',WEST+.12,GATE.x+.1,NORTH),alongX('site fence, south',WEST+.12,GATE.x+.1,SOUTH),alongZ('site fence, west',WEST,NORTH-.1,SOUTH+.1)];
const RAIL=2.28;
/** Both gate leaves stand open along the track; barriers carry on from them, with the crossing point between. */
export const LEAVES:readonly Box[]=[-1,1].map(s=>alongX('gate leaf '+(s<0?'north':'south'),GATE.x-.14-GATE.leaf,GATE.x-.14,TRACK.z+s*GATE.half,2,.1));
export const RAILS:readonly Box[]=[-1,1].flatMap(s=>[CROSSING.x+CROSSING.half,CROSSING.x-CROSSING.half-RAIL].map((x,i)=>alongX('barrier '+(s<0?'north ':'south ')+(i+1),x+.01,x+RAIL-.01,TRACK.z+s*GATE.half,1.1,.24)));
/** Things standing about at the bars. Solid, and drawn from here. */
export const CLUTTER:readonly (Box&{kind:'empties'|'bin'})[]=[{id:'empty pallets',kind:'empties',x:-24.6,z:1.2,hx:.62,hz:.62,y1:1},{id:'wheelie bin 1',kind:'bin',x:-25.6,z:19.6,hx:.4,hz:.45,y1:1.1},{id:'wheelie bin 2',kind:'bin',x:-26.6,z:19.6,hx:.4,hz:.45,y1:1.1}];
/** Edges of the ground a machine may be on, out by the road. */
export const EDGES:readonly Box[]=[alongZ('east yard edge',EAST,-35,BOTTOM+.3,2),alongX('south yard edge',GATE.x+.12,EAST-.12,BOTTOM,2)];
export const SITE={north:NORTH,south:SOUTH,west:WEST,east:EAST,bottom:BOTTOM} as const;

// ---- the lorry, the tail lift and the pallets on it, in the yard's own metres ----
export const TRUCK_Z=-10,DECK_Y=1.179,FLOOR_Y=1.212,LOW_LIFT=.139;
/** Which pallets come, nearest the doors first. There is room for a pallet truck
 * between the first ones and the doors: anybody unloading works from that end. */
export const SLOTS=['Slot_Pallet_09','Slot_Pallet_10','Slot_Pallet_07','Slot_Pallet_08'] as const;
/** The tail lift is drawn half as deep again as the model came, two metres, so
 * that a pallet and the pallet truck under it both stand on the plate. */
export const PLATE={inner:-1.5,edge:.47,lip:.25,hx:1.17,deeper:1.5} as const;
/** The end of a pallet, not its side, faces whoever takes it off the lift: that
 * is how it comes out of the lorry, and nobody turns it round on the plate. */
export const END_ON:CargoProfile={...POP_CARGO,hx:POP_CARGO.hz,hz:POP_CARGO.hx,footX:POP_CARGO.footZ,footZ:POP_CARGO.footX,tineAt:.2,channelWalls:[[0,.09],[-.4,.09],[.4,.09]]};
/** Middle of the pallet when it is ready for the forklift: at the very edge of the plate. */
export const PICK_Z=PLATE.edge-.045-POP_CARGO.hx;
/** The model's long side lies across its own front, so a pallet end-on is a quarter turn from the way the forks face. */
export const palletYaw=(s:Pick<StillagePose,'yaw'>)=>s.yaw+Math.PI/2;
/** Behind this line the machine is out of the way of whoever is unloading. */
export const STOP_LINE=2.95;
export const START_Z=5.8;
// ---- the ways a machine goes ----------------------------------------------------
/** Middle of a pallet home on the forks, from the machine's own middle and from its front axle. */
export const HOME=2.66+POP_CARGO.hx-1.08,PICKED=HOME-F25.frontAxle;
/** Metres of ground past the forks the driver cannot see over the pallet, from
 * the seat. A pop pallet is lower than their eyes, but only just: over the top
 * of it they see nothing nearer than about thirty metres. */
export const blindBehind=(fork:number)=>{const top=fork-END_ON.slab+END_ON.loaded,far=HOME+END_ON.hz-SEAT_EYE.ahead,drop=SEAT_EYE.y-top;return drop<=0?Infinity:far*SEAT_EYE.y/drop-far;};
/** GUESS: more hidden than this, metres, and they look round and go backwards. */
export const BLIND=8;
/** Where it waits for the next one: its front axle, facing the lorry. */
export const WAIT_AXLE=START_Z-F25.frontAxle;
export type Stretch=Readonly<{path:readonly Pt[];reverse:boolean}>;
/** One way of doing a drive, stretch by stretch: backwards, forwards, and so on. */
export type Leg=readonly Stretch[];
const LANE=TRACK.z,TURN=3,/** past the bay before it noses in, and how far it swings the other way when the van is there */PAST=3.4,SWING=3.4;
const go=(reverse:boolean,...at:readonly (readonly [number,number])[]):Stretch=>({reverse,path:route(at.map(([x,z])=>({x,z})),TURN)});
/** Front axle with this drop's pallet down in the middle of its bay. */
export const axleAt=(d:Drop)=>d.z-Math.cos(d.h)*PICKED;
const LIFT_AXLE=PICK_Z+PICKED;
/** With a pallet on: tail first, as nobody can see past it, then nose in. The
 * first is the way for that trip; the others are just as good for whoever likes them. */
export function carryLegs(k:number):Leg[]{
 const {drop:d,van}=RUNS[k],on=axleAt(d),/* on the far side of the track from the bay */swing=LANE-Math.cos(d.h)*SWING;
 const past:Leg=[go(true,[0,LIFT_AXLE],[0,LANE],[d.x-PAST,LANE]),go(false,[d.x-PAST,LANE],[d.x,LANE],[d.x,on])];
 const round:Leg=[go(true,[0,LIFT_AXLE],[0,LANE],[d.x,LANE],[d.x,swing]),go(false,[d.x,swing],[d.x,on])];
 const nose:Leg=[go(true,[0,LIFT_AXLE],[0,LANE],[PAST+.8,LANE]),go(false,[PAST+.8,LANE],[d.x,LANE],[d.x,on])];
 return van?[round,nose]:[past,nose,round];
}
/** Backing off a pallet that is down, far enough to drive away forwards. */
export function clearLegs(k:number):Leg[]{
 const {drop:d,van}=RUNS[k],on=axleAt(d),swing=LANE-Math.cos(d.h)*SWING,straight:Leg=[go(true,[d.x,on],[d.x,swing])];
 return van?[straight]:[[go(true,[d.x,on],[d.x,LANE],[d.x-PAST,LANE])],straight];
}
/** Back to the lorry with nothing on. */
export function returnLegs(k:number):Leg[]{
 const {drop:d,van}=RUNS[k],swing=LANE-Math.cos(d.h)*SWING,round:Leg=[go(false,[d.x,swing],[d.x,LANE],[0,LANE],[0,WAIT_AXLE])];
 return van?[round]:[[go(false,[d.x-PAST,LANE],[0,LANE],[0,WAIT_AXLE])],round];
}
export const legLength=(l:Leg)=>l.reduce((n,s)=>n+s.path.reduce((m,p,i)=>i?m+Math.hypot(p.x-s.path[i-1].x,p.z-s.path[i-1].z):0,0),0);
