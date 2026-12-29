import {describe,expect,it} from 'vitest';
import {CLAP_SECONDS,WATCHERS,watcherMotion} from '../src/barrier/show-watchers';
import {stageActorMotion} from '../src/barrier/working-site-stage-motion';

describe('Crew watch the show they built',()=>{
 it('stand still on their own spots, well clear of each other and of the performers',()=>{
  const apart=Math.hypot(WATCHERS[0].x-WATCHERS[1].x,WATCHERS[0].z-WATCHERS[1].z);expect(apart).toBeGreaterThan(.7);
  for(let t=0;t<60;t+=.1)for(const i of [0,1]){const m=watcherMotion(i,t);expect([m.x,m.z]).toEqual([WATCHERS[i].x,WATCHERS[i].z]);
   for(const side of [-1,1] as const){const p=stageActorMotion('performer',side,t);expect(Math.hypot(p.x-m.x,p.z-m.z)).toBeGreaterThan(1.2);}}
 });
 it('face across the stage, not the back wall',()=>{for(const i of [0,1]){const {yaw}=watcherMotion(i,20);expect(Math.sin(yaw)).toBeGreaterThan(.5);expect(Math.cos(yaw)).toBeGreaterThan(0);}});
 it('wait, clap, then let their arms down, with no jump in any frame',()=>{
  for(const i of [0,1]){let claps=0,open=false,old=watcherMotion(i,0,-5);
   for(let t=1/60;t<40;t+=1/60){const m=watcherMotion(i,t,t-5),wide=m.hands[1].x-m.hands[0].x;expect(wide).toBeGreaterThan(0);
    if(m.clap>.9){if(wide>.18)open=true;else if(open&&wide<.03){open=false;claps++;}}
    expect(m.hands[0].distanceTo(old.hands[0])).toBeLessThan(.02);expect(Math.abs(m.clap-old.clap)).toBeLessThan(.05);expect(Math.abs(m.yaw-old.yaw)).toBeLessThan(.01);expect(Math.abs(m.crouch-old.crouch)).toBeLessThan(.01);
    if(t<4||t>CLAP_SECONDS+7)expect(m.clap).toBe(0);old=m;}
   expect(claps).toBeGreaterThan(8);}
 });
 it('hold still with less motion',()=>{expect(watcherMotion(0,3,1,true)).toEqual(watcherMotion(0,50,30,true));});
});
