import * as T from 'three';
import {kitModel} from '../truss/kit-models';
import type {KitModelId} from '../truss/kit-bench';
import {entranceMotion} from '../festival/entrance-motion';
import {trainingKitArt} from './training-kit-art';
import {makeMojoCrew} from './mojo-crew-actor';
import {logisticsArt} from './logistics-art';
import {FESTIVAL_IN,FESTIVAL_ENTRY_LANES,FESTIVAL_ENTRY_QUEUE_LINES,FESTIVAL_ENTRY_QUEUE_WIDTH,FESTIVAL_VEHICLE_GATE,festivalEntrySolids,vehicleGateSolids} from './working-site-access-plan';

// One existing actor in each pair is dressed as site security; the other
// retains the established fluorescent steward uniform.
function dressSecurity(root:T.Object3D){root.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material instanceof T.MeshStandardMaterial&&o.material.color.getHex()===0xe5df38)o.material.color.set(0x243349);});}
/** Existing line-up art, with its original animated leaf pivots, and the
 * established Ped training model. The Capstone owns its visible queue runs. */
export function buildSitePublicEntrance(scene:T.Scene,full:boolean){
 const root=new T.Group();root.name='festival-public-entrance-lanes';scene.add(root);
 const gates=FESTIVAL_ENTRY_LANES.map(l=>{
  const source=kitModel('entry-lineup-gate' as KitModelId);
  if(!source)throw Error('Missing working-site entry-lineup-gate');
  const obj=source.clone(true);obj.userData.sharedWorkingKit=true;obj.position.set(l.x,0,l.z);obj.rotation.y=-Math.PI/2;root.add(obj);
  const motion=entranceMotion(obj);if(!motion.active||!motion.kinds.includes('front')||!motion.kinds.includes('rear'))throw Error('Missing native entry gate pivots');
  return {obj,motion};
 });
 let template:T.Group|undefined;
 if(!full){template=trainingKitArt('ped',FESTIVAL_ENTRY_QUEUE_WIDTH);template.updateMatrixWorld(true);
  const positions=FESTIVAL_ENTRY_QUEUE_LINES.flatMap(line=>Array.from({length:4},(_,i)=>new T.Vector3(line.x+i*FESTIVAL_ENTRY_QUEUE_WIDTH,0,line.z)));
  template.traverse(o=>{if(!(o instanceof T.Mesh))return;const inst=new T.InstancedMesh(o.geometry,o.material,positions.length),m=new T.Matrix4();positions.forEach((p,i)=>inst.setMatrixAt(i,m.makeTranslation(p.x,p.y,p.z).multiply(o.matrixWorld)));inst.instanceMatrix.needsUpdate=true;inst.receiveShadow=true;inst.frustumCulled=false;root.add(inst);});
 }
 const staff=makeMojoCrew('steward');dressSecurity(staff.actors[0].root);staff.actors.forEach((a,i)=>{a.root.position.set(41.75,0,FESTIVAL_IN.z+(i?2.45:-2.45));a.root.rotation.y=i?Math.PI:0;root.add(a.root);});
 let fractions=[0,0,0],visible=true,operating=false;
 return {
  setInstalled(installed:boolean){visible=installed;root.visible=installed;},
  update(pose:{fractions:readonly number[];passes:readonly number[]},time:number,reduced:boolean){operating=pose.fractions.some((f,i)=>Math.abs(f-fractions[i])>.00001);fractions=[...pose.fractions];for(const [i,gate] of gates.entries())gate.motion.set({front:fractions[i]*Math.PI/2,rear:-fractions[i]*Math.PI/2,rotor:0});staff.actors.forEach((a,i)=>{const sign=i?1:-1,move=operating?.34:0;a.root.position.x=41.75+move;a.root.position.z=FESTIVAL_IN.z+sign*2.45;a.root.rotation.y=Math.atan2(2,sign*-.35);a.pose(time*5+i,operating&&!reduced,.04,operating?.92:.14,operating?.82:.65);});},
  get installed(){return visible;},get operatorActive(){return operating;},
  get angles(){return gates.map(g=>g.motion.angles());},
  solids(){return visible?festivalEntrySolids(fractions,!full):[];},
  dispose(){staff.dispose();if(template){const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();template.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}for(const obj of root.children)if(obj instanceof T.InstancedMesh)obj.dispose();root.removeFromParent();}
 };
}
export function buildSiteVehicleEntrance(scene:T.Scene){
 // Same authored stock geometry with pivots retained and a wider fictional
 // road envelope, preserving the stock GLB/catalogue art unchanged.
 const root=logisticsArt('steelshield-vehicle-gate',{width:FESTIVAL_VEHICLE_GATE.width,articulated:true});
 root.name='festival-vehicle-access';root.position.set(FESTIVAL_VEHICLE_GATE.x,0,FESTIVAL_VEHICLE_GATE.z);scene.add(root);
 const left=root.getObjectByName('VehicleLeftLeaf')!,right=root.getObjectByName('VehicleRightLeaf')!;
 const guards=makeMojoCrew('steward');dressSecurity(guards.actors[0].root);guards.actors.forEach((g,i)=>{const sign=i?1:-1;g.root.position.set(FESTIVAL_VEHICLE_GATE.width/2*sign+sign*.82,0,.95);g.root.rotation.y=Math.atan2(-sign,-.8);root.add(g.root);});
 let visible=true,fraction=0,operating=false,buildProgress:number|null=null;
 return {
  setInstalled(installed:boolean){visible=installed;root.visible=installed;},
  setBuildProgress(progress:number|null){buildProgress=progress;root.position.z=FESTIVAL_VEHICLE_GATE.z+(progress===null?0:2.8*(1-progress));guards.actors.forEach(a=>a.root.visible=progress===null);},
  update(next:number){operating=Math.abs(next-fraction)>.00001;fraction=next;guards.actors.forEach((g,i)=>{const sign=i?1:-1;g.root.position.x=sign*(FESTIVAL_VEHICLE_GATE.width/2+.82-(operating?.30:0));g.pose(next*6+i,operating,.02,operating?.94:.12,.8);});left.rotation.y=next*Math.PI/2;right.rotation.y=-next*Math.PI/2;},
  get installed(){return visible;},get fraction(){return fraction;},get operatorActive(){return operating;},
  solids(){return visible?vehicleGateSolids(fraction).map(q=>({...q,z:q.z+(buildProgress===null?0:2.8*(1-buildProgress))})):[];},
  dispose(){guards.dispose();const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();root.removeFromParent();}
 };
}
