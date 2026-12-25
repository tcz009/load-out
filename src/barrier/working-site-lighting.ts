import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';
import {buildSiteArt} from '../truss/site-access-art';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {trainingKitArt} from './training-kit-art';

/** Game-only towable lighting props. The animation is illustrative, not operational training. */
export type LightingState = { mast: number; powered: boolean; mode: 'stowed'|'raising'|'lit'|'lowering' };
export const initialLighting = ():LightingState => ({mast:0,powered:false,mode:'stowed'});
export function stepLighting(previous:LightingState,requested:boolean,dt:number):LightingState {
 const mast=T.MathUtils.clamp(previous.mast+(requested?1:-1)*Math.max(0,dt)/2.6,0,1);
 const powered=requested&&mast===1;
 return {mast,powered,mode:powered?'lit':requested?'raising':mast>0?'lowering':'stowed'};
}
const smooth=(v:number)=>v*v*(3-2*v);
/** Fictional tower pockets: the staging routes remain on the grass between
 * the stage/FOH and service-road markings; no machinery/safety specification. */
export const TOWER_POCKETS=[
 {x:-17.8,z:-19.6,sx:-17.8,sz:-22.55,yaw:0,parkX:-17.8,parkZ:-15.8,parkYaw:-Math.PI/2},
 {x:17.8,z:-19.6,sx:17.8,sz:-22.55,yaw:0,parkX:17.8,parkZ:-15.8,parkYaw:Math.PI/2},
 {x:-14.5,z:17.85,sx:-18.0,sz:17.85,yaw:Math.PI/2,parkX:-8.3,parkZ:17.85,parkYaw:Math.PI/2},
 {x:14.5,z:17.85,sx:18.0,sz:17.85,yaw:-Math.PI/2,parkX:8.3,parkZ:17.85,parkYaw:-Math.PI/2},
] as const;
const TOW_SECS=3.8,PARK_SECS=1.2,PANEL_SECS=.72,TOWER_DELAY=.60;
export const TOWER_PANEL_LAYOUT=[
 {x:-1.72,z:-1.18,yaw:Math.PI/2,width:2.36,nx:-1,nz:0},
 {x:1.72,z:-1.18,yaw:Math.PI/2,width:2.36,nx:1,nz:0},
 {x:-1.72,z:1.18,yaw:Math.PI/2,width:2.36,nx:-1,nz:0},
 {x:1.72,z:1.18,yaw:Math.PI/2,width:2.36,nx:1,nz:0},
 {x:0,z:-2.36,yaw:0,width:3.44,nx:0,nz:-1},
 {x:0,z:2.36,yaw:0,width:3.44,nx:0,nz:1},
] as const;
export const TOWER_SETUP_SECS=TOW_SECS+PARK_SECS+PANEL_SECS*TOWER_PANEL_LAYOUT.length+TOWER_DELAY*(TOWER_POCKETS.length-1);
export type TowerWorkPhase='load-in'|'show'|'strike'|'complete';
export type TowerSiteLayout={phase:'towing'|'fencing'|'ready'|'lowering'|'unfencing'|'collecting'|'returned';placed:number;panels:number;towing:number;fenceTeams:number;ready:boolean};
const unit=(n:number)=>T.MathUtils.clamp(n,0,1);
export function towerWorkFrame(i:number,elapsed:number){
 const local=Math.max(0,elapsed-i*TOWER_DELAY),tow=unit(local/TOW_SECS),park=unit((local-TOW_SECS)/PARK_SECS);
 const panels=TOWER_PANEL_LAYOUT.map((_,j)=>unit((local-TOW_SECS-PARK_SECS-j*PANEL_SECS)/PANEL_SECS));
 return {tow,park,panels};
}
export function towerLayout(elapsed:number,returning=false,mast=0):TowerSiteLayout{
 const frames=TOWER_POCKETS.map((_,i)=>towerWorkFrame(i,elapsed)),placed=frames.filter(f=>f.tow===1).length;
 const panels=frames.reduce((n,f)=>n+f.panels.filter(v=>v===1).length,0),towing=frames.filter(f=>f.tow>0&&f.tow<1).length;
 const fenceTeams=frames.filter(f=>f.panels.some(v=>v>0&&v<1)).length;
 const ready=elapsed>=TOWER_SETUP_SECS;
 const phase=returning?(mast>0?'lowering':elapsed<=0?'returned':panels>0||fenceTeams>0?'unfencing':'collecting'):(ready?'ready':placed===4&&panels<TOWER_PANEL_LAYOUT.length*4?'fencing':'towing');
 return {phase,placed,panels,towing,fenceTeams,ready};
}
/** Shared visual footprint for game actor routing, not real clearance data. */
export type TowerPedestrianSolid={id:string;x:number;z:number;halfX:number;halfZ:number;yaw?:number};
function compactCart(){
 const source=buildSiteArt('site-utility-cart'),root=new T.Group(),batches=new Map<T.Material,T.BufferGeometry[]>();
 source.updateMatrixWorld(true);source.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);const a=batches.get(o.material)??[];a.push(g);batches.set(o.material,a);o.geometry.dispose();});
 for(const [material,geos] of batches){const g=mergeGeometries(geos,false);geos.forEach(v=>v.dispose());if(g){const m=new T.Mesh(g,material.clone());m.castShadow=true;m.receiveShadow=true;root.add(m);}}
 root.name='site-crew-utility-tug';return root;
}
export function buildWorkingSiteLighting(scene:T.Scene,options?:{phase:TowerWorkPhase;prepared?:boolean}) {
 const root=new T.Group();root.name='towable-diesel-lighting-towers';scene.add(root);
 const steel=new T.MeshStandardMaterial({color:0xaeb9bf,metalness:.65,roughness:.38});
 const yellow=new T.MeshStandardMaterial({color:0xe2b629,metalness:.18,roughness:.55});
 const dark=new T.MeshStandardMaterial({color:0x303a42,metalness:.38,roughness:.6});
 const rubber=new T.MeshStandardMaterial({color:0x171c20,roughness:.92});
 const reflector=new T.MeshStandardMaterial({color:0xe1e6ed,metalness:.25,roughness:.28,emissive:0xe8f4ff,emissiveIntensity:0});
 const unitBox=(g:T.Group,d:number[],p:number[],m:T.Material)=>{const x=new T.Mesh(new T.BoxGeometry(d[0],d[1],d[2]),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const rod=(g:T.Group,r:number,len:number,p:number[],m:T.Material)=>{const x=new T.Mesh(new T.CylinderGeometry(r,r,len,12),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const cartTemplate=compactCart(),fenceRoot=new T.Group();fenceRoot.name='tower-protective-mesh-fencing';root.add(fenceRoot);
 const templates=new Map<number,T.Group>();
 for(const width of [2.36,3.44]){const g=new T.Group();g.add(trainingKitArt('heras',width));for(const x of [-width/2+.08,width/2-.08]){const f=trainingKitArt('foot',.62);f.position.x=x;f.rotation.y=Math.PI/2;g.add(f);}templates.set(width,g);}
 const towers=TOWER_POCKETS.map((p,i)=>{
  const {x,z}=p,base=new T.Group();base.name='diesel-tower-'+i;base.position.set(x,0,z);base.rotation.y=p.yaw;root.add(base);
  const forward=new T.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw)),cart=cartTemplate.clone(true);root.add(cart);
  const driverCrew=makeMojoCrew('crew',1),driver=driverCrew.actors[0];driver.root.scale.setScalar(.77);driver.root.position.set(-.30,.51,.11);driver.pose(0,false,1,.86,1);cart.add(driver.root);
  const fenceCrew=makeMojoCrew(),panels=TOWER_PANEL_LAYOUT.map((f,j)=>{
   const group=templates.get(f.width)!.clone(true);group.name='tower-'+i+'-heras-panel-'+j;group.visible=false;fenceRoot.add(group);return group;
  });
  for(const a of fenceCrew.actors){a.root.visible=false;root.add(a.root);}
  const wheels:T.Mesh[]=[];const supports:T.Group[]=[];
  unitBox(base,[1.55,.15,2.15],[0,.40,0],dark);
  unitBox(base,[1.40,.86,1.94],[0,.88,-.03],yellow);
  unitBox(base,[1.44,.08,1.98],[0,1.34,-.03],yellow);
  unitBox(base,[.035,.58,1.18],[.71,.87,.02],dark);
  unitBox(base,[.04,.49,1.06],[.735,.87,.02],yellow);
  unitBox(base,[.06,.10,.12],[.77,.9,-.33],dark);
  for(let j=0;j<7;j++)unitBox(base,[.035,.047,.52],[-.71,.58+j*.08,-.3],dark);
  for(const s of [-1,1]){
   const wheel=rod(base,.36,.24,[s*.83,.36,.08],rubber);wheel.rotation.z=Math.PI/2;wheels.push(wheel);
   const hub=rod(base,.20,.26,[s*.84,.36,.08],steel);hub.rotation.z=Math.PI/2;wheels.push(hub);
   const support=new T.Group();support.position.x=s*.68;base.add(support);supports.push(support);for(const k of [-.75,.78]){unitBox(support,[.73,.095,.12],[s*.24,.32,k],steel);rod(support,.037,.34,[s*.55,.18,k],steel);unitBox(support,[.23,.04,.23],[s*.55,.02,k],dark);}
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
  const point=new T.Vector3();return {p,base,cart,driverCrew,driver,forward,fenceCrew,panels,wheels,supports,crank,mast1,mast2,head,light,target,point,crew,worker};
 });
 let current=initialLighting(),elapsed=options?.phase==='complete'?0:options?.phase==='load-in'&&!options.prepared?0:TOWER_SETUP_SECS,lastPhase=options?.phase,layout=towerLayout(elapsed,options?.phase==='complete');
 const v=new T.Vector3(),axis=new T.Vector3(0,1,0),side=new T.Vector3(),front=new T.Vector3(),panelAt=new T.Vector3(),start=new T.Vector3(),normal=new T.Vector3(),grip=new T.Vector3();
 let focus:T.Vector3|null=null;
 const applyLayout=(time:number,animate=true)=>{
  focus=null;
  for(const [i,t] of towers.entries()){
   const frame=towerWorkFrame(i,time),{p}=t,travel=smooth(frame.tow),parking=smooth(frame.park);
   t.base.position.set(T.MathUtils.lerp(p.sx,p.x,travel),0,T.MathUtils.lerp(p.sz,p.z,travel));t.base.rotation.y=p.yaw;
   for(const wheel of t.wheels)wheel.rotation.x=Math.hypot(p.x-p.sx,p.z-p.sz)*travel/.36;
   for(const s of t.supports){s.scale.x=.38+.62*parking;s.position.y=.23*(1-parking);}
   start.copy(t.base.position).addScaledVector(t.forward,3.67);
   t.cart.position.set(T.MathUtils.lerp(start.x,p.parkX,parking),0,T.MathUtils.lerp(start.z,p.parkZ,parking));
   // The tow point meets the actual rear of the utility vehicle during travel.
   t.cart.rotation.y=p.yaw+Math.atan2(Math.sin(p.parkYaw-p.yaw),Math.cos(p.parkYaw-p.yaw))*parking;
   t.driver.root.visible=frame.park!==1;if(t.driver.root.visible&&animate)t.driver.pose(time*4,false,1,.86,1);
   for(const a of t.fenceCrew.actors)a.root.visible=false;
   if(frame.tow>0&&frame.tow<1&&!focus)focus=t.base.position.clone().lerp(t.cart.position,.42).add(new T.Vector3(0,1,0));
   for(const [j,f] of TOWER_PANEL_LAYOUT.entries()){
    const u=frame.panels[j],panel=t.panels[j];panel.visible=u>0;if(!panel.visible)continue;
    const carry=1-smooth(u),rise=Math.sin(Math.PI*u)*.26;
    normal.set(f.nx,0,f.nz).applyAxisAngle(axis,p.yaw);panelAt.set(f.x,0,f.z).applyAxisAngle(axis,p.yaw).add(new T.Vector3(p.x,0,p.z));
    // The road-side piece is fitted from the grassy inside of its game pocket, never across a driving lane.
    const roadFacing=p.z>0?normal.z>.8:Math.abs(normal.x)>.8&&Math.sign(normal.x)===Math.sign(p.x);if(roadFacing)normal.negate();
    panel.position.copy(panelAt).addScaledVector(normal,(roadFacing?.17:.55)*carry);panel.position.y=rise;panel.rotation.set(-(roadFacing?.10:.20)*carry,p.yaw+f.yaw,0);
    if(u<1){side.set(Math.cos(panel.rotation.y),0,-Math.sin(panel.rotation.y));front.copy(normal);
     for(const [k,a] of t.fenceCrew.actors.entries()){grip.copy(panel.position).addScaledVector(side,(k?1:-1)*Math.min(.74,f.width*.31)).addScaledVector(front,roadFacing?.33:.46);grip.y=0;a.root.visible=true;a.root.position.copy(grip);a.root.rotation.y=Math.atan2(-normal.x,-normal.z);if(animate)a.pose(time*9+k*Math.PI,true,1-smooth(rise/.26),1,.64+rise);}
     if(!focus)focus=panel.position.clone().add(new T.Vector3(0,1,0));
    }
   }
  }
 };
 applyLayout(elapsed,false);
 return {get state(){return current;},get layout(){return layout;},get focus(){return focus?.clone()??null;},
 getPedestrianSolids():TowerPedestrianSolid[]{const result:TowerPedestrianSolid[]=[];for(const [i,t] of towers.entries()){
  const mid=t.base.position.clone().addScaledVector(t.forward,.5);result.push({id:'tower-'+i,x:mid.x,z:mid.z,halfX:.93,halfZ:1.59,yaw:t.base.rotation.y});
  result.push({id:'tower-tug-'+i,x:t.cart.position.x,z:t.cart.position.z,halfX:.78,halfZ:1.62,yaw:t.cart.rotation.y});
  for(const [j,panel] of t.panels.entries())if(panel.visible)result.push({id:'tower-fence-'+i+'-'+j,x:panel.position.x,z:panel.position.z,halfX:TOWER_PANEL_LAYOUT[j].width/2,halfZ:.15,yaw:panel.rotation.y});
 }return result;},
 update(request:boolean,dt:number,phase?:TowerWorkPhase){
  if(phase==='load-in'&&lastPhase==='complete'){elapsed=0;current=initialLighting();}
  lastPhase=phase??lastPhase;
  const recovering=phase==='complete';const before=elapsed;
  if(phase&&!recovering)elapsed=Math.min(TOWER_SETUP_SECS,elapsed+Math.max(0,dt));
  current=stepLighting(current,request&&(phase===undefined||elapsed>=TOWER_SETUP_SECS),dt);
  if(recovering&&current.mast===0)elapsed=Math.max(0,elapsed-Math.max(0,dt));
  layout=towerLayout(elapsed,recovering,current.mast);
  if(before!==elapsed)applyLayout(elapsed);else focus=(current.mode==='raising'||current.mode==='lowering')?towers[3].base.position.clone().add(new T.Vector3(0,1.7,0)):null;
  const f=smooth(current.mast);reflector.emissiveIntensity=current.powered?3.2:0;
  for(const t of towers){t.mast1.position.y=2.10+f*.86;t.mast2.position.y=2.45+f*1.88;t.head.position.y=2.35+f*2.74;t.crank.rotation.x=current.mast*14*Math.PI;t.worker.root.visible=current.mode==='raising'||current.mode==='lowering';if(t.worker.root.visible)t.worker.pose(current.mast*26,false,.32,.74,.77+.12*Math.sin(current.mast*26));t.head.getWorldPosition(t.point);t.light.position.copy(t.point);t.light.intensity=current.powered?110:0;}
  return current;
 },dispose(){for(const t of towers){t.crew.dispose();t.driverCrew.dispose();t.fenceCrew.dispose();t.light.removeFromParent();t.target.removeFromParent();}}};
}
