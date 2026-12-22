import {expect,test} from 'vitest';
import {bill,CREATIVE_BY_ID,itemFootprint,itemPartCount,installPhase,newDraft,normalDraft,partsFor,placementIssue,type CreativeItem} from '../src/venues/creative-plan';
import {advanceLogistics,cancelOrder,completeOrder,jobEta,newLogistics,normalizeLogistics,plannedItems,queueOrder,quote,reservedWages,setCrew,setSpeed} from '../src/venues/creative-logistics';
const item=(key:number,assetId:string,quantity?:number,x=0,z=0,angle=0):CreativeItem=>({key,assetId,quantity,x,z,angle,height:0});
test('repeated stock counts, prices, spacing, rotation and footprints reflect exact order, old saves unchanged',()=>{
 const old=item(1,'set-pit'),a=CREATIVE_BY_ID['set-pit'];
 expect(partsFor(old).map(p=>p.p)).toEqual(a.parts.map(p=>p.p));
 const twelve=item(2,'set-pit',12,5,2,90),parts=partsFor(twelve);
 expect(parts).toHaveLength(12);expect(bill([twelve])).toMatchObject({count:12,total:a.price*3,counts:{'mojo-front-barrier':12}});
 expect(parts[0].p[0]).toBeCloseTo(5);expect(parts[0].p[2]-parts[1].p[2]).toBeCloseTo(4.9);
 expect(itemFootprint(twelve)[0]).toBeCloseTo(58.8);
 const flooring=item(3,'flooring-pedestrian-sheet',12);
 expect(partsFor(flooring)).toHaveLength(12);expect(new Set(partsFor(flooring).map(p=>p.p.join())).size).toBe(12);
 expect(itemPartCount(item(4,'set-seats',50))).toBe(50);
 expect(itemPartCount(item(5,'set-headline',5))).toBe(CREATIVE_BY_ID['set-headline'].parts.length);
 const d=newDraft('field',42);expect(placementIssue(d,item(6,'set-pit',20,100,0),Infinity)).toMatch(/within/);
});
test('stage construction preserves original ordered phases and the full approved transforms',()=>{
 const i=item(1,'set-headline');
 expect(partsFor(i).length).toBe(CREATIVE_BY_ID['set-headline'].parts.length);
 expect(installPhase(i,0)).toMatch(/foundations/i);
 expect(installPhase(i,partsFor(i).length-1)).toMatch(/canopy/i);
 expect(partsFor(i)[0].id).toBe('festival-base-jack');
});
test('pause, speed, staffing and wage reservation',()=>{
 const i=item(1,'set-pit',12),s=newLogistics(),q=quote(s,i);
 queueOrder(s,i);expect(reservedWages(s)).toBe(q.wages);
 setSpeed(s,0);advanceLogistics(s,100);expect(s.jobs[0].phase).toBe('queued');
 setSpeed(s,1);advanceLogistics(s,1);expect(s.jobs[0].progress).toBeCloseTo(1/3);
 const fast=normalizeLogistics(JSON.parse(JSON.stringify(s)));
 setSpeed(fast,4);advanceLogistics(s,4);advanceLogistics(fast,1);
 expect(fast.jobs).toEqual(s.jobs);
 const q2=quote(s,i);setCrew(s,'barriers',8);const q8=quote(s,i);
 expect(q8.seconds).toBeLessThan(q2.seconds);expect(q8.wages).toBeGreaterThan(q2.wages);
});
test('exact stock conservation, independent crews and serial transport',()=>{
 const s=newLogistics();queueOrder(s,item(1,'set-pit',12));queueOrder(s,item(2,'set-seats',100,20,0));queueOrder(s,item(3,'set-pit',10,-20,0));
 let parallel=false;
 for(let t=0;t<500;t++){advanceLogistics(s,.25);const active=s.jobs.filter(j=>j.phase==='installing'&&j.installed<j.total);
 if(active.length>1)parallel=true;
 expect(s.jobs.filter(j=>['en-route','unloading','departing'].includes(j.phase)).length).toBeLessThanOrEqual(1);
 expect(new Set(active.map(j=>j.dept)).size).toBe(active.length);
 for(const j of s.jobs){expect(j.total).toBe(itemPartCount(j.item));expect(j.installed).toBeLessThanOrEqual(j.delivered);expect(j.delivered).toBeLessThanOrEqual(j.total);}
 }
 expect(parallel).toBe(true);
 expect(s.jobs.every(j=>j.phase==='complete')).toBe(true);
 expect(bill(plannedItems(s)).count).toBe(122);
 const wages=reservedWages(s);for(const j of [...s.jobs]){completeOrder(s,j.key);completeOrder(s,j.key);}
 expect(s.jobs).toHaveLength(0);expect(s.wagesPaid).toBe(wages);
});
test('dependencies wait for foundation delivery and zero crew, cancellation cannot orphan dependencies',()=>{
 const s=newLogistics();const floor=item(1,'flooring-pedestrian-sheet',100),stage=item(2,'set-headline');
 queueOrder(s,floor);queueOrder(s,stage);expect(s.jobs[1].dependsOn).toEqual([1]);cancelOrder(s,1);expect(s.jobs).toHaveLength(2);
 setCrew(s,'flooring',0);advanceLogistics(s,100);expect(s.jobs[0].phase).toBe('staged');expect(s.jobs[1].phase).toBe('staged');
 setCrew(s,'flooring',8);advanceLogistics(s,150);expect(s.jobs[0].phase).toBe('complete');expect(s.jobs[1].installed).toBeGreaterThan(0);
 queueOrder(s,item(3,'set-pit'));cancelOrder(s,3);expect(s.jobs.some(j=>j.key===3)).toBe(false);
});
test('resume is deterministic and prevents duplicate jobs and corrupted quantity',()=>{
 const d=newDraft('field',42);const s=d.logistics!;queueOrder(s,item(1,'set-pit',12));queueOrder(s,item(2,'set-seats',10,20,10));advanceLogistics(s,10);
 const restored=normalDraft(JSON.parse(JSON.stringify(d)));
 expect(restored.logistics).toEqual(s);advanceLogistics(s,40);advanceLogistics(restored.logistics!,40);
 expect(restored.logistics).toEqual(s);
 const duplicate=normalDraft({...d,items:[s.jobs[0].item]});
 expect(duplicate.logistics!.jobs.some(j=>j.key===1)).toBe(false);
 expect(normalizeLogistics({jobs:[{item:item(9,'set-pit',1e9),phase:'complete',progress:1,total:999999}]}).jobs[0].total).toBe(20);
});

test('ETA includes queue contention, zero-staff parking and releases after staffing restored',()=>{
 const s=newLogistics();for(let i=0;i<6;i++)queueOrder(s,item(i+1,'set-pit',12,i*20));
 expect(jobEta(s,s.jobs[5])).toBeGreaterThan(quote(s,s.jobs[5].item).seconds);
 setCrew(s,'barriers',0);advanceLogistics(s,80);
 expect(s.jobs.filter(j=>j.phase==='staged').length).toBe(3);
 expect(s.jobs.filter(j=>j.phase==='queued').length).toBe(3);
 expect(jobEta(s,s.jobs[5])).toBe(Infinity);
 setCrew(s,'barriers',4);expect(Number.isFinite(jobEta(s,s.jobs[5]))).toBe(true);
});

test('integer receipts are independent of frame splitting and mixed staffing changes reserve the actual wages',()=>{
 const order=item(1,'set-seats',30);
 const one=newLogistics(),many=newLogistics();
 for(const s of [one,many]){setCrew(s,'seating',1);queueOrder(s,order);}
 const originalQuote=quote(one,order);expect(originalQuote.wages).toBe(12);
 advanceLogistics(one,60);
 for(let i=0;i<6000;i++)advanceLogistics(many,.01);
 for(const s of [one,many]){expect(s.jobs[0].phase).toBe('complete');expect(reservedWages(s)).toBe(12);completeOrder(s,1);expect(s.wagesPaid).toBe(12);}
 const changed=newLogistics();setCrew(changed,'seating',1);queueOrder(changed,order);
 for(let t=0;t<30&&changed.jobs[0].phase!=='installing';t++)advanceLogistics(changed,1);expect(changed.jobs[0].phase).toBe('installing');
 advanceLogistics(changed,.25);expect(changed.jobs[0].progress).toBeGreaterThan(0);
 setCrew(changed,'seating',4);const reserve=reservedWages(changed);
 advanceLogistics(changed,100);completeOrder(changed,1);expect(changed.wagesPaid).toBe(reserve);
});
test('finished dependencies are removed and a reused order key cannot block a separate stage',()=>{
 const s=newLogistics();
 queueOrder(s,item(1,'flooring-pedestrian-sheet',12));queueOrder(s,item(2,'set-headline'));
 expect(s.jobs[1].dependsOn).toEqual([1]);
 advanceLogistics(s,40);
 expect(s.jobs[0].phase).toBe('complete');completeOrder(s,1);
 expect(s.jobs[0].dependsOn).toEqual([]);
 queueOrder(s,item(1,'set-seats',20,30,20));setCrew(s,'seating',0);
 advanceLogistics(s,300);expect(s.jobs.find(j=>j.key===2)?.phase).toBe('complete');
});
test('malformed parking state is normalized without duplicating stock and long truss batches do not overlap',()=>{
 const raw={jobs:Array.from({length:7},(_,i)=>({item:item(i+1,'set-pit',12),phase:'staged',progress:.5,wages:0}))};
 const s=normalizeLogistics(raw);
 expect(s.jobs.filter(j=>j.phase==='staged')).toHaveLength(3);
 expect(s.jobs.filter(j=>j.phase==='queued')).toHaveLength(4);
 expect(s.jobs.every(j=>j.progress===0&&j.installed===0)).toBe(true);
 expect(bill(plannedItems(s)).count).toBe(84);
 const truss=item(1,'box-4',36);
 const parts=partsFor(truss);
 const byRow=parts.filter(p=>p.p[2]===parts[0].p[2]);
 expect(byRow[1].p[0]-byRow[0].p[0]).toBeGreaterThanOrEqual(4);
});
test('mixed flagship stage and production orders conserve every model through a mid-job reload',()=>{
 const state=newLogistics();
 const orders=[item(1,'set-headline',undefined,-12,-10),item(2,'set-production',undefined,-12,-10),item(3,'set-backline',undefined,-12,-10),item(4,'set-lounge',undefined,20,10),item(5,'set-pit',12,0,14)];
 for(const order of orders)queueOrder(state,order);
 expect(state.jobs[1].dependsOn).toEqual([1]);expect(state.jobs[2].dependsOn).toEqual([1]);
 const expected=bill(orders);
 let resumed=false;
 for(let i=0;i<2500;i++){
  advanceLogistics(state,.25);
  const main=state.jobs[0],production=state.jobs[1],backline=state.jobs[2];
  if(main.installed<main.total){expect(production.installed).toBe(0);expect(backline.installed).toBe(0);}
  for(const job of state.jobs){expect(job.installed).toBeLessThanOrEqual(job.delivered);expect(job.delivered).toBeLessThanOrEqual(job.total);}
  if(!resumed&&main.installed>50){const reload=normalizeLogistics(JSON.parse(JSON.stringify(state)));expect(reload).toEqual(state);Object.assign(state,reload);resumed=true;}
  if(state.jobs.every(j=>j.phase==='complete'))break;
 }
 expect(resumed).toBe(true);expect(state.jobs.every(j=>j.phase==='complete')).toBe(true);
 const receipt=reservedWages(state),installed:CreativeItem[]=[];
 for(const job of [...state.jobs]){installed.push(job.item);completeOrder(state,job.key);}
 expect(bill(installed)).toEqual(expected);expect(state.wagesPaid).toBe(receipt);expect(state.jobs).toEqual([]);
});
test('grouped delivery publishes actual count only after the full unload, including resume',()=>{
 const s=newLogistics();queueOrder(s,item(1,'set-pit',4));advanceLogistics(s,4);
 expect(s.jobs[0].phase).toBe('unloading');expect(s.jobs[0].progress).toBeGreaterThan(0);expect(s.jobs[0].delivered).toBe(0);
 const restored=normalizeLogistics(JSON.parse(JSON.stringify(s)));expect(restored.jobs[0].delivered).toBe(0);
 advanceLogistics(restored,7);expect(restored.jobs[0].delivered).toBe(4);
});
