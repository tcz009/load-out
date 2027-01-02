import {F25,PIT_CARGO,TRAVEL as ON_THE_MOVE,type CargoProfile,type Pt,type Solid,type Support} from '../plant/forklift-motion';
/** Stadium changeover, the end with no crane: a scaffold stand taken down by
 * hand and run out on forklifts. All in metres. The stand is at the +z end and
 * looks down the floor; people work on its side of the stillages, machines on
 * the other. A made-up stadium with made-up firms. */
export type Kind='seats'|'decks'|'frame';
/** What nobody has confirmed yet, one setting each. The list is in docs/jobs/STADIUM-CHANGEOVER.md. */
export const GUESS={
 /** what goes on one stillage before it is strapped */cap:{seats:6,decks:9,frame:12} as Readonly<Record<Kind,number>>,
 /** metres further they will walk for each piece already on it: one gets full before the next is begun, so there is something to drive sooner */fill:2,
 /** pairs carrying beside the player and their mate: a third is only in the way of the other two, and the stand comes down no sooner */pairs:2,
 /** the front row is already off when the player starts: its seats strapped and in their row, its decks on a stillage */begun:true,
 /** pieces the player is asked to carry before the cab */hands:3,
 /** forklifts of the other firm on the same floor, besides the player's and two of ours */others:3,
 /** seconds a full one waits for the player before one of ours takes it */leave:7,
 /** seconds from the start to the stage crew */due:600,/** the most a tip can be */tip:40,
} as const;
/** WHAT COMES OFF FIRST. One table, top to bottom, for each bay on its own: to
 * change the order, move the lines. `row` 0 is the small one at the front. Seats
 * have to come before the deck they stand on, and a deck before its frame. */
export const STRIP:readonly {kind:Kind;row:number}[]=[
 {kind:'seats',row:0},{kind:'decks',row:0},
 {kind:'seats',row:1},{kind:'decks',row:1},{kind:'frame',row:1},
 {kind:'seats',row:2},{kind:'decks',row:2},{kind:'frame',row:2},
];
export const BAYS=2,ROWS=3,COLS=3,SEATS_A_BANK=3;
export const KINDS:readonly Kind[]=['seats','decks','frame'];
/** Everything is on the same two metre grid: a bank of three seats, a 2 by 1 deck, a 2 m tube. */
export const LONG=2,RISE=.38,DECK=.155,FRONT=4.4;
export type Piece={kind:Kind;bay:number;row:number;col:number};
/** The front row's decks lie on the matting; the rows behind stand on frame. */
export const PIECES:readonly Piece[]=KINDS.flatMap(kind=>Array.from({length:BAYS*ROWS*COLS},(_,i)=>({kind,bay:Math.floor(i/(ROWS*COLS)),row:Math.floor(i/COLS)%ROWS,col:i%COLS}))).filter(p=>p.kind!=='frame'||p.row>0);
const COUNT=(kind:Kind)=>PIECES.filter(p=>p.kind===kind).length;
/** How high people sit in a row. */
export const topOf=(row:number)=>DECK+row*RISE;
export const stepOf=(p:Piece)=>STRIP.findIndex(s=>s.kind===p.kind&&s.row===p.row);
/** Two bays with a gangway between them, wide enough to carry down. */
export const cellX=(bay:number,col:number)=>(bay?1:-1)*3.8+(col-1)*LONG;
export const frontOf=(row:number)=>FRONT+row;
/** Where the bottom middle of a piece is while it is still on the stand. */
export const standSpot=(p:Piece)=>({x:cellX(p.bay,p.col),z:frontOf(p.row)+.5,y:topOf(p.row)-(p.kind==='seats'?0:p.kind==='decks'?DECK:DECK+.147)});
/** The stillage: the approved seat stillage's own base and fork channels, cut to
 * two metres. Channels as measured on that model, 28 to 123 mm off the floor. */
export const BASE=.158;
export const CARGO:CargoProfile={...PIT_CARGO,hx:1.1,hz:.86,slab:.123,height:2.13,loaded:.36,foot:.05,footX:1.05,footZ:.8,channelBottom:.028,channelWalls:[[0,.143],[-.83,.143],[.83,.143]]};
/** Machine origin, then front axle, to the middle of a load that is home on the forks. */
export const REACH=F25.face+CARGO.hz,AHEAD=REACH-F25.frontAxle;
/** Fork tops: in the channels, with a load on the move, and with nothing on (rule 70). */
export const LOW=.111,TRAVEL=LOW+ON_THE_MOVE.load,EMPTY=ON_THE_MOVE.empty;
/** Where the i-th piece lies on its stillage, from the stillage's own middle. */
export const stackSpot=(kind:Kind,i:number)=>kind==='seats'?{z:(1-i%3)*-.56,y:BASE+Math.floor(i/3)*.985}:kind==='decks'?{z:0,y:BASE+i*DECK}:{z:(1.5-i%4)*-.36,y:BASE+Math.floor(i/4)*.2};
export const TALL:Readonly<Record<Kind,(n:number)=>number>>={seats:n=>n?BASE+Math.ceil(n/3)*.985:.36,decks:n=>Math.max(.36,BASE+n*DECK),frame:n=>Math.max(.36,BASE+Math.ceil(n/4)*.2)};
export const STILLAGES:readonly Kind[]=[...Array(COUNT('seats')/GUESS.cap.seats).fill('seats'),...Array(COUNT('decks')/GUESS.cap.decks).fill('decks'),...Array(COUNT('frame')/GUESS.cap.frame).fill('frame')] as Kind[];
/** In front of the stand, where they are filled: heading 0 to pick one up. */
export const SPOT_Z=-1.2,SPOTS=6,PITCH=3.2;export const spotX=(k:number)=>(k-2.5)*PITCH;
/** The sorted rows, one place for each stillage: seats, then decks, then frame. */
export const ROW_Z=-13.6;export const slotX=(s:number)=>(s-(STILLAGES.length-1)/2)*PITCH;
/** What stands where at the start: these are out in front of the stand, the rest wait empty in the rows. */
export const LAID_OUT:readonly (number|null)[]=[null,2,3,5,1,4];
/** The three lanes. A is ours: the stand on one side of it, the rows and the
 * lorry on the other. B runs east to the way out and W comes back west: a
 * one-way round, for everybody clearing the rest of the floor. */
export const LANE_A=-7.3,LANE_B=-19.7,LANE_W=-25.9,WEST=-14.8;
/** The lorry, side on at the end of lane A with its cab to the way out. */
const BED={y:1.18,hx:4.03,hz:1.149} as const;
export const LORRY={x:20.6,z:-14.6,...BED} as const,LORRY_LOADS=3,LORRIES=2;
/** Flush with the edge of the bed: the forklift stops a hand short of the lorry, never against it. */
export const bedSlot=(k:number)=>({x:LORRY.x+(k-1)*2.6,y:LORRY.y,z:LORRY.z+BED.hz-CARGO.hz});
export const BED_TOP:Support={id:'lorry',x:LORRY.x,z:LORRY.z,hx:BED.hx,hz:BED.hz,y:BED.y,label:'lorry bed'};
export const lorrySolids=(dx=0):Solid[]=>[{id:'the lorry',x:LORRY.x+dx,z:LORRY.z,hx:BED.hx+.1,hz:BED.hz,y0:0,y1:BED.y},{id:'the lorry',x:LORRY.x+5.35+dx,z:LORRY.z,hx:1.2,hz:1.45,y0:0,y1:3}];
/** The same lorry for anybody on foot: as wide as it is drawn, with its wheels, bed and lights, measured in the scene
 * between shin and head height. The forklifts keep the outline above, so that they can come in close to load. */
export const lorryOnFoot=(dx=0):Solid[]=>[{id:'the lorry',x:20.55+dx,z:LORRY.z,hx:4.22,hz:1.32,y0:0,y1:BED.y},lorrySolids(dx)[1]];
/** The other firm's own block of stillages, fetched a column at a time from the front. */
export const BLOCK={cols:7,deep:4,z:-32.2,step:1.95} as const,BLOCK_LOADS=BLOCK.cols*BLOCK.deep;
export const blockSpot=(i:number)=>({x:((i%BLOCK.cols)-(BLOCK.cols-1)/2)*PITCH,z:BLOCK.z-Math.floor(i/BLOCK.cols)*BLOCK.step});
/** Past here nothing on the floor can be seen. The other firm's lorries are outside. */
export const TUNNEL={mouth:43.5,out:52,back:56,z0:-30.4,z1:-17.5,/** the lorry's own way out, beside it */lorry0:-16.9,lorry1:-12.2,/** the dark strips across both */curtain:48.1,/** how far the walls go */end:57.5} as const;
export const FLOOR={x0:-24,x1:60,z0:-40,z1:9.2} as const;
/** Our second machine's place when there is nothing to fetch, and the player's at the start. */
export const BAY={x:slotX(STILLAGES.length)} as const,PARK={x:12.6,z:-2.8} as const;
/** Once the stand is down the two crew pairs walk off to the end with the crane: out past the barrier, and up the side of the floor clear of the forklifts' round. GUESS. */
export const WAY_OFF:readonly Pt[]=[{x:-16.5,z:1.2},{x:-20.5,z:-6},{x:-20.5,z:-60},{x:-14,z:-118}],/** an easy walk, against `WALK.speed` */OFF_PACE=.62;
/** The player's mate stands here to see a load on to the lorry, out of every machine's way. */
export const LOADER:Pt={x:14.9,z:-13.6};
/** The bin one of the crew wheels off at the end, and where they stand to take hold of it. */
export const BIN:Pt={x:-9.6,z:6.6},BIN_STAND:Pt={x:BIN.x-.8,z:BIN.z};
/** The three walls of the two ways out, near side and far side of each. The scene draws them from here too. */
export const TUNNEL_WALLS:readonly (readonly [number,number])[]=[[TUNNEL.z0-1.2,TUNNEL.z0],[TUNNEL.z1,TUNNEL.lorry0],[TUNNEL.lorry1,TUNNEL.lorry1+1.2]];
/** The strips across the ways out. The working forklifts and the lorry go through; the player's floor stops there. */
export const CURTAINS:readonly Solid[]=[[TUNNEL.z0,TUNNEL.z1],[TUNNEL.lorry0,TUNNEL.lorry1]].map(([a,b])=>({id:'the way out',x:TUNNEL.curtain,z:(a+b)/2,hx:.08,hz:(b-a)/2,y1:5}));
/** Solid and never moves. The only list the scene draws it from. */
export type Fixed=Solid&{art:'wall'|'bin'|'ped'|'none'};
export const SITE:readonly Fixed[]=[
 {id:'the wall',art:'wall',x:0,z:9.5,hx:20,hz:.3,y1:1.2},
 ...TUNNEL_WALLS.map(([z0,z1])=>({id:'the tunnel wall',art:'none' as const,x:(TUNNEL.mouth+TUNNEL.end)/2,z:(z0+z1)/2,hx:(TUNNEL.end-TUNNEL.mouth)/2,hz:(z1-z0)/2,y1:5})),
 ...[-13.4,13.6].flatMap(x=>[6.4,4].map(z=>({id:'the barrier',art:'ped' as const,x,z,hx:.3,hz:1.16,y1:1.1}))),
 {id:'the bin',art:'bin',x:BIN.x,z:BIN.z,hx:.36,hz:.4,y1:1.1},{id:'the bin',art:'bin',x:-9.6,z:5.6,hx:.36,hz:.4,y1:1.1},
];
