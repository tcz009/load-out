import {describe,expect,it} from 'vitest';
import {MatAssist} from '../src/flooring/mat-assist';
import {MatJob,freshSave,type Load} from '../src/flooring/mat-job';
import {TILES,tileSpot} from '../src/flooring/mat-plan';
import {axle} from '../src/plant/forklift-motion';
import {pedestrianRoute} from '../src/render/pedestrian-nav';
import {setOut} from './e2e/mat-run-player';
/** Where the browser players of Flooring Crew stood until their time ran out, from the screens of those runs. */
type Lie=[Load['at'],number,number,number,number];
function job(laid:number,fork:[number,number,number,number],aboard:boolean,me:[number,number],loads:Lie[]){
 const s=freshSave();s.phase='work';s.aboard=aboard;s.me={x:me[0],z:me[1]};for(let i=0;i<laid;i++)s.tiles[i]=3;s.loads.forEach((l,i)=>{const [at,x,z,yaw,left]=loads[i];Object.assign(l,{at,x,y:0,z,yaw,left});});
 const j=new MatJob(s);Object.assign(j.motion.pose,{x:fork[0],z:fork[1],heading:fork[2],fork:fork[3]});j.me.x=me[0];j.me.z=me[1];j.crew.forEach((h,i)=>{h.walk.x=-1.8+i;h.walk.z=8;});return j;
}
/** In the cab, a wheel on the very edge of the mats, forks in an empty that lies at a slant. */
const wedged=()=>job(TILES,[2.899,-.302,-1.302,.116],true,[0,0],[['down',.49,.369,-1.302,0],['down',-1.123,1.097,-.009,0]]);
/** On foot with a mat in their hands, hard up against an empty. */
const pressed=()=>{const j=job(48,[1.116,-.201,.001,.097],false,[.798,4.24],[['down',1.13,3.357,.001,0],['down',-1.093,1.117,.021,3]]);j.hands=j.s.tiles.findIndex((_,n)=>Math.hypot(tileSpot(n).x-1.677,tileSpot(n).z-10.621)<.05);return j;};
const finish=(j:MatJob)=>{const a=new MatAssist();let t=0;for(;t<400&&j.s.phase==='work';t+=1/40){const o=a.next(1/40,j);expect(o.lost,'lost at '+t.toFixed(0)).toBe(false);if(o.press)j.press();j.step(1/40,o.input);j.events=[];}return t;};
const push=(j:MatJob,throttle:number,seconds:number)=>{for(let i=0;i<seconds*40;i++)j.step(1/40,{drive:{throttle,steer:0,lift:0}});};
describe('Flooring Crew never leaves anybody stuck',()=>{
 it('a forklift with a wheel on the edge of the mats is rocked free by hand: a touch forward, then back',()=>{
  const j=wedged(),p=j.motion.pose;Object.assign(j.s.loads[0],{at:'truck',x:8.1,y:1.113,z:-8.7});
  push(j,-1,1);expect(Math.hypot(p.x-2.899,p.z+.302),'the grass still counts').toBeLessThan(.02);push(j,1,2);push(j,-1,3);expect(p.x).toBeGreaterThan(4);expect(j.soft(p)).toBeLessThan(1e-6);
 });
 it('nor with the grass behind and the other empty in front: back, forward, back',()=>{
  // Where the slow browser player stood from 10 minutes on: every way back refused by the grass, .8 m ahead refused by the pallet.
  const j=job(TILES,[2.565,-.499,-.907,.161],true,[0,-6],[['forks',.884,.831,-.907,0],['down',-1.214,1.203,-.075,0]]),m=j.motion,p=m.pose;m.carrying=true;Object.assign(m as unknown as {hold:object},{hold:{x:0,z:2.1438,yaw:0}});
  push(j,-1,1);expect(Math.hypot(p.x-2.565,p.z+.499),'the grass behind').toBeLessThan(.02);push(j,1,2);expect(Math.hypot(p.x-2.565,p.z+.499),'the pallet in front').toBeLessThan(1);push(j,-1,1.5);push(j,1,2);push(j,-1,4);expect(p.z).toBeLessThan(-1.4);expect(j.soft(p)).toBeLessThan(1e-6);
 });
 it('and the grass is as solid as ever for anybody driving off the end of the road',()=>{
  const j=job(24,[0,2,0,.3],true,[0,0],[['down',-1.1,.7,0,0],['truck',8.1,-6.9,0,26]]);push(j,1,8);const z=j.motion.pose.z;expect(axle(j.motion.pose).z).toBeLessThan(24/4*1.118+.1);push(j,-1,.2);push(j,1,3);push(j,-1,.2);push(j,1,3);expect(Math.abs(j.motion.pose.z-z)).toBeLessThan(.1);
 });
 it('the crew finish the job from there',()=>{const j=wedged();expect(finish(j)).toBeLessThan(200);expect(j.s.phase).toBe('result');});
 it('somebody stood hard up against a pallet has a way out, and the crew finish from there',()=>{
  const j=pressed(),to=j.before(j.hands,j.me,j.around('me'))!;expect(pedestrianRoute(j.me,to,j.around('me')),'read off the screen, a hair inside it').toBeNull();const way=pedestrianRoute(setOut(j),to,j.around('me'))!;expect(way.length).toBeGreaterThan(1);expect(Math.hypot(way[0].x-j.me.x,way[0].z-j.me.z)).toBeLessThan(.02);
  expect(finish(j)).toBeLessThan(400);expect(j.s.phase).toBe('result');
 });
});
