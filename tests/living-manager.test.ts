import {expect,test} from 'vitest';
import {createLiving,restoreLiving,stepLiving,assignLiving,MAX_TICKS} from '../src/living-festival/simulation';
import {PLAYED_CALL,managerResult} from '../src/living-festival/manager';
import {newDraft,type CreativeDraft} from '../src/venues/creative-plan';
const draft=():CreativeDraft=>({...newDraft('park',42,true),projectId:'manager-test',items:[
 {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},
 {key:2,assetId:'set-pit',x:0,z:-2,angle:0,height:0},
 {key:3,assetId:'set-power',x:15,z:0,angle:0,height:0},
 {key:4,assetId:'festival-burger-van',x:10,z:10,angle:0,height:0},
 {key:5,assetId:'crew-security-cabin',x:-10,z:10,angle:0,height:0},
 {key:6,assetId:'medical-tent',x:-16,z:-8,angle:0,height:0},
]});
test('all six game calls require actual matching crew movement and arrival',()=>{
 const d=draft(),s=createLiving(d,true)!,m=s.manager!;
 expect(s.people.filter(p=>p.kind==='crew')).toHaveLength(6);
 expect(s.people.filter(p=>p.kind==='guest')).toHaveLength(12);
 expect(m.jobs.find(j=>j.id==='welfare')?.destination).toBe('welfare');
 expect(assignLiving(s,'stage','person-3')).toMatch(/Wrong department/);
 expect(assignLiving(s,'sound','person-4')).toMatch(/no longer open/);
 const initial=JSON.stringify(d);let snapshot;
 for(let t=0;t<MAX_TICKS;t++){
  for(const j of m.jobs.filter(j=>j.status==='open')){const p=s.people.find(p=>p.role===j.role)!;const played=j.id===PLAYED_CALL;expect(assignLiving(s,j.id,p.id,played)).toBe('');expect(j.status).toBe(played?'complete':'assigned');expect(assignLiving(s,j.id,p.id)).not.toBe('');}
  if(t===100)snapshot={version:2,signature:s.signature,ticks:s.ticks,speed:2,commands:structuredClone(m.commands)};
  stepLiving(s);
  expect(new Set(s.people.map(p=>p.cell.x+','+p.cell.z)).size).toBe(s.people.length);
 }
 expect(managerResult(m)).toMatchObject({complete:6,missed:0,score:100,finished:true});expect(m.jobs.every(j=>Number.isInteger(j.completedAt))).toBe(true);expect(JSON.stringify(d)).toBe(initial);
 const saved=restoreLiving(d,snapshot)!;for(let t=saved.state.ticks;t<MAX_TICKS;t++){for(const j of saved.state.manager!.jobs.filter(j=>j.status==='open'))assignLiving(saved.state,j.id,saved.state.people.find(p=>p.role===j.role)!.id,j.id===PLAYED_CALL);stepLiving(saved.state);}
 expect(saved.state.manager).toEqual(m);expect(saved.state.people).toEqual(s.people);
});
test('the medic call is done the moment you have played it, and a festival saved before that still opens as it was',()=>{
 const d=draft(),s=createLiving(d,true)!,to=(n:number)=>{while(s.ticks<n)stepLiving(s);},call=()=>s.manager!.jobs.find(j=>j.id===PLAYED_CALL)!;
 expect(assignLiving(s,PLAYED_CALL,'person-5',true)).not.toBe('');expect(s.manager!.commands).toEqual([]);
 to(100);expect(assignLiving(s,PLAYED_CALL,'person-3',true)).toMatch(/Wrong department/);expect(assignLiving(s,PLAYED_CALL,'person-5',true)).toBe('');
 expect(call()).toMatchObject({status:'complete',completedAt:100});expect(s.manager!.commands).toEqual([{tick:100,jobId:PLAYED_CALL,personId:'person-5',played:true}]);expect(assignLiving(s,PLAYED_CALL,'person-5',true)).not.toBe('');
 to(160);const mine=restoreLiving(d,{version:2,signature:s.signature,ticks:160,speed:1,commands:structuredClone(s.manager!.commands)})!;expect(mine.state.manager).toEqual(s.manager);expect(mine.state.people).toEqual(s.people);
 const old=restoreLiving(d,{version:2,signature:s.signature,ticks:101,speed:1,commands:[{tick:100,jobId:PLAYED_CALL,personId:'person-5'}]})!,was=old.state.manager!.jobs.find(j=>j.id===PLAYED_CALL)!;expect(was.status).toBe('assigned');
 for(let i=0;i<400;i++)stepLiving(old.state);expect(was.status).toBe('complete');
});
test('ignored calls expire and score is derived; malformed commands rejected',()=>{
 const d=draft(),s=createLiving(d,true)!;
 for(let i=0;i<MAX_TICKS;i++)stepLiving(s);
 expect(managerResult(s.manager!)).toMatchObject({complete:0,missed:6,score:0,finished:true});
 const raw={version:2,signature:s.signature,ticks:60,speed:1,commands:[{tick:0,jobId:'stage',personId:'person-3'}]};
 expect(restoreLiving(d,raw)).toBeUndefined();
 expect(restoreLiving(d,{...raw,commands:[{tick:0,jobId:'sound',personId:'person-4'}]})).toBeUndefined();
 expect(restoreLiving(d,{...raw,commands:[{tick:61,jobId:'stage',personId:'person-1'}]})).toBeUndefined();
 expect(createLiving({...d,items:d.items.slice(0,-1)},true)?.manager?.jobs.find(j=>j.id==='welfare')?.destination).toBe('patrol');
});
