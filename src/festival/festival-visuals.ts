import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {combineFieldGeometries,fieldTemplateSphere} from './field-geometry';
import {woodland,nightSky,audienceMesh} from '../render/event-scenery';
import {fieldGroundSurface} from './field-surface';
import {fieldMaterialFinish} from './field-material-finish';
import {showCue,DAYLIGHT,NIGHTLIGHT,makeBeamTexture,makeGlowTexture,showBeamMaterial,makeLightPool} from '../render/show-presentation';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {buildBlueprintInspectionModel} from '../truss/scene';
import { equipmentSnapshotGroup } from '../render/equipment-models';
import { KIT_MODEL_URLS } from '../truss/kit-bench';
import { FESTIVAL_MODEL_URLS } from './festival-kit';
import {fairgroundMotion} from './fairground-motion';
import {fieldTemplateIdsThrough} from './festival-load-plan';
import {rememberBorrowedResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import { ALL_FIELD_PARTS, FIELD_LAYOUT, MAIN, LOUNGE, LOUNGE_SEATS, PIT_Z, FIELD_BOUNDS,FIELD_ENTRY_X,FIELD_SERVICE_GATE_X,FIELD_HARDWARE_STEP,STAGE_HARDWARE_TIN,MEDICAL_FIELD_CHECKPOINT,type Placement } from './festival-layout';

/** Approved reel scene translated into efficient, checkpoint-driven 3D. Nothing
 * here registers extra inventory types: reference assemblies are visual only. */
const ROOT=PUBLIC_BASE_URL;
const referenceIds = ['festival-big-top','festival-foh-tower','festival-delay-tower','festival-loading-dock','festival-bar-marquee','festival-street-food-stall','power-cable-cover-closed'];
const byMaterial = new Map<string,T.MeshStandardMaterial>();
const material=(c:string)=>{let m=byMaterial.get(c);if(!m){m=new T.MeshStandardMaterial({color:c,roughness:.83});byMaterial.set(c,m);}return m;};
type GeoMesh={geo:T.BufferGeometry;mat:T.Material};
type Template={mesh:GeoMesh[];dims:T.Vector3;bounds:T.Sphere;items:TimedPart[];native?:T.Group};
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
   fieldMaterialFinish(id,o.material,!!o.geometry.getAttribute('uv'));
   let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);// Pit art uses centreline X/Z pivots; preserve those so the front
   // checkerplate never offsets the line or stretches to a fictional length.
   const preserve=id.startsWith('pit-');g.translate(preserve?0:-center.x,-bb.min.y,preserve?0:-center.z);g.deleteAttribute('tangent');g.deleteAttribute('uv1');
   const list=meshes.get(o.material)??[];list.push(g);meshes.set(o.material,list);
 });
 const mesh:GeoMesh[]=[];
 for(const [mat,list] of meshes)for(const geo of combineFieldGeometries(list,mat.transparent))mesh.push({geo,mat});
 return {mesh,dims,bounds:fieldTemplateSphere(mesh.map(v=>v.geo)),items:[]};
}
// Cache only individual, immutable art templates. A cancelled job can leave
// a successfully decoded asset cached, but never a scene or renderer owner.
const templateCache=new Map<string,Promise<Template>>();
const templateLoader=new GLTFLoader();
function loadTemplate(id:string):Promise<Template>{
 const existing=templateCache.get(id);if(existing)return existing;
 const promise=(async()=>{
    let root:T.Group;
    if(id==='heras_fence'||id==='fence_foot')root=equipmentSnapshotGroup(id);
    else if(id==='room-trestle-table')root=buildBlueprintInspectionModel(id);
    else {
      const kit=(KIT_MODEL_URLS as Record<string,string>)[id];
      const url=FESTIVAL_MODEL_URLS[id]??kit??(referenceIds.includes(id)?ROOT+'assets/festival-kit/models/'+id+'.glb':undefined);
      if(!url)throw new Error('Field kit registration missing: '+id);
      root=(await templateLoader.loadAsync(url)).scene;
    }
    const item=flatten(root,id);
    if(!item.mesh.length||item.dims.x<=0||item.dims.y<=0||item.dims.z<=0)throw new Error('Empty Field model: '+id);
    if(id.startsWith('fair-')){
      const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(V());const normalized=new T.Group();
      normalized.position.set(-center.x,-bounds.min.y,-center.z);normalized.add(root);const native=new T.Group();native.add(normalized);
      item.native=native;
    }
    item.items=timed.filter(p=>p.id===id);return item;
 })().catch(e=>{templateCache.delete(id);throw e;});
 templateCache.set(id,promise);return promise;
}
type Sign={o:T.Mesh;step:number};
type Beam={mesh:T.Mesh;from:T.Vector3;to:T.Vector3;phase:number;width:number;sweep:number};
export class FestivalVisuals{
 readonly group=new T.Group();readonly crowd=new T.Group();
 private templates=new Map<string,Template>();private hardwarePreview?:T.Group;private instances:Inst[]=[];private fairRides:{object:T.Group;part:TimedPart;template:Template;motion:ReturnType<typeof fairgroundMotion>}[]=[];private signage:Sign[]=[];private screens:T.Mesh[]=[];
 private beams:Beam[]=[];private pools:T.Mesh[]=[];private glows:T.Sprite[]=[];private bulbs:T.Mesh[]=[];private haze:T.Sprite[]=[];private crowdHead?:T.InstancedMesh;private crowdBody?:T.InstancedMesh;
 private people:{x:number;y:number;z:number;seated:boolean;phase:number;color:T.Color;skin:T.Color}[]=[];
 private stagePeople:T.Group[]=[];private achieved=0;private age=5;private animating=false;private dummy=new T.Object3D();private lights:T.PointLight[]=[];
 private disposables:{dispose:()=>void}[]=[];private env?:T.WebGLRenderTarget;private borrowed=new Set<Owned>();private disposed=false;
 private day=new T.Color('#a3c3dd');private night=new T.Color('#040b1c');private fogDay=new T.Fog(this.day,105,190);private fogNight=new T.Fog(this.night,130,280);
 private sun?:T.DirectionalLight;private hemi?:T.HemisphereLight;private rim?:T.DirectionalLight;
 private live=false;private showAge=0;private reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;private sky?:ReturnType<typeof nightSky>;private audience?:ReturnType<typeof audienceMesh>;private twilight=new T.Color();private powerRoutes:{mesh:T.Mesh;step:number}[]=[];
 async init(scene:T.Scene,renderer:T.WebGLRenderer,through:number,active=()=>true){
  if(this.disposed||!active())return;
  scene.background=this.day;scene.fog=this.fogDay;scene.add(this.group,this.crowd);
  this.hemi=new T.HemisphereLight(0xe9f9ff,0x6b8454,DAYLIGHT.hemi);scene.add(this.hemi);
  this.sun=new T.DirectionalLight('#ffe6bd',2.2);this.sun.position.set(-36,65,40);scene.add(this.sun);
  this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-49,right:49,top:43,bottom:-43,near:.5,far:160});
  this.sun.shadow.normalBias=.05;this.sun.shadow.bias=-.0002;
  this.rim=new T.DirectionalLight(0xabc5ff,.45);this.rim.position.set(35,15,-30);scene.add(this.rim);
  // Same illumination/materials as the approved 3D reel.
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();this.env=pm.fromScene(room,.04,.1,100,{size:64});room.dispose();pm.dispose();scene.environment=this.env.texture;scene.environmentIntensity=DAYLIGHT.environment;
  this.terrain();
  await this.ensureThrough(through,active);if(this.disposed||!active())return;
  this.hardwarePreview=this.makeCarry('stage-hardware-tin');if(this.hardwarePreview){this.hardwarePreview.position.set(...STAGE_HARDWARE_TIN);this.hardwarePreview.visible=false;this.group.add(this.hardwarePreview);}
  this.createSigns();this.createPowerRoutes();
  const logo=await new T.TextureLoader().loadAsync(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png');if(this.disposed||!active()){logo.dispose();return;}logo.colorSpace=T.SRGBColorSpace;this.disposables.push(logo);
  this.createScreens(logo);
  this.createLights();
  this.createCrowds();
  this.setCheckpoint(0,true);
 }
 get templateCount(){return this.templates.size;}
 hasThrough(checkpoint:number){return fieldTemplateIdsThrough(checkpoint).every(id=>this.templates.has(id));}
 async ensureThrough(checkpoint:number,active=()=>true,onBatch=()=>{}){
   const ids=fieldTemplateIdsThrough(checkpoint).filter(id=>!this.templates.has(id));
   // A single job requests bounded batches. Check cancellation before starting
   // each batch and again before attaching: late loads never touch a dead scene.
   for(let i=0;i<ids.length;i+=6){
     if(this.disposed||!active())return;
     const batch=ids.slice(i,i+6);const results=await Promise.all(batch.map(loadTemplate));
     if(this.disposed||!active())return;
     for(let j=0;j<batch.length;j++)this.attachTemplate(batch[j],results[j]);
     onBatch();
   }
 }
 private attachTemplate(id:string,template:Template){
    if(this.templates.has(id))return;
    this.templates.set(id,template);
    if(template.native){
      for(const part of template.items){const object=template.native.clone(true);const motion=fairgroundMotion(object);object.visible=false;this.group.add(object);rememberBorrowedResources(object,this.borrowed);this.fairRides.push({object,part,template,motion});}
      return;
    }
    const instances=template.mesh.map(({geo,mat})=>{
      const m=new T.InstancedMesh(geo,mat,template.items.length);m.count=0;m.visible=false;m.frustumCulled=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.castShadow=!/steelshield|heras|fence_foot|flooring|seating|festoon-string/.test(id);m.receiveShadow=true;this.group.add(m);rememberBorrowedResources(m,this.borrowed);return m;
    });this.instances.push({template,instances});
 }
 private terrain(){
   const ground=fieldGroundSurface(19845);this.group.add(ground.mesh);this.disposables.push(...ground.owned);
   const wood=woodland(88,72,19845,[42,0,8],true);this.group.add(wood.group);this.disposables.push(...wood.owned);
   this.sky=nightSky(9874,112);this.group.add(this.sky.points);this.disposables.push(...this.sky.owned);
   // Dashed paint on the grass belongs to the site plan, not a dummy placeholder.
   const lineMat=new T.LineDashedMaterial({color:'#f7d769',dashSize:1,gapSize:.55,transparent:true,opacity:.60});
   const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints([V(FIELD_BOUNDS.west,.025,FIELD_BOUNDS.north),V(FIELD_BOUNDS.east,.025,FIELD_BOUNDS.north),V(FIELD_BOUNDS.east,.025,FIELD_BOUNDS.south),V(FIELD_BOUNDS.west,.025,FIELD_BOUNDS.south)]),lineMat);outline.computeLineDistances();this.group.add(outline);this.disposables.push(outline.geometry,lineMat);
 }
 private label(title:string,sub:string,x:number,y:number,z:number,w:number,h:number,step:number){
   const aspect=w/h,pixelWidth=Math.min(1536,Math.max(512,Math.round(aspect*120))),pixelHeight=Math.max(64,Math.round(pixelWidth/aspect));
   const tx=texture(pixelWidth,pixelHeight,c=>{
    const W=c.canvas.width,H=c.canvas.height,g=c.createLinearGradient(0,0,W,0);g.addColorStop(0,'#0d1728');g.addColorStop(.48,'#23344d');g.addColorStop(1,'#0a1423');c.fillStyle=g;c.fillRect(0,0,W,H);
    c.fillStyle='#f1bf60';c.fillRect(0,0,W,H*.028);c.fillRect(0,H*.972,W,H*.028);c.textBaseline='middle';
    if(aspect>=9){
     c.textAlign='left';c.fillStyle='#faf4e8';c.font=`900 ${H*.54}px system-ui`;c.fillText(title,H*.34,H*.51,W*.44);
     c.fillStyle='#f1bf60';c.fillRect(W*.49,H*.25,Math.max(2,H*.035),H*.50);
     c.textAlign='right';c.font=`800 ${H*.37}px system-ui`;c.fillText(sub,W-H*.34,H*.50,W*.45);
    }else{
     c.textAlign='center';c.font=`900 ${H*.39}px system-ui`;c.fillText(title,W*.5,H*.36,W*.95);c.fillStyle='#eef5ff';c.font=`700 ${H*.20}px system-ui`;c.fillText(sub,W*.5,H*.76,W*.95);
    }
   });
   const mat=new T.MeshBasicMaterial({map:tx});const o=new T.Mesh(new T.PlaneGeometry(w,h),mat);o.position.set(x,y+h/2,z);o.visible=false;this.group.add(o);this.signage.push({o,step});this.disposables.push(tx,mat,o.geometry);
 }
 private createSigns(){
  this.label('MAIN STAGE','COCKNEY ENTERTAINMENT',MAIN.x,10.2,MAIN.z+6.65,19.3,1.05,13);
  this.label('LIVE LOUNGE','SEATED SHOW',LOUNGE.x,5.15,LOUNGE.z+4.05,7.4,.58,16);
  this.label('FESTIVAL ENTRY','COCKNEY ENTERTAINMENT',FIELD_ENTRY_X,2.65,FIELD_BOUNDS.south+.04,2.6,.40,7);
  this.label('SERVICE GATE','DELIVERY ACCESS',FIELD_SERVICE_GATE_X,2.65,FIELD_BOUNDS.south+.04,3.4,.42,7);
  this.label('FRONT OF HOUSE','SOUND · LIGHTING',MAIN.x,3.2,4.31,4.8,.5,21);
  this.label('FIRST AID','MEDICAL CREW',-14.5,2.55,27.2,3.0,.55,MEDICAL_FIELD_CHECKPOINT);
  this.label('POWER','GAME SITE SUPPLY',-6,1.95,-30.6,2.8,.42,39);
 }
 private createPowerRoutes(){
   const route=(points:T.Vector3[],step:number)=>{const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),48,.075,6,false);const mesh=new T.Mesh(g,material('#20282f'));mesh.visible=false;this.group.add(mesh);this.powerRoutes.push({mesh,step});this.disposables.push(g);this.borrowed.add(mesh.material);};
   route([V(-6,.10,-30.65),V(-6,.10,-28.9),V(-1,.10,-28.9),V(3.3,.10,-28.9)],39);
   route([V(-6,.10,-28.9),V(-10,.10,-28.9),V(-15.3,.10,-28.9)],40);
   // Additional visible game-only feed to the public-side welfare area.
   route([V(-6,.10,-28.9),V(-4.8,.10,-25),V(-4.8,.10,6.7),V(-4.8,.10,8.9),V(-9.2,.10,8.9),V(-14,.10,8.9)],40);
 }
 private createScreens(logo:T.Texture){
   // Every cabinet is still an individual loaded GLB. A gridded emissive graphic
   // switches on only after the player's final power-up.
   const map=new Map<string,{p:TimedPart;size:number;cx:number;cy:number}>();
   for(const p of timed)if(p.screen){const {panel,cols,rows}=p.screen,size=p.size![0],cx=p.p[0]+(cols-1)*size/2-(panel%cols)*size,cy=p.p[1]-Math.floor(panel/cols)*size,key=[cx.toFixed(2),cy.toFixed(2),p.p[2],cols,rows].join(':');if(!map.has(key))map.set(key,{p,size,cx,cy});}
   for(const {p,size,cx,cy} of map.values()){
     const {cols,rows}=p.screen!,tx=texture(768,Math.round(768*rows/cols),c=>{
       const w=c.canvas.width,h=c.canvas.height;const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#06142f');g.addColorStop(.5,'#1a3269');g.addColorStop(1,'#0a1132');c.fillStyle=g;c.fillRect(0,0,w,h);
       const img=logo.image as HTMLImageElement,fit=Math.min((w-8)/img.width,(h-8)/img.height);c.drawImage(img,(w-img.width*fit)/2,(h-img.height*fit)/2,img.width*fit,img.height*fit);
       // A restrained LED pixel mask preserves the existing brand artwork.
       c.fillStyle='rgba(1,7,18,.10)';for(let y=0;y<h;y+=4)c.fillRect(0,y,w,.65);for(let x=0;x<w;x+=4)c.fillRect(x,0,.65,h);
       // Restrained stage graphic edge, not a new screen or different logo.
       c.fillStyle='#62d9ef';c.fillRect(0,0,w*.18,3);c.fillStyle='#c198ff';c.fillRect(w*.82,h-3,w*.18,3);
       c.lineWidth=.75;c.strokeStyle='rgba(8,17,37,.38)';for(let i=1;i<cols;i++){c.beginPath();c.moveTo(w*i/cols,0);c.lineTo(w*i/cols,h);c.stroke();}for(let i=1;i<rows;i++){c.beginPath();c.moveTo(0,h*i/rows);c.lineTo(w,h*i/rows);c.stroke();}
     });const mat=new T.MeshBasicMaterial({map:tx,transparent:true,opacity:0,toneMapped:false});const o=new T.Mesh(new T.PlaneGeometry(cols*size*.98,rows*size*.965),mat);o.position.set(cx,cy+rows*size*.5,p.p[2]+.096);o.visible=false;this.group.add(o);this.screens.push(o);this.disposables.push(tx,mat,o.geometry);
   }
 }
 private createLights(){
  const colors=[0x63c9ff,0xd18dff,0x59efeb,0xffc27b] as const,beamMap=makeBeamTexture(),glowMap=makeGlowTexture();this.disposables.push(beamMap,glowMap);
  const add=(from:T.Vector3,to:T.Vector3,i:number,width=.85,sweep=1.5)=>{const mat=showBeamMaterial(beamMap,colors[i%4]);mat.side=T.FrontSide;const o=new T.Mesh(new T.ConeGeometry(1,1,12,1,true),mat);o.visible=false;this.group.add(o);this.beams.push({mesh:o,from,to,phase:i*.73,width,sweep});this.disposables.push(mat,o.geometry);
  const glowMat=new T.SpriteMaterial({map:glowMap,color:colors[i%4],transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});const glow=new T.Sprite(glowMat);glow.position.copy(from);glow.scale.set(.83,.83,1);glow.visible=false;this.group.add(glow);this.glows.push(glow);this.disposables.push(glowMat);
  };
  const pool=(x:number,y:number,z:number,w:number,d:number,i:number)=>{const mesh=makeLightPool(glowMap,colors[i%4],x,y,z,w,d);this.group.add(mesh);this.pools.push(mesh);this.disposables.push(mesh.geometry,mesh.material);};
  for(let i=0;i<4;i++)pool(MAIN.x-7+i*4.7,MAIN.deck+.19,MAIN.z+1,7,7,i);
  for(let i=0;i<3;i++)pool(LOUNGE.x-3+i*3,LOUNGE.deck+.04,LOUNGE.z+1.2,4,4,i+1);
  pool(MAIN.x-5,.067,PIT_Z+2.65,12,8,0);pool(MAIN.x+5,.067,PIT_Z+2.75,12,8,1);
  // All beams originate at the nine real front truss fixtures. Fan some
  // across the pit/audience and turn a pair back into a stage key wash.
  const fan=[-3.4,3.5,0,-1.1,0,1.1,0,-3.5,3.4];
  for(let i=0;i<9;i++){
   const stageWash=i===2||i===6;
   const target=stageWash?V(MAIN.x+(i===2?-2.7:2.7),MAIN.deck+.2,MAIN.z+1.5):V(MAIN.x-8+i*2+fan[i],i===4?1.7:.15,MAIN.z+12+(i%3)*2.3);
   add(V(MAIN.x-8+i*2,MAIN.roof-.3,MAIN.z+5.15),target,i,stageWash?1.18:.78,stageWash?.25:1.45);
  }
  for(let i=0;i<4;i++)add(V(LOUNGE.x-3.6+i*2.4,LOUNGE.roof-.6,LOUNGE.z+3.6),V(LOUNGE.x-3.6+i*2.4,.1,LOUNGE.z+10),i+9,.64,.62);
  const bulbmat=new T.MeshBasicMaterial({color:'#ffd99b'});const bulbgeo=new T.SphereGeometry(.057,8,6);this.disposables.push(bulbmat,bulbgeo);
  const bulbBatch=new T.InstancedMesh(bulbgeo,bulbmat,49);let bi=0;for(let i=0;i<7;i++)for(let j=0;j<7;j++){const u=(j+.5)/7;this.dummy.position.set(-7+(u-.5)*3.2,2.45-.27*Math.sin(Math.PI*u),-3+i*5);this.dummy.rotation.set(0,0,0);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();bulbBatch.setMatrixAt(bi++,this.dummy.matrix);}bulbBatch.instanceMatrix.needsUpdate=true;bulbBatch.computeBoundingSphere();bulbBatch.visible=false;this.group.add(bulbBatch);this.bulbs.push(bulbBatch);this.disposables.push(bulbBatch);
  const hazeTx=texture(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(211,223,246,.50)');gr.addColorStop(.45,'rgba(202,220,245,.16)');gr.addColorStop(1,'rgba(206,220,247,0)');c.fillStyle=gr;c.fillRect(0,0,128,128);});this.disposables.push(hazeTx);
  for(let i=0;i<6;i++){const mat=new T.SpriteMaterial({map:hazeTx,color:'#b7cde9',transparent:true,opacity:.14,depthWrite:false});const o=new T.Sprite(mat);o.visible=false;this.group.add(o);this.haze.push(o);this.disposables.push(mat);}
  // A few bounded fills lift the set without dozens of expensive mobile spotlights.
  for(const [x,z] of [[-7,7],[-27,18],[11,23],[24,26]]){const l=new T.PointLight(0xffc16d,0,12,1.5);l.position.set(x,3,z);this.group.add(l);this.lights.push(l);}
  const stageFill=new T.PointLight(0x76c5ff,0,19,1.55);stageFill.position.set(MAIN.x-4.4,5.7,MAIN.z+3.2);this.group.add(stageFill);this.lights.push(stageFill);
  const frontFill=new T.PointLight(0xffba7e,0,18,1.55);frontFill.position.set(MAIN.x+4.8,5.2,MAIN.z+4.4);this.group.add(frontFill);this.lights.push(frontFill);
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
   this.audience=audienceMesh(this.people.map(p=>({position:V(p.x,p.y,p.z),seated:p.seated,yaw:Math.PI})),46368,'field');this.crowd.add(this.audience.group);this.disposables.push(...this.audience.owned);this.crowd.visible=false;
   const performer=(x:number,y:number,z:number)=>{const g=new T.Group();const b=new T.Mesh(new T.CapsuleGeometry(.23,.38,4,8),material('#e8b751'));b.position.y=1;g.add(b);const h=new T.Mesh(new T.SphereGeometry(.18,10,8),material('#d39d72'));h.position.y=1.45;g.add(h);for(const a of [-1,1]){const leg=new T.Mesh(new T.BoxGeometry(.15,.62,.20),material('#273748'));leg.position.set(a*.1,.4,0);g.add(leg);const arm=new T.Mesh(new T.CapsuleGeometry(.065,.3,4,6),material('#e5b17d'));arm.position.set(a*.28,1.1,0);g.add(arm);}g.position.set(x,y,z);g.visible=false;this.stagePeople.push(g);this.group.add(g);g.traverse(o=>{if(o instanceof T.Mesh){this.disposables.push(o.geometry);if(o.material instanceof T.Material)this.borrowed.add(o.material);}});};
   performer(MAIN.x,MAIN.deck+.16,MAIN.z+3.98);performer(MAIN.x-3,MAIN.deck+.16,MAIN.z+2.7);performer(MAIN.x+3,MAIN.deck+.16,MAIN.z+3.2);performer(LOUNGE.x,LOUNGE.deck+.02,LOUNGE.z+2.1);
 }
 makeCarry(id:string):T.Group|undefined{
  const t=this.templates?.get(id);if(!t)return;const g=new T.Group();
  for(const v of t.mesh)g.add(new T.Mesh(v.geo,v.mat));rememberBorrowedResources(g,this.borrowed);return g;
 }
 setCheckpoint(step:number,instant=false){
  this.achieved=step;if(this.hardwarePreview)this.hardwarePreview.visible=step===FIELD_HARDWARE_STEP;this.age=instant?5:0;this.animating=!instant;this.updateInstances(true);
  for(const s of this.signage)s.o.visible=step>=s.step;for(const p of this.powerRoutes)p.mesh.visible=step>=p.step;
 }
 private updateInstances(force=false){
  // On each animation frame only the current checkpoint changes transforms.
  // Checkpoint jumps/restarts force a refresh, including the prior animation.
  for(const {object,part:p,template,motion} of this.fairRides){
   if(!force&&p.step!==this.achieved)continue;
   const interval=Math.min(.040,1.1/Math.max(1,p.count)),ago=this.age-p.order*interval;
   object.visible=p.step<=this.achieved&&(p.step<this.achieved||ago>=0);
   if(!object.visible){motion.update(0);continue;}
   const phase=p.step<this.achieved?1:ease(ago/.30);
   object.position.set(...p.p);object.position.y+=(1-phase)*Math.min(.9,template.dims.y*.6+.15);
   object.rotation.set(...(p.rotation??[0,0,0]));object.scale.setScalar(1);
  }
  for(const {template,instances} of this.instances){
   if(!force&&!template.items.some(p=>p.step===this.achieved))continue;
   let n=0;const bound=new T.Sphere().makeEmpty(),transformed=new T.Sphere();
   for(const p of template.items){
    if(p.step>this.achieved)break;
    const interval=Math.min(.040,1.1/Math.max(1,p.count)),ago=this.age-p.order*interval;
    if(p.step===this.achieved&&ago<0)break;
    const phase=p.step<this.achieved?1:ease(ago/.30);
    this.dummy.position.set(...p.p);this.dummy.position.y+=(1-phase)*Math.min(.9,template.dims.y*.6+.15);
    if(p.size)this.dummy.scale.set(p.size[0]/template.dims.x,p.size[1]/template.dims.y,p.size[2]/template.dims.z);else this.dummy.scale.setScalar(1);
    this.dummy.rotation.set(...(p.rotation??[0,0,0]));this.dummy.updateMatrix();
    for(const m of instances)m.setMatrixAt(n,this.dummy.matrix);
    bound.union(transformed.copy(template.bounds).applyMatrix4(this.dummy.matrix));n++;
   }
   for(const m of instances){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
    // The same conservative sphere covers all material batches; update after
    // count or transform changes so animated placement never clips early.
    (m.boundingSphere??=new T.Sphere()).copy(bound);}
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
   if(this.hemi)this.hemi.intensity=T.MathUtils.lerp(DAYLIGHT.hemi,NIGHTLIGHT.hemi*1.04,dusk);if(this.sun)this.sun.intensity=T.MathUtils.lerp(DAYLIGHT.sun,NIGHTLIGHT.sun,dusk);if(this.rim)this.rim.intensity=T.MathUtils.lerp(DAYLIGHT.rim,NIGHTLIGHT.rim*1.16,dusk);
   scene.environmentIntensity=T.MathUtils.lerp(DAYLIGHT.environment,NIGHTLIGHT.environment*1.38,dusk);this.audience?.reveal(audience);
   if(this.sky)this.sky.mat.opacity=dusk*.82;
   for(const o of this.screens)(o.material as T.MeshBasicMaterial).opacity=screen;
   for(const o of this.bulbs)o.visible=power>.1;for(const o of this.stagePeople)o.visible=power>.1;
   for(const [i,l]of this.lights.entries())l.intensity=power*(i<4?17:i===6?62:i===4?100:88);
   for(const [i,pool] of this.pools.entries())(pool.material as T.MeshBasicMaterial).opacity=power*(i<7?.38:.25);
   this.glows.forEach((g,i)=>g.material.opacity=power*(.85+.08*Math.cos(motion*1.2+i)));
   for(const b of this.beams){b.mesh.visible=true;const dest=b.to.clone();dest.x+=Math.sin(motion*.68+b.phase)*b.sweep;dest.z+=Math.cos(motion*.51+b.phase)*b.sweep*.4;const d=b.from.clone().sub(dest);b.mesh.position.copy(b.from).lerp(dest,.5);b.mesh.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());b.mesh.scale.set(b.width,d.length(),b.width);(b.mesh.material as T.MeshBasicMaterial).opacity=beams*(.325+.025*Math.sin(motion*1.15+b.phase));}
   for(let i=0;i<this.haze.length;i++){const h=this.haze[i];h.position.set(MAIN.x-4+i*1.7,MAIN.deck+.55+Math.sin(motion*.8+i)*.13,MAIN.z+1.1+Math.sin(motion*.33+i)*.40);h.scale.set(4.0,1.58,1);h.material.opacity=beams*.29;}
   for(let i=0;i<this.stagePeople.length;i++)this.stagePeople[i].rotation.z=this.reduced?0:.04*Math.sin(t*3.7+i);
  }else for(const b of this.beams)b.mesh.visible=false;
  return changed;
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const ride of this.fairRides)ride.object.removeFromParent();this.fairRides=[];for(const i of this.instances)for(const m of i.instances)m.dispose();for(const d of this.disposables)d.dispose();releaseBorrowedResources(this.borrowed);this.sun?.shadow.dispose();this.env?.dispose();this.group.removeFromParent();this.crowd.removeFromParent();this.group.clear();this.crowd.clear();this.instances=[];this.disposables=[];this.templates.clear();}
}
