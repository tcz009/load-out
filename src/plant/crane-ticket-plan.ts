import {over,under,type Floor,type Lift} from '../crane/crane-motion';
import {wrapAngle,type Pt,type Solid} from './forklift-motion';
import {CASES,GUESSES} from './ticket-plan';
import type {Stage} from './training';
/** The crane ticket: one length of truss, picked up, over what is in the way and
 * down on its mark, then the hook back over the front. Pure data.
 * GUESS: all of it: the load, the slings, the order and where people stand. */
export const TRUSS:Lift={hx:1,hz:.17,tall:.34,below:1.45,slack:.5};
/** GUESS: how long it hangs just off the floor before it goes anywhere, how high that is, and how still it has to be. */
export const PROOF={time:.9,high:.5,still:.12} as const;
/** GUESS: nobody stands nearer to the middle of the crane than the load can come, and this much more. */
export const CLEAR_OF_LOAD=.9;
export type CraneBlock={kind:'cases'|'barrier';x:number;z:number;yaw:number};
export type CraneCourse={start:{slew:number;r:number;h:number};load:Pt&{yaw:number};mark:Pt&{yaw:number;y:number};deck:Floor|null;blocks:readonly CraneBlock[];/** the load travels at least this high off the ground */high:number;mate:Pt};
const D=Math.PI/180,spot=(deg:number,r:number)=>under(deg*D,r);
/** Whatever lies across the boom when it is picked up lies across it when it is put down. */
const course=(from:[number,number],to:[number,number],y:number,blocks:readonly (readonly ['cases'|'barrier',number,number])[],high:number,mate:number):CraneCourse=>{
 const a=spot(...from),b=spot(...to),across=Math.PI/2;
 return {start:{slew:0,r:5.4,h:5},load:{...a,yaw:wrapAngle(from[0]*D+across)},mark:{...b,y,yaw:wrapAngle(to[0]*D+across)},deck:y?{id:'deck',...b,hx:1.35,hz:1.35,y}:null,
  blocks:blocks.map(([kind,deg,r])=>({kind,...spot(deg,r),yaw:deg*D+(kind==='barrier'?Math.PI/2:0)})),high,mate:spot(mate,10)};
};
export const CRANE_COURSES:Record<Stage,CraneCourse>={
 practice:course([62,6.3],[134,6.3],0,[['barrier',98,5],['barrier',98,7.25]],1.7,134),
 // The other way round, and something taller to go over.
 assessment:course([-64,6.6],[-140,5.9],0,[['cases',-100,5.4],['cases',-103,6.9]],2.7,-140),
 // Up on to a deck, past two stacks.
 contract:course([136,6.1],[48,6.4],1.1,[['cases',104,5.4],['cases',101,6.9],['barrier',80,6.2]],2.7,48),
};
const BARRIER={hx:1.15,hz:.12,h:1.1} as const;
/** Everything that stands still, at the size it is drawn. The crane's own cab and deck are in it too: the load must not go through them. */
export const craneSolids=(c:CraneCourse):Solid[]=>[{id:'crane',x:0,z:-.15,hx:1.5,hz:4.35,y1:2.75},...c.blocks.map((b,i):Solid=>b.kind==='cases'?{id:'load-'+i,x:b.x,z:b.z,hx:CASES.hx,hz:CASES.hz,yaw:b.yaw,y1:2.04}:{id:'barrier-'+i,x:b.x,z:b.z,hx:BARRIER.hx,hz:BARRIER.hz,yaw:b.yaw,y1:BARRIER.h}),
 ...c.deck?[{id:'deck',x:c.deck.x,z:c.deck.z,hx:c.deck.hx,hz:c.deck.hz,yaw:0,y1:c.deck.y}]:[],{id:'person',x:c.mate.x,z:c.mate.z,hx:.35,hz:.35,y1:1.9}];
export function craneMark(c:CraneCourse,l:{x:number;z:number;y:number},stage:Stage){const off=Math.hypot(l.x-c.mark.x,l.z-c.mark.z);return {off,ok:off<=GUESSES.mark[stage]&&Math.abs(l.y-c.mark.y)<.05};}
/** The hook is up out of the way and back over the front. */
export const craneHome=(c:CraneCourse,p:{slew:number;r:number;h:number})=>Math.abs(wrapAngle(p.slew-c.start.slew))<.16&&p.h>3.3;
export const reachOf=(p:Pt)=>over(p.x,p.z);
