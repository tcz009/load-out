import {expect,type Page} from '@playwright/test';
import {LEG_FOR_PHASE,type Leg} from '../../src/barrier/pit-team-plan';
import type {Look} from './forklift-driver';
import {driveForklift,type HandsOn} from './forklift-hands';
import type {Seen} from './forklift-leg';
import {pitMoves} from './pit-team-moves';
const eyes=(s:Seen):Look=>{
 const [x,z,heading,fork,speed]=s.data.fork.split(',').map(Number),[sx,sz,sy,yaw]=s.data.stillage.split(',').map(Number);
 // The steering wheel turns .72 rad either way in front of the operator. It goes round the other way from the number the truck steers by: left is plus on the wheel.
 return {clock:s.clock,x,z,heading,fork,speed,wheel:-((JSON.parse(s.data.operator??'null') as {wheel?:number}|null)?.wheel??0)/.72,carrying:s.data.carrying==='true',stillage:{x:sx,z:sz,y:sy,yaw}};
};
/** Drives one Pit Team leg by hand, until the player is out of the seat.
 * `screen` uses only what is drawn on the display (stick, LIFT and LOWER);
 * `keys` uses only the keyboard, holding W A S D the way a person does;
 * `mixed` is the stick with R and F. Returns every prompt seen on the way. */
export function driveLeg(page:Page,on:HandsOn='mixed'):Promise<string[]>{
 let phase='';
 return driveForklift(page,'.pit-team',on,s=>{
  phase||=s.data.phase;if(!s.driving||s.data.phase!==phase)return null;
  const leg=LEG_FOR_PHASE[phase as keyof typeof LEG_FOR_PHASE] as Leg,part=s.data.part as 'fetch',at=eyes(s);
  return {part:leg+' '+part,at,plan:from=>pitMoves(leg,part,at.stillage,from,at.heading),wait:step=>s.data.truck==='moving'||(leg==='load'||leg==='unload'&&part==='fetch')&&s.data.truck!=='ready'&&step?.kind!=='drive'};
 },s=>s.step);
}
export async function idle(page:Page,timeout=60000){await expect(page.locator('.pit-team')).toHaveAttribute('data-busy','false',{timeout});}
