import {expect,test} from 'vitest';
import {createLiving,experienceSummary,restoreLiving,stepLiving,assignLiving,admissionCounts,MAX_TICKS} from '../src/living-festival/simulation';
import {initialGuest,arriveGuest,serviceGuest} from '../src/living-festival/guest-experience';
import {managerResult} from '../src/living-festival/manager';
import {newDraft,type CreativeDraft} from '../src/venues/creative-plan';
const draft=():CreativeDraft=>({...newDraft('park',42,true),projectId:'experience-test',items:[
 {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},
 {key:2,assetId:'set-pit',x:0,z:-2,angle:0,height:0},
 {key:3,assetId:'set-power',x:15,z:0,angle:0,height:0},
 {key:4,assetId:'festival-burger-van',x:10,z:10,angle:90,height:0},
 {key:5,assetId:'seating-folding-chair',x:-12,z:12,angle:0,height:0},
 {key:6,assetId:'welfare-portable-wc',x:-16,z:-3,angle:0,height:0},
 {key:7,assetId:'fair-dodgems',x:15,z:-13,angle:0,height:0},
 {key:8,assetId:'crew-security-cabin',x:-10,z:10,angle:0,height:0},
]});
test('virtual visitors use installed activities, queue and improve mood through actual activity',()=>{
 const d=draft(),initial=JSON.stringify(d),s=createLiving(d,false,false,true)!;
 const noAmenities=createLiving({...d,items:d.items.slice(0,3)},false,false,true)!;
 expect(s.destinations.map(d=>d.kind)).toEqual(expect.arrayContaining(['food','rest','facilities','ride']));
 let seenQueue=false;
 for(let t=0;t<800;t++){
  stepLiving(s);stepLiving(noAmenities);
  expect(new Set(s.people.map(p=>p.cell.x+','+p.cell.z)).size).toBe(s.people.length);
  const serving=s.people.flatMap(p=>p.guestExperience?.activity?.phase==='service'&&p.guestExperience.activity.kind!=='show'?[p.guestExperience.activity.destination]:[]);
  expect(new Set(serving).size).toBe(serving.length);
  seenQueue||=experienceSummary(s).queuing>0;
 }
 const e=experienceSummary(s);
 expect(seenQueue).toBe(true);
 expect(e.visits.show).toBeGreaterThan(0);expect(e.visits.food).toBeGreaterThan(0);expect(e.visits.rest).toBeGreaterThan(0);
 expect(e.visits.facilities).toBeGreaterThan(0);expect(e.visits.ride).toBeGreaterThan(0);
 expect(e.patrolRounds).toBeGreaterThan(0);expect(e.stageChecks).toBeGreaterThan(0);
 expect(e.mood!).toBeGreaterThan(experienceSummary(noAmenities).mood!);
 expect(experienceSummary(noAmenities).visits).toMatchObject({food:0,rest:0,facilities:0,ride:0});
 expect(JSON.stringify(d)).toBe(initial);
 const resumed=restoreLiving(d,{version:1,signature:s.signature,ticks:s.ticks,speed:2,experience:true})!;
 expect(resumed.state.people).toEqual(s.people);expect(experienceSummary(resumed.state)).toEqual(e);
 // Old snapshots replay with the old activity rules instead of silently gaining invented queue/mood history.
 const old=restoreLiving(d,{version:1,signature:s.signature,ticks:10,speed:1})!;
 expect(old.state.experience).toBeUndefined();expect(old.state.people.some(p=>p.guestExperience)).toBe(false);
});
test('an earlier arrived guest uses the actual destination before a later arrival',()=>{
 const a=initialGuest(1),b=initialGuest(2);
 a.activity={kind:'food',destination:'food:1,1',phase:'walking',remaining:0};
 b.activity={kind:'food',destination:'food:1,1',phase:'walking',remaining:0};
 arriveGuest(a,3);arriveGuest(b,4);
 expect(serviceGuest(b,[a,b],4,'b',['a','b']).task).toMatch(/Waiting/);
 for(let i=4;i<20;i++)serviceGuest(a,[a,b],i,'a',['a','b']);
 expect(a.completed.food).toBe(1);expect(a.activity).toBeUndefined();
 expect(serviceGuest(b,[a,b],20,'b',['a','b']).task).toBe('Enjoying a snack');
});
test('enhanced visitors coexist with existing manager jobs and preserve deterministic command replay',()=>{
 const d=draft(),s=createLiving(d,true,false,true)!;let save;
 for(let t=0;t<MAX_TICKS;t++){
  for(const j of s.manager!.jobs.filter(j=>j.status==='open')){
   const p=s.people.find(p=>p.role===j.role)!;if(!s.manager!.jobs.some(other=>other.personId===p.id&&['assigned','on-site'].includes(other.status)))expect(assignLiving(s,j.id,p.id)).toBe('');
  }
  if(t===400)save={version:2,signature:s.signature,ticks:s.ticks,speed:2,experience:true,commands:structuredClone(s.manager!.commands)};
  stepLiving(s);
 }
 expect(managerResult(s.manager!)).toMatchObject({complete:6,missed:0,finished:true});
 const resumed=restoreLiving(d,save)!;
 expect(resumed.state.experience).toBeDefined();
 expect(resumed.state.people.some(p=>p.guestExperience?.completed.food)).toBe(true);
});

test('admission gates still admit and check out every guest in the enhanced empty-amenity scenario',()=>{
 const d=draft();d.items=d.items.slice(0,3).concat([{key:4,assetId:'entry-lineup-gate',x:-14,z:10,angle:0,height:0},{key:5,assetId:'entry-turnstile',x:-9,z:10,angle:0,height:0}]);
 const s=createLiving(d,true,true,true)!;expect(experienceSummary(s).mood).toBeNull();
 for(let i=0;i<8;i++)stepLiving(s);
 expect(assignLiving(s,'gate-open','person-3')).toBe('');
 for(let i=s.ticks;i<MAX_TICKS;i++){stepLiving(s);const active=s.people.filter(p=>!p.departed&&!p.withdrawn);expect(new Set(active.map(p=>p.cell.x+','+p.cell.z)).size).toBe(active.length);}
 expect(admissionCounts(s)).toEqual({total:12,waiting:0,inside:0,exited:12});
 expect(experienceSummary(s).mood).not.toBeNull();
 expect(s.admission!.gates.reduce((n,g)=>n+g.passes,0)).toBe(24);
});
