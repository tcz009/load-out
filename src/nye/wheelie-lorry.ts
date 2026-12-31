import * as T from 'three';
import {compactPlantProp,loadPlantArt} from '../plant/native-plant';
import {RESTOCK_MODEL_URLS} from '../site-service/restock-assets';
import {LORRY,levelAt} from './wheelie-plan';
import type {Wagon} from './wheelie-shift';
/** The restock job's own lorry with its tail lift, for Big Wheelie: our own colours, no signs, and white light inside. */
const PI=Math.PI,/** The model's middle to its back doors, and its floor as drawn. */BACK=8.5,DECK=1.179,DEEPER=1.5,MOVING=['Door-1','Door1','LiftHinge'] as const;
export type LorryArt=T.Object3D;
/** Loaded once; everything that never moves on it is one piece to a material. */
export async function loadLorry():Promise<LorryArt>{
 const root=await loadPlantArt(RESTOCK_MODEL_URLS.truck),find=(n:string)=>{const o=root.getObjectByName(n);if(!o)throw Error('The lorry has changed: '+n);return o;};find('Strip_Curtain').removeFromParent();
 const signs:T.Object3D[]=[];root.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial;if(m.name==='kit_decal')signs.push(o);if(m.name.startsWith('kit_glow_eaf6ff'))m.emissiveIntensity=3;});for(const o of signs)o.removeFromParent();
 root.updateWorldMatrix(true,true);const all=new T.Group(),moving=MOVING.map(n=>{const o=find(n),at=o.getWorldPosition(new T.Vector3());o.removeFromParent();o.position.copy(at);return o;});
 for(const o of moving)if(o.name.startsWith('Door'))compactPlantProp(o,true);
 compactPlantProp(root,true);all.add(root,...moving);
 // White light inside: the walls and the roof have it on them.
 const l=LORRY.body-.12,liner=new T.Mesh(new T.BoxGeometry(LORRY.hx*2-.06,2.28,l),new T.MeshStandardMaterial({name:'Inside',color:0xe9eef2,emissive:0xdce8f2,emissiveIntensity:.5,roughness:.8,side:T.BackSide}));liner.geometry.clearGroups();const p=liner.geometry.index!,keep:number[]=[];for(let i=0;i<p.count;i+=6)if(Math.floor(i/6)!==5&&Math.floor(i/6)!==3)for(let k=0;k<6;k++)keep.push(p.getX(i+k));liner.geometry.setIndex(keep);liner.position.set(0,LORRY.floor+1.15,-BACK+.14+l/2);all.add(liner);
 const lift=find1(all,'TailLift');lift.scale.z=DEEPER;lift.position.z*=DEEPER;return all;
}
const find1=(o:T.Object3D,n:string)=>{const f=o.getObjectByName(n);if(!f)throw Error('The lorry has changed: '+n);return f;};
export class Lorry{
 readonly root:T.Object3D;private readonly doors:T.Object3D[];private readonly hinge:T.Object3D;private readonly lift:T.Object3D;private readonly lip:T.Mesh;
 constructor(art:LorryArt,colour:string){
  this.root=art.clone(true);this.root.rotation.y=PI;this.doors=['Door-1','Door1'].map(n=>find1(this.root,n));this.hinge=find1(this.root,'LiftHinge');this.lift=find1(this.root,'TailLift');
  const paint=new Map<T.Material,T.Material>();this.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial;o.castShadow=m.name!=='Inside';o.receiveShadow=true;if(m.name==='paint'){let c=paint.get(m);if(!c){c=m.clone();(c as T.MeshStandardMaterial).color.set(colour);paint.set(m,c);}o.material=c;}});
  const flap=new T.BoxGeometry(LORRY.hx*2-.04,.022,LORRY.lip);flap.translate(0,-.011,-LORRY.lip/2);this.lip=new T.Mesh(flap,new T.MeshStandardMaterial({color:0x8d959b,roughness:.55,metalness:.5}));this.lip.position.z=-(LORRY.plate+BACK+this.hinge.position.z);this.hinge.add(this.lip);
 }
 /** `ramp` 0 with the plate folded up behind the doors, `lift` how high it is. */
 set(w:Wagon){
  this.root.visible=w.here;if(!w.here)return;this.root.position.set(w.x,levelAt(w.tail),w.tail-BACK-w.away);this.hinge.rotation.x=PI*.49*(1-w.ramp);this.lift.position.y=w.lift-DECK;this.lip.position.y=this.lift.position.y+.059;
  this.lip.rotation.x=-Math.asin(LORRY.low/LORRY.lip)*Math.max(0,Math.min(1,(.5-w.lift)/(.5-LORRY.low)));this.doors[0].rotation.y=w.door*4.5;this.doors[1].rotation.y=-w.door*4.5;
 }
}
