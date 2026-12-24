import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {grassTexture,woodland,nightSky,audienceMesh} from '../render/event-scenery';
import {showCue,SHOW_COLORS,DAYLIGHT,NIGHTLIGHT,makeBeamTexture,makeGlowTexture,showBeamMaterial,makeLightPool} from '../render/show-presentation';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {buildBlueprintInspectionModel} from '../truss/scene';
import { equipmentSnapshotGroup } from '../render/equipment-models';
import { KIT_MODEL_URLS } from '../truss/kit-bench';
import { FESTIVAL_MODEL_URLS } from './festival-kit';
import {fairgroundMotion} from './fairground-motion';
import { ALL_FIELD_PARTS, FIELD_LAYOUT, MAIN, LOUNGE, LOUNGE_SEATS, PIT_Z, FIELD_BOUNDS,FIELD_ENTRY_X,FIELD_SERVICE_GATE_X,FIELD_HARDWARE_STEP,STAGE_HARDWARE_TIN,type Placement } from './festival-layout';

/** Approved reel scene translated into efficient, checkpoint-driven 3D. Nothing
 * here registers extra inventory types: reference assemblies are visual only. */
const ROOT=PUBLIC_BASE_URL;
const referenceIds = ['festival-big-top','festival-foh-tower','festival-delay-tower','festival-loading-dock','festival-bar-marquee','festival-street-food-stall','power-cable-cover-closed'];
const byMaterial = new Map<string,T.MeshStandardMaterial>();
const material=(c:string)=>{let m=byMaterial.get(c);if(!m){m=new T.MeshStandardMaterial({color:c,roughness:.83});byMaterial.set(c,m);}return m;};
type GeoMesh={geo:T.BufferGeometry;mat:T.Material};
type Template={mesh:GeoMesh[];dims:T.Vector3;items:TimedPart[];native?:T.Group};
type TimedPart=Placement & { step:number; order:number; count:number; };
type Inst={template:Template;instances:T.InstancedMesh[]};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x);};
const steps=Object.values(FIELD_LAYOUT).flat();
const timed=steps.flatMap((t,i)=>t.parts.map((p,j)=>({...p,step:i+1,order:j,count:t.parts.length})));
function texture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d')!);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;}
function flatten(root:T.Object3D,id:string):Template{
 root.updateMatrixWorld(true);
 const bb=new T.Box3().setFromObject(root),center=bb.getCenter(V()),dims=bb.getSize(V());
 const meshes=new Map<T.Material,T.BufferGeometry[]>();
 root.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
   let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);// Pit art uses centreline X/Z pivots; preserve those so the front
   // checkerplate never offsets the line or stretches to a fictional length.
   const preserve=id.startsWith('pit-');g.translate(preserve?0:-center.x,-bb.min.y,preserve?0:-center.z);if(g.index){const q=g.toNonIndexed();g.dispose();g=q;}g.deleteAttribute('tangent');g.deleteAttribute('uv1');
   const list=meshes.get(o.material)??[];list.push(g);meshes.set(o.material,list);
 });
 const mesh:GeoMesh[]=[];
 for(const [mat,list] of meshes){const g=mergeGeometries(list,false);if(g){mesh.push({geo:g,mat});for(const src of list)src.dispose();}else for(const geo of list)mesh.push({geo,mat});}
 return {mesh,dims,items:[]};
}
let pending:Promise<Map<string,Template>>|undefined;
async function loadTemplates(){
 if(pending)return pending;
 pending=(async()=>{
  const loader=new GLTFLoader(),map=new Map<string,Template>();
  const ids=[...new Set(timed.map(p=>p.id))];
  // Bounded parallelism reduces memory spikes on phones.
  for(let i=0;i<ids.length;i+=8)await Promise.all(ids.slice(i,i+8).map(async id=>{
    let root:T.Group;
    if(id==='heras_fence'||id==='fence_foot')root=equipmentSnapshotGroup(id);
    else if(id==='room-trestle-table')root=buildBlueprintInspectionModel(id);
    else {
      const kit=(KIT_MODEL_URLS as Record<string,string>)[id];
      const url=FESTIVAL_MODEL_URLS[id]??kit??(referenceIds.includes(id)?ROOT+'assets/festival-kit/models/'+id+'.glb':undefined);
      if(!url)throw new Error('Field kit registration missing: '+id);
      root=(await loader.loadAsync(url)).scene;
    }
    const item=flatten(root,id);
    if(!item.mesh.length||item.dims.x<=0||item.dims.y<=0||item.dims.z<=0)throw new Error('Empty Field model: '+id);
    if(id.startsWith('fair-')){
      const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(V());const normalized=new T.Group();
      normalized.position.set(-center.x,-bounds.min.y,-center.z);normalized.add(root);const native=new T.Group();native.add(normalized);
      item.native=native;
    }
    item.items=timed.filter(p=>p.id===id);map.set(id,item);
  }));
  return map;
 })().catch(e=>{pending=undefined;throw e;});return pending;
}
type Sign={o:T.Mesh;step:number};
type Beam={mesh:T.Mesh;from:T.Vector3;to:T.Vector3;phase:number};
export class FestivalVisuals{
 readonly group=new T.Group();readonly crowd=new T.Group();
 private templates?:Map<string,Template>;private hardwarePreview?:T.Group;private instances:Inst[]=[];private fairRides:{object:T.Group;part:TimedPart;template:Template;motion:ReturnType<typeof fairgroundMotion>}[]=[];private signage:Sign[]=[];private screens:T.Mesh[]=[];
 private beams:Beam[]=[];private pools:T.Mesh[]=[];private glows:T.Sprite[]=[];private bulbs:T.Mesh[]=[];private haze:T.Sprite[]=[];private crowdHead?:T.InstancedMesh;private crowdBody?:T.InstancedMesh;
 private people:{x:number;y:number;z:number;seated:boolean;phase:number;color:T.Color;skin:T.Color}[]=[];
 private stagePeople:T.Group[]=[];private achieved=0;private age=5;private animating=false;private dummy=new T.Object3D();private lights:T.PointLight[]=[];
 private disposables:{dispose:()=>void}[]=[];private env?:T.Texture;
 private day=new T.Color('#a3c3dd');private night=new T.Color('#071221');private fogDay=new T.Fog(this.day,105,190);private fogNight=new T.Fog(this.night,64,170);
 private sun?:T.DirectionalLight;private hemi?:T.HemisphereLight;private rim?:T.DirectionalLight;
 private live=false;private showAge=0;private reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;private sky?:ReturnType<typeof nightSky>;private audience?:ReturnType<typeof audienceMesh>;private twilight=new T.Color();private powerRoutes:{mesh:T.Mesh;step:number}[]=[];
 async init(scene:T.Scene,renderer:T.WebGLRenderer,active=()=>true){
  const templates=await loadTemplates();if(!active())return;this.templates=templates;
  scene.background=this.day;scene.fog=this.fogDay;scene.add(this.group,this.crowd);
  this.hemi=new T.HemisphereLight(0xe9f9ff,0x6b8454,DAYLIGHT.hemi);scene.add(this.hemi);
  this.sun=new T.DirectionalLight('#ffe6bd',2.2);this.sun.position.set(-36,65,40);scene.add(this.sun);
  this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-49,right:49,top:43,bottom:-43,near:.5,far:160});
  this.sun.shadow.normalBias=.05;this.sun.shadow.bias=-.0002;
  this.rim=new T.DirectionalLight(0xabc5ff,.45);this.rim.position.set(35,15,-30);scene.add(this.rim);
  // Same illumination/materials as the approved 3D reel.
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();this.env=pm.fromScene(room,.04,.1,100,{size:64}).texture;room.dispose();pm.dispose();scene.environment=this.env;scene.environmentIntensity=DAYLIGHT.environment;
  this.terrain();
  for(const template of templates.values()){
    if(template.native){
      for(const part of template.items){const object=template.native.clone(true);const motion=fairgroundMotion(object);object.visible=false;this.group.add(object);this.fairRides.push({object,part,template,motion});}
      continue;
    }
    const instances=template.mesh.map(({geo,mat})=>{
      const m=new T.InstancedMesh(geo,mat,template.items.length);m.count=0;m.visible=false;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Dense fence mesh/chair batches use contact lighting; structural pieces cast.
      const id=template.items[0]?.id??'';m.castShadow=!/steelshield|heras|fence_foot|flooring|seating|festoon-string/.test(id);m.receiveShadow=true;this.group.add(m);return m;
    });this.instances.push({template,instances});
  }
  this.hardwarePreview=this.makeCarry('stage-hardware-tin');if(this.hardwarePreview){this.hardwarePreview.position.set(...STAGE_HARDWARE_TIN);this.hardwarePreview.visible=false;this.group.add(this.hardwarePreview);}
  this.createSigns();this.createPowerRoutes();
  const logo=await new T.TextureLoader().loadAsync(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png');if(!active()){logo.dispose();return;}logo.colorSpace=T.SRGBColorSpace;this.disposables.push(logo);
  this.createScreens(logo);
  this.createLights();
  this.createCrowds();
  this.setCheckpoint(0,true);
 }
 private terrain(){
   const turf=grassTexture(19845,22,21);this.disposables.push(turf);
   const groundMat=new T.MeshStandardMaterial({map:turf,color:0xc7c7b1,roughness:.97});
   const g=new T.Mesh(new T.PlaneGeometry(190,180),groundMat);g.rotation.x=-Math.PI/2;g.position.y=-.035;g.receiveShadow=true;this.group.add(g);this.disposables.push(g.geometry,groundMat);
   const wood=woodland(88,72,19845,[42,0,8],true);this.group.add(wood.group);this.disposables.push(...wood.owned);
   this.sky=nightSky(9874,112);this.group.add(this.sky.points);this.disposables.push(...this.sky.owned);
   // Dashed paint on the grass belongs to the site plan, not a dummy placeholder.
   const lineMat=new T.LineDashedMaterial({color:'#f7d769',dashSize:1,gapSize:.55,transparent:true,opacity:.60});
   const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints([V(FIELD_BOUNDS.west,.025,FIELD_BOUNDS.north),V(FIELD_BOUNDS.east,.025,FIELD_BOUNDS.north),V(FIELD_BOUNDS.east,.025,FIELD_BOUNDS.south),V(FIELD_BOUNDS.west,.025,FIELD_BOUNDS.south)]),lineMat);outline.computeLineDistances();this.group.add(outline);this.disposables.push(outline.geometry,lineMat);
 }
 private label(title:string,sub:string,x:number,y:number,z:number,w:number,h:number,step:number){
   const tx=texture(1024,256,c=>{c.fillStyle='#13263a';c.fillRect(0,0,1024,256);c.textAlign='center';c.fillStyle='#ffcf52';c.font='900 88px system-ui';c.fillText(title,512,108,990);c.fillStyle='#fff';c.font='700 42px system-ui';c.fillText(sub,512,192,990);});
   const mat=new T.MeshBasicMaterial({map:tx});const o=new T.Mesh(new T.PlaneGeometry(w,h),mat);o.position.set(x,y+h/2,z);o.visible=false;this.group.add(o);this.signage.push({o,step});this.disposables.push(tx,mat,o.geometry);
 }
 private createSigns(){
  this.label('MAIN STAGE','COCKNEY ENTERTAINMENT',MAIN.x,10.2,MAIN.z+6.65,19.3,1.05,13);
  this.label('LIVE LOUNGE','SEATED SHOW',LOUNGE.x,5.15,LOUNGE.z+4.05,7.4,.58,16);
  this.label('FESTIVAL ENTRY','COCKNEY ENTERTAINMENT',FIELD_ENTRY_X,2.65,FIELD_BOUNDS.south+.04,2.6,.40,7);
  this.label('SERVICE GATE','DELIVERY ACCESS',FIELD_SERVICE_GATE_X,2.65,FIELD_BOUNDS.south+.04,3.4,.42,7);
  this.label('FRONT OF HOUSE','SOUND · LIGHTING',MAIN.x,3.2,4.31,4.8,.5,21);
 }
 private createPowerRoutes(){
   const route=(points:T.Vector3[],step:number)=>{const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),48,.055,6,false);const mesh=new T.Mesh(g,material('#20282f'));mesh.visible=false;this.group.add(mesh);this.powerRoutes.push({mesh,step});this.disposables.push(g);};
   route([V(-6,.10,-30.65),V(-6,.10,-28.9),V(-1,.10,-28.9),V(3.3,.10,-28.9)],39);
   route([V(-6,.10,-28.9),V(-10,.10,-28.9),V(-15.3,.10,-28.9)],40);
 }
 private createScreens(logo:T.Texture){
   // Every cabinet is still an individual loaded GLB. A gridded emissive graphic
   // switches on only after the player's final power-up.
   const map=new Map<string,{p:TimedPart;size:number;cx:number;cy:number}>();
   for(const p of timed)if(p.screen){const {panel,cols,rows}=p.screen,size=p.size![0],cx=p.p[0]+(cols-1)*size/2-(panel%cols)*size,cy=p.p[1]-Math.floor(panel/cols)*size,key=[cx.toFixed(2),cy.toFixed(2),p.p[2],cols,rows].join(':');if(!map.has(key))map.set(key,{p,size,cx,cy});}
   for(const {p,size,cx,cy} of map.values()){
     const {cols,rows}=p.screen!,tx=texture(768,Math.round(768*rows/cols),c=>{
       const w=c.canvas.width,h=c.canvas.height;c.fillStyle='#09182d';c.fillRect(0,0,w,h);
       const img=logo.image as HTMLImageElement,fit=Math.min(w/img.width,h/img.height);c.drawImage(img,(w-img.width*fit)/2,(h-img.height*fit)/2,img.width*fit,img.height*fit);
       c.lineWidth=1.5;c.strokeStyle='#152840';for(let i=1;i<cols;i++){c.beginPath();c.moveTo(w*i/cols,0);c.lineTo(w*i/cols,h);c.stroke();}for(let i=1;i<rows;i++){c.beginPath();c.moveTo(0,h*i/rows);c.lineTo(w,h*i/rows);c.stroke();}
     });const mat=new T.MeshBasicMaterial({map:tx,transparent:true,opacity:0,toneMapped:false});const o=new T.Mesh(new T.PlaneGeometry(cols*size*.98,rows*size*.965),mat);o.position.set(cx,cy+rows*size*.5,p.p[2]+.096);o.visible=false;this.group.add(o);this.screens.push(o);this.disposables.push(tx,mat,o.geometry);
   }
 }
 private createLights(){
  const colors=SHOW_COLORS,beamMap=makeBeamTexture(),glowMap=makeGlowTexture();this.disposables.push(beamMap,glowMap);
  const add=(from:T.Vector3,to:T.Vector3,i:number)=>{const mat=showBeamMaterial(beamMap,colors[i%4]);const o=new T.Mesh(new T.ConeGeometry(1,1,12,1,true),mat);o.visible=false;this.group.add(o);this.beams.push({mesh:o,from,to,phase:i*.73});this.disposables.push(mat,o.geometry);
  const glowMat=new T.SpriteMaterial({map:glowMap,color:colors[i%4],transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});const glow=new T.Sprite(glowMat);glow.position.copy(from);glow.scale.set(.82,.82,1);glow.visible=false;this.group.add(glow);this.glows.push(glow);this.disposables.push(glowMat);
  };
  const pool=(x:number,y:number,z:number,w:number,d:number,i:number)=>{const mesh=makeLightPool(glowMap,colors[i%4],x,y,z,w,d);this.group.add(mesh);this.pools.push(mesh);this.disposables.push(mesh.geometry,mesh.material);};
  for(let i=0;i<4;i++)pool(MAIN.x-7+i*4.7,MAIN.deck+.19,MAIN.z+1,7,7,i);
  for(let i=0;i<3;i++)pool(LOUNGE.x-3+i*3,LOUNGE.deck+.04,LOUNGE.z+1.2,4,4,i+1);
  pool(MAIN.x-5,.067,PIT_Z+2.65,12,8,0);pool(MAIN.x+5,.067,PIT_Z+2.75,12,8,1);
  for(let i=0;i<9;i++)add(V(MAIN.x-8+i*2,MAIN.roof-.3,MAIN.z+5.15),V(MAIN.x-8+i*2,0,MAIN.z+15),i);
  for(let i=0;i<4;i++)add(V(LOUNGE.x-3.6+i*2.4,LOUNGE.roof-.6,LOUNGE.z+3.6),V(LOUNGE.x-3.6+i*2.4,.1,LOUNGE.z+10),i+9);
  const bulbmat=new T.MeshBasicMaterial({color:'#ffd99b'});const bulbgeo=new T.SphereGeometry(.057,8,6);this.disposables.push(bulbmat,bulbgeo);
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){const u=(j+.5)/7,o=new T.Mesh(bulbgeo,bulbmat);o.position.set(-7+(u-.5)*3.2,2.45-.27*Math.sin(Math.PI*u),-3+i*5);o.visible=false;this.group.add(o);this.bulbs.push(o);}
  const hazeTx=texture(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(211,223,246,.50)');gr.addColorStop(.45,'rgba(202,220,245,.16)');gr.addColorStop(1,'rgba(206,220,247,0)');c.fillStyle=gr;c.fillRect(0,0,128,128);});this.disposables.push(hazeTx);
  for(let i=0;i<6;i++){const mat=new T.SpriteMaterial({map:hazeTx,color:'#b7cde9',transparent:true,opacity:.14,depthWrite:false});const o=new T.Sprite(mat);o.visible=false;this.group.add(o);this.haze.push(o);this.disposables.push(mat);}
  // A few bounded fills lift the set without dozens of expensive mobile spotlights.
  for(const [x,z] of [[-7,7],[-27,18],[11,23],[24,26]]){const l=new T.PointLight(0xffc16d,0,12,1.5);l.position.set(x,3,z);this.group.add(l);this.lights.push(l);}
  const stageFill=new T.PointLight(0x83c5ff,0,20,1.5);stageFill.position.set(MAIN.x-5,6,MAIN.z+4);this.group.add(stageFill);this.lights.push(stageFill);
  const frontFill=new T.PointLight(0xffc580,0,18,1.5);frontFill.position.set(MAIN.x+5,5,MAIN.z+6);this.group.add(frontFill);this.lights.push(frontFill);
  const loungeFill=new T.PointLight(0xffd6a0,0,13,1.6);loungeFill.position.set(LOUNGE.x,3.8,LOUNGE.z+3.2);this.group.add(loungeFill);this.lights.push(loungeFill);
 }
 private createCrowds(){
   let seed=46368;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
   const shirts=['#dbac43','#db6963','#648bbe','#7eaaa2','#a48bc5','#d0d8cc','#314b71','#c17850'],skins=['#c88e66','#ac7553','#efd0a2','#79533e'];
   const add=(x:number,y:number,z:number,seated=false)=>this.people.push({x,y,z,seated,phase:rnd()*6.28,color:new T.Color(shirts[Math.floor(rnd()*shirts.length)]),skin:new T.Color(skins[Math.floor(rnd()*skins.length)])});
   for(const [x,y,z] of LOUNGE_SEATS)add(x,y,z,true);
   for(let r=0;r<29;r++)for(let c=0;c<28;c++){
     const x=MAIN.x+(c-13.5)*.66+(r%2?.14:-.14)+(rnd()-.5)*.19,z=PIT_Z+1.24+r*.69+(rnd()-.5)*.19;
     // Scenic occupation: preserve the entire visible pit, central walkway,
     // front-of-house footprint and the side path outside the show crowd.
     if(z<=PIT_Z+1.08||(Math.abs(x-MAIN.x)<3.15&&z>-1.0&&z<5.1)||(Math.abs(x-(MAIN.x+10))<1.55&&z>1.5&&z<5.7)||(z>6.15&&z<9.05)||(Math.abs(x-MAIN.x)<.44&&z>PIT_Z+4.0))continue;
     add(x,0,z);
   }
   for(let i=0;i<32;i++){const side=i%2?-1:1;add(-7+side*(1.2+rnd()*.25),0,9+Math.floor(i/2)*1.35);}
   this.audience=audienceMesh(this.people.map(p=>({position:V(p.x,p.y,p.z),seated:p.seated,yaw:Math.PI})),46368);this.crowd.add(this.audience.group);this.disposables.push(...this.audience.owned);this.crowd.visible=false;
   const performer=(x:number,y:number,z:number)=>{const g=new T.Group();const b=new T.Mesh(new T.CapsuleGeometry(.23,.38,4,8),material('#e8b751'));b.position.y=1;g.add(b);const h=new T.Mesh(new T.SphereGeometry(.18,10,8),material('#d39d72'));h.position.y=1.45;g.add(h);for(const a of [-1,1]){const leg=new T.Mesh(new T.BoxGeometry(.15,.62,.20),material('#273748'));leg.position.set(a*.1,.4,0);g.add(leg);const arm=new T.Mesh(new T.CapsuleGeometry(.065,.3,4,6),material('#e5b17d'));arm.position.set(a*.28,1.1,0);g.add(arm);}g.position.set(x,y,z);g.visible=false;this.stagePeople.push(g);this.group.add(g);g.traverse(o=>{if(o instanceof T.Mesh)this.disposables.push(o.geometry);});};
   performer(MAIN.x,MAIN.deck+.16,MAIN.z+3.98);performer(MAIN.x-3,MAIN.deck+.16,MAIN.z+2.7);performer(MAIN.x+3,MAIN.deck+.16,MAIN.z+3.2);performer(LOUNGE.x,LOUNGE.deck+.02,LOUNGE.z+2.1);
 }
 makeCarry(id:string):T.Group|undefined{
  const t=this.templates?.get(id);if(!t)return;const g=new T.Group();
  for(const v of t.mesh)g.add(new T.Mesh(v.geo,v.mat));return g;
 }
 setCheckpoint(step:number,instant=false){
  this.achieved=step;if(this.hardwarePreview)this.hardwarePreview.visible=step===FIELD_HARDWARE_STEP;this.age=instant?5:0;this.animating=!instant;this.updateInstances();
  for(const s of this.signage)s.o.visible=step>=s.step;for(const p of this.powerRoutes)p.mesh.visible=step>=p.step;
 }
 private updateInstances(){
  for(const {object,part:p,template,motion} of this.fairRides){
   const interval=Math.min(.040,1.1/Math.max(1,p.count)),ago=this.age-p.order*interval;
   object.visible=p.step<=this.achieved&&(p.step<this.achieved||ago>=0);
   if(!object.visible){motion.update(0);continue;}
   const phase=p.step<this.achieved?1:ease(ago/.30);
   object.position.set(...p.p);object.position.y+=(1-phase)*Math.min(.9,template.dims.y*.6+.15);
   object.rotation.set(...(p.rotation??[0,0,0]));object.scale.setScalar(1);
  }
  for(const {template,instances} of this.instances){
   let n=0;
   for(const p of template.items){
    if(p.step>this.achieved)break;
    const interval=Math.min(.040,1.1/Math.max(1,p.count)),ago=this.age-p.order*interval;
    if(p.step===this.achieved&&ago<0)break;
    const phase=p.step<this.achieved?1:ease(ago/.30);
    this.dummy.position.set(...p.p);this.dummy.position.y+=(1-phase)*Math.min(.9,template.dims.y*.6+.15);
    if(p.size)this.dummy.scale.set(p.size[0]/template.dims.x,p.size[1]/template.dims.y,p.size[2]/template.dims.z);else this.dummy.scale.setScalar(1);
    this.dummy.rotation.set(...(p.rotation??[0,0,0]));this.dummy.updateMatrix();
    for(const m of instances)m.setMatrixAt(n,this.dummy.matrix);n++;
   }
   for(const m of instances){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;}
  }
 }
 tick(scene:T.Scene,dt:number,t:number,finished:boolean):boolean{
  let changed=false;
  if(this.animating){this.age+=dt;this.updateInstances();changed=true;if(this.age>1.44)this.animating=false;}
  if(finished!==this.live){
   this.live=finished;this.showAge=0;changed=true;for(const ride of this.fairRides)ride.motion.update(0);
   scene.background=finished?this.twilight.copy(this.day).lerp(this.night,.76):this.day;scene.fog=finished?this.fogNight:this.fogDay;
   this.crowd.visible=finished;for(const o of this.screens)o.visible=finished;for(const x of this.bulbs)x.visible=finished;for(const x of this.stagePeople)x.visible=finished;for(const x of this.haze)x.visible=finished;
   if(this.sky)this.sky.points.visible=finished;for(const p of this.pools)p.visible=finished;for(const g of this.glows)g.visible=finished;
  }
  if(!finished){if(this.hemi)this.hemi.intensity=DAYLIGHT.hemi;if(this.sun)this.sun.intensity=DAYLIGHT.sun;if(this.rim)this.rim.intensity=DAYLIGHT.rim;scene.environmentIntensity=DAYLIGHT.environment;for(const l of this.lights)l.intensity=0;}
  if(finished){
   if(this.reduced&&this.showAge>0&&!changed)return false;
   // The audience arrives, dusk settles, LED wall powers up then the
   // festival lights sweep. The winning layout remains unchanged.
   this.showAge+=dt;if(!this.reduced)for(const ride of this.fairRides)if(ride.object.visible&&ride.motion.active)ride.motion.update(this.showAge);const age=this.showAge,{dusk,power,beam:beams,audience,screen}=showCue(age,this.reduced),motion=this.reduced?0:t;
   this.twilight.copy(this.day).lerp(this.night,dusk);this.fogNight.color.copy(this.twilight);
   if(this.hemi)this.hemi.intensity=T.MathUtils.lerp(DAYLIGHT.hemi,NIGHTLIGHT.hemi,dusk);if(this.sun)this.sun.intensity=T.MathUtils.lerp(DAYLIGHT.sun,NIGHTLIGHT.sun,dusk);if(this.rim)this.rim.intensity=T.MathUtils.lerp(DAYLIGHT.rim,NIGHTLIGHT.rim,dusk);
   scene.environmentIntensity=T.MathUtils.lerp(DAYLIGHT.environment,NIGHTLIGHT.environment,dusk);this.audience?.reveal(audience);
   if(this.sky)this.sky.mat.opacity=dusk*.82;
   for(const o of this.screens)(o.material as T.MeshBasicMaterial).opacity=screen;
   for(const o of this.bulbs)o.visible=power>.1;for(const o of this.stagePeople)o.visible=power>.1;
   for(const [i,l]of this.lights.entries())l.intensity=power*(i<4?14:i===6?54:85);
   for(const [i,pool] of this.pools.entries())(pool.material as T.MeshBasicMaterial).opacity=power*(i<7?.53:.34);
   this.glows.forEach((g,i)=>g.material.opacity=power*(.71+.10*Math.cos(motion*1.2+i)));
   for(const b of this.beams){b.mesh.visible=true;const dest=b.to.clone();dest.x+=Math.sin(motion*.68+b.phase)*1.9;dest.z+=Math.cos(motion*.51+b.phase)*.85;const d=b.from.clone().sub(dest);b.mesh.position.copy(b.from).lerp(dest,.5);b.mesh.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());b.mesh.scale.set(1.06,d.length(),1.06);(b.mesh.material as T.MeshBasicMaterial).opacity=beams*(.15+.025*Math.sin(motion*1.15+b.phase));}
   for(let i=0;i<this.haze.length;i++){const h=this.haze[i];h.position.set(MAIN.x-4+i*1.7,MAIN.deck+.62+Math.sin(motion*.8+i)*.16,MAIN.z+2.7+Math.sin(motion*.33+i)*.5);h.scale.set(4.7,2.15,1);h.material.opacity=beams*.27;}
   for(let i=0;i<this.stagePeople.length;i++)this.stagePeople[i].rotation.z=this.reduced?0:.04*Math.sin(t*3.7+i);
  }else for(const b of this.beams)b.mesh.visible=false;
  return changed;
 }
 dispose(){for(const ride of this.fairRides)ride.object.removeFromParent();this.fairRides=[];for(const i of this.instances)for(const m of i.instances)m.dispose();for(const d of this.disposables)d.dispose();this.env?.dispose();this.group.removeFromParent();this.crowd.removeFromParent();}
}
