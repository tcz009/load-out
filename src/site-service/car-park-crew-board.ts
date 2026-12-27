import {SECURITY_LEE,SITE_TERRY} from '../living-festival/crew-roster';
import {PhysicalManagerBoard,type PhysicalOwner} from '../living-festival/physical-manager';
import {holds,type Order,type Park} from './car-park';
import {CAR_IDS} from './car-park-slice-plan';
export const CAR_PARK_TASKS={site:'traffic-kit',gate:'gate-cycle'} as const;
export const CAR_PARK_CREW={site:SITE_TERRY,gate:SECURITY_LEE} as const;
export type CarParkCrewSlot=keyof typeof CAR_PARK_CREW;
const asset=(key:string)=>'car-park:'+key;
/** Resource instances within this one fictional event zone. Stable across
 * operations, not global across independent Workshop runs. */
export function createCarParkCrewBoard(owner:PhysicalOwner,park:Park){
 return new PhysicalManagerBoard(owner,[SITE_TERRY,SECURITY_LEE],[
  {id:CAR_PARK_TASKS.site,title:'Traffic kit setup',detail:'Set the five marked traffic items and close the cage.',role:SITE_TERRY.role,personId:SITE_TERRY.id,resources:[asset('cage'),...Object.keys(park.kinds).map(k=>asset('item:'+k))]},
  {id:CAR_PARK_TASKS.gate,title:'Car park cycle',detail:'Check, admit, return and release both actual vehicles, then secure the exit barrier.',role:SECURITY_LEE.role,personId:SECURITY_LEE.id,resources:[asset('gate'),asset('bay-zone'),...CAR_IDS.map(id=>asset('car:'+id))]}
 ]);
}
/** Convert local alias/slot keys to the same named shared claims. Local Park
 * reducer retains its finer shared-slot and vehicle/gate collision rules. */
export function carParkOperationKeys(order:Order,park:Park):string[]{
 const keys=holds(order).map(key=>key.startsWith('crew:')?'crew:'+CAR_PARK_CREW[order.crew as CarParkCrewSlot].id:asset(key.replace(/^\+/,'')));
 if(order.do==='take'){
  const stock=order.from==='cage'?park.cage:park.van;
  for(const id of stock?.slots[order.slot-1]?.slice(-order.count)??[])keys.push(asset('item:'+id));
 }else if(order.do==='place'){
  const id=park.hands[order.crew]?.at(-1);if(id)keys.push(asset('item:'+id));
  keys.push(asset('mark:'+order.at.x+':'+order.at.z));
 }
 return keys;
}
