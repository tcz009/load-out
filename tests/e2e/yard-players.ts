import type {Page} from '@playwright/test';
import {CHERRY_COURSES} from '../../src/plant/cherry-ticket-plan';
import {coneSolid} from '../../src/plant/ticket-plan';
import type {Stage} from '../../src/plant/training';
import {playShift} from './roof-lamps-player';
/** Plays the cherry picker, tower and crane tickets with real hands: a stick,
 * the lever and the one button to hold. It reads what the scene says about
 * itself, decides like the crew would, and never asks them. */
export type On='mixed'|'keys'|'touch';export type Tell=(part:string)=>Promise<void>;
const once=(tell:Tell)=>{const told=new Set<string>();return async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};};
export async function driveCherry(page:Page,stage:Stage,on:On,tell:Tell){
 const c=CHERRY_COURSES[stage],say=once(tell);await playShift(page,{touch:on==='touch',limit:300_000,ticket:{shift:c.shift,home:c.home,cones:c.cones.map(coneSolid)},on:async(beat,_lamp,act)=>say(act||beat)});
}
