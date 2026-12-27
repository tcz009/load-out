import * as T from 'three';
import {disposePlantTree} from '../plant/native-plant';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {makeBeamTexture,showBeamMaterial} from '../render/show-presentation';
import {rollingWheels} from '../site-service/rolling-wheels';
import {makeMojoCrew} from './mojo-crew-actor';

/** The delivery that proves the lane is clear: the site buggy, with a driver. */
export const DELIVERY_FROM=9.6,DELIVERY_TO=-3.2;
const WHEEL={r:.33,x:[.4875,.7725]} as const;
export class DeliveryBuggy{
 readonly root=new T.Group();private wheels:T.Group[];private crew=makeMojoCrew('crew',1);
 constructor(cart:T.Group){
  this.wheels=rollingWheels(cart,{rear:{z:-.91,...WHEEL},front:{z:.91,...WHEEL}});this.root.add(cart);
  // The same seat the lighting crew use on Main Stage.
  const driver=this.crew.actors[0];driver.root.scale.setScalar(.77);driver.root.position.set(-.30,.51,.11);driver.pose(0,false,1,.86,1);this.root.add(driver.root);
  this.root.rotation.y=Math.PI;this.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.place(DELIVERY_FROM);
 }
 place(z:number){this.root.position.set(-.5,0,z);for(const w of this.wheels)w.rotation.x=(DELIVERY_FROM-z)/WHEEL.r;}
 solid():PedestrianSolid{return {id:'met-delivery-vehicle',x:this.root.position.x,z:this.root.position.z,halfX:.8,halfZ:1.48};}
 dispose(){this.crew.dispose();disposePlantTree(this.root);}
}
/** Evening falls and the rig comes on once the pit line is secure. */
export class StageShow{
 private evening=0;private beams:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[];private day;private sky;private dusk=new T.Color(0x3a4a70);private texture=makeBeamTexture();
 constructor(private scene:T.Scene,private light:{sun:T.DirectionalLight;fill:T.HemisphereLight},lamps:readonly number[]){
  this.day={sun:light.sun.intensity,fill:light.fill.intensity,environment:scene.environmentIntensity};this.sky=(scene.background as T.Color).clone();
  // Bright at the lamp and gone before the floor, so no beam ends in a hard ring.
  this.beams=lamps.map((x,i)=>{const g=new T.ConeGeometry(.8,3.9,20,1,true);g.translate(0,-1.95,0);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setY(k,1-uv.getY(k));const m=new T.Mesh(g,showBeamMaterial(this.texture,[0x73bbff,0xff7fd0,0xffd077,0x68dbe9][i%4]));m.position.set(x,2.85,-3.97);m.visible=false;scene.add(m);return m;});
 }
 update(dt:number,on:boolean,time:number,still:boolean){
  const goal=on?1:0;if(this.evening===goal&&!on)return;
  this.evening=still?goal:T.MathUtils.clamp(this.evening+Math.sign(goal-this.evening)*dt/2.4,0,1);const e=this.evening*this.evening*(3-2*this.evening),mix=T.MathUtils.lerp;
  this.light.sun.intensity=mix(this.day.sun,.55,e);this.light.fill.intensity=mix(this.day.fill,.85,e);this.scene.environmentIntensity=mix(this.day.environment,.2,e);
  (this.scene.background as T.Color).copy(this.sky).lerp(this.dusk,e);this.scene.fog?.color.copy(this.scene.background as T.Color);
  for(const [i,b] of this.beams.entries()){b.visible=e>.05;b.material.opacity=.5*e;const t=still?0:time;b.rotation.set(-.5+.2*Math.sin(t*.9+i),0,.34*Math.sin(t*.7+i*1.4));}
 }
 dispose(){for(const b of this.beams){b.removeFromParent();b.geometry.dispose();b.material.dispose();}this.texture.dispose();}
}
