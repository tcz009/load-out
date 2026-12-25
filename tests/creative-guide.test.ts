import {describe,it,expect} from 'vitest';
import {newDraft,placementIssue,showIssues} from '../src/venues/creative-plan';
import {suggestedBuildItem,clearBuildSpot,buildChecklist,creativeMilestones,suggestedRepeatItem,repeatableKit} from '../src/venues/creative-guide';
describe('park next build step',()=>{
 it('guides a fresh build to showtime without changing the draft itself',()=>{
 const d=newDraft('park',20261222);const ids=[];
 for(let i=0;i<3;i++){const item=suggestedBuildItem(d,i=>!placementIssue(d,i,Infinity));expect(item).toBeDefined();expect(d.items.length).toBe(i);ids.push(item!.assetId);d.items.push(item!);}
 expect(ids).toEqual(['set-lounge','set-pit','set-power']);expect(showIssues(d)).toEqual([]);
 });
 it('respects a rotated stage and does not suggest illegal kit',()=>{
 const d=newDraft('park',20261222);d.items.push({key:1,assetId:'set-lounge',x:0,z:-8,height:0,angle:90,quantity:1});
 const item=suggestedBuildItem(d,i=>!placementIssue(d,i,Infinity));expect(item?.angle).toBe(90);expect(item?.x).toBeGreaterThan(0);expect(suggestedBuildItem(d,()=>false)).toBeUndefined();
 });
 it('moves an out-of-range power kit without changing the number of placements',()=>{
 const d=newDraft('park',20261222);
 d.items=[{key:1,assetId:'set-lounge',x:0,z:-12,height:0,angle:0},{key:2,assetId:'set-pit',x:0,z:-2,height:0,angle:0},{key:3,assetId:'set-power',x:0,z:23,height:0,angle:0}];
 expect(buildChecklist(d).map(x=>x.done)).toEqual([true,true,false]);const move=suggestedBuildItem(d,i=>!placementIssue(d,i,Infinity));expect(move?.key).toBe(3);d.items=d.items.map(i=>i.key===move?.key?move!:i);expect(showIssues(d)).toEqual([]);
 });
 it('finds a nearby legal position and does not invent one if impossible',()=>{const item={key:1,assetId:'set-power',x:0,z:0,height:0,angle:0};const result=clearBuildSpot(item,i=>i.x===2&&i.z===0);expect(result?.x).toBe(2);expect(clearBuildSpot(item,()=>false)).toBeUndefined();});
 it('does not override a contract',()=>{const d=newDraft('park',20261222);d.contractId='community';expect(suggestedBuildItem(d,()=>true)).toBeUndefined();});
});

describe('guest challenge and repeat equipment previews',()=>{
 it('recognizes the actual line-up gate and belt queue',()=>{
  const d=newDraft('park',20261222);
  d.items=[{key:1,assetId:'entry-lineup-gate',x:0,z:0,height:0,angle:0}];
  expect(creativeMilestones(d).find(g=>g.label==='Welcome area')?.done).toBe(true);
  expect(creativeMilestones(d).find(g=>g.label==='Food stall')?.done).toBe(false);
 });
 it('previews a second real fence position without moving or billing the original',()=>{
  const d=newDraft('park',20261222);
  const source={key:1,assetId:'heras_fence',x:0,z:0,height:0,angle:90,quantity:3};
  d.items=[source];
  const before=JSON.stringify(d.items);
  const copy=suggestedRepeatItem(source,2,d.items,i=>!placementIssue(d,i,Infinity));
  expect(copy).toBeDefined();expect(copy).toMatchObject({key:2,assetId:source.assetId,angle:90,quantity:3});
  expect([copy!.x,copy!.z]).not.toEqual([source.x,source.z]);
  expect(placementIssue(d,copy!,Infinity)).toBe('');
  expect(JSON.stringify(d.items)).toBe(before);
  expect(suggestedRepeatItem(source,2,d.items,()=>false)).toBeUndefined();
  expect(repeatableKit(source.assetId)).toBe(true);
 });
});
