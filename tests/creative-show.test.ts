import {expect,test} from 'vitest';
import {bill,newDraft,normalDraft,type CreativeDraft} from '../src/venues/creative-plan';
import {CREW_DEPARTMENTS,newLogistics,queueOrder} from '../src/venues/creative-logistics';
import {advanceShow,normalizeShow,showItemRemaining,showStep,startShow,type ShowAction,type ShowState} from '../src/venues/creative-show';
import {completedShowFamilies,credits,normalEventLedger,recordEvent,recordShow} from '../src/venues/creative-results';
import {CORE_DEPARTMENTS,careerVenueAllowed,creativeCareer} from '../src/venues/creative-career';

const showDraft=(practice=false):CreativeDraft=>({
 ...newDraft('park',42,practice),projectId:'event-operations-test',items:[
  {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},
  {key:2,assetId:'set-pit',x:0,z:-2,angle:0,height:0},
  {key:3,assetId:'set-power',x:15,z:0,angle:0,height:0},
  {key:4,assetId:'set-production',x:0,z:-12,angle:0,height:0},
 ],
});
const start=(d:CreativeDraft)=>startShow(d,bill(d.items).total+100,true)!;
const act=(s:ShowState,a:ShowAction)=>advanceShow(s,a,newLogistics().crew).state;
const finish=(s:ShowState)=>{while(s.phase==='strike'){const next=act(s,'return-kit');if(next===s)throw new Error('No available strike');s=next;}return s;};
const plan=(d:CreativeDraft,fault:ShowAction='hold',handover:ShowAction='changeover')=>finish(['open',fault,handover,'close'].reduce((s,a)=>act(s,a as ShowAction),start(d)));

test('show cues enforce lifecycle order, tracked hire stock returns and a real itemized final cost',()=>{
 const d=showDraft();let s=start(d);
 expect(showStep(s).title).toMatch(/opening/);
 expect(act(s,'return-kit')).toBe(s);
 s=act(s,'open');expect(showStep(s).title).toMatch(/Screen signal dropped/);
 s=act(s,'hold');expect(s).toMatchObject({operatingCost:25,score:100,phase:'changeover'});
 s=act(s,'changeover');expect(s).toMatchObject({operatingCost:40,phase:'live'});
 s=act(s,'close');expect(s.phase).toBe('strike');
 expect(s.receipt).toBeUndefined();expect(showItemRemaining(s,4)).toBeGreaterThan(0);
 s=act(s,'return-kit');expect(showItemRemaining(s,4)).toBe(0);expect(showItemRemaining(s,1)).toBeGreaterThan(0);expect(showItemRemaining(s,1000)).toBeUndefined();
 s=finish(s);expect(s.phase).toBe('complete');expect(s.returnedPieces).toBe(bill(d.items).count);
 for(const {key} of d.items)expect(showItemRemaining(s,key)).toBe(0);
 expect(s.receipt).toMatchObject({cost:s.committedCost+s.operatingCost,score:100,career:true,metBrief:true});
 expect(s.receipt!.net).toBe(s.receipt!.gross-s.receipt!.cost);
 expect(act(s,'call-cover')).toBe(s);
});
test('fault/turnaround choices affect income, and missing crew must be replaced before returns',()=>{
 const d=showDraft(),left=plan(d),rushed=plan(d,'ignore','rush'),backup=plan(d,'fallback','changeover');
 expect(rushed.receipt).toMatchObject({score:56,metBrief:false});expect(backup.receipt!.net).toBeLessThan(left.receipt!.net);
 const strike=['open','hold','changeover','close'].reduce((s,a)=>act(s,a as ShowAction),start(d));
 const crew=Object.fromEntries(CREW_DEPARTMENTS.map(k=>[k,0])) as ReturnType<typeof newLogistics>['crew'];
 expect(advanceShow(strike,'return-kit',crew)).toMatchObject({state:strike,message:expect.stringContaining('no crew')});
 const covered=advanceShow(strike,'call-cover',crew).state,staffed=act(strike,'return-kit');
 expect(covered.operatingCost).toBe(staffed.operatingCost+35);
 expect(covered.returnedPieces).toBe(staffed.returnedPieces);
});
test('save and reopen mid-fault and mid-strike, without respawning kit or trusting a forged counter',()=>{
 const d=showDraft(),s=act(act(start(d),'open'),'fallback');
 const save=(show:ShowState)=>JSON.parse(JSON.stringify({...d,show,running:true}));
 expect(normalDraft(save(s)).show).toEqual(s);
 const partial=act(act(act(s,'changeover'),'close'),'return-kit');
 const reopened=normalDraft(save(partial));
 expect(reopened.running).toBe(true);expect(reopened.show).toEqual(partial);
 expect(showItemRemaining(reopened.show!,4)).toBe(0);
 expect(finish(reopened.show!)).toEqual(finish(partial));
 const corrupt=save(partial);corrupt.show.receipt={net:99999};corrupt.show.score=999;corrupt.show.returnedPieces=0;
 expect(normalizeShow(corrupt.show,d)).toEqual(partial);
 corrupt.show.log[0].action='close';expect(normalDraft(corrupt)).toMatchObject({running:false});
 expect(normalDraft({...d,running:true}).show).toBeUndefined(); // legacy live, not double-booked
 const moved=save(partial);moved.items[0].z=-11.5;
 expect(normalDraft(moved)).toMatchObject({running:false});
});
test('settlement pays net credits only once, never at GO or on a practice show',()=>{
 const d=showDraft(),state=plan(d),l=normalEventLedger(null);
 expect(recordShow(l,d,start(d)).ledger).toBe(l);
 const first=recordShow(l,d,state,5);
 expect(first.reward).toBeGreaterThan(0);expect(first.reward).toBe(state.receipt!.net);
 expect(credits(first.ledger)).toBe(first.reward);expect(first.ledger.rewarded).toHaveLength(0);
 const reopened=normalEventLedger(JSON.parse(JSON.stringify(first.ledger)));
 expect(reopened).toEqual(first.ledger);
 const again=recordShow(reopened,d,state,8);expect(again).toMatchObject({reward:0,alreadySettled:true});expect(again.ledger).toBe(reopened);
 const practice=showDraft(true);const done=recordShow(l,practice,plan(practice));expect(done).toMatchObject({reward:0,receipt:{career:false,net:0,gross:0}});expect(credits(done.ledger)).toBe(0);
 const bad=recordShow(l,d,plan(d,'ignore','rush'));expect(bad.reward).toBe(0);expect(completedShowFamilies(bad.ledger)).toHaveLength(0);
});
test('old paid project cannot claim twice and larger career venues unlock with completed strike receipts',()=>{
 const d=showDraft();
 const legacy=recordEvent(normalEventLedger(null),{projectId:d.projectId,name:d.name,family:d.family,cost:3100,pieces:9,career:true},5);
 expect(recordShow(legacy.ledger,d,plan(d))).toMatchObject({reward:0,alreadySettled:true});
 const first=recordShow(normalEventLedger(null),d,plan(d));
 const unlocked=()=>{const l=first.ledger;return creativeCareer(3,CORE_DEPARTMENTS,credits(l),completedShowFamilies(l));};
 expect(careerVenueAllowed(unlocked(),'arena')).toBe(true);expect(careerVenueAllowed(unlocked(),'expo')).toBe(true);expect(careerVenueAllowed(unlocked(),'stadium')).toBe(false);
 const field={...d,projectId:'event-second-field',family:'field' as const};
 const second=recordShow(first.ledger,field,plan(field));
 expect(careerVenueAllowed(creativeCareer(3,CORE_DEPARTMENTS,credits(second.ledger),completedShowFamilies(second.ledger)),'stadium')).toBe(true);
});
test('pending work, incorrect contract information or missing power prevents starting operations',()=>{
 const d=showDraft();
 const job={key:99,assetId:'heras_fence',x:20,z:12,angle:0,height:0};
 d.logistics=queueOrder(d.logistics!,job,d.items);
 expect(d.logistics.jobs).toHaveLength(1);
 expect(start(d)).toBeNull();
 expect(start({...showDraft(),contractId:'community'})).toBeNull();
 const incomplete=showDraft();incomplete.items=incomplete.items.filter(i=>i.key!==3);expect(start(incomplete)).toBeNull();
});


test('completed contract records final operational score and brief status, not the opening build rating',()=>{
 const d={...showDraft(),contractId:'community' as const};
 const rating={contractId:'community' as const,score:100,metBrief:true,seconds:10,cost:bill(d.items).total+100,reasons:['4/4 client kit goals met'],next:'Client brief met.'};
 const initial=startShow(d,rating.cost,true,rating)!;
 const failed=finish(['open','ignore','rush','close'].reduce((s,a)=>act(s,a as ShowAction),initial));
 expect(failed.receipt).toMatchObject({score:56,metBrief:false});
 const stored=recordShow(normalEventLedger(null),d,failed);
 expect(stored.ledger.results[0].rating).toMatchObject({score:56,metBrief:false});
 expect(normalEventLedger(stored.ledger)).toEqual(stored.ledger);
 expect(stored.reward).toBe(0);
 expect(initial.rating).toEqual(rating); // ongoing project retains its original build rating for replay
});

test('large practice layouts can start and resume within the displayed practice budget',()=>{
 const d=showDraft(true),s=startShow(d,500000,false);
 expect(s).not.toBeNull();expect(normalizeShow(s,d)).toEqual(s);
 expect(startShow(d,1000001,false)).toBeNull();
});

test('festival host badge is earned on completed practice show without currency and survives reload or replay',()=>{
 const d=showDraft(true);
 d.items.push(
  {key:5,assetId:'festival-burger-van',x:10,z:10,angle:0,height:0},
  {key:6,assetId:'entry-lineup-gate',x:10,z:20,angle:0,height:0},
  {key:7,assetId:'medical-tent',x:-16,z:-8,angle:0,height:0},
 );
 const s=startShow(d,bill(d.items).total,false)!;
 expect(recordShow(normalEventLedger(null),d,s).ledger.results).toEqual([]);
 const complete=finish(['open','hold','changeover','close'].reduce((state,a)=>act(state,a as ShowAction),s));
 const achieved=recordShow(normalEventLedger(null),d,complete,10);
 expect(achieved.ledger.results[0].festivalHost).toBe(true);
 expect(achieved.reward).toBe(0);expect(credits(achieved.ledger)).toBe(0);
 const saved=normalEventLedger(JSON.parse(JSON.stringify(achieved.ledger)));
 expect(saved.results[0].festivalHost).toBe(true);
 const next=recordEvent(saved,{...saved.results[0],festivalHost:undefined},15,false);
 expect(next.ledger.results[0].festivalHost).toBe(true);
 expect(normalEventLedger({...saved,results:[{...saved.results[0],festivalHost:'yes'}]}).results[0].festivalHost).toBeUndefined();
});
