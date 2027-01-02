import {BAY_ROOM,SHIFTS,onSpot,solidsOf,turned,type ShiftPlan} from '../boom/boom-plan';
import type {Spot} from '../boom/boom-motion';
import type {Pt,Solid} from './forklift-motion';
import {coneSolid} from './ticket-plan';
import type {Stage} from './training';
/** The cherry picker ticket: one lamp on the festival roof, on the field of the
 * Roof Lamps job. Pure data: a shorter drive in, one lamp, and straight back
 * into its own box. GUESS: where it starts and where it is left. */
export type CherryCourse={shift:ShiftPlan;start:Spot;home:Spot;cones:readonly Pt[]};
const PI=Math.PI,pair=(x:number,z:number,half:number):Pt[]=>[{x:x-half,z},{x:x+half,z}];
export const CHERRY_COURSES:Record<Stage,CherryCourse>={
 practice:{shift:{...SHIFTS[0],lamps:[1],from:[0],acts:['clamp']},start:{x:3.9,z:13.2,heading:PI},home:{x:2.2,z:8,heading:PI},cones:pair(2.2,5.2,1.9)},
 assessment:{shift:{...SHIFTS[1],lamps:[3],from:[0],acts:['plug','clamp']},start:{x:6.6,z:12.8,heading:PI},home:{x:3.2,z:3.4,heading:-PI/2},cones:[{x:.2,z:5.2},{x:5.6,z:5.3}]},
 contract:{shift:{...SHIFTS[2],lamps:[6],from:[0],parks:[SHIFTS[2].parks[1]],acts:['free','hang','plug','clamp'],doors:null,sky:[.42,.6]},start:{x:10.4,z:12.4,heading:PI},home:{x:5.4,z:10,heading:PI},cones:pair(5.4,5.4,1.7)},
};
export const cherrySolids=(c:CherryCourse):Solid[]=>[...solidsOf(c.shift),...c.cones.map(coneSolid)];
/** Left in its box, either way round. */
export const cherryParked=(c:CherryCourse,p:{x:number;z:number;heading:number})=>onSpot(p,c.home,BAY_ROOM)||onSpot(p,turned(c.home),BAY_ROOM);
