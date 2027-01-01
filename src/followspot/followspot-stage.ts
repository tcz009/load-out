import {spotPath,secondaryTarget,type SpotRoutine} from './followspot-routines';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fitRigArt,kitModel} from '../truss/kit-models';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {FIELD_LAYOUT,MAIN,type Placement} from '../festival/festival-layout';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {KIT_MODEL_URLS} from '../truss/kit-bench';

type P=[number,number,number];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mat=(color:number,metalness=.1,roughness=.65)=>new T.MeshStandardMaterial({color,metalness,roughness});
const steel=mat(0x8395a7,.6),black=mat(0x121b28,.15),navy=mat(0x263751,.1),gold=mat(0xffc65e,.1),skin=mat(0xbc8054,0),hair=mat(0x231d27),denim=mat(0x354d68);
const ROOT=PUBLIC_BASE_URL;
const models=KIT_MODEL_URLS as Record<string,string>;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
function box(g:T.Object3D,d:P,p:P,m:T.Material=black,round=false){const geo=round?new RoundedBoxGeometry(...d,2,Math.min(...d)*.12):new T.BoxGeometry(...d);const a=new T.Mesh(geo,m);a.position.set(...p);g.add(a);return a;}
function ball(g:T.Object3D,r:number,p:P,m:T.Material,scale:P=[1,1,1]){const a=new T.Mesh(new T.SphereGeometry(r,16,12),m);a.position.set(...p);a.scale.set(...scale);g.add(a);return a;}
function tube(g:T.Object3D,a:P,b:P,r:number,m:T.Material=steel){const start=V(...a),end=V(...b),d=end.clone().sub(start);const o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),10),m);o.position.copy(start).lerp(end,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(o);return o;}
function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d')!);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;return tx;}
function textBoard(g:T.Object3D,title:string,sub:string,w:number,h:number,p:P){const tx=texture(1024,256,c=>{c.fillStyle='#111c32';c.fillRect(0,0,1024,256);c.fillStyle='#ffd56b';c.textAlign='center';c.font='900 95px system-ui';c.fillText(title,512,115,1000);c.fillStyle='#d6e2f5';c.font='700 48px system-ui';c.fillText(sub,512,195,1000);});const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}));m.position.set(...p);g.add(m);}
function normalize(root:T.Group){root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(root),size=b.getSize(V()),center=b.getCenter(V());root.position.sub(V(center.x,b.min.y,center.z));const wrapper=new T.Group();wrapper.add(root);return {wrapper,size};}
type Model={root:T.Group;size:T.Vector3};
type Character={root:T.Group;arms:T.Group[];legs:T.Group[];head:T.Group};
function performer(jacket:T.Material,singer:boolean):Character{
 const root=new T.Group(),head=new T.Group(),arms:T.Group[]=[],legs:T.Group[]=[];
 const torso=box(root,[.46,.61,.27],[0,1.04,0],jacket,true);torso.rotation.x=.025;
 box(root,[.19,.48,.018],[0,1.055,.15],mat(0xe5d9b7),true);box(root,[.44,.12,.28],[0,.75,0],denim,true);
 for(const sign of [-1,1]){const leg=new T.Group();leg.position.set(sign*.125,.72,0);root.add(leg);box(leg,[.19,.59,.21],[0,-.29,0],denim,true);box(leg,[.23,.14,.32],[0,-.65,.055],black,true);legs.push(leg);
  const arm=new T.Group();arm.position.set(sign*.27,1.27,0);root.add(arm);box(arm,[.16,.33,.17],[0,-.15,0],jacket,true);const fore=new T.Group();fore.position.y=-.30;box(fore,[.125,.27,.135],[0,-.115,0],skin,true);ball(fore,.085,[0,-.26,.02],skin,[.85,1,.9]);arm.add(fore);arms.push(arm);
  if(singer&&sign===1){arm.rotation.z=.46;fore.rotation.x=-1.72;const mic=new T.Group();mic.position.set(0,-.23,.04);tube(mic,[0,-.07,0],[0,.12,0],.034,black);ball(mic,.052,[0,.126,0],steel);fore.add(mic);}
 }
 head.position.set(0,1.49,0);root.add(head);ball(head,.176,[0,.005,0],skin,[.87,1.13,.9]);ball(head,.162,[0,.115,-.017],hair,[.9,.60,.88]);for(const sign of [-1,1]){ball(head,.046,[sign*.148,0,0],skin,[.68,1,.75]);ball(head,.023,[sign*.054,.018,.147],black,[.85,.65,.5]);}ball(head,.035,[0,-.018,.161],skin,[.7,.7,1]);box(head,[.085,.013,.012],[0,-.074,.147],hair,true);
 return {root,arms,legs,head};
}
export class FollowspotStage{
 readonly renderer:T.WebGLRenderer;readonly scene=new T.Scene();readonly camera=new T.PerspectiveCamera(38,1,.05,150);
 private readonly operatorCamera=new T.PerspectiveCamera(40,1,.05,150);
 private readonly remoteCamera=new T.PerspectiveCamera(64,1,.04,100);
 private readonly feedCamera=new T.PerspectiveCamera(64,16/9,.04,100);private readonly monitorFeed=new T.WebGLRenderTarget(384,216);private monitorDisplay?:T.Mesh;private lastMonitorFeed=-1000;
 private readonly stageRoot=new T.Group();private readonly audience=new T.Group();private readonly templates=new Map<string,Model>();private readonly sharedGeos=new Set<T.BufferGeometry>();private readonly sharedMats=new Set<T.Material>();private readonly sharedTex=new Set<T.Texture>();
 private readonly people:Character[]=[];private singer:Character;private guest?:Character;private routine:SpotRoutine=0;private crowdHead?:T.InstancedMesh;private crowdBody?:T.InstancedMesh;private crowdArms?:T.InstancedMesh;private crowd: {x:number;z:number;h:number;phase:number}[]=[];
 private readonly dummy=new T.Object3D();private readonly beams:{mesh:T.Mesh;from:T.Vector3;to:T.Vector3;phase:number}[]=[];
 private readonly spotOrigin=V(-4.55,9.93,6.18);private readonly secondSpotOrigin=V(4.55,9.93,6.18);private readonly aimPoint=V(0,3.28,2.5);private readonly remoteLamp=new T.Group();private readonly parkedLamp=new T.Group();private readonly lightTarget=new T.Object3D();private readonly spot:T.SpotLight;
 private readonly cone:T.Mesh;private readonly innerCone:T.Mesh;private readonly pool:T.Mesh;
 private env?:T.WebGLRenderTarget;private disposed=false;private resizeObserver:ResizeObserver;private aspect=1.5;private stageFov=40;private zoomed=false;private venueOverview=false;
 private readonly stageLook=V(0,4.65,1);private readonly operatorPos=V(0,4.8,31.0);private readonly introPos=V(17,24,36);
 readonly ready:Promise<void>;
 constructor(private canvas:HTMLCanvasElement){
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.0;this.scene.background=new T.Color('#101b33');this.scene.fog=new T.Fog('#14213b',58,102);
  this.scene.add(this.stageRoot,this.audience);this.scene.add(new T.HemisphereLight(0x9ebce9,0x303846,.65));
  const ambient=new T.DirectionalLight(0x8097ce,.56);ambient.position.set(-12,22,16);this.scene.add(ambient);
  const key=new T.DirectionalLight(0xe6a778,.38);key.position.set(9,10,8);this.scene.add(key);
  const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.env=pmrem.fromScene(room,.04);this.scene.environment=this.env.texture;this.scene.environmentIntensity=.32;room.dispose();pmrem.dispose();
  this.singer=performer(gold,true);this.singer.root.name='Lead singer';this.scene.add(this.singer.root);
  for(const [i,x] of [-3.3,3.5].entries()){const band=performer(i?navy:mat(0x8a455b),false);band.root.position.set(x,MAIN.deck+.18,1.25);band.arms[0].rotation.x=-.65;band.arms[1].rotation.x=-.7;this.scene.add(band.root);this.people.push(band);}
  this.spot=new T.SpotLight(0xffdeb0,0,40,.105,.48,1.5);this.spot.position.copy(this.spotOrigin);this.spot.target=this.lightTarget;this.scene.add(this.spot,this.lightTarget);
  const beamMaterial=(opacity:number)=>new T.MeshBasicMaterial({color:0xfff0bc,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  this.cone=new T.Mesh(new T.ConeGeometry(1,1,24,1,true),beamMaterial(.12));this.innerCone=new T.Mesh(new T.ConeGeometry(1,1,24,1,true),beamMaterial(.12));this.scene.add(this.cone,this.innerCone);
  const tx=texture(128,128,c=>{const g=c.createRadialGradient(64,64,5,64,64,63);g.addColorStop(0,'rgba(255,250,211,.75)');g.addColorStop(.58,'rgba(255,234,158,.38)');g.addColorStop(1,'rgba(255,226,148,0)');c.fillStyle=g;c.fillRect(0,0,128,128);});this.pool=new T.Mesh(new T.PlaneGeometry(2.5,2.5),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));this.pool.rotation.x=-Math.PI/2;this.scene.add(this.pool);
  this.createTerrain();this.createCrowd();this.createFoh();this.createRemoteSpots();
  for(const [i,x] of [-6,0,6].entries()){const l=new T.PointLight([0x569bfd,0x8c71fa,0xea8967][i],26,13,1.6);l.position.set(x,7,3);this.scene.add(l);}
  const deskLight=new T.PointLight(0xffd9a0,11,7,1.3);deskLight.position.set(0,5.1,28.2);this.scene.add(deskLight);
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
  this.ready=this.loadStage().then(()=>{if(!this.disposed)this.draw(0,0,0,0,0);});
 }
 private async loadStage(){
  // Retain the approved Field to Festival main stage: exact truss, LED, PA, band pieces.
  // Foundations are represented by the real stage deck and skirt at gameplay distance.
  const stage=FIELD_LAYOUT.stage.slice(2).flatMap(x=>x.parts).filter(x=>!['festival-loading-dock','festival-cowshed'].includes(x.id));
  const prod=FIELD_LAYOUT.production.flatMap(x=>x.parts).filter(x=>!['festival-foh-tower','festival-delay-tower'].includes(x.id));
  const backline=FIELD_LAYOUT.backline.flatMap(x=>x.parts),pit=FIELD_LAYOUT.mojo.flatMap(x=>x.parts);
  const all=[...stage,...prod,...backline,...pit];
  const extras=['foh-sound-desk','foh-lighting-desk','control-lighting-rack'];
  const ids=[...new Set([...all.map(x=>x.id),...extras])];
  const loader=new GLTFLoader();
  for(let n=0;n<ids.length;n+=6)await Promise.all(ids.slice(n,n+6).map(async id=>{const url=FESTIVAL_MODEL_URLS[id]??models[id];if(!url)throw Error('Missing followspot stage art '+id);const cached=kitModel(id as keyof typeof KIT_MODEL_URLS);
   const root=cached?cached.clone(true):(await loader.loadAsync(url)).scene;
   if(!cached)fitRigArt(id,root);
   if(cached)cached.traverse(o=>{if(o instanceof T.Mesh){this.sharedGeos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){this.sharedMats.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)this.sharedTex.add(t);}}});
   if(this.disposed)return;const {wrapper,size}=normalize(root);this.templates.set(id,{root:wrapper,size});}));
  if(this.disposed)return;
  // Instance static copies so the full stage stays responsive on a phone.
  const byId=new Map<string,Placement[]>();for(const p of all){const list=byId.get(p.id)??[];list.push(p);byId.set(p.id,list);}
  for(const [id,parts] of byId){const template=this.templates.get(id)!;template.root.updateMatrixWorld(true);
   const buckets=new Map<string,{material:T.Material|T.Material[];geo:T.BufferGeometry[]}>();
   template.root.traverse(o=>{if(!(o instanceof T.Mesh))return;let geometry=o.geometry.clone();geometry.applyMatrix4(o.matrixWorld);
    if(geometry.index){const next=geometry.toNonIndexed();geometry.dispose();geometry=next;}geometry.deleteAttribute('tangent');geometry.deleteAttribute('uv1');
    const key=Array.isArray(o.material)?o.uuid:o.material.uuid+':'+Object.keys(geometry.attributes).sort().join(',');const b:{material:T.Material|T.Material[];geo:T.BufferGeometry[]}=buckets.get(key)??{material:o.material,geo:[]};b.geo.push(geometry);buckets.set(key,b);
   });
   for(const bucket of buckets.values()){
    const geo=bucket.geo.length>1?mergeGeometries(bucket.geo,false):bucket.geo[0];if(geo&&bucket.geo.length>1)bucket.geo.forEach(g=>g.dispose());
    for(const geometry of geo?[geo]:bucket.geo){const mesh=new T.InstancedMesh(geometry,bucket.material,parts.length);mesh.receiveShadow=false;mesh.frustumCulled=false;
     parts.forEach((p,i)=>{this.dummy.position.set(p.p[0]-MAIN.x,p.p[1],p.p[2]-MAIN.z);this.dummy.rotation.set(...(p.rotation??[0,0,0]));this.dummy.scale.set(...(p.size?[p.size[0]/template.size.x,p.size[1]/template.size.y,p.size[2]/template.size.z] as P:[1,1,1] as P));this.dummy.updateMatrix();mesh.setMatrixAt(i,this.dummy.matrix);});this.stageRoot.add(mesh);
    }
   }
  }
  this.installScreens();
  for(let i=0;i<9;i++)this.addShowBeam(V(-8+i*2,MAIN.roof-.5,5),V(-8+i*2,MAIN.deck+.18,2+i%3),i);
  // Visible real control desk and lamp opposite the stage.
  this.placeExtra('foh-sound-desk',[-2.0,3.18,27.0],1.15,0);
  this.placeExtra('foh-lighting-desk',[2.0,3.18,27.0],1.15,0);
  this.placeExtra('control-lighting-rack',[2.1,2.12,28.0],.95,Math.PI);

 }
 private placeExtra(id:string,p:P,size:number,yaw:number){const t=this.templates.get(id)!;const g=t.root.clone(true);g.scale.setScalar(size/Math.max(t.size.x,t.size.y,t.size.z));g.position.set(...p);g.rotation.y=yaw;this.scene.add(g);}
 private installScreens(){
  const img=new T.TextureLoader().load(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png');img.colorSpace=T.SRGBColorSpace;
  for(const [x,y,z,w,h] of [[0,4.65,-5.08,7.86,4.86],[-14,5.1,2.37,3.9,3.9],[14,5.1,2.37,3.9,3.9]]){
   const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:img,color:0xc4d8ff}));screen.position.set(x,y,z);this.scene.add(screen);
   for(let n=1;n<Math.round(w);n++)box(this.scene,[.012,h,.008],[x-w/2+n,y,z+.01],black);for(let n=1;n<Math.round(h);n++)box(this.scene,[w,.012,.008],[x,y-h/2+n,z+.01],black);
  }
  const fascia=texture(2048,128,c=>{c.fillStyle='#101b31';c.fillRect(0,0,2048,128);c.fillStyle='#ffcf69';c.font='900 84px system-ui';c.textAlign='center';c.fillText('MAIN STAGE  ·  COCKNEY ENTERTAINMENT',1024,94,1950);});
  const sign=new T.Mesh(new T.PlaneGeometry(19.7,1.05),new T.MeshBasicMaterial({map:fascia}));sign.position.set(0,10.86,6.3);this.scene.add(sign);
 }
 private createTerrain(){const g=box(this.scene,[95,.06,90],[0,-.045,4],mat(0x28382f));g.receiveShadow=true;
  box(this.scene,[20,.17,12],[0,MAIN.deck-.1,0],navy);box(this.scene,[20,MAIN.deck,.08],[0,MAIN.deck/2,6.11],black);
  for(let x=-9;x<=9;x+=2){box(this.scene,[.055,MAIN.deck,.055],[x,MAIN.deck/2,6.17],steel);}
  for(const x of [-12.5,12.5])box(this.scene,[3.2,MAIN.deck,.1],[x,MAIN.deck/2,5.85],black);
  for(let i=0;i<22;i++){const x=-27+i*2.5;box(this.scene,[1.45,.12,1.1],[x,.055,31.5],mat(0x334758));}
  // Side runway and clear front-of-stage pit. Crowd never enters the pit.
  box(this.scene,[27,.04,3.8],[0,.01,8.1],mat(0x263443));
  for(const x of [-11,11])box(this.scene,[.06,.02,19],[x,.05,20],mat(0x827f54));
 }
 private createCrowd(){
  let seed=7819;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const colors=[0x526985,0x383849,0x674b66,0x5d7b77,0x8c6f58,0x34476a];
  const skins=[0xb88862,0x9e684c,0xd3af88,0x755140,0xc69873];
  for(let row=0;row<17;row++)for(let col=0;col<29;col++){let x=(col-14)*.74+(rand()-.5)*.4,z=11.8+row*.84+(rand()-.5)*.4;if(Math.abs(x)<1.8&&z>23.2)continue;this.crowd.push({x,z,h:1.43+rand()*.30,phase:rand()*Math.PI*2});}
  const body=new T.InstancedMesh(new T.CapsuleGeometry(.23,.49,3,6),mat(0xffffff,0,.85),this.crowd.length);
  const head=new T.InstancedMesh(new T.SphereGeometry(.17,8,6),mat(0xffffff,0,.82),this.crowd.length);
  const arms=new T.InstancedMesh(new T.CapsuleGeometry(.065,.31,3,6),mat(0xffffff,0,.85),this.crowd.length*2);
  const legs=new T.InstancedMesh(new T.BoxGeometry(.165,.68,.20),mat(0x273345,0,.88),this.crowd.length*2);
  for(const [i,p] of this.crowd.entries()){this.dummy.position.set(p.x,p.h-.50,p.z);this.dummy.scale.set(1,1,.73);this.dummy.rotation.set(0,0,0);this.dummy.updateMatrix();body.setMatrixAt(i,this.dummy.matrix);body.setColorAt(i,new T.Color(colors[i%colors.length]));this.dummy.position.set(p.x,p.h,p.z);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();head.setMatrixAt(i,this.dummy.matrix);head.setColorAt(i,new T.Color(skins[i%skins.length]));for(let side=0;side<2;side++){this.dummy.position.set(p.x+(side?-.28:.28),p.h-.54,p.z);this.dummy.rotation.z=side?-.19:.19;this.dummy.updateMatrix();arms.setMatrixAt(i*2+side,this.dummy.matrix);arms.setColorAt(i*2+side,new T.Color(skins[i%skins.length]));this.dummy.position.set(p.x+(side?-.105:.105),.34,p.z);this.dummy.rotation.set(0,0,0);this.dummy.updateMatrix();legs.setMatrixAt(i*2+side,this.dummy.matrix);}}
  this.crowdHead=head;this.crowdBody=body;this.crowdArms=arms;this.audience.add(body,head,arms,legs);
 }
 private createFoh(){
  // A raised booth behind the audience, with the desk in the camera foreground.
  box(this.scene,[5.4,.22,6.5],[0,2.0,28.1],navy);
  for(const x of [-2.5,2.5])for(const z of [25.4,31.1]){tube(this.scene,[x,0,z],[x,2.1,z],.065);tube(this.scene,[x,2.12,z],[x,3.3,z],.04);}
  for(const z of [25.4,31.1]){tube(this.scene,[-2.5,.3,z],[2.5,1.9,z],.045);tube(this.scene,[2.5,.3,z],[-2.5,1.9,z],.045);}
  for(const x of [-2.5,2.5])for(const y of [2.7,3.3])tube(this.scene,[x,y,25.4],[x,y,31.1],.035);
  for(const x of [-2,2]){box(this.scene,[1.25,.11,.8],[x,3.1,27.1],black,true);box(this.scene,[.085,.95,.075],[x,2.59,27.1],steel);}
  // Local dimmer status strip is physical in the booth, not a second fake stock item.
  this.createRemoteConsole();
  textBoard(this.scene,'FRONT OF HOUSE','SPOT 01 · SHOW CONTROL',4.7,.34,[0,2.24,31.15]);
 }
 private createRemoteConsole(){
  // Generic tripod-mounted video remote control station, modelled from the
  // supplied event-crew photograph; no manufacturer branding is reproduced.
  const g=new T.Group();g.position.set(0,2.12,27.25);g.name='Remote followspot controller';this.scene.add(g);
  const centre=V(0,.51,0);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3+.3,x=Math.cos(a)*.69,z=Math.sin(a)*.69;tube(g,[0,.74,0],[x,.045,z],.05,black);tube(g,[0,.30,0],[x*.7,.27,z*.7],.024,steel);box(g,[.19,.07,.18],[x,.032,z],black,true);}
  tube(g,[0,.10,0],[0,1.21,0],.074,black);tube(g,[0,.63,0],[0,.94,0],.092,steel);tube(g,[0,1.02,0],[0,1.10,0],.16,black);
  tube(g,[0,1.10,0],[0,1.18,0],.29,steel);box(g,[.78,.17,.62],[0,1.27,0],black,true);box(g,[.75,.03,.59],[0,1.37,0],navy,true);
  for(const x of [-.34,.34]){box(g,[.10,.09,.14],[x,1.29,.27],steel,true);tube(g,[x,1.36,-.12],[x*1.85,1.46,.13],.026,steel);tube(g,[x*1.85,1.46,.13],[x*1.86,1.43,.34],.042,black);}
  textBoard(g,'REMOTE SPOT 01','CONTROL STATION',.60,.10,[0,1.27,.319]);
  const panel=new T.Group();panel.position.set(0,1.49,-.05);panel.rotation.x=-.17;g.add(panel);box(panel,[.62,.085,.36],[0,0,0],black,true);
  for(let i=0;i<5;i++){const x=-.23+i*.115;box(panel,[.045,.009,.23],[x,.046,0],steel,true);box(panel,[.054,.028,.08],[x,.063,-.06+i%3*.04],i===2?gold:black,true);ball(panel,.024,[x,.063,.13],i===4?mat(0xc94942):mat(0x9cccd9));}
  tube(g,[-.24,1.39,-.24],[-.24,1.88,-.24],.027,steel);tube(g,[.24,1.39,-.24],[.24,1.88,-.24],.027,steel);
  const monitor=new T.Group();monitor.position.set(0,1.92,-.24);monitor.rotation.x=-.11;g.add(monitor);
  box(monitor,[.96,.59,.056],[0,0,0],black,true);box(monitor,[.90,.53,.015],[0,0,.031],navy,true);
  this.monitorDisplay=new T.Mesh(new T.PlaneGeometry(.868,.488),new T.MeshBasicMaterial({map:this.monitorFeed.texture,toneMapped:false}));this.monitorDisplay.position.z=.041;monitor.add(this.monitorDisplay);
  for(const side of [-1,1]){box(monitor,[.08,.002,.002],[side*.07,0,.045],gold);box(monitor,[.002,.065,.002],[0,side*.055,.045],gold);}
  box(monitor,[.035,.018,.005],[.40,-.267,.038],gold,true);tube(g,[0,1.32,-.28],[0,1.28,-.47],.017,black);
 }
 private createRemoteSpots(){
  // The remote heads are hung from the front overhead truss, at the two
  // marked positions. Tracking optics are attached to the moving body.
  for(const [i,origin] of [this.spotOrigin,this.secondSpotOrigin].entries()){
   const head=i===0?this.remoteLamp:this.parkedLamp;head.position.copy(origin);head.name=i===0?'Remote Spot 01':'Remote Spot 02';this.scene.add(head);
   const support=new T.Group();support.position.copy(origin);this.scene.add(support);
   tube(support,[0,.09,0],[0,.55,0],.045,steel);box(support,[.28,.14,.24],[0,.59,0],steel,true);
   for(const side of [-1,1]){box(support,[.055,.33,.08],[side*.24,.19,0],steel,true);tube(support,[side*.24,.025,0],[side*.18,.025,0],.065,steel);}
   tube(support,[-.24,.35,0],[.24,.35,0],.037,steel);
   tube(head,[0,0,-.29],[0,0,.34],.195,black);tube(head,[0,0,.20],[0,0,.39],.192,navy);tube(head,[0,0,.375],[0,0,.40],.17,mat(0x6689ac,.38,.28));
   for(let n=0;n<6;n++)box(head,[.025,.055,.23],[.185*Math.cos(n*Math.PI/3),.185*Math.sin(n*Math.PI/3),-.13],steel,true);
   box(head,[.21,.17,.17],[.32,.06,.15],navy,true);tube(head,[.32,.06,.20],[.32,.06,.27],.063,black);tube(head,[.32,.06,.26],[.32,.06,.28],.049,mat(0x4a82b2,.45,.22));
   tube(head,[.24,.02,.02],[.27,.06,.13],.018,steel);
   box(head,[.07,.035,.01],[.32,.16,.14],i===0?gold:black,true);
  }
  this.parkedLamp.lookAt(V(5,MAIN.deck+1.15,2.5));
 }
 private addShowBeam(from:T.Vector3,to:T.Vector3,i:number){const col=[0x4389fb,0xa76bff,0x54cae4,0xff9d4b][i%4];const m=new T.Mesh(new T.ConeGeometry(1,1,16,1,true),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.065,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));this.scene.add(m);this.beams.push({mesh:m,from,to,phase:i*.73});}
 private updateCone(mesh:T.Mesh,from:T.Vector3,to:T.Vector3,r:number){const d=from.clone().sub(to);mesh.position.copy(from).lerp(to,.5);mesh.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());mesh.scale.set(r,from.distanceTo(to),r);}
 private resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.aspect=w/h;this.stageFov=2*Math.atan(Math.tan(T.MathUtils.degToRad(24))/Math.max(.82,this.aspect))*180/Math.PI;this.stageFov=Math.max(40,Math.min(61,this.stageFov));this.camera.aspect=this.operatorCamera.aspect=this.remoteCamera.aspect=this.aspect;this.operatorCamera.fov=this.stageFov;this.remoteCamera.fov=(this.aspect<1?72:64)*(this.zoomed?.70:1);this.camera.updateProjectionMatrix();this.operatorCamera.updateProjectionMatrix();this.remoteCamera.updateProjectionMatrix();this.operatorCamera.position.copy(this.operatorPos);this.operatorCamera.lookAt(this.stageLook);this.operatorCamera.updateMatrixWorld();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.setSize(w,h,false);}
 setFocus(enabled:boolean,aimX:number,aimY:number,_t:number){this.zoomed=enabled;this.resize();return{x:aimX,y:aimY};}
 setVenueOverview(enabled:boolean){this.venueOverview=enabled;}
 /** Click or drag the performer in the live camera feed. Use the selected
  * camera ray to aim the actual lamp through the game-scale tracking plane. */
 aimFromScreen(x:number,y:number,previous:{x:number;y:number}){
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x,y),this.camera);
  const hit=V();if(!ray.ray.intersectPlane(new T.Plane(V(0,1,0),-(MAIN.deck+.18+1.15)),hit))return previous;
  return {x:clamp(hit.x/10,-1,1),y:clamp((hit.z-2.5)/5,-1,1)};
 }
 get feed(){return this.venueOverview?'venue':'remote';}
 get cameraDirection(){return this.camera.getWorldDirection(V()).toArray();}
 /** Continuous singer route along the real stage, including the exit during fade. */
 setRoutine(routine:SpotRoutine){this.routine=routine;if(routine===2&&!this.guest){this.guest=performer(mat(0x5ea8ef),true);this.guest.root.name='Guest singer';this.scene.add(this.guest.root);}if(this.guest)this.guest.root.visible=routine===2;}
 private actorPath(t:number,secondary=false):T.Vector3{
  const points=spotPath(this.routine,secondary);
  for(let i=1;i<points.length;i++)if(t<=points[i][0]){const a=points[i-1],b=points[i],k=smooth((t-a[0])/(b[0]-a[0]));return V(T.MathUtils.lerp(a[1],b[1],k),MAIN.deck+.18,T.MathUtils.lerp(a[2],b[2],k));}
  const last=points.at(-1)!;return V(last[1],MAIN.deck+.18,last[2]);
 }
 actor(t:number):T.Vector3{return this.actorPath(t,secondaryTarget(this.routine,t));}
 target(t:number){const p=this.actor(t);return {x:p.x/10,y:(p.z-2.5)/5};}
 projectSinger(t:number){const p=this.actor(t);p.y+=1.15;p.project(this.camera);return {x:p.x,y:p.y};}
 draw(t:number,intro:number,aimX:number,aimY:number,level:number){
  if(this.disposed)return;
  // High, wide stage shot, then a single continuous descent to the operator station.
  const k=smooth(clamp(intro/.82)),pos=this.introPos.clone().lerp(this.operatorPos,k);
  this.aimPoint.set(aimX*10,MAIN.deck+.18+1.15,2.5+aimY*5);
  this.remoteLamp.lookAt(this.aimPoint);this.remoteLamp.updateMatrixWorld(true);
  this.remoteCamera.position.copy(this.remoteLamp.localToWorld(V(.32,.06,.33)));
  this.remoteCamera.lookAt(this.aimPoint);this.remoteCamera.updateMatrixWorld(true);
  if(intro<1||this.venueOverview){this.camera.position.copy(pos);this.camera.lookAt(this.stageLook.clone().lerp(V(0,4.15,1),1-k));this.camera.fov=this.stageFov;}
  else{this.camera.position.copy(this.remoteCamera.position);this.camera.quaternion.copy(this.remoteCamera.quaternion);this.camera.fov=this.remoteCamera.fov;}
  this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  const p=this.actorPath(t),next=this.actorPath(t+.10),moving=p.distanceTo(next)>.012;this.singer.root.position.copy(p);
  this.singer.root.rotation.y=moving?Math.atan2(next.x-p.x,next.z-p.z)*.24:Math.sin(t*.8)*.14;
  this.singer.legs[0].rotation.x=moving?Math.sin(t*11)*.28:0;this.singer.legs[1].rotation.x=moving?-Math.sin(t*11)*.28:0;this.singer.arms[0].rotation.x=moving?Math.sin(t*11)*.23:Math.sin(t*2)*.12;this.singer.head.rotation.y=Math.sin(t*.8)*.13;this.singer.root.position.y+=moving?Math.abs(Math.sin(t*11))*.025:.009*Math.sin(t*2.4);
  if(this.guest&&this.routine===2){const pos=this.actorPath(t,true),next=this.actorPath(t+.1,true);this.guest.root.position.copy(pos);this.guest.root.rotation.y=Math.atan2(next.x-pos.x,next.z-pos.z)*.20;this.guest.legs[0].rotation.x=Math.sin(t*10)*.22;this.guest.legs[1].rotation.x=-Math.sin(t*10)*.22;}
  for(const [i,b] of this.people.entries()){b.root.rotation.z=.04*Math.sin(t*3.2+i);b.arms[0].rotation.x=-.6+Math.sin(t*4+i)*.14;}
  if(this.crowdHead&&this.crowdBody){for(let i=0;i<this.crowd.length;i+=3){const a=this.crowd[i],bob=.07*Math.sin(t*3.4+a.phase);this.dummy.rotation.set(0,0,0);this.dummy.position.set(a.x,a.h+bob,a.z);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();this.crowdHead.setMatrixAt(i,this.dummy.matrix);this.dummy.position.y-=.50;this.dummy.scale.set(1,1,.73);this.dummy.updateMatrix();this.crowdBody.setMatrixAt(i,this.dummy.matrix);}this.crowdHead.instanceMatrix.needsUpdate=true;this.crowdBody.instanceMatrix.needsUpdate=true;}
  // The light and adjacent mounted camera share the same world-space aim.
  // It is the player's aim point, independent of the singer's position.
  this.lightTarget.position.copy(this.aimPoint);this.lightTarget.updateMatrixWorld();
  this.spot.intensity=level*100;this.cone.visible=this.innerCone.visible=level>.005;
  this.updateCone(this.cone,this.spotOrigin,this.aimPoint,.94);this.updateCone(this.innerCone,this.spotOrigin,this.aimPoint,.62);
  (this.cone.material as T.MeshBasicMaterial).opacity=level*.15;(this.innerCone.material as T.MeshBasicMaterial).opacity=level*.08;
  // Floor glow follows the player's chosen point rather than magically following the singer.
  this.pool.visible=level>.005&&Math.abs(this.aimPoint.x)<9.7&&Math.abs(this.aimPoint.z)<5.9;
  this.pool.position.set(this.aimPoint.x,MAIN.deck+.174,this.aimPoint.z);
  (this.pool.material as T.MeshBasicMaterial).opacity=level*.42;
  for(const b of this.beams){const dest=b.to.clone();dest.x+=Math.sin(t*.8+b.phase)*1.8;dest.z+=Math.cos(t*.5+b.phase)*.9;this.updateCone(b.mesh,b.from,dest,.9);(b.mesh.material as T.MeshBasicMaterial).opacity=.04+.018*Math.sin(t*1.7+b.phase);}
  // The physical FOH monitor shows the remote head feed while it is visible in
  // the descent/overview, at low refresh and resolution. Live gameplay renders
  // the same optical view full-screen without the extra target.
  if((this.venueOverview||intro>.78&&intro<1)&&performance.now()-this.lastMonitorFeed>180){
   this.lastMonitorFeed=performance.now();this.feedCamera.copy(this.remoteCamera);this.feedCamera.aspect=16/9;this.feedCamera.updateProjectionMatrix();this.feedCamera.updateMatrixWorld();
   if(this.monitorDisplay)this.monitorDisplay.visible=false;this.renderer.setRenderTarget(this.monitorFeed);this.renderer.render(this.scene,this.feedCamera);this.renderer.setRenderTarget(null);if(this.monitorDisplay)this.monitorDisplay.visible=true;
  }
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){if(this.disposed)return;this.disposed=true;this.resizeObserver.disconnect();const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),texs=new Set<T.Texture>();const collect=(g:T.Object3D)=>g.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)texs.add(t);}}});collect(this.scene);for(const t of this.templates.values())collect(t.root);
  // Shared module material constants survive re-entry; renderer releases GPU resources.
  for(const geo of geos)if(!this.sharedGeos.has(geo))geo.dispose();for(const m of mats)if(!this.sharedMats.has(m)&&![steel,black,navy,gold,skin,hair,denim].includes(m as T.MeshStandardMaterial))m.dispose();for(const tx of texs)if(!this.sharedTex.has(tx))tx.dispose();this.env?.dispose();this.monitorFeed.dispose();this.renderer.dispose();this.renderer.forceContextLoss();
 }
}
