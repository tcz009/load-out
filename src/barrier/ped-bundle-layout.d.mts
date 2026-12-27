import type { Group, Object3D, InstancedMesh, BufferGeometry, Material, Matrix4 } from 'three';
export type PedXYZ=[number,number,number];
export type PedBounds={min:PedXYZ;max:PedXYZ};
export type PedLayoutDatum={index:number;orientation:'inverted'|'upright';position:PedXYZ;rotation:PedXYZ;scale:[1,1,1]};
export const PED_SOURCE_SHA256:string;
export const PANEL_PITCH:number;
export const SAME_PARITY_OFFSET:number;
export const GROUND_Y:number;
export const INVERT_Y:number;
export const FRAME_BOTTOM:number;
export const FRAME_TOP:number;
export const FRAME_TUBE_R:number;
export const MAX_VERIFIED_PACK_COUNT:14;
export function layoutPedBundle(count:number):PedLayoutDatum[];
export function pedPanelMatrix(p:PedLayoutDatum):Matrix4;
export function flattenPedSource(canonical:Object3D):{geometry:BufferGeometry;material:Material;originalTriangles:number};
export function makePedStrap(count:number):Group;
export function directPedBounds(count:number):PedBounds;
export function directPedForkAttachment(count:number):{socket:'ForkSocket';offset:PedXYZ;requiresStrapped:true;source:string};
export interface PedBundleView {
  root:Group; mesh:InstancedMesh; readonly count:number; readonly bounds:PedBounds; readonly stockIds:string[]; readonly strapped:boolean;
  setStrapped(v:boolean):void;setStock(ids:string[]):void;dispose():void;
}
export function createNestedPedBundle(canonical:Object3D,existingStockIds:string[],options?:{strapped?:boolean;uniformScale?:number}):PedBundleView;
export function distributeExistingPedStock(existingIds:string[],runCounts:number[]):string[][];
