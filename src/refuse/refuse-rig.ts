import type {Object3D} from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Moving parts of the rubbish round kit (scripts/bake-refuse-kit.py). The numbers match the script,
 * which also checks that a hooked bin and the packer blade touch nothing on the way round.
 * Game kit only: sizes and movements are for play, not a guide to real machines. */
export const REFUSE_MODEL_URLS={lorry:`${PUBLIC_BASE_URL}assets/cleaning-kit/models/dustbin-lorry.glb`,bin:`${PUBLIC_BASE_URL}assets/cleaning-kit/models/big-wheeled-bin.glb`,bags:`${PUBLIC_BASE_URL}assets/cleaning-kit/models/refuse-bags.glb`} as const;
export const LIFT={/** where a bin stands to be hooked, from the lorry's own middle */stand:{x:0,z:-5.044},/** comb travel: touches the lip, then holds the bin clear */touch:.09,raise:.19,tip:2.21} as const;
export const LID_OPEN=1.85;
export const PACK={from:{y:2.10,z:-3.10},dir:{y:-.869,z:-.495},run:.75,out:1.95} as const;
const HINGE={y:3.34,z:-2.76},RAM_BODY={y:3.02,z:-1.50},RAM_GATE={y:2.02,z:-3.18},TYRE=.5;
export const TAILGATE_OPEN=1.35;
const WHEELS=['Front','Drive','Rear'] as const,SIDES=['L','R'] as const;
export interface LorryRig{root:Object3D;arms:Object3D;comb:Object3D;socket:Object3D;tailgate:Object3D;carriage:Object3D;blade:Object3D;lever:Object3D;load:Object3D;rams:Object3D[];rods:Object3D[];wheels:{steer:Object3D;wheel:Object3D;face:1|-1;axle:typeof WHEELS[number]}[]}
const part=(root:Object3D,name:string)=>{const o=root.getObjectByName(name);if(!o)throw new Error('Rubbish round model has no '+name);return o;};
export function lorryRig(root:Object3D):LorryRig{const p=(n:string)=>part(root,n);return {root,arms:p('LiftArms'),comb:p('LiftComb'),socket:p('BinSocket'),tailgate:p('Tailgate'),carriage:p('PackerCarriage'),blade:p('PackerBlade'),lever:p('LiftLever'),load:p('HopperLoad'),
 rams:SIDES.map(s=>p('TailgateRam_'+s)),rods:SIDES.map(s=>p('TailgateRod_'+s)),wheels:WHEELS.flatMap(axle=>SIDES.map(s=>({steer:p('Steer_'+axle+s),wheel:p('Wheel_'+axle+s),face:s==='L'?1 as const:-1 as const,axle})))};}
/** The lift from 0, down, to 1, fully tipped. Tells you how far up the comb is, how far the bin has tipped, and
 * how far its lid has swung open under its own weight. */
export function liftAt(t:number){const u=Math.min(1,Math.max(0,t)),up=Math.min(1,u/.15)*LIFT.raise,tip=LIFT.tip*Math.max(0,(u-.15)/.85);return {up,tip,hooked:up>=LIFT.touch-1e-9,lid:Math.max(0,tip-Math.PI/2)};}
export function poseLift(r:LorryRig,t:number){const p=liftAt(t);r.arms.rotation.x=p.tip;r.comb.position.y=p.up;return p;}
/** A hooked bin rides on BinSocket at this height, so that its lip rests on the hooks and it does not jump. */
export const HOOKED_Y=-LIFT.touch;
/** One turn of the packer, 0 to 1: blade out, down, sweep, and back up with the rubbish. */
export function posePacker(r:LorryRig,t:number){
 const q=Math.min(1,Math.max(0,t))*4,down=q<1?0:q<2?q-1:q<3?1:4-q,out=q<1?q:q<2?1:q<3?3-q:0;
 r.carriage.position.y=PACK.from.y-HINGE.y+PACK.dir.y*PACK.run*down;r.carriage.position.z=PACK.from.z-HINGE.z+PACK.dir.z*PACK.run*down;r.blade.rotation.x=PACK.out*out;
}
/** Swing the whole back open, 0 to 1. The rams keep pointing at each other. */
export function poseTailgate(r:LorryRig,open:number){
 const a=TAILGATE_OPEN*open,y=RAM_GATE.y-HINGE.y,z=RAM_GATE.z-HINGE.z,py=HINGE.y+y*Math.cos(a)-z*Math.sin(a),pz=HINGE.z+y*Math.sin(a)+z*Math.cos(a);
 const turn=Math.atan2(RAM_GATE.y-RAM_BODY.y,RAM_GATE.z-RAM_BODY.z)-Math.atan2(py-RAM_BODY.y,pz-RAM_BODY.z);r.tailgate.rotation.x=a;for(const o of r.rams)o.rotation.x=turn;for(const o of r.rods)o.rotation.x=turn-a;
}
/** Roll by metres driven and steer the front pair; the last pair turns a little the other way. */
export function poseWheels(r:LorryRig,metres:number,steer:number){for(const w of r.wheels){w.wheel.rotation.x=w.face*metres/TYRE;w.steer.rotation.y=w.axle==='Front'?steer:w.axle==='Rear'?-steer*.35:0;}}
export type FillLevel=0|1|2|3;
/** Show how full a big bin is. */
export function showFill(bin:Object3D,level:FillLevel){for(const i of [1,2,3])part(bin,'Fill_'+i).visible=i===level;}
/** The rubbish in a site litter bin: how high the bin-rubbish piece sits in the bag, from empty to heaped. */
export const litterHeight=(full:number)=>.30+Math.min(1,Math.max(0,full))*.58;
