import {expect,test} from 'vitest';
import type {ForkInput} from '../src/plant/forklift-motion';
import {STORES} from '../src/site-service/restock-data';
import {FIXED,LORRY_WALLS,palletShape,type PalletAt} from '../src/site-service/restock-crew';
import {LOW_LIFT,PICK_Z,RESTOCK_STORAGE} from '../src/site-service/restock-plan';
import {DT,Eyes,bodyShape,machineTouches,play,seen,type Frame} from './restock-play';
import {RestockAssist,RestockYard} from '../src/site-service/restock-yard';

test('nobody and nothing goes through anything, and they move at a working pace, all job long',()=>{
 const eyes=new Eyes(),hit=new Map<string,string>();
 play(f=>{eyes.look(seen(f));for(const id of machineTouches(f))if(!hit.has(id))hit.set(id,f.t.toFixed(1)+' s '+f.phase);});
 console.log('fastest',eyes.top);expect(eyes.wrong).toEqual([]);expect([...hit]).toEqual([]);expect(eyes.jumps).toEqual([]);expect(eyes.top.walk).toBeGreaterThan(1.5);
},120000);

test('pallet trucks and pallets are wheeled and lifted, never put somewhere',()=>{
 let last:{c:{x:number;z:number;yaw:number}[];p:{x:number;y:number;z:number}[]}|null=null;const top={cart:0,turn:0,pallet:0};
 play(f=>{const y=f.yard,now={c:y.crew.carts.map(c=>({...c})),p:y.crew.pallets.map(p=>({...p}))};
  if(last){now.c.forEach((c,i)=>{const w=last!.c[i],d=c.yaw-w.yaw;top.cart=Math.max(top.cart,Math.hypot(c.x-w.x,c.z-w.z)/DT);top.turn=Math.max(top.turn,Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/DT);});now.p.forEach((c,i)=>{const w=last!.p[i];top.pallet=Math.max(top.pallet,Math.hypot(c.x-w.x,c.y-w.y,c.z-w.z)/DT);});}
  last=now;});
 console.log('fastest',top);expect(top.cart).toBeLessThan(1.8);expect(top.turn).toBeLessThan(1.5);expect(top.pallet).toBeLessThan(2.4);
},120000);

test('nobody waits long, and the driver is in the cab before the lorry moves',()=>{
 let moved=false;const {times,waits,yard,t}=play(f=>{const l=f.yard.crew.lorry;if(f.phase==='closing'&&l.offset>.001){moved=true;expect(f.yard.crew.colin.cab).toBe(true);expect(l.doors).toBe(0);expect(l.hinge).toBe(1);}});
 console.log(times,'whole job',t.toFixed(0),'machine waited',waits.map(w=>w.toFixed(1)).join(' '));expect(moved).toBe(true);
 yard.crew.pallets.forEach((p,k)=>{expect(p.where).toBe('store');expect(Math.hypot(p.x-RESTOCK_STORAGE[k][0],p.z-RESTOCK_STORAGE[k][1])).toBeLessThan(.02);expect(p.y).toBeLessThan(.02);});
 expect(times['offered 0']).toBeLessThan(48);for(const w of waits)expect(w).toBeLessThan(10);
},120000);

/** Swings about every few seconds with nothing on the forks, for the first three and a half minutes. */
const wildly=(seed:number,phases:readonly string[],until=210)=>{
 let n=seed*7919;const roll=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};let hold=0,wild:ForkInput={throttle:0,steer:0,lift:0};
 return (f:Frame,own:ForkInput)=>{const may=f.t<until&&!f.yard.motion.carrying&&phases.includes(f.phase);if((hold-=DT)<-4&&may){hold=1+roll()*1.5;wild={throttle:roll()<.5?-1:1,steer:roll()*2-1,lift:0};}return hold>0&&may?wild:own;};
};
test('a player who drives anyhow cannot run anybody over, and the crew can always finish it for them',()=>{
 const took:string[]=[];
 for(const seed of [3,11,29,47,83,131,7,19]){
  const eyes=new Eyes(),bad:string[]=[];let back=0,still=0,worst=0;
  const {t}=play(f=>{eyes.look(seen(f));if(bad.length<5)for(const id of machineTouches(f))if(['colin','rosa','terry','jake','maya'].includes(id))bad.push(seed+': '+id+' '+f.t.toFixed(1)+' s '+f.phase);
   // A crew button that is on and does nothing is a dead button.
   still=['pickup','carry','clear'].includes(f.phase)&&Math.abs(f.yard.motion.pose.speed)<.01?still+DT:0;worst=Math.max(worst,still);},wildly(seed,seed===7||seed===19?['stage','store','pickup']:['stage','store']),/* the job alone is five minutes now, and they mess about for three and a half */600,()=>{back++;});
  expect(back,'the wheel handed back to somebody who has stopped driving').toBeLessThan(3);
  took.push(seed+': '+t.toFixed(0)+' s, handed back '+back+', longest still '+worst.toFixed(1));expect(bad).toEqual([]);expect(eyes.wrong).toEqual([]);expect(eyes.jumps).toEqual([]);expect(worst).toBeLessThan(15);
 }
 process.stderr.write(took.join('\n')+'\n');
},300000);

test('turned right round in front of the lorry, the crew still take the pallet from the yard side',()=>{
 // Seed 83 of 30 December: it chose the end inside the lorry, and drove to and fro for ever.
 for(const heading of [0,.8,-.8,Math.PI/2,-Math.PI/2,Math.PI])for(const z of [9,12.5]){
  const y=new RestockYard(),auto=new RestockAssist();Object.assign(y.crew.lorry,{offset:0,hinge:0,doors:1,lift:LOW_LIFT,here:true});Object.assign(y.crew.pallets[0],{x:0,y:LOW_LIFT,z:PICK_Z,where:'lift'});y.crew.colin.cab=true;y.offer(0);Object.assign(y.motion.pose,{x:-.5,z,heading});
  let t=0;while(!y.motion.carrying){t+=DT;if(t>90)throw Error('Never picked up from heading '+heading+', z '+z+', lost '+auto.lost);y.step(auto.next(DT,y,'pickup'),DT);}
 }
},60000);

test('when there is no way at all the crew say so soon, instead of driving to and fro',()=>{
 const y=new RestockYard(),auto=new RestockAssist();Object.assign(y.crew.lorry,{offset:0,hinge:0,doors:1,lift:LOW_LIFT,here:true});Object.assign(y.crew.pallets[0],{x:0,y:LOW_LIFT,z:PICK_Z,where:'lift'});y.offer(0);
 // Another pallet left right across the only way in.
 Object.assign(y.crew.pallets[1],{x:0,y:0,z:3.2,where:'bay'});let t=0;while(!auto.lost){t+=DT;if(t>110)throw Error('Never said so');y.step(auto.next(DT,y,'pickup'),DT);}expect(y.motion.carrying).toBe(false);
},60000);

test('the way it used to be drawn is caught by the same checks',()=>{
 // As it was until 30 December: slid from inside the lorry in 4.8 s, then put down on the ground by the lift.
 const eyes=new Eyes(),slots=['Slot_Pallet_11','Slot_Pallet_12','Slot_Pallet_09','Slot_Pallet_10'].map(id=>{const s=STORES.truck.slots.find(s=>s.id===id)!;return {x:-s.at[0],y:s.at[1],z:-10-s.at[2],yaw:Math.PI*1.5,pitch:0,where:'lorry'} as PalletAt;}),s={...slots[0]};
 for(let t=0;t<6;t+=DT){const u=Math.min(1,t/4.8),a=Math.min(1,u/.74),z=s.z+(-.905-s.z)*a,x=s.x*(1-a),there=t>4.8,man={id:'colin',x:there?4.15:x,y:there?0:1.179,z:there?-.7:z-1.18,yaw:there?-Math.PI/2:0,cab:false};Object.assign(slots[0],{x,z});
  eyes.look({t,phase:'stage',people:[man],all:[...FIXED,...LORRY_WALLS,bodyShape(man),...slots.map(palletShape)]});}
 expect(eyes.wrong.join()).toContain('colin in pallet 3');expect(eyes.jumps.length).toBeGreaterThan(0);expect(eyes.top.walk*DT).toBeGreaterThan(4);
});
