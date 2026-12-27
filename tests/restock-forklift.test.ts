import {describe,it,expect} from 'vitest';
import {insideGoodsIn,RESTOCK_STORAGE,RESTOCK_BAR,barStoragePose} from '../src/site-service/restock-plan';
import {ForkliftMotion,POP_CARGO,stillageSolids,stillageRect,overlaps,F25,type StillagePose,type Support} from '../src/plant/forklift-motion';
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
  expect(insideGoodsIn({x:0,z:8,y:0,yaw:Math.PI})).toBe(true);
  expect(insideGoodsIn({x:.8,z:8,y:0,yaw:Math.PI})).toBe(false);
  expect(insideGoodsIn({x:0,z:8.7,y:0,yaw:Math.PI})).toBe(false);
  expect(insideGoodsIn({x:0,z:8,y:.1,yaw:Math.PI})).toBe(false);
 });
 it('routes every stored pallet clear of the bar trailer and previously placed stock',()=>{
  const centre={x:0,z:8,y:0,yaw:Math.PI};
  const starts=[...[-.45,0,.45].flatMap(x=>[7.5,8,8.5].flatMap(z=>[0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI+.2].map(yaw=>({x,z,y:0,yaw}))))].filter(insideGoodsIn);
  expect(starts.length).toBeGreaterThan(12);
  for(const from of starts)for(let i=0;i<RESTOCK_STORAGE.length;i++)for(let k=0;k<=100;k++){
   const pose=barStoragePose(i,from,k/100),r=stillageRect(pose,POP_CARGO);
   expect(overlaps(r,RESTOCK_BAR),'bar contact pallet '+i+' fraction '+k).toBe(false);
   for(let j=0;j<i;j++)expect(overlaps(r,stillageRect(barStoragePose(j,centre,1),POP_CARGO)),'stored contact '+i+' '+j+' fraction '+k).toBe(false);
  }
 });
 it('does not take weight with the mast high or off-axis',()=>{
  const p={x:0,z:2,y:0,yaw:0},f=new ForkliftMotion(.3,0,0,POP_CARGO);
  f.pose.fork=.25;for(let i=0;i<90;i++)f.step({...idle,lift:1},1/60,[],[],p);
  expect(f.carrying).toBe(false);expect(F25.tineAt).toBe(.38);
 });
});
