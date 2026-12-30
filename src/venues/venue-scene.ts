import {smallPicture} from '../assets/small-picture';
import {disposeSceneResources} from '../render/dispose-scene';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as T from 'three';
import {batchStaticMeshes} from '../render/scene-performance';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {grassTexture,woodland,nightSky,audienceMesh,easeReveal} from '../render/event-scenery';
import {showCue,SHOW_COLORS,DAYLIGHT,NIGHTLIGHT,makeBeamTexture,makeGlowTexture,showBeamMaterial,makeLightPool} from '../render/show-presentation';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {fitRigArt,kitModel} from '../truss/kit-models';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {equipmentSnapshotGroup} from '../render/equipment-models';
import {makeRng} from '../game/rng';
import type {Placement,Vec} from '../festival/festival-layout';
import {expoBays,type VenueSpec} from './venue-plan';
import {exhibitionFloorPlan,exhibitionTV,boothWash,boothWashTexture} from './exhibition-visuals';
type Part=Placement&{step:number;order:number;count:number};
type MeshTemplate={geometry:T.BufferGeometry;material:T.Material|T.Material[]};
type Template={size:T.Vector3;meshes:MeshTemplate[];root:T.Group;shared:boolean};
const ROOT=PUBLIC_BASE_URL;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
const url=(id:string)=>FESTIVAL_MODEL_URLS[id]??(KIT_MODEL_URLS as Record<string,string>)[id]??ROOT+'assets/festival-kit/models/'+id+'.glb';
function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d')!);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t;}
export class VenueScene{
 readonly group=new T.Group();readonly crowd=new T.Group();private readonly materials=new Map<string,T.MeshStandardMaterial>();
 private readonly templates=new Map<string,Template>();private readonly inst:{p:Part[];t:Template;meshes:T.InstancedMesh[]}[]=[];private readonly dummy=new T.Object3D();
 private readonly shared=new Set<T.BufferGeometry|T.Material|T.Texture>();private readonly owned=new Set<{dispose():void}>();
 private readonly pools:T.Mesh[]=[];private readonly glows:T.Sprite[]=[];private reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 private readonly lamps:{mesh:T.Mesh;from:T.Vector3;to:T.Vector3;phase:number}[]=[];private readonly screens:T.Mesh[]=[];private readonly people:T.Group[]=[];
 private readonly fohPlatform=new T.Group();private readonly expoSigns:{mesh:T.Mesh;step:number}[]=[];private deckSun?:T.DirectionalLight;private hemi?:T.HemisphereLight;private rim?:T.DirectionalLight;private env?:T.WebGLRenderTarget;
 private hallWalls:{group:T.Group;axis:'x'|'z';sign:number;edge:number}[]=[];private hallRoof?:T.Group;private hallHeight=0;private staticLights:T.PointLight[]=[];private current=0;private age=9;private animating=false;private show=false;private disposed=false;private readonly rng;private lastNightUpdate=0;
 private boothWashes:T.Mesh[]=[];private sky?:ReturnType<typeof nightSky>;private audience?:ReturnType<typeof audienceMesh>;private showAge=0;private twilight=new T.Color();private visualFog?:T.Fog;
 private readonly day=new T.Color('#9ab9d2');private readonly night=new T.Color('#071221');
 constructor(private readonly spec:VenueSpec,private readonly creative=false){this.rng=makeRng(spec.seed^0xa91bfed);}
 private material(c:string,metalness=0,roughness=.85){const key=c+'/'+metalness+'/'+roughness;let m=this.materials.get(key);if(!m){m=new T.MeshStandardMaterial({color:c,metalness,roughness});this.materials.set(key,m);this.owned.add(m);}return m;}
 private box(g:T.Object3D,size:Vec,p:Vec,c:string,rot=0){const geo=new T.BoxGeometry(...size);this.owned.add(geo);const m=new T.Mesh(geo,this.material(c));m.position.set(...p);m.rotation.y=rot;g.add(m);return m;}
 private cylinder(g:T.Object3D,a:Vec,b:Vec,r:number,c:string){const from=V(...a),to=V(...b),d=to.clone().sub(from),geo=new T.CylinderGeometry(r,r,d.length(),8);this.owned.add(geo);const o=new T.Mesh(geo,this.material(c,.45));o.position.copy(from).lerp(to,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(o);return o;}
 private local(x:number,y:number,z:number):Vec{const a=this.spec.stageYaw,[cx,,cz]=this.spec.stageCenter;return [cx+Math.cos(a)*x+Math.sin(a)*z,y,cz-Math.sin(a)*x+Math.cos(a)*z];}
 async init(scene:T.Scene,renderer:T.WebGLRenderer,alive:()=>boolean){
  scene.background=this.twilight.copy(this.day);this.visualFog=new T.Fog(this.day,96,270);scene.fog=this.visualFog;scene.add(this.group,this.crowd);
  this.hemi=new T.HemisphereLight(0xe7f5ff,0x6e8965,1.4);scene.add(this.hemi);
  this.deckSun=new T.DirectionalLight(0xffe6c7,2.2);this.deckSun.position.set(-37,65,36);scene.add(this.deckSun);
  this.rim=new T.DirectionalLight(0x99b9fb,.6);this.rim.position.set(36,26,-40);scene.add(this.rim);
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();this.env=pm.fromScene(room,.04,.1,100,{size:64});room.dispose();pm.dispose();scene.environment=this.env.texture;scene.environmentIntensity=.55;
  this.terrain();if(this.spec.family==='stadium'||this.spec.family==='arena')this.stands();else if(this.spec.family==='expo')this.indoorHall();else this.openVenue();if(this.spec.family==='arena')this.indoorHall(true);for(const geometry of batchStaticMeshes(this.group))this.owned.add(geometry);
  if(!this.creative){if(this.spec.family!=='expo')this.createFoh();this.createCrowd();this.createNightShow();if(this.spec.family==='expo')this.createExpoSigns();}
  const parts=this.spec.tasks.flatMap((task,step)=>task.parts.map((p,order)=>({...p,step:step+1,order,count:task.parts.length})));
  const groups=new Map<string,Part[]>();for(const p of parts){const x=groups.get(p.id)??[];x.push(p);groups.set(p.id,x);}
  const ids=[...new Set([...groups.keys(),...this.spec.tasks.flatMap(t=>t.drive?[t.drive.cargoId]:[])])],loader=new GLTFLoader();
  for(let n=0;n<ids.length;n+=6){await Promise.all(ids.slice(n,n+6).map(async id=>{
   const cached=kitModel(id as keyof typeof KIT_MODEL_URLS);const shared=!!cached||id==='heras_fence'||id==='fence_foot';
   const root=cached?cached.clone(true):id==='heras_fence'||id==='fence_foot'?equipmentSnapshotGroup(id):(await loader.loadAsync(url(id))).scene;
   if(!alive()||this.disposed){if(!shared)disposeSceneResources(root);return;}
   if(!shared)fitRigArt(id,root);
   root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(root),size=b.getSize(V()),centre=b.getCenter(V());
   root.position.sub(V(centre.x,b.min.y,centre.z));root.updateMatrixWorld(true);
   const buckets=new Map<string,{m:T.Material|T.Material[];g:T.BufferGeometry[]}>();
   root.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(shared){this.shared.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)this.shared.add(t);}else{this.owned.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)this.owned.add(t);}}
    if(shared)this.shared.add(o.geometry);else this.owned.add(o.geometry);
    let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(g.index){const next=g.toNonIndexed();g.dispose();g=next;}g.deleteAttribute('tangent');g.deleteAttribute('uv1');
    const key=Array.isArray(o.material)?o.uuid:o.material.uuid+Object.keys(g.attributes).sort().join(',');const bucket:{m:T.Material|T.Material[];g:T.BufferGeometry[]}=buckets.get(key)??{m:o.material,g:[]};bucket.g.push(g);buckets.set(key,bucket);
   });
   const meshes:MeshTemplate[]=[];for(const bucket of buckets.values()){const merged=bucket.g.length>1?mergeGeometries(bucket.g,false):bucket.g[0];if(merged&&bucket.g.length>1)bucket.g.forEach(g=>g.dispose());for(const geometry of merged?[merged]:bucket.g){this.owned.add(geometry);meshes.push({geometry,material:bucket.m});}}
   const template={size,meshes,root,shared};this.templates.set(id,template);const items=groups.get(id);if(!items)return;
   const instances=meshes.map(m=>{const mesh=new T.InstancedMesh(m.geometry,m.material,items.length);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(mesh);return mesh;});this.inst.push({p:items,t:template,meshes:instances});
  }));if(!alive()||this.disposed)return;}
  this.setCheckpoint(this.current,true);this.group.updateMatrixWorld(true);
 }
 private terrain(){
  const {width:w,length:d,family}=this.spec;
  const indoor=family==='arena'||family==='expo';
  const turf=indoor?texture(256,256,c=>{c.fillStyle='#596370';c.fillRect(0,0,256,256);for(let i=0;i<3500;i++){c.fillStyle=i%2?'#74808b35':'#3b475230';c.fillRect(this.rng.next()*256,this.rng.next()*256,1.5,1.5);}}):grassTexture(this.spec.seed,w/8,d/8);
  turf.wrapS=turf.wrapT=T.RepeatWrapping;if(indoor)turf.repeat.set(w/6,d/6);this.owned.add(turf);
  const outer=turf.clone();outer.repeat.set((w+90)/8,(d+90)/8);this.owned.add(outer);
  const surrounding=new T.Mesh(new T.PlaneGeometry(w+90,d+90),new T.MeshStandardMaterial({map:outer,color:indoor?'#617082':'#94ab82',roughness:1}));surrounding.rotation.x=-Math.PI/2;surrounding.position.y=-.035;this.group.add(surrounding);this.owned.add(surrounding.geometry);this.owned.add(surrounding.material);
  const g=new T.PlaneGeometry(w,d);this.owned.add(g);
  const m=new T.MeshStandardMaterial({map:turf,color:indoor?'#c1c6d1':'#e3e6ca',roughness:1});this.owned.add(m);const pitch=new T.Mesh(g,m);pitch.rotation.x=-Math.PI/2;pitch.receiveShadow=true;this.group.add(pitch);
  if(!indoor){this.sky=nightSky(this.spec.seed,Math.max(w,d)*1.25);this.group.add(this.sky.points);for(const own of this.sky.owned)this.owned.add(own);}
  if(family==='stadium'){const extra=this.spec.standRows*1.7+14;const wood=woodland(w+extra,d+extra,this.spec.seed,this.spec.serviceStart);this.group.add(wood.group);wood.owned.forEach(o=>this.owned.add(o));}
  if(family==='stadium'){
   // Mown stripes, touchlines and centre circle before the floor cover goes in.
   for(let z=-d/2+3;z<d/2-2;z+=5)this.box(this.group,[w-.6,.007,2.45],[0,.007,z],'#91aa6c');
   const line='#e9e8d8';for(const x of [-w/2+.35,w/2-.35])this.box(this.group,[.10,.008,d-.7],[x,.016,0],line);
   for(const z of [-d/2+.35,0,d/2-.35])this.box(this.group,[w-.7,.008,.10],[0,.018,z],line);
   const ring=new T.RingGeometry(7.9,8.02,64);this.owned.add(ring);const centre=new T.Mesh(ring,this.material(line));centre.rotation.x=-Math.PI/2;centre.position.y=.022;this.group.add(centre);
   for(const s of [-1,1]){const z=s*(d/2-11.5);this.box(this.group,[24,.009,.10],[0,.019,z],line);for(const x of [-12,12])this.box(this.group,[.10,.009,11.15],[x,.019,s*(d/2-5.9)],line);}
  }
  if(family==='expo'){const plan=exhibitionFloorPlan(this.spec);this.group.add(plan.group);plan.owned.forEach(o=>this.owned.add(o));return;}
  const {serviceStart,serviceEnd}=this.spec;const dx=serviceStart[0]-serviceEnd[0],dz=serviceStart[2]-serviceEnd[2],a=Math.atan2(dx,dz);
  this.box(this.group,[4.3,.07,9],[serviceStart[0]+Math.sin(a)*3,.01,serviceStart[2]+Math.cos(a)*3],'#64717a',a);
  for(const s of [-1,1]){const x=serviceStart[0]+Math.cos(a)*s*2.3+Math.sin(a)*2,z=serviceStart[2]-Math.sin(a)*s*2.3+Math.cos(a)*2;this.box(this.group,[.2,3.5,.3],[x,1.75,z],'#c9d0d4');}
  this.box(this.group,[4.9,.32,2.5],[serviceStart[0]+Math.sin(a)*2,3.6,serviceStart[2]+Math.cos(a)*2],'#263a4a',a);
  this.sign('CREW LOAD-IN',5.2,.65,[serviceStart[0]+Math.sin(a)*.61,3.78,serviceStart[2]+Math.cos(a)*.61],a+Math.PI);
 }
 private sign(label:string,w:number,h:number,p:Vec,yaw:number){
  const tx=texture(1024,192,c=>{c.fillStyle='#1c2b42';c.fillRect(0,0,1024,192);c.strokeStyle='#b9bfcb';c.lineWidth=6;c.strokeRect(5,5,1014,182);c.fillStyle='#ffcf63';c.font='900 93px system-ui';c.textAlign='center';c.fillText(label.toUpperCase(),512,119,990);});
  const geo=new T.PlaneGeometry(w,h),m=new T.MeshBasicMaterial({map:tx});this.owned.add(tx);this.owned.add(geo);this.owned.add(m);const o=new T.Mesh(geo,m);o.position.set(...p);o.rotation.y=yaw;this.group.add(o);return o;
 }
 private stands(){
  const {width:w,length:d,standRows:rows,stadiumShape,standColor}=this.spec;
  const track=stadiumShape==='track'?7:2.5;
  if(stadiumShape==='track'){for(const a of [-1,1]){this.box(this.group,[7,.025,d+14],[a*(w/2+3.5),-.012,0],'#a56d57');this.box(this.group,[w,.025,7],[0,-.012,a*(d/2+3.5)],'#a56d57');}for(const x of [-1,1])for(let k=0;k<5;k++)this.box(this.group,[.065,.01,d+8],[x*(w/2+1+k*1.1),.022,0],'#ded7bc');for(const z of [-1,1])for(let k=0;k<5;k++)this.box(this.group,[w+8,.01,.065],[0,.022,z*(d/2+1+k*1.1)],'#ded7bc');}
  const seats:{p:Vec;yaw:number;color:string}[]=[],foot=.85,rise=.44;
  const corners=stadiumShape==='bowl'||stadiumShape==='arena';
  const lane=this.spec.serviceStart;const portalSide=Math.abs(lane[0]/w)>Math.abs(lane[2]/d)?'x':'z';
  const portalSign=portalSide==='x'?Math.sign(lane[0]):Math.sign(lane[2]);const portalCoord=portalSide==='x'?lane[2]:lane[0];
  for(const side of ['x','z'] as const)for(const sign of [-1,1]){
   const span=side==='x'?d:w,edge=(side==='x'?w:d)/2+track,angle=side==='x'?(sign>0?-Math.PI/2:Math.PI/2):(sign>0?Math.PI:0);
   const gap=portalSide===side&&portalSign===sign;
   for(let row=0;row<rows;row++){
    const depth=foot,off=edge+(row+.5)*foot,y=.22+row*rise;const make=(start:number,end:number)=>{
     if(end-start<.2)return;const p:Vec=side==='x'?[sign*off,y,(start+end)/2]:[(start+end)/2,y,sign*off];
     this.box(this.group,side==='x'?[depth,y*2,end-start]:[end-start,y*2,depth],p,'#8998a9');
     for(let along=start+.40;along<end-.15;along+=.67){if(Math.round((along+span/2)/.67)%17===0)continue;
      const q:Vec=side==='x'?[sign*off,y*2+.21,along]:[along,y*2+.21,sign*off];seats.push({p:q,yaw:angle,color:(row+Math.round(along))%11===0?'#b7c9dd':standColor});}
    };
    // The actual access tunnel is an opening in the seating, not a solid wall.
    if(gap&&row<5){make(-span/2,portalCoord-3);make(portalCoord+3,span/2);}else make(-span/2,span/2);
   }
   // Front fascia, rail and roof cantilever over rear seating rows.
   const outer=edge+rows*foot,h=.55+rows*rise*2;
   const wall:Vec=side==='x'?[sign*outer,h/2,0]:[0,h/2,sign*outer];
   this.box(this.group,side==='x'?[.20,h,span]:[span,h,.20],wall,'#344458');
   for(let a=-span/2+3;a<span/2;a+=7){const p:Vec=side==='x'?[sign*outer,h+1.7,a]:[a,h+1.7,sign*outer];this.box(this.group,[.25,3.4,.25],p,'#738092');}
   const roofDepth=stadiumShape==='arena'?5.7:stadiumShape==='bowl'?4.8:3.7;
   const roof:Vec=side==='x'?[sign*(outer-roofDepth/2),h+3.0,0]:[0,h+3.0,sign*(outer-roofDepth/2)];
   this.box(this.group,side==='x'?[roofDepth,.28,span+1]:[span+1,.28,roofDepth],roof,'#3c4f63');
   for(let q=-span/2+1;q<=span/2;q+=4.4){const x=side==='x'?sign*(outer-roofDepth):q,z=side==='x'?q:sign*(outer-roofDepth);this.box(this.group,[.19,.23,.19],[x,h+2.8,z],'#74859b');}
   this.sign(this.spec.name,Math.min(span*.45,24),1.1,side==='x'?[sign*(outer-roofDepth-.12),h+2.82,0]:[0,h+2.82,sign*(outer-roofDepth-.12)],angle);
   // A dark opening under the tiers where the load-in vehicles enter.
   if(gap){const p:Vec=side==='x'?[sign*(edge+.3),1.7,portalCoord]:[portalCoord,1.7,sign*(edge+.3)];const portal=this.box(this.group,side==='x'?[.06,3.3,5.9]:[5.9,3.3,.06],p,'#152733');portal.visible=true;}
  }
  if(corners)for(const sx of [-1,1])for(const sz of [-1,1]){
   for(let row=0;row<rows;row++){const r=track+(row+1)*foot,inner=r-foot,y=.22+row*rise;
    const a=sx===1?(sz===1?-Math.PI/2:0):(sz===1?-Math.PI:Math.PI/2),geo=new T.RingGeometry(inner,r,10,1,a,Math.PI/2);this.owned.add(geo);const o=new T.Mesh(geo,this.material('#8293a3'));o.rotation.x=-Math.PI/2;o.position.set(sx*w/2,y*2,sz*d/2);this.group.add(o);
    for(let ang=0;ang<Math.PI/2;ang+=.66/Math.max(r,1)){const angle=(sx===1?(sz===1?0:-Math.PI/2):(sz===1?Math.PI/2:Math.PI))+ang;const px=sx*w/2+Math.cos(angle)*(r-.3),pz=sz*d/2+Math.sin(angle)*(r-.3);seats.push({p:[px,y*2+.2,pz],yaw:Math.atan2(-Math.cos(angle),-Math.sin(angle)),color:standColor});}
   }
  }
  const baseGeo=new T.BoxGeometry(.51,.18,.48),backGeo=new T.BoxGeometry(.51,.43,.10);this.owned.add(baseGeo);this.owned.add(backGeo);
  const seatMat=this.material('#ffffff',0,.62),bases=new T.InstancedMesh(baseGeo,seatMat,seats.length),backs=new T.InstancedMesh(backGeo,seatMat,seats.length);
  for(const [i,s] of seats.entries()){this.dummy.rotation.set(0,s.yaw,0);this.dummy.scale.setScalar(1);this.dummy.position.set(...s.p);this.dummy.updateMatrix();bases.setMatrixAt(i,this.dummy.matrix);bases.setColorAt(i,new T.Color(s.color));this.dummy.position.add(V(0,.26,-.18).applyAxisAngle(V(0,1,0),s.yaw));this.dummy.updateMatrix();backs.setMatrixAt(i,this.dummy.matrix);backs.setColorAt(i,new T.Color(s.color));}
  this.group.add(bases,backs);
  for(const x of [-w/2-16,w/2+16])for(const z of [-d/2-12,d/2+12]){const h=rows*rise*2+12;this.cylinder(this.group,[x,0,z],[x,h,z],.22,'#b7bdc4');this.box(this.group,[4.2,.28,.28],[x,h,z],'#51697b');for(let r=0;r<2;r++)for(let i=0;i<5;i++)this.box(this.group,[.68,.32,.4],[x-1.6+i*.8,h+r*.45,z+.17],'#e2e8e9');}
 }
 private indoorHall(arena=false){const w=this.spec.width+(arena?28:4),d=this.spec.length+(arena?28:4),h=arena?17:12;this.hallHeight=h;
  const wall=(axis:'x'|'z',sign:number,edge:number)=>{const g=new T.Group();this.group.add(g);this.hallWalls.push({group:g,axis,sign,edge});return g;};
  const wallTint=arena?'#718294':'#919da9',kickTint='#344554',beamTint='#768897';
  for(const sx of [-1,1]){
   const g=wall('x',sx,w/2);
   this.box(g,[.25,h,d],[sx*w/2,h/2,0],wallTint);
   this.box(g,[.27,.45,d],[sx*(w/2-.03),.25,0],kickTint);
   this.box(g,[.29,.70,d],[sx*(w/2-.04),h*.72,0],'#536b7b');
   for(let z=-d/2+4;z<d/2;z+=8){this.box(g,[.48,h+.2,.48],[sx*(w/2-.35),h/2,z],'#a9b6be');this.box(g,[2.0,.25,.45],[sx*(w/2-1),h-.25,z],beamTint);this.box(g,[.16,.12,6.8],[sx*(w/2-.22),h*.64,z],'#bec9d0');}
   this.box(g,[3,.24,d],[sx*(w/2-1.5),h+.1,0],'#3f5266');
   g.add(this.sign(this.spec.name,Math.min(24,d*.4),1.15,[sx*(w/2-.19),h-2,0],sx>0?-Math.PI/2:Math.PI/2));
  }
  // The public entry and service opening are separate and the service
  // gap is centred precisely on the route, including the far wall.
  for(const side of [-1,1]){
   const z=side*d/2,g=wall('z',side,d/2),doors=arena?[{x:0,w:6,label:'LOAD IN'}]:side===1?[{x:0,w:6,label:'PUBLIC ENTRY'},{x:this.spec.serviceStart[0],w:6.2,label:'CREW SERVICE DOOR'}]:[{x:0,w:4.8,label:'PUBLIC EXIT'}];
   let cursor=-w/2;
   for(const door of doors.sort((a,b)=>a.x-b.x)){
    const lo=door.x-door.w/2,hi=door.x+door.w/2,head=5.5;
    if(lo>cursor)this.box(g,[lo-cursor,h,.32],[(cursor+lo)/2,h/2,z],wallTint);
    this.box(g,[door.w,h-head,.34],[door.x,(head+h)/2,z],wallTint);
    for(const edge of [lo,hi])this.box(g,[.32,head,.66],[edge,head/2,z],kickTint);
    this.box(g,[door.w+.3,.33,.60],[door.x,head,z],kickTint);
    g.add(this.sign(door.label,door.w-.25,.68,[door.x,head+.48,z-side*.23],side===1?Math.PI:0));
    cursor=hi;
   }
   if(cursor<w/2)this.box(g,[w/2-cursor,h,.32],[(cursor+w/2)/2,h/2,z],wallTint);
  }
  const roof=new T.Group();this.hallRoof=roof;this.group.add(roof);
  // Bounded rigid roof spans, industrial high-bay lamps, central duct
  // and acoustic ceiling panels. Roof geometry still cuts away for the
  // overhead camera, rather than hiding the player's construction.
  const lampMat=new T.MeshBasicMaterial({color:0xf6fbff,toneMapped:false});this.owned.add(lampMat);
  for(let z=-d/2+6;z<d/2;z+=12){
   this.box(roof,[w,.35,.35],[0,h-.3,z],beamTint);this.box(roof,[w,.12,.45],[0,h-1,z],kickTint);
   this.box(roof,[w-.5,.18,10.7],[0,h+.25,z],'#435260');
   for(let x=-w/2+4;x<w/2;x+=8){
    this.box(roof,[.28,.7,.28],[x,h-.67,z],'#8797a2');
    this.box(roof,[1.7,.18,.5],[x,h-1.18,z],'#324554');
    const panelGeo=new T.BoxGeometry(1.42,.035,.39),panel=new T.Mesh(panelGeo,lampMat);panel.position.set(x,h-1.29,z);roof.add(panel);this.owned.add(panelGeo);
   }
  }
  for(const x of [-w*.24,w*.24])this.box(roof,[.8,.6,d-.5],[x,h-.65,0],'#a0aeb5');
  if(!arena)for(const x of [-w/2+.65,w/2-.65])this.box(this.group,[.08,.013,d-4],[x,.009,0],'#859cae');
 }
 updateCutaway(camera:T.Vector3){let changed=false;for(const w of this.hallWalls){const visible=camera[w.axis]*w.sign<w.edge-.45;if(w.group.visible!==visible){w.group.visible=visible;changed=true;}}
  if(this.hallRoof){const visible=camera.y<this.hallHeight-.5;if(this.hallRoof.visible!==visible){this.hallRoof.visible=visible;changed=true;}}return changed;}
 private openVenue(){const {width:w,length:d}=this.spec;const lane=d/2+2.2,trees=woodland(w,d,this.spec.seed,this.spec.serviceStart,false,this.creative?(_x,z)=>Math.abs(Math.abs(z)-lane)<3.4:undefined);this.group.add(trees.group);trees.owned.forEach(o=>this.owned.add(o));for(const side of [-1,1])this.box(this.group,[w+(this.creative?60:10),.025,2.5],[0,.006,side*(d/2+2.2)],'#92967c');}
 private createExpoSigns(){const bays=expoBays(this.spec.seed);for(const [i,t] of this.spec.tasks.entries()){if(!t.id.endsWith('-fascia'))continue;const bay=bays.find(b=>b.id===Number(t.id.split('-')[1]));if(!bay)continue;const mesh=this.sign('STAND '+String(bay.id).padStart(2,'0'),3.6,.31,[bay.x,2.76,bay.z+2.07],0);mesh.visible=false;this.expoSigns.push({mesh,step:i+1});}}
 private createFoh(){const [x,,z]=this.spec.foh,yaw=this.spec.stageYaw;this.box(this.fohPlatform,[5.0,.18,3.1],[x,.1,z],'#23374c',yaw);this.box(this.fohPlatform,[4.9,.11,.75],[x,.7,z],'#2f455b',yaw);for(const side of [-1,1])this.box(this.fohPlatform,[.10,.50,.10],[x+Math.cos(yaw)*side*2,.39,z-Math.sin(yaw)*side*2],'#6d8797');this.fohPlatform.visible=false;this.group.add(this.fohPlatform);}
 private createCrowd(){this.audience=audienceMesh(this.spec.audience.map(p=>({position:V(...p),seated:false,yaw:this.spec.stageYaw+Math.PI})),this.spec.seed);this.crowd.add(this.audience.group);this.audience.owned.forEach(o=>this.owned.add(o));this.crowd.visible=false;}
 private createNightShow(){
  if(this.spec.family==='expo'){
   const logo=new T.TextureLoader().load(smallPicture(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png'));logo.colorSpace=T.SRGBColorSpace;this.owned.add(logo);
   const washMap=boothWashTexture();this.owned.add(washMap);
   for(const [i,t]of this.spec.tasks.filter(t=>t.phase==='Exhibitor AV').entries()){
    for(const part of t.parts){const tv=exhibitionTV(part,logo);if(tv){tv.visible=false;this.group.add(tv);this.screens.push(tv);this.owned.add(tv.geometry);this.owned.add(tv.material);}}
    const n=Number(t.id.split('-')[1]),bay=expoBays(this.spec.seed).find(b=>b.id===n);if(!bay)continue;
    const wash=boothWash(bay.x,bay.z,washMap);wash.visible=false;this.group.add(wash);this.boothWashes.push(wash);this.owned.add(wash.geometry);this.owned.add(wash.material);
    if(i<5){const l=new T.PointLight(0xffefd6,0,9,1.45);l.position.set(bay.x,3,bay.z);this.staticLights.push(l);this.group.add(l);}
   }return;
  }
  const tx=new T.TextureLoader().load(smallPicture(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png'));tx.colorSpace=T.SRGBColorSpace;this.owned.add(tx);
  const screen=(localX:number,y:number,localZ:number,w:number,h:number)=>{const geo=new T.PlaneGeometry(w,h),mat=new T.MeshBasicMaterial({map:tx,transparent:true,opacity:0,toneMapped:false});this.owned.add(geo);this.owned.add(mat);const m=new T.Mesh(geo,mat);m.position.set(...this.local(localX,y,localZ));m.rotation.y=this.spec.stageYaw;m.visible=false;this.group.add(m);this.screens.push(m);};
  screen(0,4.65,-5.08,7.86,4.86);if(this.spec.sideScreens){screen(-14,5.1,2.37,3.9,3.9);screen(14,5.1,2.37,3.9,3.9);}
  const colors=SHOW_COLORS,beamMap=makeBeamTexture(),glowMap=makeGlowTexture();this.owned.add(beamMap);this.owned.add(glowMap);
  for(let i=0;i<9;i++){const geo=new T.ConeGeometry(1,1,16,1,true),mat=showBeamMaterial(beamMap,colors[i%4]);this.owned.add(geo);this.owned.add(mat);const mesh=new T.Mesh(geo,mat);mesh.visible=false;this.group.add(mesh);this.lamps.push({mesh,from:V(...this.local(-8+i*2,9.95,5.15)),to:V(...this.local(-8+i*2,.08,16)),phase:i*.7});
   const gm=new T.SpriteMaterial({map:glowMap,color:colors[i%4],transparent:true,opacity:0,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});this.owned.add(gm);const glow=new T.Sprite(gm);glow.position.set(...this.local(-8+i*2,9.95,5.15));glow.scale.set(.78,.78,1);glow.visible=false;this.group.add(glow);this.glows.push(glow);}
  for(let i=0;i<4;i++){const p=this.local(-7+i*4.7,2.15,1.3),m=makeLightPool(glowMap,colors[i%4],...p,7,7,this.spec.stageYaw);m.visible=false;this.group.add(m);this.pools.push(m);this.owned.add(m.geometry);this.owned.add(m.material);}
  for(const i of [-1,0,1]){const l=new T.PointLight(colors[(i+4)%4],0,26,1.45);l.position.set(...this.local(i*6,7.5,4));this.staticLights.push(l);this.group.add(l);}
  for(const [i,x] of [-3.4,0,3.4].entries()){const g=new T.Group();g.position.set(...this.local(x,2.13,3.25));g.rotation.y=this.spec.stageYaw;this.box(g,[.40,.63,.29],[0,1.0,0],['#674c70','#e7ab48','#38647b'][i]);for(const side of [-1,1]){this.box(g,[.17,.63,.20],[side*.11,.34,0],'#26384e');this.box(g,[.12,.45,.13],[side*.27,1.0,0],'#c78e68');}
   const geo=new T.SphereGeometry(.17,10,7),m=new T.Mesh(geo,this.material('#c89b76'));this.owned.add(geo);m.position.set(0,1.49,0);g.add(m);g.visible=false;this.people.push(g);this.group.add(g);}
 }
 makeCarry(id:string){const t=this.templates.get(id);if(!t)return undefined;const wrapper=new T.Group();wrapper.add(t.root.clone(true));return wrapper;}
 setCheckpoint(step:number,instant=false){this.current=step;this.age=instant?8:0;this.animating=!instant;this.updateInstances();const i=this.spec.tasks.findIndex(t=>t.id==='foh');this.fohPlatform.visible=i>=0&&step>i;for(const sign of this.expoSigns)sign.mesh.visible=step>=sign.step;}
 private updateInstances(){for(const {p,t,meshes} of this.inst){let n=0;for(const item of p){if(item.step>this.current)break;const interval=Math.min(.05,.92/Math.max(1,item.count)),age=this.age-item.order*interval;if(item.step===this.current&&age<0)break;const phase=item.step<this.current?1:smooth(age/.28);this.dummy.position.set(...item.p);this.dummy.position.y+=(1-phase)*.6;
   this.dummy.scale.set(...(item.size?[item.size[0]/t.size.x,item.size[1]/t.size.y,item.size[2]/t.size.z] as [number,number,number]:[1,1,1] as [number,number,number]));
   const q=new T.Quaternion().setFromAxisAngle(V(0,1,0),this.spec.stageYaw),r=item.rotation??[0,this.spec.stageYaw,0];q.multiply(new T.Quaternion().setFromEuler(new T.Euler(r[0],r[1]-this.spec.stageYaw,r[2])));this.dummy.quaternion.copy(q);this.dummy.updateMatrix();for(const m of meshes)m.setMatrixAt(n,this.dummy.matrix);n++;}
   for(const m of meshes){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;}
  }}
 tick(scene:T.Scene,dt:number,time:number,finished:boolean){let change=false;if(this.animating){this.age+=dt;this.updateInstances();if(this.age>1.25)this.animating=false;change=true;}
  if(this.show!==finished){this.show=finished;this.showAge=0;this.pools.forEach(p=>p.visible=finished);this.glows.forEach(g=>g.visible=finished);this.crowd.visible=finished;this.people.forEach(p=>p.visible=finished);this.screens.forEach(s=>s.visible=finished);this.lamps.forEach(s=>s.mesh.visible=finished);this.boothWashes.forEach(m=>m.visible=finished);if(this.sky)this.sky.points.visible=finished;change=true;}
  if(this.reduced&&finished&&this.showAge>0&&!change)return false;
  const night=finished&&this.spec.family!=='expo',cue=showCue(finished?(this.showAge+=dt):0,this.reduced),dusk=night?cue.dusk:0,power=finished?cue.power:0;
  this.twilight.copy(this.day).lerp(this.night,dusk);if(this.visualFog){this.visualFog.color.copy(this.twilight);this.visualFog.near=T.MathUtils.lerp(96,65,dusk);this.visualFog.far=T.MathUtils.lerp(270,170,dusk);}
  if(this.hemi)this.hemi.intensity=T.MathUtils.lerp(DAYLIGHT.hemi,NIGHTLIGHT.hemi,dusk);if(this.deckSun)this.deckSun.intensity=T.MathUtils.lerp(DAYLIGHT.sun,NIGHTLIGHT.sun,dusk);if(this.rim)this.rim.intensity=T.MathUtils.lerp(DAYLIGHT.rim,NIGHTLIGHT.rim,dusk);scene.environmentIntensity=T.MathUtils.lerp(DAYLIGHT.environment,NIGHTLIGHT.environment,dusk);
  if(this.sky)this.sky.mat.opacity=dusk*.82;this.audience?.reveal(finished?cue.audience:0);this.screens.forEach(m=>(m.material as T.MeshBasicMaterial).opacity=finished?cue.screen:0);
  this.staticLights.forEach(l=>l.intensity=(this.spec.family==='expo'?15:84)*power);this.boothWashes.forEach(m=>(m.material as T.MeshBasicMaterial).opacity=.48*power);this.pools.forEach(m=>(m.material as T.MeshBasicMaterial).opacity=.56*power);this.glows.forEach(g=>g.material.opacity=.78*power);
  if(this.spec.family==='expo'){if(this.hemi)this.hemi.intensity=1.65;if(this.deckSun)this.deckSun.intensity=1.55;if(this.rim)this.rim.intensity=.6;scene.environmentIntensity=.62;}
  if(finished&&time-this.lastNightUpdate>.034){this.lastNightUpdate=time;const t=this.reduced?0:time;for(const b of this.lamps){const dest=b.to.clone().add(V(Math.sin(t*.68+b.phase)*1.9,0,Math.cos(t*.51+b.phase)*.85)),d=b.from.clone().sub(dest);b.mesh.position.copy(b.from).lerp(dest,.5);b.mesh.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());b.mesh.scale.set(1.08,d.length(),1.08);(b.mesh.material as T.MeshBasicMaterial).opacity=cue.beam*(.15+.024*Math.sin(t*.8+b.phase));}for(const [i,p] of this.people.entries())p.rotation.z=this.reduced?0:.06*Math.sin(time*3+i);change=true;}
  return change;
 }
 dispose(){if(this.disposed)return;this.disposed=true;
  // Instanced buffers are separate from shared template geometry/texture.
  this.group.traverse(o=>{if(o instanceof T.InstancedMesh&&!this.owned.has(o))o.dispose();});
  this.crowd.traverse(o=>{if(o instanceof T.InstancedMesh&&!this.owned.has(o))o.dispose();});
  for(const item of this.owned)if(!this.shared.has(item as any))item.dispose();
  this.env?.dispose();this.hemi?.removeFromParent();this.deckSun?.removeFromParent();this.rim?.removeFromParent();
  this.group.removeFromParent();this.crowd.removeFromParent();this.group.clear();this.crowd.clear();this.owned.clear();this.shared.clear();this.templates.clear();this.inst.length=0;
 }
}
