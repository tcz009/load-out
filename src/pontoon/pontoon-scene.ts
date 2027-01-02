import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import {batchStaticMeshes} from '../render/scene-performance';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildFlatbed,type FlatbedRig} from '../forklift/forklift-rigs';
import {FLATBEDS} from '../forklift/forklift-data';
import {MODULES,N,slotOf,variantOf,accessSlots,type PontoonVariant,type PontoonState} from './pontoon-state';
import {frameTo,watchView} from '../venues/clear-view';
import {keepPicture} from '../render/keep-picture';
const mat=(c:number,m=.05,r=.65)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const box=(parent:T.Object3D,m:T.Material,w:number,h:number,d:number,x=0,y=0,z=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;parent.add(o);return o;};
const cylinder=(p:T.Object3D,m:T.Material,r:number,h:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,12),m);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o;};
const PITCH=3.2;
const slot=(i:number,variant:PontoonVariant='classic')=>{const n=slotOf(i,variant);return v(-3.9+n%3*PITCH,.42,(Math.floor(n/3)-.5)*PITCH);};
const arrangement=[v(-7.05,.72,0),v(-.7,.62,-3.07),v(3.99,.62,0),v(2.45,.62,-1.6),v(2.45,.62,1.6)];
const silver=()=>mat(0xb8c8d1,.74,.31);
export type View='overview'|'plan'|'show';
export class PontoonScene{
 private world=new T.Scene();private camera=new T.PerspectiveCamera(43,1,.1,170);private renderer:T.WebGLRenderer;private orbit:OrbitControls;private ro:{disconnect():void};
 private sun=new T.DirectionalLight(0xffebcc,2.5);private hemi=new T.HemisphereLight(0xd3e9ff,0x203e43,1.65);
 private water:T.Mesh;private waterMaterial:T.ShaderMaterial;private pieces:T.Group[]=[];private targets:T.Vector3[]=[];private ghosts:T.Mesh[]=[];private signs:T.Group[]=[];
 private truck=new T.Group();private truckRig:FlatbedRig|null=null;private crowd=new T.Group();private live=new T.Group();private building=new T.Group();private sky=new T.Group();
 private departingAt=0;private waterTick=0;private lastFrame=0;private active=true;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private raf=0;private state:PontoonState|null=null;private view:View='overview';private dirty=true;private texture:T.CanvasTexture;
 private artReady:Promise<unknown>;private cancelArtWait?:()=>void;private initialRender?:{resolve:(ready:boolean)=>void;reject:(error:unknown)=>void};private interactive=false;
 private readonly steel=silver();private readonly dark=mat(0x26343a,.3,.65);private readonly rubber=mat(0x161c21,.02,.88);private readonly deck=mat(0x8b7455,.02,.8);
 constructor(private host:HTMLElement,private onSlot:(i:number)=>void){
 performance.mark('pontoon:build:start');
 this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance',preserveDrawingBuffer:true/* drawn only when something changes: Safari may lose a picture that stands still */});keepPicture(this.renderer);siteLit(this.renderer,'outdoors',{hour:()=>this.state?.phase==='show'?1:0});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;host.prepend(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','3D floating event site');
 this.world.background=new T.Color(0x9ebbd2);this.world.fog=new T.FogExp2(0x9ebbd2,.012);this.sun.position.set(-14,25,12);this.sun.castShadow=true;this.sun.shadow.mapSize.set(768,768);Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:65});this.sun.shadow.bias=-.0004;this.world.add(this.sun,this.hemi,this.truck,this.crowd,this.live,this.building,this.sky);
 const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d')!;c.fillStyle='#b09a78';c.fillRect(0,0,256,256);
 for(let y=0;y<256;y+=24){c.fillStyle='#544d3e';c.fillRect(0,y,256,2);for(let j=0;j<33;j++){c.fillStyle=j%2?'#a99370':'#bea985';c.fillRect((j*83+y*11)%256,y+3+(j*7%20),13+(j*9%41),1);}}
 this.texture=new T.CanvasTexture(cv);this.texture.colorSpace=T.SRGBColorSpace;this.deck.map=this.texture;this.deck.color.set(0xffffff);
 this.waterMaterial=new T.ShaderMaterial({uniforms:{time:{value:0},night:{value:0}},vertexShader:'varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p; uniform float time; uniform float night; void main(){float a=sin(p.x*1.8+p.y*5.1+sin(p.x*.47+p.y*.24)*2.4+time*.48)+.4*sin(p.x*3.8-p.y*4.2+sin(p.y*.66)*1.1-time*.42);float ripple=pow(max(0.,a*.41+.24),4.);vec3 day=mix(vec3(.12,.28,.35),vec3(.29,.49,.52),.5+.5*sin(p.x*.16+p.y*.5)); vec3 n=vec3(.025,.065,.12)+vec3(.09,.24,.29)*ripple; float ref=exp(-pow((p.x-2.0)*.23,2.))*exp(-abs(p.y)*.035);n+=vec3(.02,.10,.13)*ripple*ref;gl_FragColor=vec4(mix(day+vec3(.09,.12,.12)*ripple,n,night),1.); }'});
 this.water=new T.Mesh(new T.PlaneGeometry(105,80),this.waterMaterial);this.water.rotation.x=-Math.PI/2;this.water.position.y=-.18;this.world.add(this.water);
 this.buildShore();batchStaticMeshes(this.world,new Set([this.water]));batchStaticMeshes(this.sky);const fleet=this.buildTruck();this.buildKit();for(const g of this.pieces)batchStaticMeshes(g);this.buildShow();batchStaticMeshes(this.live);
 this.orbit=new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enabled=false;this.orbit.enableDamping=true;this.orbit.maxPolarAngle=Math.PI*.48;this.orbit.minDistance=6;this.orbit.maxDistance=72;this.orbit.addEventListener('change',()=>this.dirty=true);
 let down=[0,0];const canvas=this.renderer.domElement;canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});canvas.addEventListener('pointerup',e=>{if(!this.interactive)return;if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=canvas.getBoundingClientRect();const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),this.camera);const hit=ray.intersectObjects(this.ghosts.filter(g=>g.visible))[0];if(hit)this.onSlot(hit.object.userData.slot);});
 this.ro=watchView(host,()=>this.resize(),()=>{frameTo(this.camera,host,.9);this.dirty=true;});this.resize();this.focus('overview');this.artReady=Promise.allSettled([fleet,this.loadModels()]);performance.mark('pontoon:build:end');
 }
 /** Allow fast local assets to arrive before the first GL/shadow pass. Slow
  * assets keep the existing procedural fallbacks and can attach safely later. */
 async prepare():Promise<boolean>{
  if(!this.active)return false;
  let timer:number|undefined;
  const completed=await Promise.race([this.artReady.then(()=>true),new Promise<boolean>(resolve=>{this.cancelArtWait=()=>resolve(false);timer=window.setTimeout(()=>resolve(false),1000);})]);
  if(timer!==undefined)clearTimeout(timer);this.cancelArtWait=undefined;
  if(!this.active)return false;
  this.host.dataset.preparedArt=completed?'settled':'fallback-pending';performance.mark('pontoon:art-wait:end');
  return new Promise<boolean>((resolve,reject)=>{this.initialRender={resolve,reject};this.raf=requestAnimationFrame(()=>this.loop());});
 }
 private buildShore(){
 const stone=mat(0x778084,.16,.83),paving=mat(0xa2a39b,.03,.9),brick=mat(0x806a62,.02,.9),roofs=[mat(0x535c66),mat(0x3d4b55)],window=mat(0x293f50,.3,.55),skyline=mat(0x738c9c),skylineWindow=mat(0x9bb4bf,.2,.65);
 box(this.world,stone,20,1.6,35,-17.3,-.5,0);box(this.world,paving,20,.12,35,-17.3,.36,0);
 for(let z=-17;z<17;z+=1.5){box(this.world,stone,.48,.55,1.42,-7.18,.05,z);box(this.world,this.dark,.18,.45,.25,-7.05,.54,z);if(Math.abs(z)>3.8){cylinder(this.world,this.steel,.075,1.12,-7.55,1.01,z);box(this.world,this.steel,.11,.1,1.5,-7.55,1.52,z+.75);}}
 for(let z=-13;z<=15;z+=4.8){cylinder(this.world,this.dark,.15,.6,-8.25,.75,z);cylinder(this.world,this.steel,.23,.09,-8.25,1.08,z);}
 for(let i=0;i<8;i++){const z=-13+i*3.5;box(this.world,brick,4.4,3.4,3.2,-25.3,2,z);box(this.world,roofs[i%2],4.6,.18,3.4,-25.3,3.8,z);for(let j=0;j<3;j++)box(this.world,window,.12,1.35,.66,-23.05,2.18,z-1+j);}
 for(let i=0;i<11;i++){const x=14+(i%4)*6,z=-18+Math.floor(i/4)*-5,h=3+(i*17%9);box(this.sky,skyline,4.4,h,4.7,x,h/2-.1,z);for(let j=0;j<Math.floor(h);j++)box(this.sky,skylineWindow,4.1,.15,.08,x,j+.5,z+2.37);}
 // Scenic river embankment and distant bridge.
 box(this.world,stone,12,.7,42,23,-.12,0);box(this.world,paving,12,.16,42,23,.28,0);
 box(this.world,stone,33,.46,2.5,8,4,-20);for(const x of [-4,8,20])box(this.world,stone,1.4,4.2,1.6,x,1.8,-20);
 for(let i=0;i<12;i++){let z=-14+i*2.5;cylinder(this.world,this.dark,.08,3.8,-10.1,2.3,z);box(this.world,this.steel,.5,.12,.25,-10.1,4.18,z);}
 }
 private buildTruck(){
 performance.mark('pontoon:fleet:start');
 this.truck.position.set(-18,.42,-5);this.truck.rotation.y=Math.PI;
 this.truckRig=buildFlatbed({...FLATBEDS.rigid26,cabColor:'#e3b72e',stripeColor:'#20384b'});
 this.truck.add(this.truckRig.root);
 return this.truckRig.loadFleetModel().then(()=>{if(this.active){this.host.dataset.vehicle=this.truckRig?.fleet.status??'fallback';this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}}).catch(()=>{if(this.active)this.host.dataset.vehicle='fallback';}).finally(()=>{if(this.active)performance.mark('pontoon:fleet:end');});
 }
 private pontoon(g:T.Group){
 const blue=mat(0x304f60,.32,.52),black=mat(0x212a2d,.08,.9),edge=this.steel;
 box(g,blue,3.06,.63,3.06,0,-.29,0);box(g,this.deck,3.02,.12,3.02,0,.095,0);
 for(const x of [-1.56,1.56]){box(g,edge,.095,.20,3.14,x,.085,0);box(g,black,.14,.15,3.02,x,-.22,0);}
 for(const z of [-1.56,1.56]){box(g,edge,3.14,.20,.095,0,.085,z);box(g,black,3.02,.15,.14,0,-.22,z);}
 for(const x of [-1.34,1.34])for(const z of [-1.34,1.34]){cylinder(g,edge,.11,.035,x,.18,z);cylinder(g,this.dark,.045,.024,x,.21,z);}
 }
 private rail(g:T.Group,long:number,rot=0){const rail=new T.Group();rail.rotation.y=rot;g.add(rail);for(let x=-long/2+.1;x<long/2+.02;x+=long/4)cylinder(rail,this.steel,.045,1.02,x,.5,0);for(const y of [.47,.99])box(rail,this.steel,long,.07,.07,0,y,0);box(rail,this.steel,long,.09,.11,0,.08,0);}
 private buildKit(){
 for(let i=0;i<N;i++){
 const g=new T.Group();this.pieces.push(g);this.targets.push(v());this.world.add(g);
 if(i<MODULES){this.pontoon(g);const pad=new T.Mesh(new T.BoxGeometry(3,.035,3),new T.MeshBasicMaterial({color:0xfbd263,transparent:true,opacity:.26,depthWrite:false}));pad.position.copy(slot(i));pad.position.y=.09;pad.userData.slot=i;this.ghosts.push(pad);this.world.add(pad);
 const mark=new T.Group();mark.position.copy(slot(i));mark.position.y=.15;this.signs.push(mark);this.world.add(mark);const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const c=canvas.getContext('2d')!;c.fillStyle='#ffd36d';c.font='900 86px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),64,64);const t=new T.CanvasTexture(canvas);const m=new T.Mesh(new T.PlaneGeometry(1.6,1.6),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;mark.add(m);
 }else if(i===6){box(g,this.deck,3.3,.14,1.38);for(const z of [-.74,.74]){box(g,this.steel,3.3,.12,.08,0,0,z);for(const x of [-1.45,0,1.45])cylinder(g,this.steel,.04,.8,x,.45,z);box(g,this.steel,3.3,.06,.06,0,.85,z);}}
 else if(i===7){this.rail(g,9.5);const opposite=new T.Group();opposite.position.z=6.14;g.add(opposite);this.rail(opposite,9.5);}
 else if(i===8){this.rail(g,6.2,Math.PI/2);for(const z of [-2.15,2.15]){const side=new T.Group();side.position.set(-9.46,0,z);g.add(side);this.rail(side,1.83,Math.PI/2);}}
 else if(i===9){const mic=new T.Group();mic.position.set(-1.20,0,.78);g.add(mic);cylinder(mic,this.dark,.024,1.46,0,.73,0);for(let i=0;i<3;i++){const leg=box(mic,this.dark,.43,.025,.035,0,.025,0);leg.rotation.y=i*2.094;}const capsule=cylinder(mic,this.dark,.047,.19,-.06,1.50,0);capsule.rotation.z=Math.PI/2;for(const z of [-.86,.86]){box(g,this.dark,.62,.63,.56,0,.33,z).name='fallback-sub';box(g,this.dark,.49,.85,.46,0,1.05,z);for(let k=0;k<2;k++){const driver=new T.Mesh(new T.CircleGeometry(.16,24),mat(0x151c21));driver.rotation.y=-Math.PI/2;driver.position.set(-.25,.9+k*.37,z);g.add(driver);}}}
 else{const truss=new T.Group();g.add(truss);for(const z of [-1.3,1.3]){cylinder(truss,this.steel,.065,2.65,0,1.32,z);box(truss,this.dark,.6,.08,.6,0,.05,z);}box(truss,this.steel,.15,.15,2.6,0,2.65,0);for(let j=0;j<4;j++){const mesh=box(truss,this.dark,.3,.38,.33,0,2.39,-.98+j*.65);mesh.rotation.z=-.28;mesh.name='fallback-light';box(truss,new T.MeshBasicMaterial({color:0xbdeaff}),.045,.25,.23,-.16,2.39,-.98+j*.65).name='fallback-light';}}
 }
 }
 private async loadModels(){
 // Reuse approved equipment geometry, retaining self-contained visual fallbacks.
 performance.mark('pontoon:kit:start');
 try{const loader=new GLTFLoader();const loaded=await Promise.allSettled([loader.loadAsync(import.meta.env.BASE_URL+'assets/festival-kit/models/festival-subwoofer.glb'),loader.loadAsync(import.meta.env.BASE_URL+'assets/festival-kit/models/v3-light-outdoor-longthrow.glb')]);
 const [pa,light]=loaded;
 if(!this.active||pa.status!=='fulfilled'||light.status!=='fulfilled'){for(const result of loaded)if(result.status==='fulfilled')this.dispose(result.value.scene);if(this.active)this.host.dataset.kit='fallback';return;}

 const fit=(source:T.Object3D,extent:number)=>{const b=new T.Box3().setFromObject(source),s=b.getSize(v()),c=b.getCenter(v()),k=extent/Math.max(s.x,s.y,s.z);source.scale.setScalar(k);source.position.set(-c.x*k,-b.min.y*k,-c.z*k);source.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});return source;};
 this.pieces[9].traverse(o=>{if(o.name==='fallback-sub')o.visible=false;});this.pieces[10].traverse(o=>{if(o.name==='fallback-light')o.visible=false;});
 const source=fit(pa.value.scene,.70);for(const z of [-.86,.86]){const p=source.clone(true);p.position.z+=z;p.rotation.y=-Math.PI/2;p.position.y=.08;this.pieces[9].add(p);}
 const l=fit(light.value.scene,.52);for(let i=0;i<4;i++){const p=l.clone(true);p.position.y+=2.08;p.position.z+=-.98+i*.65;p.rotation.y=-Math.PI/2;this.pieces[10].add(p);}
 this.host.dataset.kit='glb';this.renderer.shadowMap.needsUpdate=true;this.dirty=true;
 }catch{if(this.active)this.host.dataset.kit='fallback';}finally{if(this.active)performance.mark('pontoon:kit:end');}
 }
 private buildShow(){
 const warm=new T.MeshBasicMaterial({color:0xffca71}),teal=new T.MeshBasicMaterial({color:0x65e8ff});
 for(let i=0;i<14;i++){let z=-5.4+i*.83;box(this.live,warm,.11,.12,.11,-7.02,1.05,z);}
 for(let i=0;i<6;i++){let x=-5.1+i*1.48;box(this.live,teal,.15,.09,.15,x,.75,-3.05);box(this.live,warm,.15,.09,.15,x,.75,3.05);}
 for(let i=0;i<4;i++){const beam=new T.Mesh(new T.ConeGeometry(.95,6,24,1,true),new T.MeshBasicMaterial({color:i%2?0xffb65b:0x45d9ff,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));beam.name='pontoon-show-beam';beam.userData.offset=-.98+i*.65;beam.position.set(-.12,3.9,1.6+beam.userData.offset);beam.rotation.z=-Math.PI/2;this.live.add(beam);}
 const spot=new T.PointLight(0x3ac7ff,25,20,1.4);spot.position.set(2.4,3.5,0);this.live.add(spot);const warmLight=new T.PointLight(0xff9b44,16,13,1.6);warmLight.position.set(-5.9,3.3,0);this.live.add(warmLight);
 const peopleCount=42,bodyMat=mat(0x748393),headMat=mat(0xc49d85),legMat=mat(0x293241);
 const bodies=new T.InstancedMesh(new T.CapsuleGeometry(.13,.28,3,7),bodyMat,peopleCount);
 const heads=new T.InstancedMesh(new T.SphereGeometry(.105,7,5),headMat,peopleCount);
 const legs=new T.InstancedMesh(new T.CapsuleGeometry(.047,.23,2,5),legMat,peopleCount*2);
 const arms=new T.InstancedMesh(new T.CapsuleGeometry(.038,.18,2,5),bodyMat,peopleCount*2);
 /* The figure below is a small model: blown up from the deck under its feet, it stands 1.57 to 1.87 m. */
 const DECK=.575,GROWN=1.7,dummy=new T.Object3D(),grow=new T.Matrix4();
 for(let i=0;i<peopleCount;i++){const x=-.6-(i%7)*.6+.04*Math.sin(i*11),z=-1.9+Math.floor(i/7)*.73+.05*Math.cos(i*13),h=.96+(i%5)*.03;grow.makeScale(GROWN,GROWN,GROWN).setPosition(x*(1-GROWN),DECK*(1-GROWN),z*(1-GROWN));const place=(mesh:T.InstancedMesh,n:number)=>{dummy.updateMatrix();mesh.setMatrixAt(n,dummy.matrix.premultiply(grow));};
 dummy.rotation.set(0,0,0);dummy.scale.setScalar(h);dummy.position.set(x,.98+h*.12,z);place(bodies,i);bodies.setColorAt(i,new T.Color().setHSL((i%11)*.08,.25,.28+(i%4)*.11));dummy.position.set(x,1.36*h+.09,z);place(heads,i);
 for(const [j,side] of [-1,1].entries()){dummy.position.set(x,DECK+.162*h,z+.078*side);dummy.rotation.x=.05*side;place(legs,i*2+j);dummy.position.set(x,1.14*h+.02,z+.162*side);dummy.rotation.x=side*(i%7===0?1.12:.15);place(arms,i*2+j);arms.setColorAt(i*2+j,new T.Color().setHSL((i%11)*.08,.25,.28+(i%4)*.11));}}
 this.crowd.add(bodies,heads,legs,arms);
 // A performer lives only in the show scene; they are not counted as hired stock.
 const performer=new T.Group();performer.position.set(1.25,DECK,0);performer.scale.setScalar(1.44);const jacket=mat(0x202e42),skin=mat(0xc39b79),jeans=mat(0x303843);
 for(const z of [-.11,.11]){cylinder(performer,jeans,.075,.43,0,.23,z);box(performer,this.dark,.24,.09,.14,-.035,.044,z);}
 box(performer,jacket,.25,.48,.37,0,.69,0);const head=new T.Mesh(new T.SphereGeometry(.13,12,9),skin);head.position.set(0,1.085,0);performer.add(head);cylinder(performer,skin,.05,.34,-.16,.78,.16).rotation.z=.65;cylinder(performer,jacket,.06,.33,0,.75,-.22).rotation.x=.3;
 this.live.add(performer);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;c.fillStyle='#0c1729';c.fillRect(0,0,512,128);c.fillStyle='#eaca7f';c.font='bold 34px system-ui';c.textAlign='center';c.fillText('COCKNEY ENTERTAINMENT',256,54);c.fillStyle='#e4efff';c.font='bold 23px system-ui';c.fillText('RIVERSIDE LIVE',256,93);const tex=new T.CanvasTexture(canvas);const panel=new T.Mesh(new T.PlaneGeometry(2.8,.7),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));panel.rotation.y=-Math.PI/2;panel.position.set(3.62,2.04,0);this.live.add(panel);
 }
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.renderer.setSize(w,h,false);frameTo(this.camera,this.host,.9);this.dirty=true;}
 focus(view:View){this.view=view;this.host.dataset.view=view;if(view==='plan'){this.camera.position.set(-1,25,.01);this.orbit.target.set(-1,0,0);}else if(view==='show'){this.camera.position.set(-9,8.3,15);this.orbit.target.set(-.9,1,0);}else if(this.state?.phase==='unload'||this.state?.phase==='dispatch'||this.state?.phase==='complete'){this.camera.position.set(-10,13,11);this.orbit.target.set(-16,.8,-3);}else{this.camera.position.set(-11,15,18);this.orbit.target.set(-2.1,.3,0);}this.orbit.update();this.dirty=true;}
 sync(s:PontoonState){const first=this.state===null||variantOf(this.state)!==variantOf(s);const previous=this.state;this.state=s;const variant=variantOf(s);this.host.dataset.layout=variant;this.departingAt=previous?.phase==='dispatch'&&s.phase==='complete'&&!this.reduced?performance.now():0;this.truck.position.set(-18,.42,-5);const live=s.phase==='show';this.crowd.visible=this.live.visible=live;this.world.background=new T.Color(live?0x09192c:0x9ebbd2);this.world.fog=new T.FogExp2(live?0x09192c:0x9ebbd2,.012);this.sun.intensity=live?.35:2.5;this.hemi.intensity=live?.82:1.65;this.waterMaterial.uniforms.night.value=live?1:0;this.truck.visible=s.phase!=='complete'||this.departingAt>0;
 for(let i=0;i<N;i++){const p=s.stock[i],g=this.pieces[i];g.visible=s.phase!=='complete'||this.departingAt>0;const target=this.targets[i];
 if(p==='built'){target.copy(i<MODULES?slot(i,variant):arrangement[i-MODULES]);if(variant==='night-turnaround'&&i>=9)target.z*=-1;g.scale.setScalar(1);}
 else if(p==='shore'){target.set(-12.3-(i%3)*3.0,.62,6.2+Math.floor(i/3)*2.1);g.scale.setScalar(i===7||i===8?.18:i>=MODULES?.33:.76);}
 else if(i<MODULES){target.set(-18+(i%2-.5)*1.35,1.75,-8.10+Math.floor(i/2)*2.30);g.scale.setScalar(.42);}
 else{const j=i-MODULES;target.set(-18+(j%3-1)*1.05,1.72+Math.floor(j/3)*.20,-1.91+Math.floor(j/3)*.57);g.scale.setScalar(i===7||i===8?.095:i===6?.22:.19);}
 if(first||this.reduced)g.position.copy(target);
 }
 for(let i=0;i<MODULES;i++){const grid=slot(i,variant);this.ghosts[i].position.copy(grid);this.ghosts[i].position.y=.09;this.signs[i].position.copy(grid);this.signs[i].position.y=.15;const entry=accessSlots(variant).includes(i)&&variant!=='classic',material=this.ghosts[i].material as T.MeshBasicMaterial;material.color.set(entry?0x57ef8d:0xfbd263);material.opacity=entry?.65:.26;this.ghosts[i].visible=s.phase==='platform'&&s.stock[i]==='shore';this.signs[i].visible=this.ghosts[i].visible;}
 for(const beam of this.live.children.filter(o=>o.name==='pontoon-show-beam'))beam.position.z=(variant==='night-turnaround'?-1.6:1.6)+Number(beam.userData.offset);
 this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}
 private loop(){if(!this.active)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now();if(document.hidden||now-this.lastFrame<45)return;this.lastFrame=now;this.orbit.update();let moving=false;
 if(this.departingAt){const t=Math.min(1,(performance.now()-this.departingAt)/2100),offset=-16*t*t;this.truck.position.z=-5+offset;this.truckRig?.setWheelTravel(-offset);for(let i=0;i<N;i++){const g=this.pieces[i];g.position.copy(this.targets[i]);g.position.z+=offset;}if(t===1){this.departingAt=0;this.truck.visible=false;for(const g of this.pieces)g.visible=false;}this.dirty=true;moving=true;}
 else for(let i=0;i<N;i++){const g=this.pieces[i],target=this.targets[i];if(g.position.distanceToSquared(target)>.002){g.position.lerp(target,.32);this.dirty=true;moving=true;}}
 if(moving)this.renderer.shadowMap.needsUpdate=true;if(this.state?.phase==='show'&&!this.reduced&&now-this.waterTick>125){this.waterTick=now;this.waterMaterial.uniforms.time.value=this.waterTick/1000;this.dirty=true;}if(this.dirty){
 const first=this.initialRender;if(first)performance.mark('pontoon:first-render:start');
 try{this.renderer.render(this.world,this.camera);}catch(error){if(first){this.initialRender=undefined;cancelAnimationFrame(this.raf);first.reject(error);return;}throw error;}
 this.dirty=false;this.host.dataset.renderedPhase=this.state?.phase??'';
 if(first){performance.mark('pontoon:first-render:end');this.initialRender=undefined;this.interactive=true;this.orbit.enabled=true;performance.mark('pontoon:ready');first.resolve(true);}
 }}
 private dispose(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const k of Object.values(m))if(k instanceof T.Texture)ts.add(k);}}});gs.forEach(x=>x.dispose());ms.forEach(x=>x.dispose());ts.forEach(x=>x.dispose());}
 destroy(){if(!this.active)return;this.active=false;this.cancelArtWait?.();this.initialRender?.resolve(false);this.initialRender=undefined;cancelAnimationFrame(this.raf);this.ro.disconnect();this.orbit.dispose();this.truckRig?.dispose();this.dispose(this.world);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}
