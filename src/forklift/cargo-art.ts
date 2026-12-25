import * as T from 'three';
import {supportPalletHeight} from '../render/pallet-models';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {KIT_MODEL_URLS} from '../truss/kit-bench';

/** Display-only aliases. Do not change equipmentType in the original level
 *  manifests: it is the established physics, collision, scoring and save ID.
 *  These are illustrative game fittings, not actual transport specifications. */
export type CargoArtSpec={
 readonly assetId:string;
 readonly keepPallet:boolean;
 readonly columns:number;
 readonly rows:number;
 readonly yaw?:number;
 /** Preserve the front silhouette but allow depth to fit a legacy narrow game envelope. */
 readonly slimDepth?:boolean;
 readonly procedural?:boolean;
};
export const FORKLIFT_CARGO_ART:Readonly<Partial<Record<string,CargoArtSpec>>>={
 heras_stillage:{assetId:'heras-stillage',keepPallet:false,columns:1,rows:1,slimDepth:true},
 mojo_barrier:{assetId:'mojo-front-barrier',keepPallet:true,columns:1,rows:1,slimDepth:true},
 trackway_panel:{assetId:'flooring-heavy-trackway-mat',keepPallet:true,columns:1,rows:1,yaw:Math.PI/2},
 concrete_ballast:{assetId:'festival-ballast',keepPallet:true,columns:2,rows:1},
 fence_feet:{assetId:'fence_foot',keepPallet:true,columns:2,rows:2,procedural:true},
};
export const cargoArtSpec=(loadId:string):CargoArtSpec|undefined=>FORKLIFT_CARGO_ART[loadId];
/** These IDs resolve the identical native geometry used by the other crew jobs. */
export function cargoArtUrl(assetId:string){return FESTIVAL_MODEL_URLS[assetId]??(KIT_MODEL_URLS as Record<string,string>)[assetId];}

/** Pack visual clones into the original physics envelope in cargo-world cells.
 *  Models are bottom-anchored rather than floating at the envelope centre. */
export function fitCargoArt(template:T.Object3D,dims:readonly[number,number,number],spec:CargoArtSpec){
 const [w,h,d]=dims,g=new T.Group();
 const bottom=-h/2+(spec.keepPallet?supportPalletHeight(h):0);
 const sw=w*.94/spec.columns,sd=d*.94/spec.rows,availableH=h/2-bottom;
 for(let row=0;row<spec.rows;row++)for(let col=0;col<spec.columns;col++){
  const slot=new T.Group(),orientation=new T.Group();orientation.rotation.y=spec.yaw??0;
  orientation.add(template.clone(true));slot.add(orientation);
  const bounds=new T.Box3().setFromObject(slot);
  if(bounds.isEmpty())throw new Error('Empty cargo model: '+spec.assetId);
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0))throw new Error('Invalid cargo bounds: '+spec.assetId);
  const sx=sw*.96/size.x,sy=availableH*.96/size.y,sz=sd*.96/size.z;
  const front=Math.min(sx,sy),uniform=Math.min(front,sz);
  const scale=spec.slimDepth?new T.Vector3(front,front,Math.min(front,sz)):new T.Vector3(uniform,uniform,uniform);
  slot.scale.copy(scale);
  slot.position.set((col-(spec.columns-1)/2)*sw-center.x*scale.x,bottom-bounds.min.y*scale.y,(row-(spec.rows-1)/2)*sd-center.z*scale.z);
  g.add(slot);
 }
 return g;
}
