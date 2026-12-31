import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';
import {driveBuggy} from './buggy-driver';
import {buildSiteArt} from '../truss/site-access-art';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {trainingKitArt} from './training-kit-art';

/** Game-only towable lighting props. The animation is illustrative, not operational training. */
export type LightingState = { mast: number; powered: boolean; mode: 'stowed'|'raising'|'lit'|'lowering' };
export const initialLighting = ():LightingState => ({mast:0,powered:false,mode:'stowed'});
export function stepLighting(previous:LightingState,requested:boolean,dt:number):LightingState {
 // Many small steps add up to a hair under 1, or leave a hair over 0: what shows as fully up is fully up, and what shows as down is down.
 let mast=T.MathUtils.clamp(previous.mast+(requested?1:-1)*Math.max(0,dt)/2.6,0,1);if(requested&&mast>=.9995)mast=1;else if(!requested&&mast<.0005)mast=0;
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
export type TowerSiteLayout={phase:'towing'|'fencing'|'parking'|'ready'|'lowering'|'returning'|'unfencing'|'collecting'|'returned';placed:number;panels:number;towing:number;fenceTeams:number;ready:boolean;buggiesParked?:number;buggiesMoving?:number;buggyWaiting?:boolean;buggyBlockedBy?:string};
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
/** Game-only site crew parking. The marked bays share the actual fictional
 * obstacle registry with the plant and barrier crew. */
export const BUGGY_PARK_BAYS=[{x:41.8,z:-34.6},{x:39.5,z:-34.6},{x:37.2,z:-34.6},{x:34.9,z:-34.6}] as const;
export type BuggyPose={x:number;z:number;yaw:number};
type BuggyPoint={x:number;z:number};
export type BuggyTraffic={solids:readonly TowerPedestrianSolid[];dispatch?:boolean};
export type TowerWorkProgress={elapsed:number;parking:number[];lighting:LightingState};
const wp=(x:number,z:number):BuggyPoint=>({x,z});
const eastApproach=[wp(27.4,20),wp(27.4,-8.5),wp(24,-13),wp(24,-19),wp(27.4,-24.2),wp(33.6,-29.5)];
export const BUGGY_PARK_WAYPOINTS=TOWER_POCKETS.map((p,i)=>{
 const begin=wp(p.parkX,p.parkZ);
 const route=i===0?[wp(-24,-15.8),wp(-24,-13),wp(-28.4,-8.5),wp(-28.4,19),wp(-28.4,24.3),wp(-24,24.3),wp(24,24.3),...eastApproach]:
 i===1?[wp(24,-15.8),wp(24,-19),wp(27.4,-24.2),wp(33.6,-29.5)]:
 i===2?[wp(-5.3,17.85),wp(-5.3,24.3),wp(24,24.3),...eastApproach]:
 [wp(5.3,17.85),wp(5.3,24.3),wp(24,24.3),...eastApproach];
 const bay=BUGGY_PARK_BAYS[i];return [begin,...route,wp(bay.x,-29.5),wp(bay.x,bay.z)];
});
const dist=(a:BuggyPoint,b:BuggyPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a:BuggyPoint,b:BuggyPoint,t:number)=>wp(T.MathUtils.lerp(a.x,b.x,t),T.MathUtils.lerp(a.z,b.z,t));
function buggyRoute(points:readonly BuggyPoint[]){
 const path=[points[0]];
 for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],r=Math.min(1.1,dist(a,b)*.28,dist(b,c)*.28),start=mix(b,a,r/dist(a,b)),end=mix(b,c,r/dist(b,c));path.push(start);for(let j=1;j<=8;j++){const t=j/8;path.push(mix(mix(start,b,t),mix(b,end,t),t));}}
 path.push(points[points.length-1]);const distances=[0];for(let i=1;i<path.length;i++)distances.push(distances[i-1]+dist(path[i-1],path[i]));
 return {path,distances,length:distances[distances.length-1]};
}
const buggyRoutes=BUGGY_PARK_WAYPOINTS.map(buggyRoute);
export const BUGGY_ROUTE_LENGTHS=buggyRoutes.map(r=>r.length);
function routePoint(i:number,d:number):BuggyPoint{const r=buggyRoutes[i],n=T.MathUtils.clamp(d,0,r.length);let j=r.distances.findIndex(v=>v>=n);if(j<=0)return r.path[0];return mix(r.path[j-1],r.path[j],(n-r.distances[j-1])/Math.max(.00001,r.distances[j]-r.distances[j-1]));}
export function buggyRoutePose(i:number,d:number):BuggyPose{const p=routePoint(i,d),a=routePoint(i,d-.12),b=routePoint(i,d+.12);return {...p,yaw:Math.atan2(b.x-a.x,b.z-a.z)};}
function buggySolid(id:string,p:BuggyPose):TowerPedestrianSolid{return {id,x:p.x,z:p.z,halfX:.78,halfZ:1.62,yaw:p.yaw};}
function axes(yaw:number){return [{x:Math.cos(yaw),z:-Math.sin(yaw)},{x:Math.sin(yaw),z:Math.cos(yaw)}];}
/** Room between two turned boxes along their widest open side; below nought it is how deep one stands in the other. */
export function bodyGap(a:TowerPedestrianSolid,b:TowerPedestrianSolid){
 const aa=axes(a.yaw??0),bb=axes(b.yaw??0),dot=(x:BuggyPoint,y:BuggyPoint)=>x.x*y.x+x.z*y.z,d=wp(b.x-a.x,b.z-a.z);
 return Math.max(...[...aa,...bb].map(v=>Math.abs(dot(d,v))-Math.abs(dot(aa[0],v))*a.halfX-Math.abs(dot(aa[1],v))*a.halfZ-Math.abs(dot(bb[0],v))*b.halfX-Math.abs(dot(bb[1],v))*b.halfZ));
}
export function buggyBodiesOverlap(a:TowerPedestrianSolid,b:TowerPedestrianSolid){
 const aa=axes(a.yaw??0),bb=axes(b.yaw??0),dot=(x:BuggyPoint,y:BuggyPoint)=>x.x*y.x+x.z*y.z,d=wp(b.x-a.x,b.z-a.z);
 return [...aa,...bb].every(v=>Math.abs(dot(d,v))<Math.abs(dot(aa[0],v))*a.halfX+Math.abs(dot(aa[1],v))*a.halfZ+Math.abs(dot(bb[0],v))*b.halfX+Math.abs(dot(bb[1],v))*b.halfZ-.00001);
}
function buggySweepObstruction(i:number,from:number,to:number,solids:readonly TowerPedestrianSolid[]){
 const n=Math.max(1,Math.ceil(Math.abs(to-from)/.14));for(let j=1;j<=n;j++){const body=buggySolid('tower-tug-'+i,buggyRoutePose(i,T.MathUtils.lerp(from,to,j/n)));const hit=solids.find(q=>q.id!==body.id&&buggyBodiesOverlap(body,q));if(hit)return hit.id;}return '';
}
export function buggySweepClear(i:number,from:number,to:number,solids:readonly TowerPedestrianSolid[]){return !buggySweepObstruction(i,from,to,solids);}
export function validTowerWorkProgress(p:unknown):p is TowerWorkProgress{
 if(!p||typeof p!=='object')return false;const s=p as TowerWorkProgress,l=s.lighting;
 return Number.isFinite(s.elapsed)&&s.elapsed>=0&&s.elapsed<=TOWER_SETUP_SECS&&Array.isArray(s.parking)&&s.parking.length===4&&s.parking.every((d,i)=>Number.isFinite(d)&&d>=0&&d<=BUGGY_ROUTE_LENGTHS[i]+.001)&&!!l&&Number.isFinite(l.mast)&&l.mast>=0&&l.mast<=1&&typeof l.powered==='boolean'&&['stowed','raising','lit','lowering'].includes(l.mode)&&(!l.powered||l.mast===1&&l.mode==='lit');
}
function compactCart(){
 const source=buildSiteArt('site-utility-cart'),root=new T.Group(),batches=new Map<T.Material,T.BufferGeometry[]>();
 source.updateMatrixWorld(true);source.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);const a=batches.get(o.material)??[];a.push(g);batches.set(o.material,a);o.geometry.dispose();});
 for(const [material,geos] of batches){const g=mergeGeometries(geos,false);geos.forEach(v=>v.dispose());if(g){const m=new T.Mesh(g,material.clone());m.castShadow=true;m.receiveShadow=true;root.add(m);}}
 root.name='site-crew-utility-tug';return root;
}
export function buildWorkingSiteLighting(scene:T.Scene,options?:{phase:TowerWorkPhase;prepared?:boolean;progress?:TowerWorkProgress}) {
 const root=new T.Group();root.name='towable-diesel-lighting-towers';scene.add(root);
 const steel=new T.MeshStandardMaterial({color:0xaeb9bf,metalness:.65,roughness:.38});
 const yellow=new T.MeshStandardMaterial({color:0xe2b629,metalness:.18,roughness:.55});
 const dark=new T.MeshStandardMaterial({color:0x303a42,metalness:.38,roughness:.6});
 const rubber=new T.MeshStandardMaterial({color:0x171c20,roughness:.92});
 const reflector=new T.MeshStandardMaterial({color:0xe1e6ed,metalness:.25,roughness:.28,emissive:0xe8f4ff,emissiveIntensity:0});
 const unitBox=(g:T.Group,d:number[],p:number[],m:T.Material)=>{const x=new T.Mesh(new T.BoxGeometry(d[0],d[1],d[2]),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const rod=(g:T.Group,r:number,len:number,p:number[],m:T.Material)=>{const x=new T.Mesh(new T.CylinderGeometry(r,r,len,12),m);x.position.set(p[0],p[1],p[2]);g.add(x);return x;};
 const cartTemplate=compactCart(),fenceRoot=new T.Group();fenceRoot.name='tower-protective-mesh-fencing';root.add(fenceRoot);
 const parkingRoot=new T.Group();parkingRoot.name='site-crew-buggy-parking';root.add(parkingRoot);
 const asphalt=new T.MeshStandardMaterial({color:0x8a9290,roughness:.9}),paint=new T.MeshStandardMaterial({color:0xefc450,roughness:.75});
 unitBox(parkingRoot,[9.3,.035,4.15],[38.35,.022,-34.6],asphalt);
 for(const bay of BUGGY_PARK_BAYS){for(const dx of [-1.13,1.13])unitBox(parkingRoot,[.055,.012,3.9],[bay.x+dx,.051,bay.z],paint);unitBox(parkingRoot,[2.26,.012,.06],[bay.x,.051,bay.z-1.92],paint);unitBox(parkingRoot,[2.26,.012,.06],[bay.x,.051,bay.z+1.92],paint);}
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d');if(ctx){ctx.fillStyle='#152b39';ctx.fillRect(0,0,1024,128);ctx.strokeStyle='#efc450';ctx.lineWidth=9;ctx.strokeRect(5,5,1014,118);ctx.fillStyle='#fff5d9';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 65px sans-serif';ctx.fillText('SITE CREW BUGGY PARK',512,65);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(8.85,1.1),new T.MeshBasicMaterial({map,side:T.DoubleSide}));sign.rotation.x=-Math.PI/2;sign.position.set(38.35,.064,-31.96);parkingRoot.add(sign);}}
 const templates=new Map<number,T.Group>();
 for(const width of [2.36,3.44]){const g=new T.Group();g.add(trainingKitArt('heras',width));for(const x of [-width/2+.08,width/2-.08]){const f=trainingKitArt('foot',.62);f.position.x=x;f.rotation.y=Math.PI/2;g.add(f);}templates.set(width,g);}
 const towers=TOWER_POCKETS.map((p,i)=>{
  const {x,z}=p,base=new T.Group();base.name='diesel-tower-'+i;base.position.set(x,0,z);base.rotation.y=p.yaw;root.add(base);
  const forward=new T.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw)),cart=cartTemplate.clone(true);root.add(cart);
  const driverCrew=makeMojoCrew('crew',1),driver=driverCrew.actors[0];driveBuggy(driver,cart);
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
 const restored=validTowerWorkProgress(options?.progress)?options!.progress:undefined;
 let current=restored?{...restored.lighting}:initialLighting(),elapsed=restored?.elapsed??(options?.phase==='complete'?0:options?.phase==='load-in'&&!options.prepared?0:TOWER_SETUP_SECS),lastPhase=options?.phase,layout=towerLayout(elapsed,options?.phase==='complete');
 let parking=restored?[...restored.parking]:BUGGY_ROUTE_LENGTHS.map(n=>elapsed>=TOWER_SETUP_SECS?n:0),moving=-1,buggyWaiting=false,buggyBlockedBy='',parkFocusSeconds=0;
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
   t.driver.root.visible=frame.park!==1;if(t.driver.root.visible&&animate)driveBuggy(t.driver);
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
 const syncBuggies=(animate=true)=>{
  for(const [i,t] of towers.entries()){
   const d=parking[i];if(d<=.0001){if(elapsed>=TOWER_SETUP_SECS){t.cart.position.set(t.p.parkX,0,t.p.parkZ);t.cart.rotation.y=t.p.parkYaw;t.driver.root.visible=false;}continue;}
   const pose=buggyRoutePose(i,d),returning=lastPhase==='complete'&&i===moving,turn=returning?Math.PI*smooth(unit((BUGGY_ROUTE_LENGTHS[i]-d-4.7)/2)):0;
   t.cart.position.set(pose.x,0,pose.z);t.cart.rotation.y=pose.yaw+turn;t.driver.root.visible=i===moving&&(returning||d<BUGGY_ROUTE_LENGTHS[i]);if(animate&&t.driver.root.visible)driveBuggy(t.driver);
   if(i===moving&&animate)focus=t.cart.position.clone().add(new T.Vector3(0,.7,0));
  }
 };
 const advanceBuggies=(dt:number,returning:boolean,traffic?:BuggyTraffic)=>{
  const order=returning?[3,2,1,0]:[0,1,2,3];moving=order.find(i=>returning?parking[i]>.0001:parking[i]<BUGGY_ROUTE_LENGTHS[i]-.0001)??-1;buggyWaiting=false;buggyBlockedBy='';
  if(moving<0){syncBuggies(false);if(!returning&&parkFocusSeconds>0){focus=new T.Vector3(38.35,.65,-34.4);parkFocusSeconds=Math.max(0,parkFocusSeconds-dt);}return;}
  const i=moving,from=parking[i],goal=T.MathUtils.clamp(from+(returning?-1:1)*Math.max(0,dt)*8.5,0,BUGGY_ROUTE_LENGTHS[i]);
  let next=from;const n=Math.max(1,Math.ceil(Math.abs(goal-from)/.14));for(let k=1;k<=n;k++){const candidate=T.MathUtils.lerp(from,goal,k/n),hit=buggySweepObstruction(i,next,candidate,traffic?.solids??[]);if(hit){buggyWaiting=true;buggyBlockedBy=hit;break;}next=candidate;}
  parking[i]=next;syncBuggies(true);if(!returning&&parking.every((d,j)=>d>=BUGGY_ROUTE_LENGTHS[j]-.0001))parkFocusSeconds=3.5;
  if(returning&&next<=.0001){const p=TOWER_POCKETS[i],t=towers[i];t.cart.position.set(p.parkX,0,p.parkZ);t.cart.rotation.y=p.parkYaw;t.driver.root.visible=false;}
  if((returning&&next<=.0001)||(!returning&&next>=BUGGY_ROUTE_LENGTHS[i]-.0001))moving=-1;
 };
 const applyWorkLayout=(recovering:boolean)=>{
  const parked=parking.filter((d,i)=>d>=BUGGY_ROUTE_LENGTHS[i]-.0001).length;
  layout={...towerLayout(elapsed,recovering,current.mast),buggiesParked:parked,buggiesMoving:moving<0?0:1,buggyWaiting,buggyBlockedBy};
  if(!recovering&&elapsed>=TOWER_SETUP_SECS&&parked<4)layout={...layout,phase:'parking',ready:false};
  if(recovering&&current.mast===0&&parking.some(d=>d>.0001))layout={...layout,phase:'returning',ready:false};
  if(recovering)layout={...layout,ready:false};
 };
 applyLayout(elapsed,false);syncBuggies(false);applyWorkLayout(lastPhase==='complete');
 return {get workProgress():TowerWorkProgress{return {elapsed,parking:[...parking],lighting:{...current}};},get state(){return current;},get layout(){return layout;},get focus(){return focus?.clone()??null;},
 getMovingCartSolids():TowerPedestrianSolid[]{return moving<0?[]:[buggySolid('tower-tug-'+moving,{x:towers[moving].cart.position.x,z:towers[moving].cart.position.z,yaw:towers[moving].cart.rotation.y})];},
 getPedestrianSolids():TowerPedestrianSolid[]{const result:TowerPedestrianSolid[]=[];for(const [i,t] of towers.entries()){
  const mid=t.base.position.clone().addScaledVector(t.forward,.5);result.push({id:'tower-'+i,x:mid.x,z:mid.z,halfX:.93,halfZ:1.59,yaw:t.base.rotation.y});
  result.push({id:'tower-tug-'+i,x:t.cart.position.x,z:t.cart.position.z,halfX:.78,halfZ:1.62,yaw:t.cart.rotation.y});
  for(const [j,panel] of t.panels.entries())if(panel.visible)result.push({id:'tower-fence-'+i+'-'+j,x:panel.position.x,z:panel.position.z,halfX:TOWER_PANEL_LAYOUT[j].width/2,halfZ:.15,yaw:panel.rotation.y});
 }return result;},
 update(request:boolean,dt:number,phase?:TowerWorkPhase,traffic?:BuggyTraffic){
  if(phase==='load-in'&&lastPhase==='complete'){elapsed=0;current=initialLighting();parking=BUGGY_ROUTE_LENGTHS.map(()=>0);moving=-1;parkFocusSeconds=0;buggyWaiting=false;buggyBlockedBy='';applyLayout(elapsed,false);}
  lastPhase=phase??lastPhase;
  const recovering=phase==='complete',before=elapsed,beforeMast=current.mast,step=Math.max(0,dt);let remaining=step;
  focus=null;
  if(phase&&!recovering&&elapsed<TOWER_SETUP_SECS){const advance=Math.min(remaining,TOWER_SETUP_SECS-elapsed);elapsed+=advance;remaining-=advance;applyLayout(elapsed);}
  if(phase&&!recovering&&elapsed>=TOWER_SETUP_SECS&&remaining>0&&traffic?.dispatch!==false)advanceBuggies(remaining,false,traffic);
  current=stepLighting(current,request&&!recovering&&(phase===undefined||elapsed>=TOWER_SETUP_SECS&&parking.every((d,i)=>d>=BUGGY_ROUTE_LENGTHS[i]-.0001)),dt);
  if(recovering&&current.mast===0){
   remaining=Math.max(0,step-beforeMast*2.6);
   if(parking.some(d=>d>.0001))advanceBuggies(remaining,true,traffic);
   else if(remaining>0){elapsed=Math.max(0,elapsed-remaining);moving=-1;applyLayout(elapsed);}
  }
  if(!focus&&(current.mode==='raising'||current.mode==='lowering'))focus=towers[3].base.position.clone().add(new T.Vector3(0,1.7,0));
  if(before!==elapsed&&phase===undefined)applyLayout(elapsed);applyWorkLayout(recovering);
  const f=smooth(current.mast);reflector.emissiveIntensity=current.powered?3.2:0;
  for(const t of towers){t.mast1.position.y=2.10+f*.86;t.mast2.position.y=2.45+f*1.88;t.head.position.y=2.35+f*2.74;t.crank.rotation.x=current.mast*14*Math.PI;t.worker.root.visible=current.mode==='raising'||current.mode==='lowering';if(t.worker.root.visible)t.worker.pose(current.mast*26,false,.32,.74,.77+.12*Math.sin(current.mast*26));t.head.getWorldPosition(t.point);t.light.position.copy(t.point);t.light.intensity=current.powered?110:0;}
  return current;
 },dispose(){for(const t of towers){t.crew.dispose();t.driverCrew.dispose();t.fenceCrew.dispose();t.light.removeFromParent();t.target.removeFromParent();}}};
}
