import {expect,test} from 'vitest';
import {seedVenue,type VenueFamily} from '../src/venues/venue-plan';
const families:VenueFamily[]=['stadium','park','field','arena','expo'];
test.each(families)('%s generator is seeded, varied and bounded with exact drive batches',family=>{
 const signatures=new Set<string>();
 for(let s=0;s<32;s++){
  const p=seedVenue(s,family);expect(seedVenue(s,family)).toEqual(p);
  signatures.add(JSON.stringify([p.width,p.length,p.stageYaw,p.standRows,p.sideScreens,p.dual,p.tasks.map(t=>t.id)]));
  expect(p.tasks.length).toBeGreaterThan(25);expect(p.tasks[0].id).toBe('briefing');expect(p.tasks.at(-1)?.id).toBe('show');
  expect(new Set(p.tasks.map(t=>t.id)).size).toBe(p.tasks.length);
  for(const task of p.tasks){
   if(task.drive){expect(task.parts.length).toBe(task.drive.count);expect(Math.hypot(task.drive.start[0]-task.drive.target[0],task.drive.start[2]-task.drive.target[2])).toBeGreaterThan(2);}
   for(const item of task.parts)expect(item.p.every(Number.isFinite)).toBe(true);
  }
  if(family!=='expo'){expect(p.tasks.filter(t=>t.phase==='Barriers')).toHaveLength(4);const c=Math.cos(p.stageYaw),sn=Math.sin(p.stageYaw);
   for(const a of p.audience)expect((a[0]-p.stageCenter[0])*sn+(a[2]-p.stageCenter[2])*c).toBeGreaterThan(p.pitZ);
   expect(p.tasks.flatMap(t=>t.parts.filter(x=>x.id==='flooring-pedestrian-sheet')).length).toBe(p.pitchSheets);
   expect(p.flooringPallets).toBe(Math.ceil(p.pitchSheets/8));expect(p.tasks.filter(t=>t.drive)).toHaveLength(3);}
  else {expect(p.tasks.some(t=>t.phase==='Stands')).toBe(true);expect(p.tasks.some(t=>t.phase==='Exhibitor AV')).toBe(true);expect(p.tasks.some(t=>t.phase==='Furniture')).toBe(true);expect(p.tasks.some(t=>t.phase==='Stage')).toBe(false);}
 }
 expect(signatures.size).toBeGreaterThan(12);
});
