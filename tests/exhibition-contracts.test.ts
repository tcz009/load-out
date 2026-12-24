import {test,expect} from 'vitest';
import {EXHIBITION_CONTRACTS,contractLayoutIssue,contractStockIssue,contractPlanIssues,contractGoals,nextContractOrder,exhibitionContractUnlocked,rateContract} from '../src/venues/creative-contracts';
import {newDraft,normalDraft,bill,partsFor,placementIssue,expoUnpoweredBays,showIssues,type CreativeItem} from '../src/venues/creative-plan';
import {expoBays,expoPowerPoints} from '../src/venues/venue-plan';
import {CREW_DEPARTMENTS,setCrew,queueOrder,advanceLogistics,completeOrder,jobEta,deliveryCost} from '../src/venues/creative-logistics';
import {startShow,advanceShow} from '../src/venues/creative-show';
import {recordShow,normalEventLedger,saveEventLedger,credits} from '../src/venues/creative-results';
const jobs=(n:number)=>{const c=EXHIBITION_CONTRACTS[n],d=newDraft('expo',c.expo!.seed),items=c.orders.map((o,i):CreativeItem=>({...o,key:i+1,angle:0,height:0}));d.contractId=c.id;return {c,d,items};};
import {readTraining} from '../src/venues/creative-career';
const work=(n:number,staff:number,express=false)=>{
 const {c,d,items}=jobs(n),s=d.logistics!;
 for(const dept of CREW_DEPARTMENTS)setCrew(s,dept,staff);
 for(const i of items)queueOrder(s,i,[],express&&i.assetId==='set-indoor-power'?'rush':'standard');
 for(let p=0;p<140&&s.jobs.length;p++){
  advanceLogistics(s,Math.min(...s.jobs.map(j=>jobEta(s,j))));
  for(const j of [...s.jobs])if(j.phase==='complete'){d.items.push(j.item);completeOrder(s,j.key);}
 }
 expect(s.jobs).toHaveLength(0);
 const cost=bill(d.items).total+s.wagesPaid+deliveryCost(s);
 return {d,c,rating:rateContract(c,d,cost),cost};
};
test('all three numbered exhibition contracts specify distinct valid layouts with finite real stock and working show plans',()=>{
 for(let i=0;i<3;i++){const {c,d,items}=jobs(i);
  expect(contractPlanIssues(c,d),c.id).toEqual([]);expect(showIssues({...d,items}),c.id).toEqual([]);
  expect(contractGoals(c,items).every(g=>g.done)).toBe(true);
  expect(bill(items).counts).toEqual(c.stock);expect(bill(items).total).toBeLessThan(c.budget);
 }
 const island=jobs(1).items[0],ids=partsFor(island).map(p=>p.id);
 expect(ids).toContain('screen-tv-55');expect(ids).not.toContain('expo-shell-panel');expect(ids).not.toContain('pipe-drape-black');
});
test('unbooked bays, incorrect tenant packs, over-orders and blocked aisle reject; power allocation matters',()=>{
 const {c,d,items}=jobs(2),bays=expoBays(d.seed),points=expoPowerPoints(d.seed);
 expect(contractLayoutIssue(c,d,{...items[0],x:bays[2].x,z:bays[2].z})).toContain('unbooked');
 expect(contractLayoutIssue(c,d,{...items[0],assetId:'set-expo-drape'})).toContain('booked for');
 expect(contractStockIssue(c,[...items,{...items[0],key:50}])).toContain('stock limit');
 expect(placementIssue(d,{...items[0],assetId:'expo-counter',x:0,z:0},Infinity)).toContain('aisle');
 const wrong=items.map(i=>i===items[5]?{...i,x:points[0].x,z:points[0].z}:i===items[6]?{...i,x:points[1].x,z:points[1].z}:i);
 expect(expoUnpoweredBays({...d,items:wrong}).length).toBeGreaterThan(0);
 expect(contractGoals(c,wrong).find(g=>g.id==='venue-power-coverage')!.done).toBe(false);
 // Expected orders are bay-specific rather than accepting enough generic stock anywhere.
 expect(nextContractOrder(c,[{...items[0],x:bays[3].x,z:bays[3].z}],d)).toMatchObject({assetId:'set-expo',x:bays[0].x,z:bays[0].z});
});
test('grade two and three require an actual staffing or rush decision to meet their stricter deadline',()=>{
 expect(work(0,2).rating.metBrief).toBe(true);
 for(const n of [1,2]){
  const c=EXHIBITION_CONTRACTS[n];
  const slow=work(n,c.startingCrew),staffed=work(n,c.crewCap);
  expect(slow.rating.seconds).toBeGreaterThan(c.deadline);expect(slow.rating.metBrief).toBe(false);
  expect(staffed.rating.seconds).toBeLessThanOrEqual(c.deadline);expect(staffed.rating.metBrief).toBe(true);
  expect(staffed.cost).toBeGreaterThan(slow.cost);expect(staffed.cost).toBeLessThanOrEqual(c.budget);
 }
});
test('scenario identity, numbered hall, and progress survive save/resume; complete strike unlocks next shift, not GO',()=>{
 let ledger=normalEventLedger(null);
 expect(exhibitionContractUnlocked('expo-small',[])).toBe(true);
 expect(exhibitionContractUnlocked('expo-island',[])).toBe(false);
 for(const [n,staff] of [2,3,4].entries()){
  const {c,d,rating,cost}=work(n,staff);
  expect(normalDraft({...d,expoPlan:false})).toMatchObject({expoPlan:true,contractId:c.id});
  let s=startShow(d,cost,false,rating)!;
  expect(recordShow(ledger,d,s).ledger).toBe(ledger);
  for(const a of ['open','hold','changeover','close'] as const)s=advanceShow(s,a,d.logistics!.crew).state;
  while(s.phase==='strike')s=advanceShow(s,'return-kit',d.logistics!.crew).state;
  expect(s.receipt!.metBrief).toBe(true);ledger=normalEventLedger(recordShow(ledger,d,s).ledger);
  expect(ledger.exhibitionProgress).toEqual(EXHIBITION_CONTRACTS.slice(0,n+1).map(c=>c.id));
  if(n<2)expect(exhibitionContractUnlocked(EXHIBITION_CONTRACTS[n+1].id,ledger.exhibitionProgress!)).toBe(true);
 }
 expect(normalEventLedger({version:1,results:[],rewarded:[],exhibitionProgress:['expo-tenants']}).exhibitionProgress).toEqual([]);
});

test('qualification follows successful full Exhibition strike; practice earns no credits, career settles exactly once',()=>{
 const map=new Map<string,string>(),store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
 let ledger=normalEventLedger(null);
 store.setItem('loadout.event-builder.training.v1','["Barriers"]');
 for(const paid of [false,true]){
  const {d,rating,cost}=work(0,2);d.practice=!paid;
  let s=startShow(d,cost,paid,rating)!;
  expect(recordShow(ledger,d,s).ledger).toBe(ledger);
  for(const a of ['open','hold','changeover','close'] as const)s=advanceShow(s,a,d.logistics!.crew).state;
  expect(recordShow(ledger,d,s).ledger).toBe(ledger);
  if(!paid)expect(readTraining(store)).toEqual(['Barriers']);
  while(s.phase==='strike')s=advanceShow(s,'return-kit',d.logistics!.crew).state;
  const result=recordShow(ledger,d,s);ledger=result.ledger;saveEventLedger(ledger,store);
  expect(result.receipt!.metBrief).toBe(true);
  expect(readTraining(store)).toEqual(['Barriers','Exhibition']);
  if(!paid){expect(result.reward).toBe(0);expect(credits(ledger)).toBe(0);expect(ledger.settlements).toBeUndefined();}
  else{expect(result.reward).toBeGreaterThan(0);expect(credits(ledger)).toBe(result.reward);const again=recordShow(ledger,d,s);expect(again.ledger).toBe(ledger);expect(again.reward).toBe(0);expect(again.alreadySettled).toBe(true);}
 }
});
