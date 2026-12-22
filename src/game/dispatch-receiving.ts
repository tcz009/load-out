/** Receiving stock is derived exclusively from the completed truck manifest. */
import type {LevelDef} from './types';
import {equipmentDef} from './equipment';
import {getComponent} from '../truss/components';
import {dispatchJob} from './levels/dispatch-jobs';
export const DELIVERY_KEY='loadout.dispatch.receipt.v1';
export type DeliveryBatch={carrierId:string;unit:number;componentId:string|null;count:number};
export type DeliveryReceipt={jobId:string;checked:number};
export function deliveryBatches(level:LevelDef):DeliveryBatch[]{
 return level.manifest.flatMap(({typeId,count})=>Array.from({length:count},(_,unit)=>{
  const e=equipmentDef(typeId),contents=e.blueprintContents??(e.blueprintKit?[e.blueprintKit]:[]);
  return contents.length?contents.map(x=>({carrierId:typeId,unit,componentId:x.componentId,count:x.count})):[{carrierId:typeId,unit,componentId:null,count:0}];
 }).flat());
}
export function deliveredStock(level:LevelDef,checked:number):Record<string,number>{
 const stock:Record<string,number>={};
 for(const batch of deliveryBatches(level).slice(0,checked))if(batch.componentId&&getComponent(batch.componentId))stock[batch.componentId]=(stock[batch.componentId]??0)+batch.count;
 return stock;
}
export function readDelivery(storage:Pick<Storage,'getItem'>=localStorage):DeliveryReceipt|null{
 try{const data=JSON.parse(storage.getItem(DELIVERY_KEY)??'null') as DeliveryReceipt|null;if(!data)return null;const level=dispatchJob(data.jobId);return level&&Number.isInteger(data.checked)&&data.checked>=0&&data.checked<=deliveryBatches(level).length?data:null;}catch{return null;}
}
export function writeDelivery(receipt:DeliveryReceipt,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(DELIVERY_KEY,JSON.stringify(receipt));}catch{/* private browsing remains playable */}}
