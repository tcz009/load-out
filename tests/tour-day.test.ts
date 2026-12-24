import {describe,test,expect} from 'vitest';
import {ACTS,HEADLINER,MINOR_ACTS,RIG_ITEMS,activeAct,activeFault,repairStatus,applyTourMove,availableMoves,canAdvance,caseContents,counts,createTour,crewBatch,manifestCases,normaliseTour,packingPlan,rigManifest,validateTourCatalogue} from '../src/touring/tour-day';

describe('full festival day',()=>{
 test('real carrier/part stock, distinct physical case instances, no duplicate parts in manifest',()=>{
  expect(validateTourCatalogue()).toEqual([]);
  expect(new Set(manifestCases().map(c=>c.id)).size).toBe(manifestCases().length);
  expect(Object.values(rigManifest()).reduce((a,b)=>a+b,0)).toBeGreaterThan(100);
  expect(ACTS.length).toBe(4);
  for(const act of ACTS)expect(packingPlan(act.id).length).toBe(manifestCases().filter(c=>c.owner===act.id).length);
 });
 test('complete actual day with protected headliner, exact van ownership and final touring continuity',()=>{
  let s=createTour();const advance=()=>{const r=applyTourMove(s,{kind:'advance'});expect(r.ok,r.message).toBe(true);s=r.state;};
  const batch=()=>{const r=crewBatch(s);expect(r.ok,r.message).toBe(true);s=r.state;};
  expect(applyTourMove(s,{kind:'advance'}).ok).toBe(false);
  batch();expect(s.rig.every(n=>n===1)).toBe(true);advance();batch();
  expect(counts(s,HEADLINER.id).protected).toBe(counts(s,HEADLINER.id).total);advance();
  for(const a of MINOR_ACTS){expect(activeAct(s).id).toBe(a.id);advance();
   const other=s.cases.find(c=>c.owner!==a.id)!;expect(applyTourMove(s,{kind:'case',id:other.id}).ok).toBe(false);
   batch();expect(counts(s,a.id).stage).toBe(counts(s,a.id).total);advance();advance();
   expect(s.phase).toBe('minor-live');const fault=activeFault(s);
   if(fault){
    expect(canAdvance(s)).toBe(false);expect(crewBatch(s).ok).toBe(false);expect(applyTourMove(s,{kind:'repair',id:fault.correct}).ok).toBe(false);
    s=applyTourMove(s,{kind:'diagnose'}).state;expect(repairStatus(s)).toBe('diagnosed');
    const incorrect=fault.options.find(o=>o.id!==fault.correct)!;expect(applyTourMove(s,{kind:'repair',id:incorrect.id}).ok).toBe(false);
    s=applyTourMove(s,{kind:'repair',id:fault.correct}).state;expect(repairStatus(s)).toBe('restored');
   }advance();batch();
   expect(counts(s,a.id).returned).toBe(counts(s,a.id).total);advance();advance();
   expect(counts(s,HEADLINER.id).protected).toBe(counts(s,HEADLINER.id).total);
   expect(normaliseTour(JSON.parse(JSON.stringify(s)))).toEqual(s);
  }
  expect(s.phase).toBe('headliner-ready');advance();expect(counts(s,HEADLINER.id).stage).toBe(counts(s,HEADLINER.id).total);advance();batch();advance();batch();advance();
  expect(s.phase).toBe('tour-dispatch');expect(s.rig.every(n=>n===2)).toBe(true);
  expect(s.cases.every(c=>c.place==='returned')).toBe(true);advance();
  expect(s.tourSent).toBe(true);expect(s.sentArtists).toHaveLength(3);expect(s.completedActs).toHaveLength(4);
  expect(normaliseTour(s)).toEqual(s);advance();expect(s.venue).toBe(1);expect(s.cases.map(c=>c.id)).toEqual(manifestCases().map(c=>c.id));
 });
 test('duplicate case action is rejected and malformed resume cannot inject stock',()=>{
  let s=createTour();s=crewBatch(s).state;s=applyTourMove(s,{kind:'advance'}).state;
  const m=availableMoves(s)[0];const blocked=packingPlan(HEADLINER.id)[0];expect(blocked.caseId).not.toBe(m.id);
  expect(applyTourMove(s,{kind:'case',id:blocked.caseId}).ok).toBe(false);
  s=applyTourMove(s,m).state;
  expect(applyTourMove(s,m).ok).toBe(false);expect(normaliseTour({...s,cases:[...s.cases,s.cases[0]]})).toEqual(createTour());
  expect(caseContents(s.cases[0].typeId).length).toBeGreaterThan(0);expect(canAdvance(s)).toBe(false);
 });
});

test('normaliseTour roundtrips every reachable manual phase and rejects impossible states',()=>{
 let s=createTour();let steps=0;
 while(s.phase!=='complete'&&steps++<300){
  const fault=activeFault(s),status=repairStatus(s);const move=availableMoves(s)[0]??(fault&&status==='reported'?{kind:'diagnose' as const}:fault&&status==='diagnosed'?{kind:'repair' as const,id:fault.correct}:{kind:'advance' as const});const r=applyTourMove(s,move);expect(r.ok).toBe(true);s=r.state;
  expect(normaliseTour(JSON.parse(JSON.stringify(s))),s.phase+' step '+steps).toEqual(s);
 }
 expect(s.phase).toBe('complete');
 const initial=createTour();
 expect(normaliseTour({...initial,phase:'headliner-live'})).toEqual(initial);
 expect(normaliseTour({...initial,rig:[0,1,0,0]})).toEqual(initial);
 expect(normaliseTour({...s,completedActs:[]})).toEqual(initial);
 expect(normaliseTour({...s,sentArtists:[]})).toEqual(initial);
 expect(normaliseTour({...initial,cases:[null,...initial.cases.slice(1)]})).toEqual(initial);
});

test('handover is persisted; correct van owner and ordering enforced through both transfers',()=>{
 let s=createTour();
 const go=()=>{s=applyTourMove(s,{kind:'advance'}).state;};
 s=crewBatch(s).state;go();s=crewBatch(s).state;go();go();
 expect(s.phase).toBe('minor-load');
 const move=availableMoves(s)[0];
 s=applyTourMove(s,move).state;
 expect(s.cases.find(c=>c.id===move.id)?.place).toBe('transfer');
 expect(normaliseTour(JSON.parse(JSON.stringify(s)))).toEqual(s);
 expect(canAdvance(s)).toBe(false);
 expect(availableMoves(s)[0]).toEqual(move);
 s=applyTourMove(s,move).state;expect(s.cases.find(c=>c.id===move.id)?.place).toBe('stage');
 expect(s.cases.filter(c=>c.place==='transfer')).toHaveLength(0);
 expect(normaliseTour({...s,repairs:{feed:'restored'}})).toEqual(createTour());
});
