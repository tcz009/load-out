import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,railGrip,wrists,type CrewActor} from '../barrier/section-carry';
import type {AudioEngine} from '../game/audio';
import {armsFor,type Sign} from '../plant/banksman';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {CART,type Cart,type Mate,type RestockCrew} from './restock-crew';
/** Colin, Rosa and Terry as themselves, and the two pallet trucks. All of it is
 * drawn from where the crew's own maths has them; nothing is placed here. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),ease=(u:number)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
export const RESTOCK_PEOPLE:readonly CrewSkinId[]=['colin','rosa','terry','jake','maya'];
export type RestockSkins=readonly (CrewTemplate|null)[];
export const loadRestockPeople=():Promise<RestockSkins>=>Promise.all(RESTOCK_PEOPLE.map(loadCrewSkin));
/** The lift's control, on its lead: held in both hands, or hooked on the belt. */
const HELD=V(0,1.13,.3),BELT=V(-.2,.97,.06);
/** How far the forks come down on the model, to go under a pallet on the ground. */
const DOWN=.05;
export class RestockCast{
 readonly root=new T.Group();readonly skins:CrewCast;private pair=makeMojoCrew('crew',2);private third=makeMojoCrew('crew',1);private more=makeMojoCrew('crew',2);private people={actors:[...this.pair.actors,...this.third.actors,...this.more.actors]};private gait=new CrewWalk();private carts:{root:T.Group;forks:T.Object3D[];cart:Cart}[];private reach=[0,0,0,0,0];private hands=[V(-.2,1,.2),V(.2,1,.2)];private control:T.Mesh;private use=0;private time=0;
 /** Rosa is on the way to the bar, and is posed by that. */ending=false;
 constructor(scene:T.Object3D,truck:T.Group,private crew:RestockCrew,audio:AudioEngine,models:RestockSkins){
  scene.add(this.root);for(const a of this.people.actors)this.root.add(a.root);this.skins=new CrewCast(audio);this.people.actors.forEach((a,i)=>this.skins.add(RESTOCK_PEOPLE[i],a,models[i],i*7+3));
  this.carts=crew.carts.map((cart,i)=>{const g=new T.Group(),m=i?truck.clone(true):truck,forks:T.Object3D[]=[],b=new T.Box3();m.updateMatrixWorld(true);m.traverse(o=>{if(o instanceof T.Mesh){b.setFromObject(o);if(b.min.y>.06&&b.max.z>.9)forks.push(o);o.castShadow=o.receiveShadow=true;}});g.add(m);if(!i)g.scale.x=CART.narrow;this.root.add(g);return {root:g,forks,cart};});
  this.control=new T.Mesh(new T.BoxGeometry(.075,.15,.04),new T.MeshStandardMaterial({color:0xe8a81c,roughness:.6}));this.control.castShadow=true;this.root.add(this.control);
 }
 get colin(){return this.people.actors[0];}
 get rosa(){return this.people.actors[1];}
 get terry(){return this.people.actors[2];}
 /** Both hands round the ends of the handle. */
 private grips(c:Cart){const s=Math.sin(c.yaw),k=Math.cos(c.yaw),{x,y,z}=CART.handle;return [-x,x].map(w=>V(c.x+w*k+z*s,c.y+y-Math.sin(c.pitch)*z,c.z-w*s+z*k));}
 private onCart(a:CrewActor,m:Mate,c:Cart){const at=this.grips(c);a.root.updateMatrixWorld();this.gait.pose(a,0,m.grip,1,m.grip>.01?wrists(a,at):undefined,.05*m.grip,m.grip>.01?railGrip(a,at):undefined);}
 private signal(dt:number,a:CrewActor,sign:Sign|null,to:number){
  this.reach[2]+=((sign?1:0)-this.reach[2])*Math.min(1,dt*7);if(sign)armsFor(sign,this.time,to).forEach((p,i)=>this.hands[i].lerp(V(...p),Math.min(1,dt*10)));
  this.gait.pose(a,0,this.reach[2],1,this.reach[2]>.01?this.hands:undefined);
 }
 /** `dt` is how much of the job went by, for the bodies; `clock` is for faces and speech. */
 step(dt:number,away:number,camera?:T.PerspectiveCamera,dots=0,clock=dt){
  const c=this.crew;this.time+=dt;this.gait.dt=dt;
  for(const [i,{root,forks,cart}] of this.carts.entries()){root.position.set(cart.x,cart.y,cart.z-(i?0:away));root.rotation.set(cart.pitch,cart.yaw,0,'YXZ');for(const f of forks)f.position.y=-DOWN*(1-cart.up);}
  c.people.forEach((m,i)=>{const a=this.people.actors[i];if(m.id==='rosa'&&this.ending)return;a.root.visible=!m.cab;a.root.position.set(m.x,m.y,m.z);a.root.rotation.y=m.yaw;
   if(m.id==='terry'){this.signal(dt,a,c.sign,c.to);return;}
   if(m.id==='colin'){this.use=Math.max(0,Math.min(1,this.use+(m.button?dt:-dt)/.45));if(m.grip<.01){const u=ease(this.use);this.gait.pose(a,0,u,1,u>.01?[V(-.05,HELD.y,HELD.z),V(.07,HELD.y,HELD.z)]:undefined);return;}}
   if(m.id==='jake'||m.id==='maya'){this.gait.pose(a,0,0,1);return;}
   this.onCart(a,m,c.carts[m.id==='colin'?0:c.rosaAt]);});
  const u=ease(this.use),p=this.colin.root;this.control.visible=p.visible;this.control.position.copy(p.localToWorld(BELT.clone().lerp(HELD,u)));this.control.rotation.set(-.5*u,p.rotation.y,0,'YXZ');
  const skin=this.skins.skin('colin');if(skin)skin.riding=c.lifting&&Math.abs(c.colin.x)<1.2&&c.colin.z>-1.5;
  this.skins.update(clock,camera,dots,dt);
 }
 dispose(){this.skins.dispose();this.pair.dispose();this.third.dispose();this.more.dispose();this.control.geometry.dispose();(this.control.material as T.Material).dispose();this.root.removeFromParent();}
}
