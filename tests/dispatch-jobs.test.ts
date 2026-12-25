import {expect,test} from 'vitest';
import {DISPATCH_JOBS} from '../src/game/levels/dispatch-jobs';
import {EQUIPMENT,equipmentDef} from '../src/game/equipment';
import {CargoState} from '../src/game/board';
import {vehicleDef} from '../src/game/vehicles';
import {deliveryBatches,deliveredStock,readDelivery,writeDelivery} from '../src/game/dispatch-receiving';
import {getComponent} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../src/festival/festival-kit';
import {createDesign,remainingDeliveryStock,exportDesignJson,importDesignJson} from '../src/truss/studio';
const ids=DISPATCH_JOBS.flatMap(j=>j.manifest.map(e=>e.typeId));
test('all existing dispatch carriers are assigned once; over-width seat stillage, reference pallets and dedicated forklift ramp pallet are separate',()=>{
 expect(DISPATCH_JOBS).toHaveLength(12);expect(new Set(ids).size).toBe(ids.length);
 expect(EQUIPMENT.filter(e=>e.catalogOnly&&!ids.includes(e.id)).map(e=>e.id)).toEqual(['seating-grandstand-seat-stillage','pallet-euro','pallet-steel','cable-ramp-pallet']);
});
test.each(DISPATCH_JOBS)('$title replays through live load rules and has only real received Blueprint stock',job=>{
 const b=new CargoState(vehicleDef(job.vehicleId));for(const [i,p] of job.solution.entries())expect(b.place({uid:'test-'+i,...p}).ok).toBe(true);
 expect(b.metrics().balance).toBeGreaterThanOrEqual(job.balanceMin);expect(b.pieces.length).toBe(job.manifest.reduce((a,m)=>a+m.count,0));
 const batches=deliveryBatches(job),stock=deliveredStock(job,batches.length);const expected:Record<string,number>={};
 for(const m of job.manifest){const d=equipmentDef(m.typeId);for(const c of d.blueprintContents??(d.blueprintKit?[d.blueprintKit]:[])){expect(getComponent(c.componentId)).toBeDefined();expected[c.componentId]=(expected[c.componentId]??0)+c.count*m.count;const id=KIT_COMPONENT_MODELS[c.componentId]??c.componentId;expect(KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS]??FESTIVAL_MODEL_URLS[id],c.componentId).toBeTruthy();}}
 expect(stock).toEqual(expected);expect(deliveredStock(job,0)).toEqual({});
});
test('receipt resumes without duplication and stock survives design export/import',()=>{
 const job=DISPATCH_JOBS[0],data=new Map<string,string>();const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 const checked=deliveryBatches(job).length;writeDelivery({jobId:job.id,checked},storage);expect(readDelivery(storage)).toEqual({jobId:job.id,checked});
 const stock=deliveredStock(job,checked);expect(stock['led-cabinet-500']).toBe(8);
 const design=createDesign({deliveryStock:stock,pieces:[{componentId:'base-plate',anchor:[0,0,0],orientation:0}]});
 const loaded=importDesignJson(exportDesignJson(design));expect(loaded.ok).toBe(true);if(loaded.ok)expect(remainingDeliveryStock(loaded.value)?.['base-plate']).toBe(stock['base-plate']-1);
 const invalid=createDesign({deliveryStock:{'base-plate':1},pieces:[{componentId:'base-plate',anchor:[0,0,0],orientation:0},{componentId:'base-plate',anchor:[2,0,0],orientation:0}]});
 expect(importDesignJson(exportDesignJson(invalid)).ok).toBe(false);
});
