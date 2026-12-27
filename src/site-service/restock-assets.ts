import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Approved asset-team native art. The fitted truck is the approved BX26
 * assembly (one object, not a duplicate chassis + fitting). */
const url=(id:string)=>PUBLIC_BASE_URL+'assets/site-service-kit/'+id+'.glb';
export const RESTOCK_MODEL_URLS={truck:url('fleet-fridge-truck'),pop:url('stock-pallet-pop'),container:url('site-fridge-container'),case:url('stock-drinks-case'),empties:url('pallet-empty-stack')} as const;
