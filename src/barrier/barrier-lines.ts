import * as T from 'three';
import {HERAS_BEGINNER} from './heras-crew-art';
import {barrierKey,type BarrierLevel} from './barrier-progression';
import type {LinePiece} from './line-hand';
/** The hands-on barrier shifts: their words and where every piece goes. */
export type Kind='ped'|'mojo'|'met'|'chapter'|'heras'|'foot';
export type Slot={pos:T.Vector3;yaw:number;width:number;kind:Kind};
const slot=(kind:Kind,x:number,z:number,yaw=Math.PI/2,width=2.26,y=0):Slot=>({kind,pos:new T.Vector3(x,y,z),yaw,width});
export type JobId='ped'|'mojo'|'chapter'|'met'|'heras';
export type Job={id:JobId;title:string;kit:string;description:string;cue:string;done:string;finish:string;sign:string;slots:Slot[];level?:BarrierLevel};
const JOBS:Job[]=[
 {id:'ped',title:'Open the Gates',kit:'Pedestrian barriers',description:'Four peds · community venue queue',cue:'Four peds along that line, mate. Let’s get ’em in.',done:'GATES OPEN',finish:'Lovely. Look at ’em using your queue.',sign:'FESTIVAL ENTRY',slots:[3.545,1.255,-1.035,-3.325].map(z=>slot('ped',1.18,z,Math.PI/2,2.29))},
 {id:'mojo',title:'Front of Stage',kit:'Pit barriers',description:'Four pit barrier sections · concert pit',cue:'Keep that front-of-stage line tight. Four pit barriers, nice and straight.',done:'SHOW READY',finish:'That’s the front secure. Bring up the lights!',sign:'COCKNEY ENTERTAINMENT',slots:[-1.5,-.5,.5,1.5].map(x=>slot('mojo',x,-1.4,0,1))},
 {id:'chapter',title:'Keep the Crossing Clear',kit:'Chapter 8 barriers',description:'Four roadwork barriers · two sides',cue:'Two each side of the crossing. Leave the middle clear.',done:'CROSSING OPEN',finish:'That’s it. Pedestrians can cross now.',sign:'SAFE CROSSING',slots:[slot('chapter',1.32,1.0),slot('chapter',1.32,-1.26),slot('chapter',-2.32,1.0),slot('chapter',-2.32,-1.26)]},
 {id:'met',title:'Secure the Service Lane',kit:'Met mesh barriers',description:'Four mesh barriers · an L-shaped bay',cue:'Keep the delivery lane clear. Run the Mets up and round the corner.',done:'BAY READY',finish:'Lovely. Delivery lane clear and the kit bay fenced off.',sign:'SERVICE ACCESS',slots:[...[2.9,.625,-1.65].map(z=>slot('met',1.45,z,Math.PI/2,2.25)),slot('met',2.575,-2.8,0,2.25)]},
 {id:'heras',title:'Fence the Perimeter',kit:'Heras fencing',description:'Three feet, two tall panels, clips last',cue:'Feet first, mate. Then slot the two Heras panels into their bases.',done:'THIS SIDE IS DONE',finish:'Feet, panels, clip done up tight. That is this side finished.',sign:'CREW COMPOUND',slots:[...[HERAS_BEGINNER.jointSpacing,0,-HERAS_BEGINNER.jointSpacing].map(z=>slot('foot',HERAS_BEGINNER.runX,z,0,HERAS_BEGINNER.footWidth)),...[HERAS_BEGINNER.jointSpacing/2,-HERAS_BEGINNER.jointSpacing/2].map(z=>slot('heras',HERAS_BEGINNER.runX,z,Math.PI/2,HERAS_BEGINNER.panelWidth,HERAS_BEGINNER.panelSeatY))]}
];
/** Intermediate layouts have real turns/returns; advanced shifts add a full strike. */
const ADVANCED:Record<JobId,{titles:[string,string];descriptions:[string,string];slots:Slot[]}>={
 ped:{titles:['Queue Turnback','Stadium Gate Changeover'],descriptions:['Two queue lines and a clear entrance','Build it, walk the line, open up, then five of you put it all away'],slots:[slot('ped',1.18,2.6),slot('ped',1.18,.34),slot('ped',-2.5,.34),slot('ped',-2.5,2.6),slot('ped',-.68,3.73,0,2.26)]},
 mojo:{titles:['Pit Return & Access','Headline Pit Changeover'],descriptions:['Front run and a side return with an access gap','Build it, walk the line, run the show and take it down'],slots:[...[-1.5,-.5,.5,1.5].map(x=>slot('mojo',x,-1.4,0,1)),slot('mojo',2.65,.3,-Math.PI/2,1),slot('mojo',2.65,1.3,-Math.PI/2,1)]},
 chapter:{titles:['Split Crossing','After-hours Road Crossing'],descriptions:['Two protected approaches with a clear crossing','Build it, walk the line, open the way across and clear it after'],slots:[slot('chapter',1.32,1),slot('chapter',1.32,-1.26),slot('chapter',-2.32,1),slot('chapter',-2.32,-1.26),slot('chapter',2.45,2.13,0,2.26),slot('chapter',-3.45,-2.39,0,2.26)]},
 met:{titles:['Secure Kit Compound','Live Delivery Changeover'],descriptions:['Build two corners and a delivery gap','Open the delivery route then return the compound kit'],slots:[...[2.9,.625,-1.65].map(z=>slot('met',1.45,z,Math.PI/2,2.25)),slot('met',2.575,-2.8,0,2.25),slot('met',3.7,-1.65,-Math.PI/2,2.25)]},
 heras:{titles:['Corner Perimeter','Compound Strike'],descriptions:['Feet first, panels round a corner, clips last','Clip it, walk the line, then take it down: clips, panels, feet'],slots:[slot('foot',1.4,3.1,0,.7),slot('foot',1.4,0,0,.7),slot('foot',1.4,-3.1,0,.7),slot('foot',4.5,-3.1,0,.7),slot('heras',1.4,1.55,Math.PI/2,3,.075),slot('heras',1.4,-1.55,Math.PI/2,3,.075),slot('heras',2.95,-3.1,0,3,.075)]},
};
/** Level three expands the medium venue drawing into a larger stadium job.
 * These are fictional game-slot patterns, not usable event or road plans. The
 * access corridor remains clear; each family adds real kit and longer strike. */
const STADIUM_SLOTS:Record<JobId,Slot[]>={
 ped:[...ADVANCED.ped.slots.slice(0,4),slot('ped',1.18,-1.92),slot('ped',-2.5,-1.92),ADVANCED.ped.slots[4]],
 mojo:[...ADVANCED.mojo.slots,slot('mojo',2.65,2.3,-Math.PI/2,1),slot('mojo',-2.65,.3,Math.PI/2,1),slot('mojo',-2.65,1.3,Math.PI/2,1)],
 chapter:[...ADVANCED.chapter.slots,slot('chapter',1.32,3.26),slot('chapter',-2.32,-3.52)],
 met:[...ADVANCED.met.slots,slot('met',3.7,.625,-Math.PI/2,2.25),slot('met',3.7,2.9,-Math.PI/2,2.25)],
 heras:[...ADVANCED.heras.slots.slice(0,4),slot('foot',4.5,0,0,.7),slot('foot',4.5,3.1,0,.7),...ADVANCED.heras.slots.slice(4),slot('heras',4.5,-1.55,Math.PI/2,3,.075),slot('heras',4.5,1.55,Math.PI/2,3,.075)],
};
export const ALL_JOBS=JOBS.flatMap(base=>[base,...([2,3] as const).map((level):Job=>{const a=ADVANCED[base.id];return {...base,level,title:a.titles[level-2],description:a.descriptions[level-2],cue:'Read the plan, select the build bay and align the piece. Keep access clear.',slots:level===3?STADIUM_SLOTS[base.id]:a.slots};})]);
/** Every line that gets clipped or walked, for the shifts and their tests. */
export const BARRIER_LINES:readonly {id:string;pieces:LinePiece[]}[]=ALL_JOBS.filter(j=>j.id==='heras'||j.level).map(j=>({id:barrierKey(j.id,j.level??1),pieces:j.slots.map(q=>({x:q.pos.x,z:q.pos.z,yaw:q.yaw,width:q.width,kind:q.kind}))}));
