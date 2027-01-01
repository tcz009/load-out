import {DELIVERY_COLIN,FORKLIFT_MICK,BAR_ROSA} from '../living-festival/crew-roster';
import {PhysicalManagerBoard,type PhysicalOwner,type PhysicalTaskSpec} from '../living-festival/physical-manager';
import {holds,tally,type Stockroom,type Order} from './restock';
import {GOODS} from './restock-data';
import {RESTOCK_STORAGE} from './restock-plan';
import type {StillagePose} from '../plant/forklift-motion';

export const RESTOCK_CREW={cold:DELIVERY_COLIN,fork:FORKLIFT_MICK,bar:BAR_ROSA} as const;
export type RestockCrewSlot=keyof typeof RESTOCK_CREW;
export const RESTOCK_SUPPLIER_TASK='supplier';
export const restockForkTask=(id:string)=>'fork:'+id;
export const restockBarTask=(id:string)=>'bar:'+id;
export const restockAsset=(id:string)=>'restock:'+id;
const palletKey=(id:string)=>restockAsset('pallet:'+id);
const bayKey=(index:number)=>restockAsset('bay:bar-'+(index+1));
export const restockPalletId=(index:number)=>'pop-'+(index+1);
export const restockMoveOrder=(index:number):Extract<Order,{do:'move'}>=>({do:'move',pallet:restockPalletId(index),to:{in:'bay',bay:'bar-'+(index+1)},crew:'fork-driver',vehicle:'F25'});

/** Supplier owns its vehicle and lift, not stock after it hands that exact
 * pallet to the player-controlled F25. Individual fork and bar packages keep
 * ownership through physical clearance and storage, respectively. */
export function createRestockCrewBoard(owner:PhysicalOwner,room:Stockroom,goal:number){
 const specs:PhysicalTaskSpec[]=[{id:RESTOCK_SUPPLIER_TASK,title:'Cold delivery',detail:'Receive the actual rigid, stage its wrapped stock, shut the lift and doors and depart.',role:DELIVERY_COLIN.role,personId:DELIVERY_COLIN.id,resources:[restockAsset('truck'),restockAsset('doors:truck'),restockAsset('tail-lift')]}];
 for(let i=0;i<goal;i++){
  const id=restockPalletId(i);if(!room.pallets[id])throw new Error('Restock package has no actual pallet: '+id);
  specs.push({id:restockForkTask(id),title:'Manual F25 transfer '+(i+1),detail:'Player drives the actual F25, checks in this pallet, then reverses fully clear.',role:FORKLIFT_MICK.role,personId:FORKLIFT_MICK.id,resources:[palletKey(id),restockAsset('vehicle:F25'),restockAsset('goods-in'),bayKey(i)]},
   {id:restockBarTask(id),title:'Bar stock '+(i+1),detail:'Take the same checked pallet to its visible stock position.',role:BAR_ROSA.role,personId:BAR_ROSA.id,resources:[palletKey(id),restockAsset('goods-in'),bayKey(i),restockAsset('pallet-jack')]});
 }
 return new PhysicalManagerBoard(owner,[DELIVERY_COLIN,FORKLIFT_MICK,BAR_ROSA],specs);
}
/** Translate the stock reducer's local aliases into named workers and the
 * same exact physical resource instances. Preserve reducer ownership rules. */
export function restockOperationKeys(room:Stockroom,order:Order){
 const aliases:Record<string,string>={'cold-driver':DELIVERY_COLIN.id,'fork-driver':FORKLIFT_MICK.id,'bar-crew':BAR_ROSA.id};
 const keys=holds(room,order).map(k=>{if(k.startsWith('crew:')){const actor=aliases[k.slice(5)];if(!actor)throw new Error('Unknown Restock crew alias '+k);return 'crew:'+actor;}return restockAsset(k);});
 if(order.do==='move'&&order.to.in==='bay')keys.push(restockAsset('bay:'+order.to.bay),restockAsset('goods-in'));
 return keys;
}
/** The lorry has a pallet truck of its own, so the next pallet can come out while the bar's is in use. */
export function restockStageKeys(index:number){return [palletKey(restockPalletId(index)),restockAsset('lorry-jack'),restockAsset('tail-lift')];}
export function restockBarKeys(index:number){return [palletKey(restockPalletId(index)),bayKey(index),restockAsset('goods-in'),restockAsset('pallet-jack')];}
export function restockPalletChecked(room:Stockroom,index:number){
 const p=room.pallets[restockPalletId(index)];return !!p&&p.goods==='pop'&&p.wrapped&&p.count===GOODS.pop.max&&p.at.in==='bay'&&p.at.bay==='bar-'+(index+1)&&!Object.values(room.jobs).some(j=>'pallet' in j.order&&j.order.pallet===p.id);
}
/** This is the existing game contact clearance threshold, not an operating
 * rule for real forklifts. A checked ledger alone cannot free the F25. */
export function restockForkClear(room:Stockroom,index:number,inserted:number,distance:number,speed:number,carrying:boolean){
 // `inserted` is measured straight ahead, so a machine that has turned side on or away still reads as in it. Past this far no part of the
 // forks can reach the pallet, whichever way the machine points: tips 2.69 m out, a pallet's corner .78 m.
 return !carrying&&(inserted<-.2&&distance>3.45||distance>3.75)&&Math.abs(speed)<.0001&&restockPalletChecked(room,index);
}
/** On its spot and square to the row, whichever end was taken hold of. */
export function restockStoredPose(index:number,pose:Pick<StillagePose,'x'|'y'|'z'|'yaw'>){
 const target=RESTOCK_STORAGE[index];return !!target&&Math.hypot(pose.x-target[0],pose.z-target[1])<.025&&Math.abs(pose.y)<.025&&Math.abs(Math.sin(2*pose.yaw))<.04;
}
export function restockHandoverReady(room:Stockroom,stageIndex:number,goal:number,carrying:boolean){
 return room.stores.truck.away&&room.stores.truck.doors==='driving'&&stageIndex===goal&&!carrying&&!Object.keys(room.jobs).length&&tally(room).pop===goal*GOODS.pop.max&&Array.from({length:goal},(_,i)=>restockPalletChecked(room,i)).every(Boolean);
}
