import {POP_CARGO,wrapAngle,type StillagePose} from '../plant/forklift-motion';
export const GOODS_IN_Z=8;
export const GOODS_IN_HALF=1.15;
/** All four corners of this actual pallet must be inside the marked bay at
 * floor level. A tilted or partly outside pallet is not handed over. */
export function insideGoodsIn(s:StillagePose){
 if(s.y>.025||Math.abs(s.pitch??0)>.005)return false;
 const c=Math.abs(Math.cos(s.yaw)),n=Math.abs(Math.sin(s.yaw));
 const hx=c*POP_CARGO.hx+n*POP_CARGO.hz,hz=n*POP_CARGO.hx+c*POP_CARGO.hz;
 return Math.abs(s.x)+hx<=GOODS_IN_HALF-.05&&Math.abs(s.z-GOODS_IN_Z)+hz<=GOODS_IN_HALF-.05;
}

/** Storage is nearest the bar but outside the actual trailer. Fill the far
 * bays first; for a second row, establish its lane before crossing sideways. */
export const RESTOCK_STORAGE=[[-5.5,8],[-5.5,9.6],[-4,8],[-4,9.6]] as const;
export const RESTOCK_BAR={x:-9.5,z:9,hx:2.75,hz:1.45,yaw:0} as const;
export function barStoragePose(i:number,from:StillagePose,u:number):StillagePose{
 const [dx,dz]=RESTOCK_STORAGE[i],q=Math.max(0,Math.min(1,u)),row=Math.min(1,2*q);
 return {x:from.x+(dx-from.x)*q,y:0,z:from.z+(dz-from.z)*row,yaw:from.yaw+wrapAngle(-Math.PI/2-from.yaw)*q};
}
