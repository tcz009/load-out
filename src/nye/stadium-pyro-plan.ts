/** Stadium Pyro Crew: every place, kit count and job order in one file.
 *
 * FIRST BASIS, 27 December 2026. The running order is Tommy's own account of a
 * shift they worked: fifteen flame units set up and ready, crew out, crew back in
 * beside them, push them on, stand back, the controller sets them off when told,
 * run on with small extinguishers, wheel it all out, check, load, home.
 * Everything marked GUESS is ours until Tommy says otherwise: change it here and
 * the scene, crew routes, counts and saved progress all follow.
 *
 * A made-up ground at game scale with fictional kit. It is not a site plan and
 * holds no real effects, electrical, distance or crowd information. */
import type {Block} from './riverside-moves';
import type {Point} from './riverside-plan';
export type {Point};
export type Kit='flame'|'mat'|'extinguisher';
/** 'spot': a unit that may still be alight. 'tick': a unit to look over. */
export type Job=Kit|'spot'|'tick';
/** Van, the ready lines in the vehicle bay, the marks by the pitch, or put down beside the van. */
export type Place='van'|'ready'|'mark'|'yard';
export type Task=Readonly<{id:string;kit:Job;/** Number 1 to 15, or which mat or extinguisher. */n:number;group:string;label:string;/** 'match': this exact number next. 'any': take them as you like. 'look': only the right ones count. */pick:'match'|'any'|'look'}>;

/** The bowl is drawn at its own size, then scaled so a seat is as wide as a person. */
export const BOWL=1.3;
/** Pitch, the line beside it and the lane the crew push along behind that line. GUESS: far touchline. */
export const PITCH={halfX:36,halfZ:22} as const;
export const LINE_Z=-26,LANE_Z=-28.4,WALK_Z=-29.7,BOARDS={from:-15.9,to:13.6,z:-31.4} as const;
/** The vehicle bay under the corner of the far stand. */
export const BAY={left:16.9,front:-32.6,back:-44.2,exit:[21,-54] as Point,segments:[0,1,139,140,141,142,143]} as const;
/** The other way out: a gap at the left of the far stand, then along under the
 * seats and into the back of the bay. Tommy: "Half pushed left and the rest right,
 * we met in the car park. I went left and had a longer walk round the tunnel." */
export const TUNNEL={left:-21.1,right:-16,near:-44.3,far:-48.9,high:4.4,segments:[22,23,24]} as const;
export const FLAMES=15,FLAME_PITCH=1.5,YOU=8;
/** Units 1 to 8 go left, the rest go right. GUESS: that 8, the middle one, is the last of the left half. */
export const goesLeft=(n:number)=>n<=YOU;
export const flameX=(n:number)=>(n-8)*FLAME_PITCH;
/** What the player does with their own two hands at each stage, by task id. The
 * crew get on with the rest round them; anything not yet started can be taken too. */
export const YOURS:Readonly<Record<string,readonly string[]>>={setup:['flame-13','flame-08','flame-03'],mats:['mat-3'],'push-on':['flame-08'],'wheel-out':['flame-08'],'mats-out':['mat-3'],load:['mat-2','flame-03','flame-08','flame-13']};
/** How many pieces the crew have on the go at once while the player works. */
export const ON_THE_GO:Readonly<Record<string,number>>={load:4,'push-on':15,'wheel-out':15,'mats-out':6};
/** Seconds to get round the ones still alight before the others run on to help. */
export const RUN_ON=45;
/** Three rows of five in the bay, the far marks in the front row so they lead out. GUESS. */
export const row=(n:number)=>Math.floor((n-1)/5);
const COLUMN=1.3,ROWS=[-34.5,-37.3,-40.1];
export const readyAt=(n:number):Point=>[18.6+(n-1)%5*COLUMN,ROWS[row(n)]];
/** Up between the rows and the van with kit, down beside the wall without it. */
export const AISLE={up:24.8,down:17.65,behind:1.65} as const;

/** Pushed left off the touchline, down the tunnel and up behind the rows by the van. */
export const leftWay=(n:number):Point[]=>{const [x,z]=readyAt(n),mid=(TUNNEL.left+TUNNEL.right)/2,along=(TUNNEL.near+TUNNEL.far)/2,lane=z+1.55;return [[mid,LANE_Z],[mid,along],[AISLE.up,along],[AISLE.up,lane],[x,lane],[x,z]];};

/** One van at its real size, backed up to the pitch: `half` reaches over the open doors and the mirrors. GUESS: Tommy's crew came in a minivan. */
export const VAN={model:'transit',x:27,tail:-38.3,scale:.5,half:1.52,body:4.3,ramp:2.35} as const;
/** Deck height of a van of scale 1. */
export const DECK=1.1,deck=DECK*VAN.scale,FOOT:Point=[VAN.x,VAN.tail+VAN.ramp+.95];
export const BLOCKS:readonly Block[]=[{x0:VAN.x-VAN.half-.42,x1:VAN.x+VAN.half+.42,z0:VAN.tail-VAN.body-.42,z1:VAN.tail+VAN.ramp+.5}];
/** Half the width of the deck and its ramp. */
export const BED=.98;
/** Ground, van ramp or van deck underfoot. */
export function groundAt(x:number,z:number):number{
 if(Math.abs(x-VAN.x)>BED)return 0;const d=z-VAN.tail;if(d>=VAN.ramp||d<-VAN.body)return 0;return d<=0?deck:deck*(1-d/VAN.ramp);
}

const two=(n:number)=>String(n).padStart(2,'0'),letter=(i:number)=>'abc'[i];
/** Off the van: back row first, mixed so the number on the kit has to be read. */
const MIX=[3,1,5,2,4];
export const OFF_ORDER:readonly number[]=[2,1,0].flatMap(r=>MIX.map(m=>r*5+m));
const flames:Task[]=OFF_ORDER.map(n=>({id:'flame-'+two(n),kit:'flame',n,group:'row-'+letter(row(n)),label:two(n),pick:'match'}));
const three=(kit:'mat'|'extinguisher',mark:string):Task[]=>[1,2,3].map(n=>({id:kit+'-'+n,kit,n,group:kit,label:mark+n,pick:'match'}));
const all15=(kit:'spot'|'tick',pick:'any'|'look'):Task[]=>Array.from({length:FLAMES},(_,i)=>({id:kit+'-'+two(i+1),kit,n:i+1,group:kit+'-'+letter(row(i+1)),label:two(i+1),pick}));
export const TASKS:Readonly<Record<Job,readonly Task[]>>={flame:flames,mat:three('mat','M'),extinguisher:three('extinguisher','E'),spot:all15('spot','look'),tick:all15('tick','any')};
export const KIT_TASKS:readonly Task[]=[...TASKS.flame,...TASKS.mat,...TASKS.extinguisher];
/** Which three units still show a little flame after the show: one in each third. */
export const LIT_WAYS=125;
export const litUnits=(way:number):number[]=>[0,1,2].map(k=>k*5+Math.floor(way/5**k)%5+1);

export type Look='bay'|'filling'|'line'|'show'|'desk'|'gate';
export type Stage=Readonly<{
 id:string;title:string;brief:string;/** The brief for anyone tapping numbers and watching the crew instead. */tap?:string;caption:string;
 /** Work this stage gives out, and where the kit ends up. */
 jobs?:readonly Job[];to?:Place;
 /** Buttons pressed in order instead. */
 cues?:readonly string[];
 /** Jim calls each cue on the comms and the player presses that button on the desk. */
 called?:boolean;
 /** Jim's recording on arriving, and after each press. Text only where nothing recorded fits. */
 voice?:string;after?:readonly (string|null)[];
 look:Look;
}>;
export const STAGES:readonly Stage[]=[
 {id:'setup',title:'Get all fifteen ready',brief:'Fifteen flame units in the van. The crew bring them down: push yours round to its tape.',tap:'Fifteen flame units in the van. Match each number to its place in the bay.',caption:'Pyro Crew on site! Fifteen flames, fifteen marks. Let’s have it.',voice:'gaffer.pyro.start',jobs:['flame'],to:'ready',look:'bay'},
 // GUESS: mats and extinguishers go by the pitch before the crowd is in.
 {id:'mats',title:'Mats and extinguishers',brief:'Mats along the touchline, small extinguishers by the corner.',caption:'Mats down first, lads. Nice and flat.',voice:'gaffer.pyro.mats',jobs:['mat','extinguisher'],to:'mark',look:'line'},
 {id:'crew-out',title:'All set. Crew out',brief:'All ready, and the ground is about to fill up. You’re not needed till the walk-out, so out you go.',caption:'Fifteen ready. Go and get yourselves a cuppa.',cues:['ALL FIFTEEN READY','CREW OUT'],look:'bay'},
 {id:'stand-by',title:'Back in, stand by your unit',brief:'The ground is filling up. One each: you are on number 8.',caption:'Packed out there. Back in, one on each unit.',voice:'secret.spurs',cues:['CREW BACK IN','RADIO CHECK'],after:[null,'gaffer.pyro.radio'],look:'filling'},
 {id:'push-on',title:'Push them on',brief:'Furthest mark leads. Slot in behind number 7 and push yours out to its own mat.',tap:'Furthest mark leads. Tap the number that goes next.',caption:'That’s us. Push them on, furthest one first.',jobs:['flame'],to:'mark',look:'line'},
 {id:'stand-back',title:'Stand back',brief:'All fifteen on their marks. Everybody off the line, then the controller takes over.',caption:'Lovely. Now get yourselves back off that line.',cues:['CREW STAND BACK','CONTROLLER HAS IT'],after:['gaffer.pyro.clear',null],look:'line'},
 // GUESS: Tommy's sentence stopped at the players. Read here as the walk-out.
 {id:'walk-out',title:'Here come the players',brief:'You’re on the controls now. Jim calls it, you press it.',caption:'Stand by, cue one... and go!',cues:['1','2','3','4','5'],called:true,look:'show'},
 {id:'hold',title:'Hold it there',brief:'Nobody goes near the line until the controller has finished.',caption:'Hold it there. Nobody moves till we get the all clear.',voice:'gaffer.pyro.hold',cues:['CONTROLLER HAS FINISHED'],look:'desk'},
 {id:'still-alight',title:'Any still alight?',brief:'Three still have a flame on. Grab an extinguisher, run on and find them.',tap:'Look along the line. Tap each unit that still has a flame on it.',caption:'Run on, lads. Any still going, put it out.',jobs:['spot'],look:'desk'},
 {id:'wheel-out',title:'Wheel the units out',brief:'Half go left, half go right. You’re on number 8: left, the long way round through the tunnel.',tap:'Half go left, half go right, and they all meet by the van. Tap the number that goes next.',caption:'Half left, half right. See you all in the car park.',jobs:['flame'],to:'ready',look:'line'},
 {id:'mats-out',title:'Mats and extinguishers out',brief:'Roll the mats up and leave that touchline clean.',caption:'Mats up. Leave it how we found it.',jobs:['mat','extinguisher'],to:'yard',look:'line'},
 {id:'check',title:'Check every one is out',brief:'Walk the rows and look at every one. Nothing goes on the van until all fifteen are done.',tap:'All fifteen, one at a time. Nothing goes on the van until they are done.',caption:'Every single one, mate. I want fifteen ticks.',jobs:['tick'],look:'bay'},
 {id:'load',title:'Load the van',brief:'Mats at the front, then units. Bring a mat over, then your own units.',caption:'Load her up. Count them in.',jobs:['mat','extinguisher','flame'],to:'van',look:'bay'},
 {id:'home',title:'Everybody home',brief:'All on board and the match has only just started. Shut the doors and send the van.',caption:'Fifteen out, fifteen back. Lovely job, crew.',voice:'gaffer.pyro.wrap',cues:['SHUT UP AND SEND THE VAN'],look:'gate'},
];
export const stageAt=(id:string)=>STAGES.findIndex(s=>s.id===id);
/** The stage's work in the order it is done. */
export function stageTasks(s:Stage,lit=0):readonly Task[]{
 const of=(k:Job):readonly Task[]=>k==='spot'?TASKS.spot.filter(t=>litUnits(lit).includes(t.n)):TASKS[k];
 const list=(s.jobs??[]).flatMap(k=>of(k)),by=(f:(n:number)=>number)=>[...list].sort((a,b)=>f(a.n)-f(b.n));
 if(s.id==='push-on')return by(n=>n);if(s.id==='wheel-out')return by(n=>goesLeft(n)?n:-n-99);
 if(s.to==='van')return (s.jobs??[]).flatMap(k=>[...TASKS[k]].reverse());
 return list;
}
/** The fifteen units on the bed, first off nearest the ramp, across and deep: three abreast between the wheel arches, four abreast past them, the last one beside the mats. */
const PACKED:readonly Point[]=[...[.2,.605].flatMap(d=>[-.47,0,.47].map((x):Point=>[x,d])),...[1.21,1.615].flatMap(d=>[-.72,-.24,.24,.72].map((x):Point=>[x,d])),[.74,2.1]];
/** Where a piece of kit rests at each place. Everything rolls towards its own +z. */
export type Rest=Readonly<{x:number;y:number;z:number;yaw:number}>;
export function restAt(t:Task,place:Place,cameBack=false):Rest{
 const up=(across:number,deep:number,yaw:number,y=0):Rest=>({x:VAN.x+across,y:deck+y,z:VAN.tail-deep,yaw});
 if(t.kit==='flame'){
  if(place==='mark')return {x:flameX(t.n),y:0,z:LINE_Z,yaw:0};
  if(place==='van'){const [across,deep]=PACKED[TASKS.flame.indexOf(t)];return up(across,deep,Math.PI);}
  const [x,z]=readyAt(t.n);return {x,y:0,z,yaw:cameBack?Math.PI:0};
 }
 const k=t.n-1;
 // The first mat off lies on top of the other two.
 if(t.kit==='mat')return place==='mark'?{x:flameX(k*5+3),y:0,z:LINE_Z,yaw:0}:place==='van'?up(-.3,[2.19,2.04,2.34][k],0,k?0:.26):{x:30.6,y:0,z:-34.4+k*.42,yaw:0};
 return place==='mark'?{x:14.9+k*.7,y:0,z:-30.6,yaw:0}:place==='van'?up([.42,.63,.84][k],2.395,Math.PI):{x:28.9,y:0,z:-34.2+k*.55,yaw:-Math.PI/2};
}
/** Fifteen waiting places at the mouth of the bay, first off the van nearest to it. */
export function waitAt(n:number):Point{const i=OFF_ORDER.indexOf(n);return [25.4-(i%8)*1.02-(i>7?.5:0),i>7?-29.9:-31];}
/** From one to the next while they gather: wide enough for somebody to walk through. */
const GAP=1.15;
/** Once their unit is on the van, by the order they finish: over by the pitch, watching it fill. */
export const gatherAt=(i:number):Point=>i<8?[17.2+i*GAP,-29.7]:[17.2+(i-7.5)*GAP,-28.6];
/** Right back off the line while the controller has it. GUESS, and not a distance to copy. */
export function clearAt(n:number):Point{const i=FLAMES-n;return [24-(i%5)*1.25,-36.6+Math.floor(i/5)*1.5];}
/** The free seat, front row beside the bay. */
export const SEAT={x:15.55,z:-33.05} as const;
export const CONSOLE={x:30.8,z:-29.1} as const;
/** What a pushed unit or a person on foot cannot go through: boards, stands, van, desk and the pitch itself. */
export const SOLID:readonly Block[]=[{x0:TUNNEL.right,x1:BOARDS.to,z0:TUNNEL.near,z1:BOARDS.z+.08},{x0:TUNNEL.right,x1:BAY.left+.12,z0:TUNNEL.near,z1:BAY.front},{x0:VAN.x-VAN.half,x1:VAN.x+VAN.half,z0:VAN.tail-VAN.body,z1:VAN.tail+VAN.ramp},{x0:CONSOLE.x-.8,x1:CONSOLE.x+.8,z0:CONSOLE.z-1.1,z1:CONSOLE.z+.45},{x0:-60,x1:TUNNEL.left,z0:-60,z1:20},{x0:36.6,x1:60,z0:-60,z1:20},{x0:-60,x1:60,z0:-60,z1:TUNNEL.far}];
/** Kit and boots stay off the grass. */
export const GRASS_Z=-23.7;
