import type {Page} from '@playwright/test';
import {LOAD_FOR,planDeliver,planHome,planOff,planOn} from '../../src/site-service/forklift-pair';
import {driveForklift} from './forklift-hands';
import {fetchMoves} from './plant-drop-moves';
/** Drives the forklift that has the player in its seat until the player is out
 * of it again, with the keyboard alone: W A S D and R / F, held and let go the
 * way a person does. It reads only what the scene publishes about itself.
 * Returns the parts of the drive in the order they came. */
export function driveByKeys(page:Page):Promise<string[]>{
 let seat='';
 return driveForklift(page,'.plant-drop','keys',({data,clock})=>{
  if(data.driving!=='true')return null;
  const k=data.machine as 'lower-3'|'lower-2',leg=data.leg,[x,z,heading,fork,speed]=data.fork.split(',').map(Number),[lx,lz,ly,yaw]=data.load.split(',').map(Number),load={x:lx,z:lz,y:ly,yaw},at={clock,x,z,heading,fork,speed,wheel:Number(data.wheel),carrying:data.carrying==='true',stillage:load};
  // Just climbed in: the scene shows this machine's own position a moment later.
  const fresh=seat!==k;seat=k;
  return {part:fresh?'climb in':k+' '+leg,at,plan:from=>fresh?[]:leg==='off'?planOff(k,from):leg==='on'?planOn(k,from):leg==='fetch'?fetchMoves(k,from,load):leg==='deliver'?planDeliver(LOAD_FOR[k],from):planHome(k,from),wait:()=>fresh};
 },({data})=>data.leg);
}
