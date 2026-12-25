import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';

/** Game-only towable lighting props. The animation is illustrative, not operational training. */
export type LightingState = { mast: number; powered: boolean; mode: 'stowed'|'raising'|'lit'|'lowering' };
export const initialLighting = ():LightingState => ({mast:0,powered:false,mode:'stowed'});
export function stepLighting(previous:LightingState,requested:boolean,dt:number):LightingState {
 const mast=T.MathUtils.clamp(previous.mast+(requested?1:-1)*Math.max(0,dt)/2.6,0,1);
 const powered=requested&&mast===1;
 return {mast,powered,mode:powered?'lit':requested?'raising':mast>0?'lowering':'stowed'};
}
const smooth=(v:number)=>v*v*(3-2*v);
const fixtures=[[-14.8,-23.7],[14.8,-23.7],[-14.5,18.5],[14.5,18.5]] as const;
export function buildWorkingSiteLighting(scene:T.Scene) {
 const root=new T.Group();root.name='towable-diesel-lighting-towers';scene.add(root);
 const steel=new T.MeshStandardMaterial({color:0xaeb9bf,metalness:.65,roughness:.38});
 const yellow=new T.MeshStandardMaterial({color:0xe2b629,metalness:.18,roughness:.55});
 const dark=new T.MeshStandardMaterial({color:0x303a42,metalness:.38,roughness:.6});
 const rubber=new T.MeshStandardMaterial({color:0x171c20,roughness:.92});
 const reflector=new T.MeshStandardMaterial({color:0xe1e6ed,metalness:.25,roughness:.28,emissive:0xe8f4ff,emissiveIntensity:0});
 const unitBox=(g:T.Group,d:number[],p:number[],m:T.Material)=>{const x=new T.Mesh(new T.BoxGeometry(d[0],d[1],d[2]),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const rod=(g:T.Group,r:number,len:number,p:number[],m:T.Material)=>{const x=new T.Mesh(new T.CylinderGeometry(r,r,len,12),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const towers=fixtures.map(([x,z],i)=>{
  const base=new T.Group();base.position.set(x,0,z);base.rotation.y=Math.atan2(-x,-z);root.add(base);
  unitBox(base,[1.55,.15,2.15],[0,.40,0],dark);
  unitBox(base,[1.40,.86,1.94],[0,.88,-.03],yellow);
  unitBox(base,[1.44,.08,1.98],[0,1.34,-.03],yellow);
  unitBox(base,[.035,.58,1.18],[.71,.87,.02],dark);
  unitBox(base,[.04,.49,1.06],[.735,.87,.02],yellow);
  unitBox(base,[.06,.10,.12],[.77,.9,-.33],dark);
  for(let j=0;j<7;j++)unitBox(base,[.035,.047,.52],[-.71,.58+j*.08,-.3],dark);
  for(const s of [-1,1]){
   const wheel=rod(base,.36,.24,[s*.83,.36,.08],rubber);wheel.rotation.z=Math.PI/2;
   const hub=rod(base,.20,.26,[s*.84,.36,.08],steel);hub.rotation.z=Math.PI/2;
   for(const k of [-.75,.78]){unitBox(base,[.73,.095,.12],[s*.92,.32,k],steel);rod(base,.037,.34,[s*1.23,.18,k],steel);unitBox(base,[.23,.04,.23],[s*1.23,.02,k],dark);}
  }
  unitBox(base,[.16,.12,1.15],[0,.36,1.52],steel);rod(base,.10,.11,[0,.38,2.09],dark);
  unitBox(base,[.11,.10,.09],[0,.32,1.94],yellow);
  const crank=new T.Group();crank.position.set(.79,1.01,-.53);base.add(crank);rod(crank,.03,.18,[0,0,0],steel).rotation.z=Math.PI/2;unitBox(crank,[.08,.26,.055],[.09,.12,0],steel);rod(crank,.045,.15,[.16,.24,0],dark).rotation.z=Math.PI/2;
  rod(base,.105,1.20,[0,1.53,-.64],steel);
  const mast1=rod(base,.077,1.35,[0,2.10,-.64],steel),mast2=rod(base,.053,1.35,[0,2.45,-.64],steel);
  const head=new T.Group();head.position.set(0,2.35,-.64);base.add(head);unitBox(head,[1.64,.075,.09],[0,0,0],steel);
  const tilt=new T.Group();tilt.rotation.x=.62;head.add(tilt);
  for(const xx of [-.61,-.20,.20,.61]){
   const lamp=new T.Group();lamp.position.set(xx,.10,0);tilt.add(lamp);
   unitBox(lamp,[.37,.29,.20],[0,0,0],dark);unitBox(lamp,[.31,.22,.025],[0,0,.112],reflector);
   for(const v of [-.105,0,.105])unitBox(lamp,[.016,.20,.018],[v,0,.133],steel);
  }
  const light=new T.SpotLight(0xfff0d9,0,43,Math.PI/3.35,.72,1.1);
  light.name='diesel-floodlight-'+i;light.castShadow=false;const target=new T.Object3D();target.position.set(x*.15,0,z*.20);scene.add(light,target);light.target=target;
  const crew=makeMojoCrew(),worker=crew.actors[0];worker.root.position.set(1.43,0,-.53);worker.root.rotation.y=-Math.PI/2;worker.root.visible=false;base.add(worker.root);
  const point=new T.Vector3();return {base,crank,mast1,mast2,head,light,target,point,crew,worker};
 });
 let current=initialLighting();
 return {get state(){return current;},update(request:boolean,dt:number){current=stepLighting(current,request,dt);const f=smooth(current.mast);reflector.emissiveIntensity=current.powered?3.2:0;
  for(const t of towers){t.mast1.position.y=2.10+f*.86;t.mast2.position.y=2.45+f*1.88;t.head.position.y=2.35+f*2.74;t.crank.rotation.x=current.mast*14*Math.PI;t.worker.root.visible=current.mode==='raising'||current.mode==='lowering';if(t.worker.root.visible)t.worker.pose(current.mast*26,false,.32,.74,.77+.12*Math.sin(current.mast*26));t.head.getWorldPosition(t.point);t.light.position.copy(t.point);t.light.intensity=current.powered?110:0;}
  return current;
 },dispose(){for(const t of towers){t.crew.dispose();t.light.removeFromParent();t.target.removeFromParent();}}};
}
