import * as T from 'three';
import {articulateF25Controls,type F25CabControls} from '../plant/f25-cab-controls';
import {F25SeatedOperator} from '../plant/f25-seated-operator';
import type {DriverId} from '../plant/seated-driver';
import type {CrewTemplate} from '../render/crew-skin';
/** Who drives. Not Colin: too tall for this cab, the head would be through the roof. Terry and Lee are already standing in the yard. */
export const FLATBED_DRIVER:DriverId='rigger';
/** The four machines have the same cab as the F25, the same size and in the same place, only higher or lower. Metres, measured off the models:
 * the wheel, the three levers, the seat and the roof all move by the same amount. */
export const CAB_UP:Readonly<Record<string,number>>={F25:0,E18:-.10,H30:.04,RT:.36};
/** What the driver is doing. As on the screen: `steer` and `shift` are + to the right; `tilt` is + for back. */
export type Driving={steer:number;speed:number;throttle:number;lift:number;tilt:number;shift:number};
/** The approved driver at the real wheel and levers of whichever machine the shift uses. */
export class FlatbedDriver{
 private readonly panes:T.Material[]=[];readonly up:number;readonly controls:F25CabControls;private readonly operator:F25SeatedOperator;
 private constructor(body:T.Object3D,model:CrewTemplate,up:number,controls:F25CabControls,cab:T.Group){
  this.up=up;this.controls=controls;this.operator=new F25SeatedOperator(controls);this.operator.wear(FLATBED_DRIVER,model);cab.add(this.operator.root);body.add(cab);
  // A closed cab has solid windows: see through them, or nobody is seen to be driving.
  body.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&/glass/i.test(o.material.name)){const pane=(o.material as T.Material).clone();pane.transparent=true;pane.opacity=.2;pane.depthWrite=false;o.material=pane;o.castShadow=false;this.panes.push(pane);}});
 }
 /** `body` is the machine's own node. Null, with nothing changed, if it is not a cab we know. */
 static seat(body:T.Object3D,model:CrewTemplate):FlatbedDriver|null{
  const up=CAB_UP[body.name];if(up===undefined)return null;
  // The wheel and levers are taken out of the model at the F25's height, so they go into a cab of their own that stands higher or lower.
  const cab=new T.Group(),parts=body.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&!Array.isArray(o.material)&&(o.material.name==='rubber'||o.material.name==='metallic'));
  cab.name='flatbed-cab';cab.position.y=up;for(const m of parts){m.geometry.translate(0,-up,0);cab.add(m);}
  const controls=articulateF25Controls(cab);if(controls)return new FlatbedDriver(body,model,up,controls,cab);
  for(const m of parts){m.geometry.translate(0,up,0);body.add(m);}return null;
 }
 sync(d:Driving,dt:number){
  // The wheel turns the way the machine does, and the driver looks into the bend.
  this.controls.sync({steer:-d.steer},{throttle:d.throttle,steer:d.steer,lift:d.lift,tilt:d.tilt,shift:-d.shift},dt);this.operator.sync({steer:d.steer,speed:d.speed},dt);
 }
 /** From the seat only the arms are drawn, so the head is never in the way. */
 inside(on:boolean){this.operator.setFirstPerson(on);}
 /** Where the eyes are, from the middle of the machine on the ground: ahead, to the left and up. An upright screen moves over with the hand on the far lever. */
 eye(tall:boolean){return {ahead:-.24,left:tall?-.045-.13*this.operator.reachingOut:0,up:1.86+this.up,fov:74+(tall?11*this.operator.reachingOut:0)};}
 snapshot(){return {who:FLATBED_DRIVER,...this.operator.snapshot()};}
 get skin(){return this.operator.driver!.skin;}
 dispose(){this.operator.dispose();for(const p of this.panes)p.dispose();}
}
