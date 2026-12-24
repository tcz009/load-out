import {test,expect} from 'vitest';
import {bill,newDraft,normalDraft,type CreativeItem} from '../src/venues/creative-plan';
import {advanceLogistics,cancelOrder,completeOrder,deliveryCost,jobEta,newLogistics,normalizeLogistics,queueOrder,quote,reservedRushFees,rushDeliveryFee,rushQueuedOrder} from '../src/venues/creative-logistics';
import {contractShortages,contractExtras,CREATIVE_CONTRACTS} from '../src/venues/creative-contracts';
import {advanceShow,startShow,showStep} from '../src/venues/creative-show';

const item=(key:number,assetId:string,quantity?:number,x=0,z=0):CreativeItem=>({key,assetId,quantity,x,z,angle:0,height:0});
test('upfront quote isolates a rush premium and faster transit without changing stock or labour',()=>{
 const i=item(1,'set-pit',4),s=newLogistics();
 const standard=quote(s,i),rush=quote(s,i,'rush');
 expect(standard.delivery).toBe(0);expect(rush.delivery).toBe(rushDeliveryFee(i));
 expect(rush.total).toBe(standard.total+rush.delivery);expect(rush.hire).toBe(standard.hire);
 expect(rush.wages).toBe(standard.wages);expect(rush.pieces).toBe(standard.pieces);
 expect(rush.seconds).toBeLessThan(standard.seconds);
});
test('rush queued deliveries get real scheduler priority, while the current truck is never interrupted',()=>{
 const s=newLogistics();
 queueOrder(s,item(1,'set-seats',10,-20,0));
 queueOrder(s,item(2,'set-pit',4,0,-4));queueOrder(s,item(3,'set-pit',4,20,-4));
 advanceLogistics(s,.5);
 const before=jobEta(s,s.jobs[2]),current=s.jobs[0].progress;
 expect(rushQueuedOrder(s,1)).toBe(false);expect(rushQueuedOrder(s,3)).toBe(true);expect(rushQueuedOrder(s,3)).toBe(false);
 expect(s.jobs[0].progress).toBe(current);expect(jobEta(s,s.jobs[2])).toBeLessThan(before);
 for(let t=0;t<100&&s.jobs[2].phase==='queued';t++)advanceLogistics(s,.5);
 expect(s.jobs[2].phase).toBe('en-route');expect(s.jobs[1].phase).toBe('queued');
});
test('rush dependencies cannot jump their uninstalled foundation and deadlock all the delivery bays',()=>{
 const s=newLogistics();
 queueOrder(s,item(1,'flooring-pedestrian-sheet',30));
 queueOrder(s,item(2,'set-headline'),[],'rush');
 queueOrder(s,item(3,'set-production'),[],'rush');
 queueOrder(s,item(4,'set-backline'),[],'rush');
 expect(s.jobs[1].dependsOn).toContain(1);
 advanceLogistics(s,.2);expect(s.jobs[0].phase).toBe('en-route');
 expect(s.jobs.slice(1).every(j=>j.phase==='queued')).toBe(true);
 advanceLogistics(s,300);advanceLogistics(s,300);
 expect(s.jobs.every(j=>j.phase==='complete')).toBe(true);
});
test('rush fee reserves once, cancels only while queued, survives save and settles once after delivery',()=>{
 const d=newDraft('field',42),s=d.logistics!,i=item(1,'set-pit',4);
 queueOrder(s,i,[],'rush');const fee=rushDeliveryFee(i);
 expect(deliveryCost(s)).toBe(fee);expect(s.rushFeesPaid).toBe(0);
 cancelOrder(s,1);expect(deliveryCost(s)).toBe(0);
 queueOrder(s,i,[],'rush');advanceLogistics(s,.5);cancelOrder(s,1);expect(reservedRushFees(s)).toBe(fee);
 const restored=normalDraft(JSON.parse(JSON.stringify(d))).logistics!;
 expect(restored).toEqual(s);advanceLogistics(restored,80);expect(restored.jobs[0].phase).toBe('complete');
 completeOrder(restored,1);completeOrder(restored,1);
 expect(restored.rushFeesPaid).toBe(fee);expect(reservedRushFees(restored)).toBe(0);expect(deliveryCost(restored)).toBe(fee);
 expect(normalizeLogistics(JSON.parse(JSON.stringify(restored)))).toEqual(restored);
 expect(normalizeLogistics({jobs:[{item:i,phase:'queued',service:'bogus'}]})).toMatchObject({rushFeesPaid:0,jobs:[{service:'standard'}]});
});
test('checklist distinguishes under-ordering versus booked equipment, and repeated fixed stage packages cost twice',()=>{
 const c=CREATIVE_CONTRACTS[0],s=newLogistics(),built=[item(1,'set-lounge')],booked=[item(2,'set-pit',2)];
 const shortages=contractShortages(c,built,booked,s),pit=shortages.find(x=>x.id==='set-pit')!;
 expect(pit).toMatchObject({required:4,ready:0,pending:2,missing:2});
 expect(pit.hire).toBe(quote(s,item(3,'set-pit',2)).hire);
 expect(pit.rush).toBe(quote(s,item(3,'set-pit',2),'rush').delivery);
 expect(contractExtras(c,[...built,...booked,item(4,'set-pit',3),item(5,'flooring-pedestrian-sheet',6)]).map(e=>[e.id,e.quantity])).toEqual([['set-pit',1],['flooring-pedestrian-sheet',6]]);
 const weekend=contractShortages(CREATIVE_CONTRACTS[2],[],[],s).find(x=>x.id==='set-lounge')!;
 expect(weekend.missing).toBe(2);expect(weekend.hire).toBe(quote(s,item(4,'set-lounge')).hire*2);
});
test('rush fees are not reimbursed by extra show revenue and remain in the settlement after reload',()=>{
 const c=CREATIVE_CONTRACTS[0],d=newDraft('park',42,false);
 d.items=c.orders.map((o,i)=>({...o,key:i+1,angle:0,height:0}));
 const hire=bill(d.items).total;
 function finish(fee:number){d.logistics!.rushFeesPaid=fee;let show=startShow(d,hire+fee,true)!;
  for(const action of ['open','hold','changeover','close'] as const)show=advanceShow(show,action,d.logistics!.crew).state;
  while(show.phase==='strike')show=advanceShow(show,'return-kit',d.logistics!.crew).state;
  expect(showStep(show).title).toBe('Job closed');
  const saved=normalDraft({...d,running:true,show});expect(saved.show).toEqual(show);
  return show.receipt!;
 }
 const standard=finish(0),rush=finish(75);
 expect(rush.gross).toBe(standard.gross);expect(rush.cost).toBe(standard.cost+75);expect(rush.net).toBe(standard.net-75);
});
