import * as T from 'three';
import {kitModel} from '../truss/kit-models';
import type {FleetFitReport} from '../render/fleet-fit';
import type {KitModelId} from '../truss/kit-bench';
import type {FleetGameplayState as TruckFleetState} from '../render/vehicle-model';
import type {FleetGameplayState as MachineFleetState} from '../forklift/forklift-rigs';
type FleetGameplayState = TruckFleetState | MachineFleetState;

// Explicit, read-only test diagnostic. No traversal or DOM writes during ordinary play.
export const inventoryAuditEnabled = typeof location !== 'undefined' && new URLSearchParams(location.search).get('inventoryAudit') === '1';

type SceneRoles = {
 truck:T.Object3D; machine:T.Object3D; carrier:T.Object3D;
 payload:readonly T.Object3D[]; installed:readonly T.Object3D[]; gateCarrier?:T.Object3D|null; gatePayload?:readonly T.Object3D[];
 truckState:FleetGameplayState|null; machineState:FleetGameplayState; truckFit:FleetFitReport|null;
};
function attachedAndVisible(node:T.Object3D, scene:T.Scene):boolean {
 for(let p:T.Object3D|null=node;p;p=p.parent){
  if(!p.visible)return false;
  if(p===scene)return true;
 }
 return false;
}
function visibleMeshes(root:T.Object3D,scene:T.Scene):T.Mesh[]{
 const meshes:T.Mesh[]=[];
 root.traverse(o=>{
  if((o as T.Mesh).isMesh&&attachedAndVisible(o,scene)
   &&(o as T.Mesh).geometry.getAttribute('position')?.count>0)meshes.push(o as T.Mesh);
 });
 return meshes;
}
/** Match the actual attached clone geometry against its loaded inventory
 * template. A request, catalogue card, forged name or invisible clone alone
 * cannot satisfy this check. Object3D.clone shares immutable geometry. */
export function visibleKitModels(root:T.Object3D,scene:T.Scene):string[] {
 const result:string[]=[];
 root.traverse(o=>{
  if(!o.name.startsWith('kit:')||!attachedAndVisible(o,scene))return;
  const id=o.name.slice(4),template=kitModel(id as KitModelId);
  if(!template)return;
  const geometries=new Set<T.BufferGeometry>();
  template.traverse(n=>{if((n as T.Mesh).isMesh)geometries.add((n as T.Mesh).geometry);});
  const rendered=visibleMeshes(o,scene);
  if(rendered.length&&rendered.every(m=>geometries.has(m.geometry)))result.push(id);
 });
 return result.sort();
}
function fleet(root:T.Object3D,scene:T.Scene,state:FleetGameplayState|null){
 const models:string[]=[];
 root.traverse(o=>{if(o.name.startsWith('fleet-glb-')&&visibleMeshes(o,scene).length)models.push(o.name.slice(10));});
 return {status:state?.status??'procedural',code:state?.code??null,assetId:state?.assetId??null,
  hiddenProcedural:state?.hiddenProcedural??0,visibleModels:models.sort()};
}
/** The dedicated Pit Team scene loads its fleet models directly, with no
 * procedural stand-in to hide, so its check is only what is really on screen. */
export function publishPitAudit(root:HTMLElement,scene:T.Scene,roles:{truck:T.Object3D;machine:T.Object3D;carrier:T.Object3D;payload:readonly T.Object3D[];installed:readonly T.Object3D[]}):void {
 if(!inventoryAuditEnabled)return;
 const direct=(o:T.Object3D)=>fleet(o,scene,null).visibleModels;
 root.dataset.inventoryAudit=JSON.stringify({phase:root.dataset.phase,busy:root.dataset.busy,truck:direct(roles.truck),machine:direct(roles.machine),
  carrier:visibleKitModels(roles.carrier,scene),payload:roles.payload.flatMap(o=>visibleKitModels(o,scene)).sort(),installed:roles.installed.flatMap(o=>visibleKitModels(o,scene)).sort()});
}
/** Invoke after the real scene's renderer.render; never writes game state. */
export function publishInventoryAudit(root:HTMLElement,scene:T.Scene,roles:SceneRoles):void {
 if(!inventoryAuditEnabled)return;
 const xyz=(v:T.Vector3)=>v.toArray().map(n=>Math.round(n*1000)/1000);
 const bounds=(o:T.Object3D|undefined)=>{
  if(!o)return null;const b=new T.Box3().setFromObject(o);
  return {min:xyz(b.min),max:xyz(b.max)};
 };
 const socket=roles.machine.getObjectByName('ForkSocket');
 const fit=roles.truckFit;
 // Deck0 is an anchor, not a mesh. Use VehicleRig's measured deck ray-probe
 // and support footprint, transformed through the actual scene's truck root.
 const deckBounds=fit&&fit.measured&&fit.deckActualY!==null&&fit.cargoSupport.edgeSupported?(()=>{
  const {x,z}=fit.cargoSupport,y=fit.deckActualY!;
  const b=new T.Box3().setFromPoints([x[0],x[1]].flatMap(xx=>[z[0],z[1]].map(zz=>roles.truck.localToWorld(new T.Vector3(xx,y,zz)))));
  return {min:xyz(b.min),max:xyz(b.max)};
 })():null;
 const tines=roles.machine.getObjectByName('Tines');
 const auditGeometry={carrierPosition:xyz(roles.carrier.getWorldPosition(new T.Vector3())),
  carrierBounds:bounds(roles.carrier),gateBounds:bounds(roles.gateCarrier??undefined),deckBounds,
  machinePosition:xyz(roles.machine.getWorldPosition(new T.Vector3())),
  socket:socket?xyz(socket.getWorldPosition(new T.Vector3())):null,tines:bounds(tines)};
 const data={geometry:auditGeometry,
  phase:root.dataset.phase, busy:root.dataset.busy,
  truck:fleet(roles.truck,scene,roles.truckState),machine:fleet(roles.machine,scene,roles.machineState),
  carrier:visibleKitModels(roles.carrier,scene),
  gatePayload:(roles.gatePayload??[]).flatMap(o=>visibleKitModels(o,scene)).sort(),
  payload:roles.payload.flatMap(o=>visibleKitModels(o,scene)).sort(),
  installed:roles.installed.flatMap(o=>visibleKitModels(o,scene)).sort(),
 };
 root.dataset.inventoryAudit=JSON.stringify(data);
}
