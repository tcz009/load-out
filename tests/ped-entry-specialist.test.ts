import {describe,it,expect} from 'vitest';
import {BARRIER_MISSIONS,barrierCareerStatus} from '../src/barrier/barrier-career';
import {pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {PED_ENTRY_DRAWING,PED_ENTRY_ID,PED_ENTRY_KEY,ENTRY_DEMO_GUESTS,ENTRY_ROUTE,ENTRY_QUEUE_MARK,pedEntryGateSolids,pedEntryUnlocked,pedEntryDone,recordPedEntryComplete,initialPedEntry,pedEntryStep,pedEntryNext,pedEntryReturn,type PedEntryAction} from '../src/barrier/ped-entry-plan';
describe('optional Ped entry specialist',()=>{
 it('preserves the 31 core career missions and existing 30 lead-in unlocks',()=>{
  expect(BARRIER_MISSIONS).toHaveLength(31);expect(BARRIER_MISSIONS.some(m=>m.id===PED_ENTRY_ID)).toBe(false);expect(pedEntryUnlocked(['ped','ped-2'])).toBe(false);expect(pedEntryUnlocked(['ped-3'])).toBe(true);
  const ids=BARRIER_MISSIONS.filter(m=>m.kind!=='capstone');const status=barrierCareerStatus(ids.filter(m=>m.kind==='compact').map(m=>m.id),ids.filter(m=>m.kind==='logistics').map(m=>m.id),ids.filter(m=>m.kind==='artic').map(m=>m.id),true,false);expect(status.prerequisites).toBe(30);expect(status.unlocked).toBe(true);
 });
 it('requires every marked part, both steward gate demos and reverse return; writes a separate completion key',()=>{
  let s=initialPedEntry();const play=(a:PedEntryAction)=>{const r=pedEntryStep(s,a);expect(r.error).toBeUndefined();s=r.state;};
  const map=new Map<string,string>(),storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
  expect(recordPedEntryComplete(s,storage)).toBe(false);play({type:'delivery'});
  for(const piece of PED_ENTRY_DRAWING){expect(pedEntryNext(s)).toBe(piece);play({type:'pick'});expect(pedEntryStep(s,{type:'fit',id:piece.id}).error).toBeTruthy();play({type:'turn'});expect(pedEntryStep(s,{type:'fit',id:'access'}).error).toBeTruthy();play({type:'fit',id:piece.id});}
  expect(s.phase).toBe('inspect');expect(pedEntryStep(s,{type:'inspect',clear:false}).error).toBeTruthy();play({type:'inspect',clear:true});
  for(const lane of [0,1] as const){expect(pedEntryStep(s,{type:'admit',lane}).error).toBeTruthy();play({type:'open',lane});expect(pedEntryStep(s,{type:'close',lane}).error).toBeTruthy();for(let i=0;i<ENTRY_DEMO_GUESTS;i++)play({type:'admit',lane});play({type:'close',lane});}
  expect(s.phase).toBe('ready-strike');play({type:'begin-strike'});
  for(const piece of [...PED_ENTRY_DRAWING].reverse()){expect(pedEntryReturn(s)).toBe(piece);play({type:'return',id:piece.id});}
  expect(s.phase).toBe('complete');expect(s.installed).toEqual([]);expect(recordPedEntryComplete(s,storage)).toBe(true);expect(pedEntryDone(storage)).toBe(true);expect([...map.keys()]).toEqual([PED_ENTRY_KEY]);
 });
 it('actual line-up gate leaves obstruct closed route but open a physically clear game actor path',()=>{
  for(const lane of [0,1] as const){const gate=PED_ENTRY_DRAWING.find(p=>p.kind==='gate'&&p.lane===lane)!;const route=ENTRY_ROUTE(lane),a=route[1],b=route[2];expect(pedestrianSegmentClear(a,b,pedEntryGateSolids(gate,0))).toBe(false);expect(pedestrianSegmentClear(a,b,pedEntryGateSolids(gate,Math.PI/2*.995))).toBe(true);}
 });
 it('has nine Ped sections, two individual gates and spaced virtual waiting positions',()=>{
  expect(PED_ENTRY_DRAWING.filter(p=>p.kind==='ped')).toHaveLength(9);expect(PED_ENTRY_DRAWING.filter(p=>p.kind==='gate')).toHaveLength(2);
  const marks=([0,1] as const).flatMap(l=>[0,1,2].map(i=>ENTRY_QUEUE_MARK(l,i)));
  for(let i=0;i<marks.length;i++)for(let j=i+1;j<marks.length;j++)expect(Math.hypot(marks[i].x-marks[j].x,marks[i].z-marks[j].z)).toBeGreaterThan(.54);
 });
});
