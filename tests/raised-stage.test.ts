import {describe,it,expect} from 'vitest';
import {RAISED_STAGE_BATCHES,RAISED_STAGE_STOCK,RAISED_STAGE_SAVE,newRaisedStage,readRaisedStage,raisedStageStep} from '../src/truss/raised-stage-plan';
import {KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../src/festival/festival-kit';
describe('Raised stage game checkpoints',()=>{
 it('has distinct native stock, foundations and braces before silver-edge platform, and motors before show',()=>{
  expect(RAISED_STAGE_BATCHES.map(b=>b.id)).toEqual(['foundations','frame','deck','truss','rig','dress','handover']);
  const ids=RAISED_STAGE_BATCHES.flatMap(b=>b.stock.map(p=>p.id));
  expect(ids).toContain('festival-diagonal');expect(ids).toContain('festival-deck-2x2');expect(ids).toContain('rig-chain-motor-heavy');expect(ids).toContain('festival-roof-scrim');
  for(const id of ids)expect(KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS]||FESTIVAL_MODEL_URLS[id as keyof typeof FESTIVAL_MODEL_URLS],id).toContain('.glb');
  expect(ids.length).toBe(RAISED_STAGE_STOCK);expect(RAISED_STAGE_STOCK).toBeGreaterThan(50);
 });
 it('rejects wrong stock, saves each checkpoint, completes once and rejects malformed saves',()=>{
  let state=newRaisedStage();const bad=raisedStageStep(state,'deck');expect(bad.state.step).toBe(0);expect(bad.state.mistakes).toBe(1);state=bad.state;
  for(const batch of RAISED_STAGE_BATCHES){const res=raisedStageStep(state,batch.id);expect(res.issue).toBe('');state=res.state;expect(readRaisedStage({getItem:k=>k===RAISED_STAGE_SAVE?JSON.stringify(state):null})).toEqual(state);}
  expect(state.completed).toBe(true);expect(raisedStageStep(state,'handover').state).toEqual(state);
  expect(readRaisedStage({getItem:()=>JSON.stringify({step:999,mistakes:0,completed:true})})).toEqual(newRaisedStage());
 });
});
