import * as T from 'three';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {assetUrl} from '../assets';
import {JOINT_KIND,type TrailerState} from './plant-drop-data';
import {jointsDuring,ramAim,strapPose} from './plant-drop-steps';
const model=(id:string)=>loadPlantArt(assetUrl(id as never));
export const siteArt=model;
const shadows=(o:T.Object3D)=>o.traverse(q=>{if(q instanceof T.Mesh)q.castShadow=q.receiveShadow=true;});
/** The approved stepframe with its plant fitting: legs, latches, ramps, toes,
 * neck ramp and lockers move on their own named joints. Cab faces +Z. */
export class LowLoader{
 readonly root=new T.Group();state:TrailerState='travelLoaded';
 private parts=new Map<string,T.Object3D>();private roll=0;
 private constructor(private glb:FleetGlb,private kit:T.Group){
  const pin=glb.node('Kingpin');if(!pin)throw new Error('Trailer kingpin unavailable');pin.add(kit);shadows(kit);glb.setShadows(true,true);this.root.add(glb.root);
  kit.traverse(o=>{if(o.name)this.parts.set(o.name,o);});for(const n of [...Object.keys(JOINT_KIND),'RampRam_L_Rod','RampRam_L_Barrel','RampRam_R_Rod','RampRam_R_Barrel'])if(!this.parts.has(n))throw new Error('Trailer part unavailable: '+n);
  for(const [n,k] of Object.entries(JOINT_KIND))if(k.type==='slide')this.rest.set(n,this.parts.get(n)!.position[k.axis]);this.pose('travelLoaded');
 }
 private rest=new Map<string,number>();
 static async create(paint:string){const [glb,kit]=await Promise.all([loadFleetGlb('SF44'),model('model.vehicle.plant-lowloader-kit')]);glb.setPaint(paint);return new LowLoader(glb,kit);}
 get z(){return this.root.position.z;}
 set z(v:number){this.roll+=(v-this.root.position.z)/.49;this.root.position.z=v;for(const w of this.glb.wheels)this.glb.rotate(w.wheel.name,'x',w.wheel.name.includes('Trailer')?this.roll*.49/.36:this.roll);}
 /** Part way from one checked state to the next; both ends are exact. */
 pose(from:TrailerState,to:TrailerState=from,u=1){
  const j=jointsDuring(from,to,u);if(u>=1)this.state=to;
  for(const [n,v] of Object.entries(j)){const k=JOINT_KIND[n],o=this.parts.get(n)!;if(k.type==='slide')o.position[k.axis]=this.rest.get(n)!+v;else o.rotation[k.axis]=v*Math.PI/180;}
  for(const s of ['L','R']){const a=ramAim(j['Ramp_'+s]);this.parts.get('RampRam_'+s+'_Barrel')!.rotation.x=a.barrel*Math.PI/180;this.parts.get('RampRam_'+s+'_Rod')!.rotation.x=a.rod*Math.PI/180;}
 }
 dispose(){disposePlantTree(this.kit);this.glb.dispose();this.root.removeFromParent();}
}
/** One real tie-down strap: on between its ring and the machine, or coiled. */
export class TieStrap{
 readonly root:T.Group;private web:T.Object3D;private end:T.Object3D;
 constructor(template:T.Group){this.root=template.clone(true);const find=(n:string)=>{const o=this.root.getObjectByName(n);if(!o)throw new Error('Strap part unavailable: '+n);return o;};this.web=find('Webbing');this.end=find('End_B');shadows(this.root);}
 stretch(from:readonly [number,number,number],to:readonly [number,number,number]){const p=strapPose(from,to);this.root.position.set(...p.position);this.root.rotation.set(p.pitch,p.yaw,0,'YXZ');this.web.scale.set(1,1,p.webbing);this.end.position.z=p.endB;}
 /** Wound up short enough to hold in two hands. */
 coil(){this.web.scale.set(1,1,.12);this.end.position.z=-.57;this.root.rotation.set(0,0,0);}
}
