import {test,expect} from 'vitest';
import {CREATIVE_CONTRACTS,contractGoals,contractPlanIssues,contractStockIssue,nextContractOrder,rateContract} from '../src/venues/creative-contracts';
import {bill,newDraft,normalDraft,placementIssue,showIssues,type CreativeItem} from '../src/venues/creative-plan';
import {newLogistics,queueOrder,advanceLogistics,completeOrder,CREW_DEPARTMENTS,setCrew} from '../src/venues/creative-logistics';
import {normalEventLedger,recordEvent} from '../src/venues/creative-results';
const plan=(idx:number)=>CREATIVE_CONTRACTS[idx].orders.map((p,i):CreativeItem=>({...p,key:i+1,angle:0,height:0}));
test('every starter contract has a distinct legal suggested layout and fits its actual budget with crew wages',()=>{
 for(const [i,c] of CREATIVE_CONTRACTS.entries()){
  const d=newDraft('park',20261222);d.contractId=c.id;
  expect(contractPlanIssues(c,d),c.id).toEqual([]);
  const items=plan(i);expect(showIssues({...d,items}),c.id).toEqual([]);
  const state=newLogistics();for(const dept of CREW_DEPARTMENTS)setCrew(state,dept,c.startingCrew);for(const item of items)queueOrder(state,item);
  let spent=0;for(;spent<600&&state.jobs.length;spent++){advanceLogistics(state,1);for(const j of [...state.jobs])if(j.phase==='complete')completeOrder(state,j.key);}
  expect(state.jobs.length,c.id).toBe(0);expect(bill(items).total+state.wagesPaid,c.id).toBeLessThanOrEqual(c.budget);
  console.log(c.id,{hire:bill(items).total,wages:state.wagesPaid,time:state.time});
  d.logistics=state;d.items=items;const r=rateContract(c,d,bill(items).total+state.wagesPaid);expect(r.metBrief).toBe(true);expect(r.score).toBeGreaterThanOrEqual(75);
 }
});
test('stock accounting counts actual physical parts and suggested plan accounts for queued kit',()=>{
 const c=CREATIVE_CONTRACTS[0],items=plan(0);expect(nextContractOrder(c,[])).toEqual(c.orders[0]);
 expect(nextContractOrder(c,items)).toBeUndefined();expect(contractGoals(c,items).every(g=>g.done)).toBe(true);
 expect(contractStockIssue(c,[...items,{...items[3],key:20,quantity:1}])).toMatch(/24/);
 expect(contractStockIssue(c,[...items,{...items[1],key:21,quantity:1}])).toMatch(/4/);
 const d=newDraft('park',12);d.contractId='community';d.instantMode=true;expect(normalDraft(d).instantMode).toBe(false);expect(normalDraft(d).contractId).toBe('community');expect(normalDraft(newDraft('park',12)).contractId).toBeUndefined();
});
test('contract rating reflects missing requirements, genuine costs/time and does not farm credits',()=>{
 const c=CREATIVE_CONTRACTS[1],d=newDraft('park',42);d.contractId=c.id;d.items=plan(1);d.logistics!.time=60;
 const good=rateContract(c,d,4000);expect(good.metBrief).toBe(true);d.logistics!.time=150;const late=rateContract(c,d,5200);expect(late.score).toBeLessThan(good.score);
 d.items=d.items.filter(i=>i.assetId!=='set-backline');const incomplete=rateContract(c,d,4000);expect(incomplete.metBrief).toBe(false);expect(incomplete.next).toMatch(/backline/i);
 const result={projectId:d.projectId,name:d.name,family:'park' as const,cost:4000,pieces:68,career:true,rating:incomplete};const l=normalEventLedger(null);const first=recordEvent(l,result);expect(first.reward).toBe(0);
 const second=recordEvent(first.ledger,{...result,rating:good});expect(second.reward).toBe(750);expect(recordEvent(second.ledger,{...result,rating:good}).reward).toBe(0);expect(normalEventLedger(second.ledger)).toEqual(second.ledger);
});
test('Weekender requires two independent stage feeds and front-of-stage placements',()=>{
 const c=CREATIVE_CONTRACTS[2],d=newDraft('park',20261222);d.contractId=c.id;d.items=plan(2);
 const good=rateContract(c,d,7000);expect(good.metBrief).toBe(true);
 d.items[5].x=-22;d.items[5].z=-4;d.items[3].x=-13;d.items[3].z=-25;
 expect(rateContract(c,d,7000).metBrief).toBe(false);
 expect(rateContract(c,d,7000).next).toMatch(/Separate stage power routes|Separate pit lines/);
});
test('Band rush crew hiring trades real simulated wages for installation time',()=>{
 const items=plan(1);
 const run=(count:number)=>{const state=newLogistics();for(const dept of CREW_DEPARTMENTS)setCrew(state,dept,count);for(const item of items)queueOrder(state,item);for(let t=0;t<400&&state.jobs.length;t++){advanceLogistics(state,1);for(const j of [...state.jobs])if(j.phase==='complete')completeOrder(state,j.key);}return state;};
 const solo=run(1),crew=run(4);expect(crew.time).toBeLessThan(solo.time);expect(crew.wagesPaid).toBeGreaterThan(solo.wagesPaid);
});

test('next kit searches a clear slot when the suggested quantity was only partly reserved',()=>{
 const c=CREATIVE_CONTRACTS[0],d=newDraft('park',20261222);d.contractId=c.id;
 d.items=[{...c.orders[0],key:1,angle:0,height:0},{...c.orders[1],quantity:2,key:2,angle:0,height:0}];
 const next=nextContractOrder(c,d.items,d)!;expect(next.assetId).toBe('set-pit');expect(next.quantity).toBe(2);
 expect([next.x,next.z]).not.toEqual([c.orders[1].x,c.orders[1].z]);
 expect(placementIssue(d,{...next,key:3,angle:0,height:0},Infinity)).toBe('');
 expect(contractStockIssue(c,[...d.items,{...next,key:3,angle:0,height:0}])).toBe('');
});
