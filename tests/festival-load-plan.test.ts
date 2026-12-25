import {test,expect} from 'vitest';
import {FIELD_LAYOUT} from '../src/festival/festival-layout';
import {fieldTemplateIdsThrough,fieldInitialThrough,FIELD_MODEL_COUNT} from '../src/festival/festival-load-plan';

test('staged Field load preserves every completed and next checkpoint asset plus truck and hardware',()=>{
 const steps=Object.values(FIELD_LAYOUT).flat();
 expect(FIELD_MODEL_COUNT).toBe(107);
 const initial=fieldTemplateIdsThrough(fieldInitialThrough(0));
 expect(initial).toHaveLength(5);
 expect(initial).toEqual(expect.arrayContaining(['flooring-heavy-trackway-mat','flooring-pedestrian-sheet','festival-stillage','festival-ledger-2m','stage-hardware-tin']));
 for(let step=0;step<=steps.length;step++){
   const ids=new Set(fieldTemplateIdsThrough(fieldInitialThrough(step)));
   for(const task of steps.slice(0,Math.min(steps.length,step+1)))for(const p of task.parts)expect(ids.has(p.id)).toBe(true);
   for(const id of ['festival-stillage','festival-ledger-2m','stage-hardware-tin'])expect(ids.has(id)).toBe(true);
   expect(ids.size).toBeLessThanOrEqual(FIELD_MODEL_COUNT);
   if(step>0)for(const id of fieldTemplateIdsThrough(fieldInitialThrough(step-1)))expect(ids.has(id)).toBe(true);
 }
 expect(fieldTemplateIdsThrough(45)).toHaveLength(FIELD_MODEL_COUNT);
});
