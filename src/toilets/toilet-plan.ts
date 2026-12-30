/** Toilet Compound: every place, kit count and job order in one file.
 *
 * FIRST BASIS, 28 December 2026, from Tommy's own answers: the toilet company's
 * crew bring the units in by forklift, one at a time, and set them on their
 * marks; accessible units at the row ends; urinals in the middle, between the
 * two back-to-back rows. They pull out. Site crew then put the Heras round it
 * (blocks, panels, clips last), set the hand cleaning stands, connect the water,
 * and hang the green cloth last of all. Then every door is opened and it is
 * handed to the attendant. Anything marked GUESS is ours until Tommy says so.
 *
 * A made-up layout at game scale. It is not a site plan and holds no real
 * lifting, plumbing, distance or crowd information. */
export type Point=readonly [number,number];
export type Spot=Readonly<{x:number;z:number;yaw:number}>;
export type Kind='wc'|'access'|'urinal';
export type Unit=Readonly<{id:string;kind:Kind;/** Which lot it goes in with: the far row first, so nobody boxes the forklift out. */lot:number;/** Where the delivery left it. */stock:Spot;/** The toilet crew had this one on its mark before the shift starts. */set?:true;/** Its place in the row, door side to +z of `yaw`. */mark:Spot}>;
export type Panel=Readonly<{id:string;x:number;z:number;/** +z of this faces out of the compound. */yaw:number}>;
export type Shift=Readonly<{
 n:1|2|3;title:string;brief:string;units:readonly Unit[];
 /** Outside line of the fence. */fence:Readonly<{x0:number;x1:number;z0:number;z1:number}>;
 panels:readonly Panel[];/** One block at each joint, in the same order, and which way its long side runs. */blocks:readonly Spot[];
 /** Joints that take a clip. */clips:readonly number[];
 wayIn:Spot;basins:readonly Spot[];ibc:readonly Spot[];/** The machine starts here. */park:Spot;/** And leaves by here. */out:Spot;
}>;
const PI=Math.PI;
/** Centre to centre along a row. The units are 1.125 and 1.805 wide. */
export const PITCH=1.24,HALF={wc:.5625,access:.9025,urinal:.825} as const,DEEP={wc:.65,access:1.016,urinal:.825} as const;
/** Heras: one joint to the next, as in the Heras job. */
export const BAY=3.1;
/** The machine waits this far behind a unit before it goes for it. */
export const RUN_UP=8.2;

/** Fence round nx by nz bays from its south-west corner, open at one bay of the
 * south side. Starts at the right of the way in and goes round to its left. */
export function ring(x0:number,z1:number,nx:number,nz:number,open:number){
 const x1=x0+nx*BAY,z0=z1-nz*BAY,panels:Panel[]=[],joints:Point[]=[];const add=(x:number,z:number,yaw:number)=>panels.push({id:'panel-'+String(panels.length+1).padStart(2,'0'),x,z,yaw});
 for(let i=open+1;i<nx;i++){joints.push([x0+i*BAY,z1]);add(x0+(i+.5)*BAY,z1,0);}
 for(let i=0;i<nz;i++){joints.push([x1,z1-i*BAY]);add(x1,z1-(i+.5)*BAY,PI/2);}
 for(let i=0;i<nx;i++){joints.push([x1-i*BAY,z0]);add(x1-(i+.5)*BAY,z0,PI);}
 for(let i=0;i<nz;i++){joints.push([x0,z0+i*BAY]);add(x0,z0+(i+.5)*BAY,-PI/2);}
 for(let i=0;i<open;i++){joints.push([x0+i*BAY,z1]);add(x0+(i+.5)*BAY,z1,0);}
 joints.push([x0+open*BAY,z1]);
 const blocks=joints.map(([x,z],i):Spot=>{const a=panels[i-1]?.yaw??panels[i].yaw,b=panels[i]?.yaw??a;if(Math.abs(Math.sin(a-b))<.1)return {x,z,yaw:a+PI/2};
  // On a corner the block sits across it, so both posts drop into a hole.
  const cx=x===x0?1:-1,cz=z===z0?1:-1;return {x:x+cx*.041,z:z+cz*.041,yaw:cx*cz>0?-PI/4:PI/4};});
 return {fence:{x0,x1,z0,z1},panels,blocks,clips:joints.map((_,i)=>i).slice(1,-1),wayIn:{x:x0+(open+.5)*BAY,z:z1,yaw:0}};
}
/** Units side by side with their doors on one line; an accessible one stands on the same line. */
function row(kinds:readonly Kind[],x0:number,z:number,yaw:number):{kind:Kind;mark:Spot}[]{
 let x=x0;const s=Math.cos(yaw)<0?-1:1;return kinds.map((kind,i)=>{if(i)x+=HALF[kinds[i-1]]+HALF[kind]+(PITCH-2*HALF.wc);return {kind,mark:{x,z:z+s*(DEEP.wc-DEEP[kind]),yaw}};});
}
type Lot=Readonly<{kinds:readonly Kind[];/** Middle of the lot and the line of its middles. */x:number;z:number;yaw:number;/** Of these, the ones already on their marks. */set?:readonly number[]}>;
const wide=(k:readonly Kind[])=>k.reduce((w,x)=>w+2*HALF[x],(k.length-1)*(PITCH-2*HALF.wc)),GAP=.62;
/** Delivery left in one line across the back, each with room for the machine
 * between, the first lot in the middle. They stand the way they will be set. */
function units(lots:readonly Lot[],stockZ:number,order:readonly number[]):Unit[]{
 const set=lots.flatMap((l,i)=>{const x0=l.x-wide(l.kinds)/2+HALF[l.kinds[0]];if(l.kinds[0]==='urinal')return l.kinds.map((kind,k)=>({kind,lot:i+1,mark:{x:l.x+(k-(l.kinds.length-1)/2)*2.25,z:l.z,yaw:l.yaw}}));return row(l.kinds,x0,l.z,l.yaw).map(u=>({...u,lot:i+1}));});
 const there=new Set(lots.flatMap((l,i)=>{const from=lots.slice(0,i).reduce((n,o)=>n+o.kinds.length,0);return (l.set??[]).map(k=>from+k);})),across=order.map(i=>set[i]),total=across.reduce((w,u)=>w+2*HALF[u.kind]+2*GAP,0);let x=1-total/2;const at=new Map<number,number>();order.forEach(i=>{x+=HALF[set[i].kind]+GAP;at.set(i,x);x+=HALF[set[i].kind]+GAP;});
 return set.map((u,i)=>({id:'unit-'+(i+1),kind:u.kind,lot:u.lot,mark:u.mark,...there.has(i)?{stock:u.mark,set:true as const}:{stock:{x:at.get(i)!,z:stockZ,yaw:u.mark.yaw}}}));
}
const span=(a:number,b:number)=>Array.from({length:b-a},(_,i)=>a+i);
export const SHIFTS:readonly Shift[]=[
 {n:1,title:'First row',brief:'Five toilets and one accessible, in one straight line. Heras round it, one way in.',
  units:units([{kinds:['wc','wc','wc','wc','wc','access'],x:0,z:0,yaw:0}],-13,span(0,6)),
  ...ring(-6.2,4.3,4,2,1),basins:[{x:1.75,z:5.68,yaw:0}],ibc:[{x:7.2,z:9.3,yaw:PI}],park:{x:-3.4,z:-23.4,yaw:0},out:{x:-10,z:-19,yaw:0}},
 // GUESS: how much of shifts 2 and 3 the toilet crew have in before the player starts.
 // GUESS: the accessible ones all go in the rows set from behind; their ramp is in the way of the forks from the front.
 {n:2,title:'Back to back',brief:'The front row is in already. Urinals behind it, then a row with its back to them. Every door faces out.',
  units:units([{kinds:['access','wc','wc','wc','access'],x:0,z:0,yaw:0,set:[0,1,2,3,4]},{kinds:['urinal','urinal'],x:0,z:-2.68,yaw:0},{kinds:['wc','wc','wc','wc','wc'],x:0,z:-5.35,yaw:PI}],-18,[7,8,9,5,6,10,11]),
  ...ring(-6.2,4.3,4,4,1),basins:[{x:1.75,z:5.68,yaw:0}],ibc:[{x:7.2,z:9.3,yaw:PI}],park:{x:-.6,z:-28.4,yaw:0},out:{x:-14,z:-24,yaw:0}},
 {n:3,title:'Doors open soon',brief:'Two rows are in, bar the big one on the end. Urinals and one more row to go, then two water points, two hand cleaning stands, and a crowd on its way.',
  units:units([{kinds:['access','wc','wc','wc'],x:0,z:0,yaw:0,set:[0,1,2,3]},{kinds:['access','wc','wc','wc'],x:0,z:-6,yaw:0,set:[1,2,3]},{kinds:['urinal','urinal'],x:0,z:-8.68,yaw:0},{kinds:['wc','wc','wc','wc'],x:0,z:-11.35,yaw:PI}],-24,[10,11,4,8,9,12,13]),
  ...ring(-6.2,4.3,4,6,1),basins:[{x:1.75,z:5.68,yaw:0},{x:-4.8,z:5.68,yaw:0}],ibc:[{x:7.2,z:9.3,yaw:PI},{x:-9.6,z:9.3,yaw:PI}],park:{x:-4.4,z:-34.4,yaw:0},out:{x:-16,z:-30,yaw:0}},
];
export const shiftOf=(n:number)=>SHIFTS.find(s=>s.n===n)??SHIFTS[0];

/** The hand cleaning stands wait a few steps from their places, lined up with them: two people carry these. */
export const BASIN_AT:readonly Point[]=[[4.6,8.2],[-1.9,8.2]];
/** People go round the fence this far out with a panel, and further out coming back empty. */
export const LANE=2,LANE_BACK=2.9;

export type StageId='place'|'pull-out'|'blocks'|'panels'|'clips'|'basins'|'water'|'cloth'|'doors'|'hand-over';
export type Stage=Readonly<{id:StageId;crew:'toilet'|'site';title:string;brief:string;/** For anybody watching the crew instead. */tap?:string;caption:string;/** Jim's own recording, where one fits. */voice?:string}>;
export const STAGES:readonly Stage[]=[
 {id:'place',crew:'toilet',title:'Bring the toilets in',brief:'One on the forks at a time. Straight on the mark, door facing out.',tap:'The toilet crew have the forklift. One at a time.',caption:'Right, you’re on the forks. Nice and easy, yeah?',voice:'forklift.start'},
 {id:'pull-out',crew:'toilet',title:'Take the forklift out',brief:'Every unit is on its mark. Drive out to the gate so site crew can start.',tap:'All on their marks. The toilet crew are pulling out.',caption:'Now that’s a lovely straight row.',voice:'truck.row'},
 {id:'blocks',crew:'site',title:'Site crew: blocks down',brief:'You’re site crew now. Carry your blocks to their marks.',tap:'Site crew take over. Blocks first, one at each join.',caption:'Heras round the outside. Follow that fence line, mate.',voice:'gaffer.festival.perimeter'},
 {id:'panels',crew:'site',title:'Stand the panels up',brief:'Walk it to the line, square on, and drop it in its blocks. Leave the way in open.',tap:'Panels in the blocks, all the way round. The way in stays open.',caption:'Panels next. Leave them a way in!'},
 {id:'clips',crew:'site',title:'Clips last',brief:'Go to a join and hold the button till the clip is tight.',tap:'A clip on every join, done up tight.',caption:'Clips last. Every join, nice and tight.'},
 {id:'basins',crew:'site',title:'Hand cleaning stand',brief:'You’ve got one end, your mate’s got the other. Set it down by the way in.',tap:'One hand cleaning stand, by the way in.',caption:'Two of you on that. One end each.'},
 {id:'water',crew:'site',title:'Connect the water',brief:'Take the hose from the tank to the stand, then hold the button to connect it.',tap:'Hose from the tank to the stand.',caption:'Get the water on. They’ll want to wash their hands.'},
 // GUESS: water before the cloth. Cloth last of all is Tommy's.
 {id:'cloth',crew:'site',title:'Green cloth, last of all',brief:'Walk the cloth along to the next post, then hold to pull it tight and tie it.',tap:'Green cloth all the way round, tied tight.',caption:'Cloth goes on last. Pull it tight, no baggy bits.'},
 {id:'doors',crew:'site',title:'Final walk',brief:'Go along the row. Every door has to open.',tap:'Along the row. Every door has to open.',caption:'Open every door. Every single one.'},
 {id:'hand-over',crew:'site',title:'Hand it over',brief:'The attendant is by the way in. Go and hand over.',tap:'The attendant is here. Hand it over.',caption:'All yours, mate. Doors open soon.'},
];
export const stageAt=(id:string)=>STAGES.findIndex(s=>s.id===id);
export type Task=Readonly<{id:string;stage:StageId;/** Which one of its kind, from 0. */i:number;label:string}>;
const list=(stage:StageId,name:string,n:number|readonly number[]):Task[]=>(typeof n==='number'?Array.from({length:n},(_,i)=>i):n).map(i=>({id:name+'-'+(i+1),stage,i,label:String(i+1)}));
export function tasksOf(s:Shift,stage:string):readonly Task[]{
 switch(stage as StageId){
  case 'place':return s.units.flatMap((u,i)=>u.set?[]:[{id:u.id,stage:'place' as const,i,label:u.kind==='access'?'A':String(i+1)}]);
  case 'pull-out':return list('pull-out','out',1);
  case 'blocks':return list('blocks','block',s.blocks.length);
  case 'panels':return list('panels','panel',s.panels.length);
  case 'clips':return list('clips','clip',s.clips);
  case 'basins':return list('basins','basin',s.basins.length);
  case 'water':return list('water','water',s.ibc.length);
  case 'cloth':return list('cloth','cloth',s.panels.length);
  case 'doors':return s.units.flatMap((u,i)=>u.kind==='urinal'?[]:[{id:'door-'+(i+1),stage:'doors' as const,i,label:String(i+1)}]);
  case 'hand-over':return list('hand-over','hand',1);
  default:return [];
 }
}
/** The first few of each kind, all on the same stretch by the way in, are the
 * player's; the rest of the crew do the others round them. */
const MINE:Partial<Record<StageId,number>>={blocks:3,panels:3,clips:4,cloth:3,basins:1,water:1,doors:3};
export const isYours=(t:Task)=>t.i<(MINE[t.stage]??99);
