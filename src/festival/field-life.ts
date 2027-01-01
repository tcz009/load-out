import {nextPicture} from '../render/hold-pictures';
import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {CLEANING_MODEL_URLS} from './cleaning-kit';
import {trainingKitArt} from '../barrier/training-kit-art';
import {LivingScene} from '../living-festival/scene';
import {litterCounts} from '../living-festival/litter';
import {rideState} from '../living-festival/vip-rides';
import {STEP_SECONDS,stepLiving,type LivingState} from '../living-festival/simulation';
import {disposeModel,loadOnePiece,onePiece} from '../living-festival/life-models';
import {CARPET,CARPET_LIGHTS,FIELD_BINS,LANE_CONES,LANE_PEDS,FIELD_WARM,messVillage,openFieldLife,fieldFloor,fieldLifeSettled} from './field-life-plan';
/** The finished field after dark: people eating and dropping things, two
 * cleaners behind them, and VIPs stepping out of their cars on the carpet. */
export class FieldLife{
 readonly group=new T.Group();
 private readonly scene:LivingScene;private readonly owned:{dispose():void}[]=[];private spare=0;private disposed=false;
 /** The minute before the player looks is worked out a few milliseconds a frame,
  * so a phone never stutters during the reveal. */
 static async open(reduced:boolean,wanted:()=>boolean):Promise<FieldLife|undefined>{
  // Reduced motion gets the settled evening: guests inside, the limousine parked.
  const state=openFieldLife(),end=reduced?fieldLifeSettled(state):FIELD_WARM/STEP_SECONDS;
  while(state.ticks<end){const until=performance.now()+(reduced?14:6);while(state.ticks<end&&performance.now()<until)stepLiving(state);await new Promise(r=>nextPicture(r));if(!wanted())return;}
  if(!reduced)messVillage(state);
  return new FieldLife(state,reduced);
 }
 private constructor(readonly state:LivingState,private readonly reduced:boolean){
  this.group.name='field-life';
  this.scene=new LivingScene(this.state);this.group.add(this.scene.group);this.dress();void this.stock();
 }
 private keep<X extends {dispose():void}>(x:X){this.owned.push(x);return x;}
 private place(geometry:T.BufferGeometry,material:T.Material,spots:readonly {x:number;z:number;yaw?:number}[],name:string){
  const m=this.keep(new T.InstancedMesh(this.keep(geometry),material,spots.length)),o=new T.Object3D();m.name=name;
  for(const [i,p] of spots.entries()){o.position.set(p.x,fieldFloor(p.x,p.z),p.z);o.rotation.y=p.yaw??0;o.updateMatrix();m.setMatrixAt(i,o.matrix);}
  m.computeBoundingSphere();m.receiveShadow=true;this.group.add(m);
 }
 private readonly paint=this.keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.12}));
 private dress(){
  const red=this.keep(new T.MeshStandardMaterial({color:0x8f1626,roughness:.96}));
  // Three short lengths so the carpet climbs over the walkway matting.
  const runs=[...CARPET.slice(0,1),{...CARPET[1],z1:6.25},{...CARPET[1],z0:6.25,z1:8.95},{...CARPET[1],z0:8.95}];
  for(const [i,c] of runs.entries()){const m=new T.Mesh(this.keep(new T.BoxGeometry(c.x1-c.x0,.014,c.z1-c.z0)),red);m.position.set((c.x0+c.x1)/2,i===2?.086:.03,(c.z0+c.z1)/2);m.receiveShadow=true;this.group.add(m);}
  this.glow();const ped=trainingKitArt('ped',2.3);this.place(onePiece(ped),this.paint,LANE_PEDS,'vip-lane-barriers');disposeModel(ped);
 }
 /** Each uplight's glow is painted on the ground, so the phone has no extra lamps to work out. */
 private glow(){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!,r=g.createRadialGradient(32,32,1,32,32,32);r.addColorStop(0,'rgba(255,222,170,.75)');r.addColorStop(.35,'rgba(255,210,150,.32)');r.addColorStop(1,'rgba(255,200,140,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  this.place(new T.PlaneGeometry(6,6).rotateX(-Math.PI/2).translate(0,.075,0),this.keep(new T.MeshBasicMaterial({map:this.keep(new T.CanvasTexture(c)),transparent:true,blending:T.AdditiveBlending,depthWrite:false})),CARPET_LIGHTS,'vip-lane-glow');
 }
 private async stock(){
  const add=async(url:string,spots:readonly {x:number;z:number;yaw?:number}[],name:string)=>{try{const g=await loadOnePiece(url);if(this.disposed)g.dispose();else this.place(g,this.paint,spots,name);}catch{/* scenery only */}};
  await add(PUBLIC_BASE_URL+'assets/site-service-kit/traffic-cone-750.glb',LANE_CONES,'vip-lane-cones');
  await add(PUBLIC_BASE_URL+'assets/prolight-kit/models/prolight-battery-uplight.glb',CARPET_LIGHTS,'vip-lane-lights');
  for(const id of ['cleaning-litter-bin','cleaning-wheelie-bin','cleaning-cart'] as const)await add(CLEANING_MODEL_URLS[id],FIELD_BINS.filter(b=>b.id===id),id);
 }
 update(dt:number,camera:T.PerspectiveCamera){
  if(!this.reduced){this.spare=Math.min(1,this.spare+dt);while(this.spare>=STEP_SECONDS){stepLiving(this.state);this.spare-=STEP_SECONDS;}}
  this.scene.view(camera);
  this.scene.update(this.state.ticks*STEP_SECONDS+this.spare,this.reduced,this.spare/STEP_SECONDS);
 }
 /** Changes when a model finishes loading, so a still picture knows to draw again. */
 get art(){return this.group.children.length+this.scene.group.children.length+(this.scene.cars?.group.children.length??0);}
 get counts(){return litterCounts(this.state.litter!);}
 get arrival(){
  const now=this.state.ticks*STEP_SECONDS+this.spare,v=this.state.vip!,inside=v.people.filter(p=>p.admitted).length;
  const live=v.plans.find(p=>['arriving','waiting','leaving'].includes(rideState(p,now).phase));
  return {ride:live?.kind,phase:live?rideState(live,now).phase:undefined,out:v.people.length,inside,cars:this.scene.cars?.shown()??[]};
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.scene.dispose();for(const o of this.owned)o.dispose();this.group.clear();this.group.removeFromParent();}
}
