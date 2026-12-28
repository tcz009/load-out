import {expect,test} from 'vitest';
import {newDraft,type CreativeDraft} from '../src/venues/creative-plan';
import {seedVenue} from '../src/venues/venue-plan';
import {assignLiving,cellKey,createLiving,restoreLiving,stepLiving,MAX_TICKS,type LivingState} from '../src/living-festival/simulation';
import {LITTER_MAX,SACK_MAX,binSack,dropLitter,litterCounts,newLitter,sackOf,sweepLitter} from '../src/living-festival/litter';
import {RIDES,besideRide,rideCorners,rideState,rideTimes,type RideKind} from '../src/living-festival/vip-rides';
import {VIP_PEOPLE} from '../src/living-festival/festival-life';
import {FIELD_LIFE_BLOCKS,FIELD_ROAD,createFieldLife,openFieldLife,fieldWalkable} from '../src/festival/field-life-plan';
import {FIELD_BOUNDS,FIELD_SERVICE_GATE_X} from '../src/festival/festival-layout';
const draft=():CreativeDraft=>({...newDraft('park',42,true),projectId:'life-test',items:[
 {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},{key:2,assetId:'festival-burger-van',x:10,z:10,angle:90,height:0},
 {key:3,assetId:'cleaning-litter-bin',x:-3,z:10,angle:0,height:0},{key:4,assetId:'cleaning-skip',x:-10,z:16,angle:0,height:0},
 {key:5,assetId:'seating-folding-chair',x:-12,z:8,angle:0,height:0},
]});
const honest=(s:LivingState)=>{const c=litterCounts(s.litter!);expect(c.ground+c.carried+c.binned).toBe(c.dropped);return c;};
const apart=(s:LivingState)=>{const all=[...s.people,...s.vip?.people??[]].map(p=>cellKey(p.cell));expect(new Set(all).size).toBe(all.length);};
test('a dropped piece is on the ground, in a sack or in a bin, and never two of them',()=>{
 const l=newLitter();for(let i=0;i<SACK_MAX+3;i++)dropLitter(l,'cup',i*.1,0);
 expect(sweepLitter(l,'jo',0,0)).toBe(SACK_MAX);expect(litterCounts(l)).toEqual({dropped:SACK_MAX+3,ground:3,carried:SACK_MAX,binned:0});
 expect(sweepLitter(l,'jo',0,0)).toBe(0);expect(binSack(l,'alex')).toBe(0);expect(binSack(l,'jo')).toBe(SACK_MAX);
 expect(litterCounts(l)).toEqual({dropped:SACK_MAX+3,ground:3,carried:0,binned:SACK_MAX});
 while(dropLitter(l,'can',0,0));expect(l.items.length).toBe(LITTER_MAX);
});
test('a creative park gathers litter, gets cleaned and gives the same evening again after a reload',()=>{
 const d=draft(),s=createLiving(d,false,true,true)!;let most=0;
 for(let t=0;t<MAX_TICKS;t++){stepLiving(s);const c=honest(s);most=Math.max(most,c.carried);apart(s);
  for(const i of s.litter!.items)if(i.state==='carried')expect(s.people.find(p=>p.id===i.by)!.role).toMatch(/^Cleaning/);}
 const c=litterCounts(s.litter!);expect(c.dropped).toBeGreaterThan(20);expect(c.binned).toBeGreaterThan(c.dropped*.6);expect(most).toBeGreaterThan(1);
 const back=restoreLiving(d,{version:1,signature:s.signature,ticks:MAX_TICKS,speed:1,admission:true,experience:true})!.state;
 expect(back.litter).toEqual(s.litter);expect(back.vip!.people).toEqual(s.vip!.people);
});
test('a manager radio call sends the lead for one sack and finishes only when it is binned',()=>{
 const s=createLiving(draft(),true,true,true)!,lead=s.people.find(p=>p.role==='Cleaning lead')!;
 while(s.manager!.jobs.find(j=>j.id==='clean-sweep')!.status!=='open')stepLiving(s);
 expect(sackOf(s.litter!,lead.id)).toHaveLength(0);const before=litterCounts(s.litter!).binned;
 expect(assignLiving(s,'clean-sweep',lead.id)).toBe('');const job=s.manager!.jobs.find(j=>j.id==='clean-sweep')!;let carried=0;
 while(job.status==='assigned'||job.status==='on-site'){stepLiving(s);honest(s);carried=Math.max(carried,sackOf(s.litter!,lead.id).length);}
 expect(job.status).toBe('complete');expect(carried).toBeGreaterThan(0);expect(litterCounts(s.litter!).binned-before).toBeGreaterThanOrEqual(carried);
});
test('both cleaning calls always end with a full sack in the bin, and the park stays tidy',()=>{
 // The last one used to leave the lead penned in by the crowd at the stage for the rest of the show.
 const busy:CreativeDraft['items']=[{key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},{key:2,assetId:'cleaning-litter-bin',x:-3,z:10,angle:0,height:0},{key:3,assetId:'cleaning-wheelie-bin',x:2,z:10,angle:0,height:0},{key:4,assetId:'cleaning-skip',x:-6,z:16,angle:0,height:0},{key:5,assetId:'cleaning-cart',x:-9,z:16,angle:0,height:0}];
 for(const [seed,wait,items] of [[42,0,draft().items],[7,0,draft().items],[1234,60,draft().items],[118785,60,busy]] as const){const s=createLiving({...draft(),seed,items:[...items]},true,true,true)!,lead=s.people.find(p=>p.role==='Cleaning lead')!;
  for(let t=0,at=0;t<MAX_TICKS;t++){for(const j of s.manager!.jobs)if(j.role==='Cleaning lead'&&j.status==='open'&&t>=j.release+wait){assignLiving(s,j.id,lead.id);at=litterCounts(s.litter!).binned;}
   const busy=s.manager!.jobs.find(j=>j.role==='Cleaning lead'&&(j.status==='assigned'||j.status==='on-site'));stepLiving(s);if(busy?.status==='complete')expect(litterCounts(s.litter!).binned).toBeGreaterThan(at);}
  expect(s.manager!.jobs.filter(j=>j.role==='Cleaning lead').map(j=>j.status)).toEqual(['complete','complete']);const c=honest(s);expect(c.ground).toBeLessThan(c.dropped*.6);}
});
test('with a pit barrier up the crowd stands on its own side, where cleaners can reach the litter',()=>{
 // The three guided kits and the cleaning kit the browser test installs. These evenings used to end with two thirds of the litter still down.
 const items=([['set-lounge',0,-12],['set-pit',0,-2],['set-power',15,-8],['cleaning-litter-bin',-3,10],['cleaning-wheelie-bin',2,10],['cleaning-skip',-6,16],['cleaning-cart',-9,16]] as const).map(([assetId,x,z],i)=>({key:i+1,assetId,x,z,angle:0,height:0}));
 for(const [seed,wait] of [[37,2],[44,120],[50,60]]){const s=createLiving({...draft(),seed:seed*7919,items},true,true,true)!;
  expect(s.destinations.find(d=>d.kind==='show')!.cell.z).toBeGreaterThan(-1);
  for(let t=0;t<MAX_TICKS;t++){for(const j of s.manager!.jobs)if(j.role==='Cleaning lead'&&j.status==='open'&&t>=j.release+wait)assignLiving(s,j.id,'person-6');stepLiving(s);
   if(s.manager!.jobs.find(j=>j.id==='clean-final')!.status==='complete')break;}
  expect(s.manager!.jobs.filter(j=>j.role==='Cleaning lead').map(j=>j.status)).toEqual(['complete','complete']);const c=litterCounts(s.litter!);expect(c.ground).toBeLessThan(c.dropped*.5);}
});
test('cars arrive, wait with the door open and leave without a jump',()=>{
 const plans=openFieldLife().vip!.plans;expect(plans.map(p=>p.kind)).toEqual(['saloon','minibus','limo']);
 for(const [i,plan] of plans.entries()){
  const k=rideTimes(plan);if(i)expect(plan.at).toBeGreaterThan(rideTimes(plans[i-1]).gone);
  let last=rideState(plan,plan.at);
  for(let t=plan.at;t<k.gone+1;t+=.05){const s=rideState(plan,t);expect(Math.hypot(s.x-last.x,s.z-last.z)).toBeLessThan(.27);expect(Math.abs(Math.atan2(Math.sin(s.heading-last.heading),Math.cos(s.heading-last.heading)))).toBeLessThan(.09);if(s.moving)expect(s.door).toBe(0);last=s;}
  expect(rideState(plan,k.shut).out).toBe(RIDES[plan.kind].guests);const door=besideRide(rideState(plan,k.firstOut),RIDES[plan.kind].door);
  expect(door.x).toBeLessThan(36.4);expect(Math.abs(door.z)).toBeLessThan(.15);
 }
});
test('the cars keep clear of every fence, stage, cabin and barrier on the finished field',()=>{
 for(const plan of openFieldLife().vip!.plans){const k=rideTimes(plan);
  for(let t=plan.at;t<=k.gone;t+=.1){const s=rideState(plan,t);
   for(const [a,b] of rideCorners(plan.kind,s,.12).map((c,i,all)=>[c,all[(i+1)%4]]))for(let u=0;u<1;u+=.1){const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u,where=plan.kind+' '+x.toFixed(1)+','+z.toFixed(1);
    for(const q of FIELD_LIFE_BLOCKS)expect(x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1,where+' '+q.id).toBe(false);
    if(z<FIELD_BOUNDS.south-1){expect(x,where).toBeLessThan(FIELD_BOUNDS.east-.8);expect(z,where).toBeGreaterThan(FIELD_BOUNDS.north+.8);expect(x,where).toBeGreaterThan(31);}
    else if(z<FIELD_BOUNDS.south+1)expect(Math.abs(x-FIELD_SERVICE_GATE_X),where).toBeLessThan(1.7);
   }}}
 expect(FIELD_ROAD.length).toBeGreaterThan(150);
});
test('on the finished field guests, cleaners and VIPs all keep moving with no overlap and no lost litter',()=>{
 const s=createFieldLife(),start=honest(s);expect(start.dropped).toBeGreaterThan(4);expect(s.people).toHaveLength(16);
 const end=Math.ceil((rideTimes(s.vip!.plans[2]).gone+60)*4);let sweeps=0,last=start.ground,peak=0;
 while(s.ticks<end){stepLiving(s);const c=honest(s);if(c.ground<last)sweeps++;last=c.ground;peak=Math.max(peak,c.ground);apart(s);
  for(const p of [...s.people,...s.vip!.people])expect(fieldWalkable(p.cell.x,p.cell.z)).toBe(true);
  const now=s.ticks*.25;for(const plan of s.vip!.plans){const r=rideState(plan,now);if(!r.moving)continue;
   for(const p of [...s.people,...s.vip!.people]){const dx=p.x-r.x,dz=p.z-r.z,c=Math.cos(r.heading),q=Math.sin(r.heading);expect(Math.abs(c*dx-q*dz)>RIDES[plan.kind].width/2+.25||Math.abs(q*dx+c*dz)>RIDES[plan.kind].length/2+.25).toBe(true);}}}
 expect(sweeps).toBeGreaterThan(10);expect(peak).toBeLessThan(60);
 expect(s.vip!.people).toHaveLength(VIP_PEOPLE);expect(s.vip!.people.every(p=>p.admitted)).toBe(true);
});
test('the creative park drop-off stays outside the field and every VIP gets in',()=>{
 for(const seed of [42,7,20261222]){const d={...draft(),seed,items:draft().items.slice(0,1)},s=createLiving(d,false,true,true)!,spec=seedVenue(seed,'park');expect(s.vip).toBeDefined();
  for(const plan of s.vip!.plans){const k=rideTimes(plan);expect(k.gone).toBeLessThan(MAX_TICKS/4);for(let t=plan.at;t<k.gone;t+=.5)for(const c of rideCorners(plan.kind as RideKind,rideState(plan,t)))expect(Math.abs(c.z)).toBeGreaterThan(spec.length/2+1);}
  for(let t=0;t<MAX_TICKS;t++){stepLiving(s);apart(s);}
  expect(s.vip!.people).toHaveLength(VIP_PEOPLE);expect(s.vip!.people.filter(p=>p.admitted).length).toBe(VIP_PEOPLE);
 }
});
