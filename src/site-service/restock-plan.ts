import {POP_CARGO,type CargoProfile,type StillagePose} from '../plant/forklift-motion';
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

/** One row beside the bar, outside the actual trailer, far end first. Every
 * pallet goes straight in from the bay, so nothing is ever turned round or
 * pushed past one that is already standing there. */
export const RESTOCK_STORAGE=[[-6,8],[-4.75,8],[-3.5,8],[-2.25,8]] as const;
export const RESTOCK_BAR={x:-9.5,z:9,hx:2.75,hz:1.45,yaw:0} as const;
/** The cold store, far enough back for a pallet truck and whoever is on it to stand in front. */
export const RESTOCK_COLD={x:8.6,z:8,hx:3.094,hz:1.226} as const;

// ---- the lorry, the tail lift and the pallets on it, in the yard's own metres ----
export const TRUCK_Z=-10,DECK_Y=1.179,FLOOR_Y=1.212,LOW_LIFT=.139;
/** Which pallets come, nearest the doors first. There is room for a pallet truck
 * between the first ones and the doors: anybody unloading works from that end. */
export const SLOTS=['Slot_Pallet_09','Slot_Pallet_10','Slot_Pallet_07','Slot_Pallet_08'] as const;
/** The tail lift is drawn half as deep again as the model came, two metres, so
 * that a pallet and the pallet truck under it both stand on the plate. */
export const PLATE={inner:-1.5,edge:.47,lip:.25,hx:1.17,deeper:1.5} as const;
/** The end of a pallet, not its side, faces whoever takes it off the lift: that
 * is how it comes out of the lorry, and nobody turns it round on the plate. */
export const END_ON:CargoProfile={...POP_CARGO,hx:POP_CARGO.hz,hz:POP_CARGO.hx,footX:POP_CARGO.footZ,footZ:POP_CARGO.footX,tineAt:.2,channelWalls:[[0,.09],[-.4,.09],[.4,.09]]};
/** Middle of the pallet when it is ready for the forklift: at the very edge of the plate. */
export const PICK_Z=PLATE.edge-.045-POP_CARGO.hx;
/** The model's long side lies across its own front, so a pallet end-on is a quarter turn from the way the forks face. */
export const palletYaw=(s:Pick<StillagePose,'yaw'>)=>s.yaw+Math.PI/2;
/** Behind this line the machine is out of the way of whoever is unloading. */
export const STOP_LINE=2.95;
export const START_Z=5.8;
