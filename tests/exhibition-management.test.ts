import {expect,test} from 'vitest';
import {expoBays,expoPowerPoints,expoStandPhases,seedVenue} from '../src/venues/venue-plan';
import {bill,expoUnpoweredBays,expoBayForItem,installPhase,isExpoStand,newDraft,normalDraft,partsFor,placementIssue,showIssues,snapExpoItem,type CreativeItem} from '../src/venues/creative-plan';
import {advanceLogistics,completeOrder,plannedItems,queueOrder,quote,reservedWages,setCrew,setSpeed} from '../src/venues/creative-logistics';

const item=(key:number,assetId:string,x=0,z=0):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
test('shared numbered bays are deterministic and clear of neighbouring bays and power points',()=>{
 for(let seed=0;seed<32;seed++){
  const bays=expoBays(seed),spec=seedVenue(seed,'expo'),points=expoPowerPoints(seed);
  expect(expoBays(seed)).toEqual(bays);
  expect(bays.length).toBeGreaterThanOrEqual(6);expect(bays.length).toBeLessThanOrEqual(16);
  expect(points.length).toBeGreaterThanOrEqual(4);
  for(const b of bays){
   expect(Math.abs(b.x)+b.width/2).toBeLessThan(spec.width/2);
   expect(Math.abs(b.z)+b.length/2).toBeLessThan(spec.length/2);
   const carpet=spec.tasks.find(t=>t.id==='booth-'+b.id+'-carpet')!;
   expect(carpet.parts).toHaveLength(16);
   expect(carpet.parts.reduce((n,p)=>n+p.p[0],0)/16).toBeCloseTo(b.x);
   expect(carpet.parts.reduce((n,p)=>n+p.p[2],0)/16).toBeCloseTo(b.z);
   for(const other of bays.filter(q=>q.id!==b.id))expect(Math.abs(b.x-other.x)>=b.width+2||Math.abs(b.z-other.z)>=b.length+2).toBe(true);
   for(const p of points)expect(Math.abs(b.x-p.x)>=b.width/2+1.5||Math.abs(b.z-p.z)>=b.length/2+1.5).toBe(true);
  }
 }
});
test('shell and drape stand packages build each approved component in order and preserve legacy shell stock',()=>{
 const shell=expoStandPhases('shell'),drape=expoStandPhases('drape');
 expect(shell.map(p=>p.id)).toEqual(['carpet','posts','rails','walls','fascia','av','furniture']);
 expect(drape.map(p=>p.id)).toEqual(['carpet','bases','posts','walls','av','furniture']);
 expect(drape.find(p=>p.id==='walls')!.parts.map(p=>p.id)).toEqual(['pipe-drape-crossbar','pipe-drape-crossbar','pipe-drape-black','pipe-drape-black']);
 const a=item(1,'set-expo'),b=item(2,'set-expo-drape');
 expect(partsFor(a).slice(0,16).every(p=>p.id==='expo-carpet-tile')).toBe(true);
 expect(installPhase(a,16)).toMatch(/uprights/);expect(bill([a]).counts['expo-shell-beam']).toBe(6);
 expect(bill([b]).counts['expo-carpet-tile']).toBe(16);expect(bill([b]).counts['pipe-drape-base']).toBe(3);
 expect(isExpoStand(a.assetId)&&isExpoStand(b.assetId)).toBe(true);
});
test('numbered exhibition placement protects aisles and reservations; legacy free layouts remain intact',()=>{
 const d=newDraft('expo',42),[bay]=expoBays(42);
 const placed=snapExpoItem(d,item(1,'set-expo',bay.x+.11,bay.z+.3));
 expect(placed.x).toBe(bay.x);expect(expoBayForItem(d,placed)?.id).toBe(bay.id);
 expect(placementIssue(d,placed,Infinity)).toBe('');
 d.items=[placed];
 expect(placementIssue(d,{...placed,key:2,assetId:'set-expo-drape'},Infinity)).toMatch(/already/);
 expect(placementIssue(d,item(3,'set-power',bay.x,bay.z),Infinity)).toMatch(/indoor/);
 expect(placementIssue(d,item(4,'expo-counter',0,30),Infinity)).toMatch(/aisle/);
 const [power]=expoPowerPoints(42);
 expect(placementIssue(d,item(5,'set-indoor-power',power.x,power.z),Infinity)).toBe('');
 const legacy=normalDraft({...newDraft('expo',42),expoPlan:undefined,items:[item(1,'set-expo',0,0)]});
 expect(legacy.expoPlan).toBe(false);expect(legacy.items).toHaveLength(1);expect(legacy.items[0].x).toBe(0);
});
test('per-bay indoor power uses real supply stock, covers multiple booths and blocks any missing capacity',()=>{
 const d=newDraft('expo',42);
 const bays=expoBays(d.seed),point=expoPowerPoints(d.seed)[0];
 const near=bays.filter(b=>Math.hypot(b.x-point.x,b.z-point.z)<=32);
 expect(near.length).toBeGreaterThanOrEqual(3);
 d.items=near.slice(0,3).map((b,i)=>item(i+1,i%2?'set-expo-drape':'set-expo',b.x,b.z));
 expect(expoUnpoweredBays(d)).toHaveLength(3);
 expect(showIssues(d).join(' ')).toMatch(/indoor power/);
 d.items.push(item(100,'set-indoor-power',point.x,point.z));
 expect(expoUnpoweredBays(d)).toEqual([]);expect(showIssues(d)).toEqual([]);
 d.items.push(...bays.filter(b=>!d.items.some(i=>i.x===b.x&&i.z===b.z)).map((b,i)=>item(i+101,'set-expo',b.x,b.z)));
 expect(expoUnpoweredBays(d).length).toBeGreaterThan(0);
 for(const [i,p] of expoPowerPoints(d.seed).slice(1).entries())d.items.push(item(i+200,'set-indoor-power',p.x,p.z));
 expect(expoUnpoweredBays(d)).toEqual([]);
});
test('three stand deliveries and power resume, preserve exact stock and use dedicated Exhibition staffing',()=>{
 const d=newDraft('expo',42),s=d.logistics!;
 const orders=expoBays(d.seed).slice(0,3).map((b,i)=>item(i+1,i===1?'set-expo-drape':'set-expo',b.x,b.z));
 const p=expoPowerPoints(d.seed)[0];orders.push(item(4,'set-indoor-power',p.x,p.z));
 for(const i of orders){expect(placementIssue({...d,items:[...d.items,...plannedItems(s)]},i,Infinity)).toBe('');queueOrder(s,i,d.items);}
 expect(quote(s,orders[0]).dept).toBe('exhibition');setCrew(s,'exhibition',0);
 advanceLogistics(s,20);expect(s.jobs.filter(j=>j.dept==='exhibition').every(j=>j.installed===0)).toBe(true);
 setCrew(s,'exhibition',4);setSpeed(s,0);
 const before=JSON.stringify(s);
 advanceLogistics(s,40);expect(JSON.stringify(s)).toBe(before);
 setSpeed(s,4);advanceLogistics(s,4);
 const resumed=normalDraft(JSON.parse(JSON.stringify(d)));expect(resumed.logistics).toEqual(s);
 advanceLogistics(s,100);advanceLogistics(resumed.logistics!,100);
 expect(resumed.logistics).toEqual(s);expect(s.jobs.every(j=>j.phase==='complete')).toBe(true);
 const cost=reservedWages(s),expected=bill(orders);
 for(const j of [...s.jobs]){d.items.push(j.item);completeOrder(s,j.key);}
 expect(s.wagesPaid).toBe(cost);expect(bill(d.items)).toEqual(expected);
 expect(normalDraft(d).items).toHaveLength(4);
});
test('arena guided and managed indoor power use no outdoor generator and stage roof is absent',()=>{
 const p=seedVenue(42,'arena'),parts=p.tasks.flatMap(t=>t.parts);
 expect(parts.some(p=>p.id==='power-generator-trailer')).toBe(false);
 expect(parts.some(p=>p.id==='power-site-distro')).toBe(true);
 expect(parts.some(p=>p.id==='festival-roof-panel'||p.id==='festival-roof-rafter')).toBe(false);
 expect(partsFor(item(1,'set-indoor-power')).some(p=>p.id.includes('generator'))).toBe(false);
 expect(partsFor(item(1,'set-indoor-power')).map(p=>p.id)).toContain('cable_ramp');
 expect(partsFor(item(1,'set-indoor-power')).map(p=>p.id)).not.toContain('power-cable-cover-closed');
});
