import {overlaps} from '../plant/forklift-motion';
import {pedestrianClear,pedestrianWall,type PedestrianSolid} from '../render/pedestrian-nav';
import type {LitterKind} from '../living-festival/litter';
/** Chair Clear-up: the hall, the chairs, the three shifts and every number that
 * decides how it plays. Pure data and arithmetic; the scene draws what is here.
 * A made-up hall at game scale. It is not a real venue, plan or way of working. */

/** GUESSES. Four things nobody has confirmed yet, one setting each. Change the
 * value here and the whole job follows: layout, words, crew help and tests. */
export const SETTINGS={
 /** How many chairs go in one stack: 8 to 10, said the owner on 28 December 2026. */
 stackHeight:8,
 /** The same, for the busier shifts. */
 laterHeight:10,
 /** 'trolley' wheels each stack to the bay on the chair stack mover, said the owner on 28 December 2026; 'carried' builds them in the bay by hand. */
 movedBy:'trolley' as 'trolley'|'carried',
 /** Most chairs just stand side by side, said the owner on 28 December 2026. True adds a short hold to unclip each one. */
 chairsLink:false as boolean,
 /** Chairs first, cleaners last, said the owner on 28 December 2026. 'rubbish' clears the seats before a chair is moved. */
 first:'chairs' as 'rubbish'|'chairs',
 /** GUESS: rubbish left on a seat is tipped off on to the floor as the chair is picked up; 'sack' puts it straight in the rubbish. */
 seatRubbish:'floor' as 'floor'|'sack',
 /** GUESS: rows for the next event go out once the floor is clean. */
 rowsAfterClean:true as boolean,
};
export type Settings=typeof SETTINGS;

export type Point={x:number;z:number};
export type Pose={x:number;z:number;yaw:number};
const PI=Math.PI;
export const HALL={x0:-8.5,x1:8.5,z0:-9,z1:9,h:6.2} as const;
export const STAGE={x:5.5,z1:-6,y:.6} as const;
/** The chair, measured on the model: half its width and depth, and how far each
 * one sits above and in front of the one below. */
export const CHAIR={hx:.3,hz:.3,seat:.455,top:.83,up:.12,on:.012} as const;
/** Half the floor a stack covers. */
export const STACK={hx:.31,hz:.37} as const;
/** Black curtain down the left wall, with a walkway behind it. One part of it slides. */
export const CURTAIN={x:-7.1,z0:-5,z1:3,open0:-1.9,open1:-.1,handle:{x:-7.1,z:-1}} as const;
export const HIDDEN:Pose={x:-7.72,z:-1.05,yaw:.5};
/** Stacks are built here, side by side, so two go on the trolley together. */
const SPOT_PITCH=.78,BAY_PITCH=.78,BAY_X=7.62;
export const BIN_HOME:Pose={x:-5.6,z:8.2,yaw:0},BIN_OUT:Pose={x:5.5,z:8.05,yaw:0};
export const TROLLEY_HOME:Pose={x:3,z:5.3,yaw:PI};
/** Where the other crew's movers stand. */
export const CARTS:readonly Pose[]=[{x:7,z:3.1,yaw:-PI/2},{x:7,z:4.7,yaw:-PI/2}];
export const BROOM_HOME:Point={x:-7.2,z:8.5};
export const HEAP={x:-3.1,z:5.7,half:.9} as const;
export const SWITCH:Point={x:3.1,z:8.92};
export const SPAWN:Pose={x:-.4,z:6.3,yaw:PI};
/** Where the rest of the crew wait. */
export const REST:readonly Pose[]=[{x:6.4,z:-6.6,yaw:0},{x:7.3,z:-6.6,yaw:0}];

export type Slot=Pose&{id:string};
export type StageId='litter'|'chairs'|'count'|'sweep'|'rows'|'bin'|'lights';
export type Tidy={id:string;title:string;tell:string};
export type LitterSpot={id:number;kind:LitterKind;/** the chair it was left on */chair:number;dx:number;dz:number;turn:number};
export type ChairStart=Pose&{id:number;/** lying on its back */tip?:boolean};
export type Shift=Readonly<{
 id:1|2|3;name:string;brief:string;
 /** All of them, the one behind the curtain included. */total:number;
 chairs:readonly ChairStart[];litter:readonly LitterSpot[];bits:readonly (Point&{kind:LitterKind;turn:number})[];
 crew:0|1|2;/** Taped places for the next event. */rows:readonly Pose[];/** Seconds until the doors open. */doors:number|null;
}>;
const LITTER:readonly LitterKind[]=['cup','can','plate','cup-tipped','bottle','napkin','tray','cup-crushed'];
/** The same hall every time: a small seeded shuffle, not chance. */
function dice(seed:number){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const rect=(p:Pose,grow=0,tip=false)=>({x:p.x,z:p.z,hx:CHAIR.hx+grow,hz:(tip?.42:CHAIR.hz)+grow,yaw:p.yaw});
/** Rows facing the stage: `n` chairs each side of a middle aisle. */
function neat(rows:readonly number[],xs:readonly number[],r:()=>number,wild:number):Pose[]{return rows.flatMap(z=>xs.map(x=>({x:x+(r()-.5)*.05*wild,z:z+(r()-.5)*.12*wild,yaw:PI+(r()-.5)*.18*wild})));}
/** Chairs thrown about wherever there is room, never touching and never on kept ground. */
function strewn(list:Pose[],n:number,area:{x0:number;x1:number;z0:number;z1:number},keep:readonly {x:number;z:number;r:number}[],r:()=>number,gap:number):(Pose&{tip?:boolean})[]{
 const out:(Pose&{tip?:boolean})[]=[...list];let tries=0;while(out.length<n&&tries++<9000){const p={x:area.x0+r()*(area.x1-area.x0),z:area.z0+r()*(area.z1-area.z0),yaw:r()*2*PI-PI,tip:r()<.12||undefined};
  if(keep.some(k=>Math.hypot(k.x-p.x,k.z-p.z)<k.r)||out.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<1.3&&overlaps(rect(p,gap,p.tip),rect(o,0,o.tip))))continue;out.push(p);}
 if(out.length<n)throw Error('No room for '+n+' chairs');return out;
}
/** Floor that can be walked to from the door, as a test for "can I reach this chair?". */
function walkable(chairs:readonly (Pose&{tip?:boolean})[]){
 const solids=[...fixedSolids(false),...chairs.map((c,i)=>chairSolid({...c,id:i}))],cell=.2,w=86,h=91,at=(i:number)=>({x:HALL.x0+(i%w)*cell,z:HALL.z0+Math.floor(i/w)*cell}),seen=new Set<number>(),todo=[Math.round((SPAWN.z-HALL.z0)/cell)*w+Math.round((SPAWN.x-HALL.x0)/cell)];
 while(todo.length){const i=todo.pop()!;if(seen.has(i)||i<0||i>=w*h||!pedestrianClear(at(i),solids,.36))continue;seen.add(i);if(i%w)todo.push(i-1);if(i%w<w-1)todo.push(i+1);todo.push(i-w,i+w);}
 const floor=[...seen].map(at);return (c:Point)=>floor.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<.8);
}
function dressed(chairs:readonly Pose[],n:number,bits:number,seed:number):{litter:LitterSpot[];bits:(Point&{kind:LitterKind;turn:number})[]}{
 // Only on chairs somebody can walk up to before any have been moved.
 const r=dice(seed),near=walkable(chairs),order=chairs.map((c,i)=>({i,tip:(c as ChairStart).tip,k:r()})).filter(o=>!o.tip&&near(chairs[o.i])).sort((a,b)=>a.k-b.k);
 const litter=order.slice(0,n).map((o,k)=>({id:k+1,kind:LITTER[k%LITTER.length],chair:o.i+1,dx:(r()-.5)*.14,dz:(r()-.5)*.12,turn:r()*6}));
 const floor=order.slice(n,n+bits).map((o,k)=>{const c=chairs[o.i];return {x:Math.max(-5.6,Math.min(4.4,c.x+(r()-.5)*1.6)),z:Math.max(-4.6,Math.min(3.9,c.z+(r()-.5)*1.6)),kind:LITTER[(k*3+1)%LITTER.length],turn:r()*6};});
 return {litter,bits:floor};
}
const number=(l:readonly (Pose&{tip?:boolean})[]):ChairStart[]=>[...l.map((c,i)=>({...c,id:i+1})),{...HIDDEN,id:l.length+1}];
const KEEP=[{x:-.4,z:6,r:2.1},{x:BIN_HOME.x,z:7.2,r:1.9},{x:3,z:5.6,r:1.7}];
function shifts():Shift[]{
 const a=dice(7),tidy=neat([-3.7,-2.3,-.9,.5],[-3.9,-3.22,-2.54,-.7,-.02,.66],a,.5);tidy.pop();
 const b=dice(23),mess=strewn([...neat([-4.1,-2.6],[-3.4,-2.72,-2.04,-1.36],b,1.6)],47,{x0:-5.4,x1:5.1,z0:-4.7,z1:4.6},[...KEEP,{x:0,z:4.6,r:2}],b,.05);
 const c=dice(51),last=strewn([...neat([-4.2,-2.75],[-.2,.48,1.16,1.84,2.52],c,1.6)],59,{x0:-5.7,x1:4.7,z0:-4.9,z1:5},[...KEEP,{x:0,z:4.6,r:1.95}],c,.03);
 const rows=[-3.7,-2.3].flatMap(z=>[-1.7,-1.02,-.34,.34,1.02,1.7].map(x=>({x,z,yaw:PI})));
 return [
  {id:1,name:'Tidy rows',brief:'The hall has emptied. Stack the chairs square and wheel them round to the store bay with one of the crew, then swap to the cleaners and leave a clean floor.',total:24,chairs:number(tidy),...dressed(tidy,8,11,3),crew:1,rows:[],doors:null},
  {id:2,name:'What a mess',brief:'Chairs all over the place, and some of them are in the way of the stack mover. Clear yourself a path first. Two of the crew are with you, and the cleaners come in after.',total:48,chairs:number(mess),...dressed(mess,10,18,5),crew:2,rows:[],doors:null},
  {id:3,name:'Next event in an hour',brief:'Sixty chairs away, then the cleaners, then two neat rows out on the tape before the doors open. Two of the crew are with you.',total:60,chairs:number(last),...dressed(last,12,20,9),crew:2,rows,doors:780},
 ];
}
// ---- stacks -----------------------------------------------------------------
/** How many chairs make a full stack on this shift. */
export const highOf=(s:Shift,o:Settings=SETTINGS)=>s.id===1?o.stackHeight:Math.max(o.stackHeight,o.laterHeight);
export const stacksFor=(s:Shift,o:Settings=SETTINGS)=>Math.ceil(s.total/highOf(s,o));
/** How many stacks come back out again for the rows. */
export const stacksOut=(s:Shift,o:Settings=SETTINGS)=>s.rows.length?Math.max(1,Math.ceil((s.rows.length-lastStack(s,o))/highOf(s,o))+1):0;
const lastStack=(s:Shift,o:Settings)=>s.total-(stacksFor(s,o)-1)*highOf(s,o);
const row=(id:string,n:number,pitch:number,at:(k:number)=>Pose):Slot[]=>Array.from({length:n},(_,i)=>({...at((i-(n-1)/2)*pitch),id:id+(i+1)}));
/** Taped places against the right-hand wall. Every stack has its back to the side the mover comes in from. */
export const bayOf=(s:Shift,o:Settings=SETTINGS):Slot[]=>row('bay-',stacksFor(s,o),BAY_PITCH,k=>({x:BAY_X,z:-.6+k,yaw:PI/2}));
export const spotsOf=(s:Shift,o:Settings=SETTINGS):Slot[]=>o.movedBy==='carried'?[]:row('spot-',Math.min(4,stacksFor(s,o)),SPOT_PITCH,k=>({x:k,z:4.6,yaw:PI}));
/** Where the stacks for the rows are put down again. */
export const setSpotsOf=(s:Shift,o:Settings=SETTINGS):Slot[]=>s.rows.length?row('set-',stacksOut(s,o),SPOT_PITCH,k=>({x:k,z:.4,yaw:PI})):[];

// ---- the order of the shift ---------------------------------------------------
export type Stage=Readonly<{id:StageId;title:string;/** Said once, as the step opens. */open:string}>;
const STAGES:Record<StageId|'floor',Stage>={
 floor:{id:'litter',title:'Rubbish in the sack',open:'Chairs are done. You are one of the cleaners now: rubbish in the sack, then tip it in the bin.'},
 litter:{id:'litter',title:'Rubbish off the seats',open:'Rubbish off the seats first. Fill your sack, then tip it in the bin.'},
 chairs:{id:'chairs',title:'Stack and wheel',open:'Pick a chair up and set it square on the yellow tape.'},
 count:{id:'count',title:'Count the bay',open:'That looks like the lot. Walk along the bay and count them.'},
 sweep:{id:'sweep',title:'Sweep the floor',open:'Floor next. The broom is by the bin.'},
 rows:{id:'rows',title:'Two neat rows',open:'Floor is clean, and you are back on the chairs. Two rows out for the next lot: bring the marked stacks back on the mover.'},
 bin:{id:'bin',title:'Wheel the bin out',open:'Wheel the bin over to the big doors.'},
 lights:{id:'lights',title:'Lights',open:'Last job. The switch is on the wall by the doors.'},
};
export function stagesOf(s:Shift,o:Settings=SETTINGS):readonly Stage[]{const rows=s.rows.length?[STAGES.rows]:[],late=o.rowsAfterClean;return [...o.first==='rubbish'?[STAGES.litter]:[],STAGES.chairs,STAGES.count,...late?[]:rows,...o.first==='chairs'?[STAGES.floor]:[],STAGES.sweep,STAGES.bin,...late?rows:[],STAGES.lights];}
/** Whose job a step is. The cleaners are their own crew, and come in once the chairs are clear. */
export function crewOf(stage:StageId,s:Shift,o:Settings=SETTINGS):'chairs'|'cleaners'{if(stage==='lights'){const l=stagesOf(s,o);stage=l[l.length-2].id;}return o.first==='chairs'&&(stage==='litter'||stage==='sweep'||stage==='bin')?'cleaners':'chairs';}
/** Where the cleaner starts, by the bin and the broom. */
export const CLEANER:Pose={x:-4.3,z:6.9,yaw:PI};

// ---- what is solid ------------------------------------------------------------
const wall=(id:string,a:Point,b:Point)=>pedestrianWall(id,a,b,.2);
export type Fixture=PedestrianSolid&{kind:'case'|'trunk'|'sub'|'fire'|'exit'};
/** Kit left standing about the hall. Half sizes are the models' own. */
export const FIXTURES:readonly Fixture[]=[
 {id:'speaker left',kind:'sub',x:-4.6,z:-5.45,halfX:.62,halfZ:.49},{id:'speaker right',kind:'sub',x:4.6,z:-5.45,halfX:.62,halfZ:.49},
 {id:'case',kind:'case',x:7.6,z:-4.6,halfX:.77,halfZ:.47},{id:'case',kind:'case',x:7.6,z:-5.65,halfX:.77,halfZ:.47},
 {id:'fire point',kind:'fire',x:-8.2,z:5.4,halfX:.23,halfZ:.37},{id:'exit sign',kind:'exit',x:7.75,z:8.6,halfX:.39,halfZ:.31},
];
/** The steel posts and the concrete kerbs that stand out from the two side walls, as the hall is drawn: every five metres and every six. */
const RIBS:readonly PedestrianSolid[]=[-1,1].flatMap(s=>[...[-6.5,-1.5,3.5,8.5].map(z=>({id:'post',x:s*8.295,z,halfX:.205,halfZ:.2})),...[-6,0,6].map(z=>({id:'kerb',x:s*8.335,z,halfX:.165,halfZ:.85}))]);
/** How much of the gap the sliding part still fills once it is pulled back. */
const BUNCH=.45;
/** Everything that never moves. The sliding part of the curtain is solid until it is pulled. */
export function fixedSolids(open:boolean):PedestrianSolid[]{
 const {x0,x1,z0,z1}=HALL,c=CURTAIN,e=.2;return [
  wall('wall',{x:x0-e,z:z0-e},{x:x0-e,z:z1+e}),wall('wall',{x:x1+e,z:z0-e},{x:x1+e,z:z1+e}),wall('wall',{x:x0,z:z0-e},{x:x1,z:z0-e}),wall('wall',{x:x0,z:z1+e},{x:x1,z:z1+e}),
  {id:'stage',x:0,z:(z0+STAGE.z1)/2,halfX:STAGE.x,halfZ:(STAGE.z1-z0)/2},
  pedestrianWall('curtain',{x:c.x,z:c.z0},{x:c.x,z:c.open0},.1),pedestrianWall('curtain',{x:c.x,z:c.open1},{x:c.x,z:c.z1},.1),pedestrianWall('curtain',{x:x0,z:c.z0},{x:c.x,z:c.z0},.1),pedestrianWall('curtain',{x:x0,z:c.z1},{x:c.x,z:c.z1},.1),
  pedestrianWall('curtain',{x:c.x,z:c.open0},{x:c.x,z:open?c.open0+BUNCH:c.open1},.1),...RIBS,...FIXTURES,
 ];
}
export const chairSolid=(c:Pose&{id:number;tip?:boolean}):PedestrianSolid=>({id:'chair-'+c.id,x:c.x,z:c.z,halfX:CHAIR.hx,halfZ:c.tip?.42:CHAIR.hz,yaw:c.yaw});
export const stackSolid=(p:Pose,id:string):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:STACK.hx,halfZ:STACK.hz,yaw:p.yaw});

export const SHIFTS:readonly Shift[]=shifts();
export const shiftOf=(n:number)=>SHIFTS.find(s=>s.id===n)??SHIFTS[0];

// ---- stars ----------------------------------------------------------------------
export type Tally={clean:number;crooked:number;drops:number;spills:number;knocks:number;helped:number;time:number};
export const noTally=():Tally=>({clean:0,crooked:0,drops:0,spills:0,knocks:0,helped:0,time:0});
export type Line={text:string;points:number};
export function score(s:Shift,t:Tally):{total:number;stars:1|2|3;lines:Line[]}{
 const lines:Line[]=[],off=(n:number,each:number,most:number,one:string,many:string)=>{if(n>0)lines.push({text:n===1?one:n+' '+many,points:-Math.min(most,n*each)});};
 off(t.crooked,15,240,'One chair on crooked','chairs on crooked');off(t.drops,40,200,'Dropped a chair','chairs dropped');off(t.spills,60,240,'One stack shed its top','times a stack shed its top');off(t.knocks,20,200,'Knocked into something','knocks');
 const late=s.doors===null?0:Math.max(0,t.time-s.doors);if(late>0)lines.push({text:'Doors held for '+Math.ceil(late)+' seconds',points:-Math.min(300,Math.ceil(late/10)*15)});
 /* The crew doing some of it costs nothing: every job is the same there. */
 const total=Math.max(100,1000+lines.reduce((n,l)=>n+l.points,0));return {total,stars:total>=850?3:total>=600?2:1,lines};
}
// ---- the save ---------------------------------------------------------------------
export const SAVE_KEY='loadout.chair-clear-up.v1';
