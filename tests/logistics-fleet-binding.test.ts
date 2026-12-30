import {expect,it,describe} from 'vitest';
import {LOGISTICS_JOBS,LOGISTICS_MODELS,foldedCargo,gateCargo,totalHardware} from '../src/barrier/logistics-plan';
import {gateCarrierHalf,gateRackZ,logisticsFleetBinding,logisticsDocks,stagedBayZ} from '../src/barrier/logistics-fleet';
describe('canonical inventory binding for every script-driven logistics scene',()=>{
 const standard=LOGISTICS_JOBS.filter(j=>!j.survey&&j.id!=='pit-stillage');
 it('binds all ten affected jobs to the correct actual approved inventory model IDs',()=>{
  expect(standard.map(j=>j.id).sort()).toEqual(['arena-cable','arena-corner','arena-dolly','arena-mega-exit','arena-mixed-finish','arena-stadium','arena-vario-flex','reception-queue','shield-stillage','surge-stillage']);
  for(const job of standard){const b=logisticsFleetBinding(job);if(job.id==='shield-stillage')continue;expect(b.machineCode).toBe('F25');expect(b.machineAsset).toBe('model.forklift.counterbalance');expect(b.truckCode).toBe(job.truck==='Rigid'?'BX18':'AB44');expect(b.truckAsset).toBe(job.truck==='Rigid'?'model.vehicle.rigid18':'model.vehicle.artic44');expect(b.style).toBe(job.mode==='queue'||job.mode==='arena'&&!gateCargo(job).length?'compact':'staged-artic');}
 });
 it('gives SteelShield its own rigid flatbed, the one with a forklift on the back, and no other job',()=>{
  const own=LOGISTICS_JOBS.filter(j=>j.id!=='pit-stillage'&&logisticsFleetBinding(j).style==='own-forklift');expect(own.map(j=>[j.id,j.truck])).toEqual([['shield-stillage','Rigid']]);
  expect(logisticsFleetBinding(own[0])).toMatchObject({truckCode:'FB26',truckAsset:'model.flatbed.rigid26',machineCode:'F25',machineAsset:'model.forklift.counterbalance'});
 });
 it('keeps existing verified compact and survey deck/docks unchanged and separates the wider gate staging bays',()=>{
  for(const j of LOGISTICS_JOBS.filter(j=>j.id!=='pit-stillage')){const b=logisticsFleetBinding(j),p=logisticsDocks(j);if(b.style==='compact'){expect(b.deck).toBe(.55);expect(p.main).toEqual({x:-7.4,z:1.6});}if(b.style==='survey'){expect(b).toMatchObject({truckCode:'AB44',machineCode:'F25',deck:.55});expect(p).toEqual({main:{x:-7.4,z:.25},gate:{x:-7.4,z:2.2}});expect(foldedCargo(j)).toHaveLength(9);expect(gateCargo(j)).toHaveLength(3);}if(b.style==='staged-artic'){expect(b.truckCode).toBe('AB44');expect(b.deck).toBe(.748);expect(p.main).toEqual({x:-7.4,z:1.6});if(gateCargo(j).length){/* straight across from where each stands, and clear of the other */expect(p.gate.z).toBe(gateRackZ(j));expect(p.gate.z-p.main.z).toBeGreaterThan(gateCarrierHalf(j)+.71+.3);const front=stagedBayZ(j);expect(front).toBeLessThan(p.main.z-.71);expect(front+15*b.scale).toBeGreaterThan(p.gate.z+gateCarrierHalf(j));}}}
 });
 it('keeps all original slot counts, hardware and separate gate dependencies; legacy deployed asset now matches current folded family',()=>{
  expect(LOGISTICS_JOBS.map(j=>[j.id,j.slots.length,totalHardware(j)])).toEqual([['pit-stillage',4,4],['surge-stillage',8,8],['shield-stillage',6,6],['arena-dolly',9,9],['arena-corner',10,11],['arena-stadium',11,13],['reception-queue',6,0],['arena-cable',10,11],['arena-mega-exit',10,11],['arena-mixed-finish',10,11],['arena-vario-flex',9,9],['festival-drawing-pit',12,15]]);
  expect(LOGISTICS_MODELS.mojo).toBe('pit-straight-1m');expect(LOGISTICS_MODELS['shield-high']).toBe('steelshield-panel-high');expect(LOGISTICS_MODELS['shield-vehicle']).toBe('steelshield-vehicle-gate');
 });
});
