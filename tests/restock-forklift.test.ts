import {describe,it,expect} from 'vitest';
import {DROPS,END_ON,PICK_Z,PLATE,insideGoodsIn,palletYaw} from '../src/site-service/restock-plan';
import {ForkliftMotion,POP_CARGO,stillageSolids,F25,type StillagePose,type Support} from '../src/plant/forklift-motion';
const idle={throttle:0,steer:0,lift:0};
describe('native F25 wrapped pop pallet',()=>{
 it('measures a real open channel and raises only after full insertion',()=>{
  const f=new ForkliftMotion(0,4,Math.PI,POP_CARGO),s:Support={id:'tail lift',x:0,z:-.905,hx:1.16,hz:.64,y:.139,label:'tail lift'},deck=[{...s,y0:.001,y1:s.y}],p={x:0,z:-.905,y:s.y,yaw:Math.PI};let cargo:StillagePose|null=p;
  const step=(input:Partial<typeof idle>,n=1)=>{let result;for(let i=0;i<n;i++){result=f.step({...idle,...input},1/60,deck,[s],cargo);cargo=result.stillage;}return result;};
  expect(stillageSolids(p,POP_CARGO)[1].hx).toBe(.099);
  step({lift:1},10);step({throttle:1},105);step({},30);
  for(let i=0;i<180&&!f.entry(p).engaged;i++)step({throttle:1},1);
  expect(f.entry(p).engaged).toBe(true);
  for(let i=0;i<80&&!f.carrying;i++)step({lift:1});
  expect(f.carrying).toBe(true);
  expect(cargo!.y).toBeGreaterThan(s.y);
  step({lift:1},25);step({throttle:-1},120);step({},60);
  expect(f.pose.z).toBeGreaterThan(3);
  expect(cargo!.y).toBeGreaterThan(s.y);
  // Deliberately lower clear of the lift: no phantom pallet, no falling through.
  step({lift:-1},120);
  expect(f.carrying).toBe(false);expect(cargo!.y).toBe(0);
 });
 it('requires the whole pallet inside the marked goods-in bay at floor level',()=>{
  for(const {x,z} of Object.values(DROPS)){
   expect(insideGoodsIn({x,z,y:0,yaw:Math.PI},{x,z})).toBe(true);
   expect(insideGoodsIn({x:x+.8,z,y:0,yaw:Math.PI},{x,z})).toBe(false);
   expect(insideGoodsIn({x,z:z+.7,y:0,yaw:Math.PI},{x,z})).toBe(false);
   expect(insideGoodsIn({x,z,y:.1,yaw:Math.PI},{x,z})).toBe(false);
  }
  expect(insideGoodsIn({...DROPS.one,y:0,yaw:Math.PI},DROPS.two)).toBe(false);
 });
 // The rest of its way, from the bay to the row, is walked: restock-crew.test.ts follows every step of it.
 it('takes the pallet by its end off the edge of the lowered lift, and it fits the bay that way round',()=>{
  const deck:Support={id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge)/2,hx:PLATE.hx,hz:(PLATE.edge-PLATE.inner)/2,y:.139,label:'tail lift'},f=new ForkliftMotion(0,5.8,Math.PI,END_ON);let cargo:StillagePose|null={x:0,z:PICK_Z,y:.139,yaw:Math.PI};
  const step=(input:Partial<typeof idle>,n=1)=>{for(let i=0;i<n;i++)cargo=f.step({...idle,...input},1/60,[{...deck,y0:.001,y1:.139}],[deck],cargo).stillage;};
  step({lift:1},10);while(!f.entry(cargo!).engaged&&f.pose.z>1.5)step({throttle:.5});step({},40);expect(f.entry(cargo!).engaged).toBe(true);for(let i=0;i<80&&!f.carrying;i++)step({lift:1});expect(f.carrying).toBe(true);
  step({lift:1},25);while(cargo!.z<7.9)step({throttle:-1});step({},60);step({lift:-1},140);expect(f.carrying).toBe(false);expect(cargo!.y).toBe(0);expect(insideGoodsIn({...cargo!,yaw:palletYaw(cargo!)},{x:0,z:8})).toBe(true);
 });
 it('does not take weight with the mast high or off-axis',()=>{
  const p={x:0,z:2,y:0,yaw:0},f=new ForkliftMotion(.3,0,0,POP_CARGO);
  f.pose.fork=.25;for(let i=0;i<90;i++)f.step({...idle,lift:1},1/60,[],[],p);
  expect(f.carrying).toBe(false);expect(F25.tineAt).toBe(.38);
 });
});
