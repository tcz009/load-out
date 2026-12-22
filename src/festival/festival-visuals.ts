import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { equipmentSnapshotGroup } from '../render/equipment-models';
import { KIT_MODEL_URLS } from '../truss/kit-bench';
import { FESTIVAL_MODEL_URLS } from './festival-kit';
import { ALL_FIELD_PARTS, FIELD_LAYOUT, MAIN, LOUNGE, LOUNGE_SEATS, PIT_Z, type Placement } from './festival-layout';

/** Approved reel scene translated into efficient, checkpoint-driven 3D. Nothing
 * here registers extra inventory types: reference assemblies are visual only. */
const ROOT=import.meta.env.BASE_URL;
const referenceIds = ['festival-big-top','festival-foh-tower','festival-delay-tower','festival-loading-dock','festival-bar-marquee','festival-street-food-stall','power-cable-cover-closed'];
const byMaterial = new Map<string,T.MeshStandardMaterial>();
const material=(c:string)=>{let m=byMaterial.get(c);if(!m){m=new T.MeshStandardMaterial({color:c,roughness:.83});byMaterial.set(c,m);}return m;};
type GeoMesh={geo:T.BufferGeometry;mat:T.Material};
type Template={mesh:GeoMesh[];dims:T.Vector3;items:TimedPart[]};
type TimedPart=Placement & { step:number; order:number; count:number; };
type Inst={template:Template;instances:T.InstancedMesh[]};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x);};
const steps=Object.values(FIELD_LAYOUT).flat();
const timed=steps.flatMap((t,i)=>t.parts.map((p,j)=>({...p,step:i+1,order:j,count:t.parts.length})));
function texture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d')!);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;}
function flatten(root:T.Object3D):Template{
 root.updateMatrixWorld(true);
 const bb=new T.Box3().setFromObject(root),center=bb.getCenter(V()),dims=bb.getSize(V());
 const meshes=new Map<T.Material,T.BufferGeometry[]>();
 root.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
   let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-center.x,-bb.min.y,-center.z);if(g.index){const q=g.toNonIndexed();g.dispose();g=q;}g.deleteAttribute('tangent');g.deleteAttribute('uv1');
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
    else {
      const kit=(KIT_MODEL_URLS as Record<string,string>)[id];
      const url=FESTIVAL_MODEL_URLS[id]??kit??(referenceIds.includes(id)?ROOT+'assets/festival-kit/models/'+id+'.glb':undefined);
      if(!url)throw new Error('Field kit registration missing: '+id);
      root=(await loader.loadAsync(url)).scene;
    }
    const item=flatten(root);
    if(!item.mesh.length||item.dims.x<=0||item.dims.y<=0||item.dims.z<=0)throw new Error('Empty Field model: '+id);
    item.items=timed.filter(p=>p.id===id);map.set(id,item);
  }));
  return map;
 })().catch(e=>{pending=undefined;throw e;});return pending;
}
type Sign={o:T.Mesh;step:number};
type Beam={mesh:T.Mesh;from:T.Vector3;to:T.Vector3;phase:number};
export class FestivalVisuals{
 readonly group=new T.Group();readonly crowd=new T.Group();
 private templates?:Map<string,Template>;private instances:Inst[]=[];private signage:Sign[]=[];private screens:T.Mesh[]=[];
 private beams:Beam[]=[];private bulbs:T.Mesh[]=[];private haze:T.Sprite[]=[];private crowdHead?:T.InstancedMesh;private crowdBody?:T.InstancedMesh;
 private people:{x:number;y:number;z:number;seated:boolean;phase:number;color:T.Color;skin:T.Color}[]=[];
 private stagePeople:T.Group[]=[];private achieved=0;private age=5;private animating=false;private dummy=new T.Object3D();private lights:T.PointLight[]=[];
 private disposables:{dispose:()=>void}[]=[];private env?:T.Texture;
 private day=new T.Color('#a8bfca');private night=new T.Color('#203250');private fogDay=new T.Fog(this.day,105,190);private fogNight=new T.Fog(this.night,140,245);
 private sun?:T.DirectionalLight;private hemi?:T.HemisphereLight;private rim?:T.DirectionalLight;
 private live=false;private powerRoutes:{mesh:T.Mesh;step:number}[]=[];
 async init(scene:T.Scene,renderer:T.WebGLRenderer,active=()=>true){
  const templates=await loadTemplates();if(!active())return;this.templates=templates;
  scene.background=this.day;scene.fog=this.fogDay;scene.add(this.group,this.crowd);
  this.hemi=new T.HemisphereLight(0xe9f9ff,0x6b8454,1.6);scene.add(this.hemi);
  this.sun=new T.DirectionalLight('#ffe6bd',2.2);this.sun.position.set(-36,65,40);scene.add(this.sun);
  this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-49,right:49,top:43,bottom:-43,near:.5,far:160});
  this.sun.shadow.normalBias=.05;this.sun.shadow.bias=-.0002;
  this.rim=new T.DirectionalLight(0xabc5ff,.45);this.rim.position.set(35,15,-30);scene.add(this.rim);
  // Same illumination/materials as the approved 3D reel.
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();this.env=pm.fromScene(room,.04).texture;room.dispose();pm.dispose();scene.environment=this.env;scene.environmentIntensity=.75;
  this.terrain();
  for(const template of templates.values()){
    const instances=template.mesh.map(({geo,mat})=>{
      const m=new T.InstancedMesh(geo,mat,template.items.length);m.count=0;m.visible=false;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Dense fence mesh/chair batches use contact lighting; structural pieces cast.
      const id=template.items[0]?.id??'';m.castShadow=!/heras|fence_foot|flooring|seating|festoon-string/.test(id);m.receiveShadow=true;this.group.add(m);return m;
    });this.instances.push({template,instances});
  }
  this.createSigns();this.createPowerRoutes();
  const logo=await new T.TextureLoader().loadAsync(ROOT+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png');if(!active()){logo.dispose();return;}logo.colorSpace=T.SRGBColorSpace;this.disposables.push(logo);
  this.createScreens(logo);
  this.createLights();
  this.createCrowds();
  this.setCheckpoint(0,true);
 }
 private terrain(){
   let seed=19845;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
   const turf=texture(512,512,c=>{c.fillStyle='#647f50';c.fillRect(0,0,512,512);for(let i=0;i<9000;i++){c.fillStyle=i%2?'#203c202b':'#d3d29b25';c.fillRect(rand()*512,rand()*512,1.3,1.5);}});turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.repeat.set(15,14);this.disposables.push(turf);
   const groundMat=new T.MeshStandardMaterial({map:turf,color:'#889d72',roughness:1});
   const g=new T.Mesh(new T.PlaneGeometry(190,180),groundMat);g.rotation.x=-Math.PI/2;g.position.y=-.035;g.receiveShadow=true;this.group.add(g);this.disposables.push(g.geometry,groundMat);
   const trunkGeo=new T.CylinderGeometry(.22,.31,1,8),leafGeo=new T.IcosahedronGeometry(1,1),trunk=new T.InstancedMesh(trunkGeo,material('#77644c'),66),leaf=new T.InstancedMesh(leafGeo,material('#ffffff'),66);
   for(let i=0;i<66;i++){const side=i<38?0:i<52?-1:1,x=side?side*(48+rand()*7):-62+rand()*124,z=side?-35+(i%14)*5.5:-41-rand()*9,h=4.2+rand()*4.6;this.dummy.position.set(x,h*.33,z);this.dummy.scale.set(1,h*.66,1);this.dummy.rotation.set(0,0,0);this.dummy.updateMatrix();trunk.setMatrixAt(i,this.dummy.matrix);this.dummy.position.set(x,h*.79,z);this.dummy.scale.set(h*.55,h*.62,h*.52);this.dummy.rotation.y=rand()*Math.PI;this.dummy.updateMatrix();leaf.setMatrixAt(i,this.dummy.matrix);leaf.setColorAt(i,new T.Color(['#3e6545','#537956','#66895d'][i%3]));}
   this.group.add(trunk,leaf);this.disposables.push(trunkGeo,leafGeo);
   // Dashed paint on the grass belongs to the site plan, not a dummy placeholder.
   const lineMat=new T.LineDashedMaterial({color:'#f7d769',dashSize:1,gapSize:.55,transparent:true,opacity:.60});
   const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints([V(-42,.025,-35),V(45,.025,-35),V(45,.025,35),V(-42,.025,35)]),lineMat);outline.computeLineDistances();this.group.add(outline);this.disposables.push(outline.geometry,lineMat);
 }
 private label(title:string,sub:string,x:number,y:number,z:number,w:number,h:number,step:number){
   const tx=texture(1024,256,c=>{c.fillStyle='#13263a';c.fillRect(0,0,1024,256);c.textAlign='center';c.fillStyle='#ffcf52';c.font='900 88px system-ui';c.fillText(title,512,108,990);c.fillStyle='#fff';c.font='700 42px system-ui';c.fillText(sub,512,192,990);});
   const mat=new T.MeshBasicMaterial({map:tx});const o=new T.Mesh(new T.PlaneGeometry(w,h),mat);o.position.set(x,y+h/2,z);o.visible=false;this.group.add(o);this.signage.push({o,step});this.disposables.push(tx,mat,o.geometry);
 }
 private createSigns(){
  this.label('MAIN STAGE','COCKNEY ENTERTAINMENT',MAIN.x,10.2,MAIN.z+6.65,19.3,1.05,13);
  this.label('LIVE LOUNGE','SEATED SHOW',LOUNGE.x,5.15,LOUNGE.z+4.05,7.4,.58,16);
  this.label('FESTIVAL ENTRY','COCKNEY ENTERTAINMENT',-7,2.65,35,6.8,.66,7);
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
     });const mat=new T.MeshBasicMaterial({map:tx});const o=new T.Mesh(new T.PlaneGeometry(cols*size*.98,rows*size*.965),mat);o.position.set(cx,cy+rows*size*.5,p.p[2]+.096);o.visible=false;this.group.add(o);this.screens.push(o);this.disposables.push(tx,mat,o.geometry);
   }
 }
 private createLights(){
  const colors=[0x59bbff,0xffbc5d,0xbf79ff,0x44e6c2];
  const add=(from:T.Vector3,to:T.Vector3,i:number)=>{const mat=new T.MeshBasicMaterial({color:colors[i%4],transparent:true,depthWrite:false,opacity:0,side:T.DoubleSide,blending:T.AdditiveBlending});const o=new T.Mesh(new T.ConeGeometry(1,1,12,1,true),mat);o.visible=false;this.group.add(o);this.beams.push({mesh:o,from,to,phase:i*.73});this.disposables.push(mat,o.geometry);};
  for(let i=0;i<9;i++)add(V(MAIN.x-8+i*2,MAIN.roof-.3,MAIN.z+5.15),V(MAIN.x-8+i*2,0,MAIN.z+15),i);
  for(let i=0;i<4;i++)add(V(LOUNGE.x-3.6+i*2.4,LOUNGE.roof-.6,LOUNGE.z+3.6),V(LOUNGE.x-3.6+i*2.4,.1,LOUNGE.z+10),i+9);
  const bulbmat=new T.MeshBasicMaterial({color:'#ffd99b'});const bulbgeo=new T.SphereGeometry(.057,8,6);this.disposables.push(bulbmat,bulbgeo);
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){const u=(j+.5)/7,o=new T.Mesh(bulbgeo,bulbmat);o.position.set(-7+(u-.5)*3.2,2.45-.27*Math.sin(Math.PI*u),-3+i*5);o.visible=false;this.group.add(o);this.bulbs.push(o);}
  const hazeTx=texture(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(211,223,246,.50)');gr.addColorStop(.45,'rgba(202,220,245,.16)');gr.addColorStop(1,'rgba(206,220,247,0)');c.fillStyle=gr;c.fillRect(0,0,128,128);});this.disposables.push(hazeTx);
  for(let i=0;i<6;i++){const mat=new T.SpriteMaterial({map:hazeTx,color:'#b7cde9',transparent:true,opacity:.14,depthWrite:false});const o=new T.Sprite(mat);o.visible=false;this.group.add(o);this.haze.push(o);this.disposables.push(mat);}
  // A few bounded fills lift the set without dozens of expensive mobile spotlights.
  for(const [x,z] of [[-7,7],[-27,18],[11,23],[24,26]]){const l=new T.PointLight(0xffc16d,0,12,1.5);l.position.set(x,3,z);this.group.add(l);this.lights.push(l);}
  const stageFill=new T.PointLight(0x60b7ff,0,24,1.3);stageFill.position.set(MAIN.x,7,MAIN.z+5);this.group.add(stageFill);this.lights.push(stageFill);
 }
 private createCrowds(){
   let seed=46368;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
   const shirts=['#dbac43','#db6963','#648bbe','#7eaaa2','#a48bc5','#d0d8cc','#314b71','#c17850'],skins=['#c88e66','#ac7553','#efd0a2','#79533e'];
   const add=(x:number,y:number,z:number,seated=false)=>this.people.push({x,y,z,seated,phase:rnd()*6.28,color:new T.Color(shirts[Math.floor(rnd()*shirts.length)]),skin:new T.Color(skins[Math.floor(rnd()*skins.length)])});
   for(const [x,y,z] of LOUNGE_SEATS)add(x,y,z,true);
   for(let r=0;r<25;r++)for(let c=0;c<26;c++){const x=MAIN.x-9.2+c*.73+(rnd()-.5)*.4,z=PIT_Z+1.05+r*.81+(rnd()-.5)*.28;if((Math.abs(x-MAIN.x)<3.1&&z>-.9&&z<5.2)||(Math.abs(x-(MAIN.x+10))<1.7&&z>1&&z<6))continue;add(x,0,z);}
   for(let i=0;i<55;i++)add(-7+(rnd()-.5)*2,0,9+rnd()*22);
   const N=this.people.length,headGeo=new T.SphereGeometry(.17,8,6),bodyGeo=new T.CapsuleGeometry(.205,.45,3,6);
   this.crowdHead=new T.InstancedMesh(headGeo,material('#ffffff'),N);this.crowdBody=new T.InstancedMesh(bodyGeo,material('#ffffff'),N);
   this.disposables.push(headGeo,bodyGeo);
   const legGeo=new T.BoxGeometry(.13,.56,.19),legs=new T.InstancedMesh(legGeo,material('#273748'),N*2);this.disposables.push(legGeo);
   for(let i=0;i<N;i++){const p=this.people[i];this.dummy.rotation.set(0,0,0);this.dummy.scale.setScalar(1);this.dummy.position.set(p.x,p.y+(p.seated?1.17:1.42),p.z);this.dummy.updateMatrix();this.crowdHead.setMatrixAt(i,this.dummy.matrix);this.crowdHead.setColorAt(i,p.skin);this.dummy.position.set(p.x,p.y+(p.seated?.79:1.0),p.z);this.dummy.scale.set(1,p.seated?.77:1,.72);this.dummy.updateMatrix();this.crowdBody.setMatrixAt(i,this.dummy.matrix);this.crowdBody.setColorAt(i,p.color);for(let l=0;l<2;l++){this.dummy.position.set(p.x+(l===0?-.10:.10),p.y+(p.seated?.35:.3),p.z+(p.seated?-.16:0));this.dummy.rotation.x=p.seated?Math.PI/2:0;this.dummy.scale.setScalar(1);this.dummy.updateMatrix();legs.setMatrixAt(i*2+l,this.dummy.matrix);}}
   this.crowd.add(this.crowdHead,this.crowdBody,legs);this.crowd.visible=false;
   const performer=(x:number,y:number,z:number)=>{const g=new T.Group();const b=new T.Mesh(new T.CapsuleGeometry(.23,.38,4,8),material('#e8b751'));b.position.y=1;g.add(b);const h=new T.Mesh(new T.SphereGeometry(.18,10,8),material('#d39d72'));h.position.y=1.45;g.add(h);for(const a of [-1,1]){const leg=new T.Mesh(new T.BoxGeometry(.15,.62,.20),material('#273748'));leg.position.set(a*.1,.4,0);g.add(leg);const arm=new T.Mesh(new T.CapsuleGeometry(.065,.3,4,6),material('#e5b17d'));arm.position.set(a*.28,1.1,0);g.add(arm);}g.position.set(x,y,z);g.visible=false;this.stagePeople.push(g);this.group.add(g);g.traverse(o=>{if(o instanceof T.Mesh)this.disposables.push(o.geometry);});};
   performer(MAIN.x,MAIN.deck+.16,MAIN.z+3.98);performer(MAIN.x-3,MAIN.deck+.16,MAIN.z+2.7);performer(MAIN.x+3,MAIN.deck+.16,MAIN.z+3.2);performer(LOUNGE.x,LOUNGE.deck+.02,LOUNGE.z+2.1);
 }
 makeCarry(id:string):T.Group|undefined{
  const t=this.templates?.get(id);if(!t)return;const g=new T.Group();
  for(const v of t.mesh)g.add(new T.Mesh(v.geo,v.mat));return g;
 }
 setCheckpoint(step:number,instant=false){
  this.achieved=step;this.age=instant?5:0;this.animating=!instant;this.updateInstances();
  for(const s of this.signage)s.o.visible=step>=s.step;for(const p of this.powerRoutes)p.mesh.visible=step>=p.step;
 }
 private updateInstances(){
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
   this.live=finished;changed=true;scene.background=finished?this.night:this.day;scene.fog=finished?this.fogNight:this.fogDay;
   if(this.hemi)this.hemi.intensity=finished?.72:1.6;if(this.sun)this.sun.intensity=finished?.30:2.2;if(this.rim)this.rim.intensity=finished?.85:.45;
   scene.environmentIntensity=finished?.26:.75;
   this.crowd.visible=finished;for(const o of this.screens)o.visible=finished;for(const x of this.bulbs)x.visible=finished;for(const x of this.stagePeople)x.visible=finished;for(const x of this.haze)x.visible=finished;
   for(const [i,l] of this.lights.entries())l.intensity=finished?(i===this.lights.length-1?74:22):0;
  }
  if(finished){
   for(const b of this.beams){b.mesh.visible=true;const dest=b.to.clone();dest.x+=Math.sin(t*1.2+b.phase)*2.6;dest.z+=Math.cos(t*.83+b.phase)*1.0;const d=b.from.clone().sub(dest);b.mesh.position.copy(b.from).lerp(dest,.5);b.mesh.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());b.mesh.scale.set(1.55,d.length(),1.55);(b.mesh.material as T.MeshBasicMaterial).opacity=.066+.026*Math.sin(t*1.7+b.phase);}
   for(let i=0;i<this.haze.length;i++){const h=this.haze[i];h.position.set(MAIN.x-4+i*1.7,MAIN.deck+.48+Math.sin(t*.8+i)*.16,MAIN.z+2.7+Math.sin(t*.33+i)*.5);h.scale.set(3.4,1.65,1);}
   for(let i=0;i<this.stagePeople.length;i++)this.stagePeople[i].rotation.z=.04*Math.sin(t*3.7+i);
  }else for(const b of this.beams)b.mesh.visible=false;
  return changed;
 }
 dispose(){for(const i of this.instances)for(const m of i.instances)m.dispose();for(const d of this.disposables)d.dispose();this.env?.dispose();this.group.removeFromParent();this.crowd.removeFromParent();}
}
