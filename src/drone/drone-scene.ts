import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import {YardCrew} from './yard-crew';
import {batchStaticMeshes} from '../render/scene-performance';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {vehicleDef} from '../game/vehicles';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {bayFor,visualCue,type DroneState} from './drone-state';
import {CITY_CAMERA,CITY_SKY,GATE_BAYS,MAX_ART_POINTS,bakeByMaterial,cityArtwork,createCityVenue} from './city-venue';
import {CASE_LONG,CityYard,VAN,baySpot,deckSpot,stagedSpot,type Spot} from './city-yard';
import {ShowFx} from '../fx/show-fx';
import {fxQuality} from '../fx/fx-core';
import {DRONE_SHOW} from '../fx/drone-show';
import {frameTo,watchView} from '../venues/clear-view';
import {keepPicture} from '../render/keep-picture';
const mat=(c:number,m=.1,r=.65)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const box=(p:T.Object3D,m:T.Material,w:number,h:number,d:number,x=0,y=0,z=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);p.add(o);return o;};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const COLORS=[0xffd26a,0x4ee8fa,0xf784cf];
export type DroneView='crew'|'show';
export class DroneScene{
 private world=new T.Scene();private camera=new T.PerspectiveCamera(46,1,.1,140);
 private renderer:T.WebGLRenderer;private orbit:OrbitControls;private ro:{disconnect():void};
 private van:VehicleRig;private work=new T.Group();private show=new T.Group();private cases:T.Group[]=[];private bays:T.Mesh[]=[];private displayKits:T.Group[]=[];
 private targets:T.Vector3[]= [];private reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;private live=false;private active=true;private showTick=0;private lastFrame=0;private raf=0;private dirty=true;
 private sun=new T.DirectionalLight(0xffe5c7,2.6);private hemi=new T.HemisphereLight(0xe0efff,0x293d46,1.6);
 private points:T.Points;private fx?:ShowFx;private fxTime=0;private fxPower=0;private positions=new Float32Array(MAX_ART_POINTS*3);private pointColors=new Float32Array(MAX_ART_POINTS*3);
 private lastState:DroneState|null=null;
 // City Celebration only: night venue, framing, rolling cases and the send-off.
 private city=false;private view:DroneView='crew';private venue=createCityVenue();private crew=new YardCrew(this.venue.people,()=>{this.host.dataset.crew3d=this.crew.here.join();this.renderer.shadowMap.needsUpdate=true;this.dirty=true;});private gate=new T.Group();private lamps:T.PointLight[]=[];private yard!:CityYard;private artCue=-1;private artAge=9;private fog=new T.Fog(CITY_SKY,40,78);private sky=new T.Color(CITY_SKY);
 private day=new T.Color(0x8cabc7);private night=new T.Color(0x060c1d);
 /** Called on every drawn step with what the City yard is really doing. */
 onYard?:(motion:CityYard['motion'],settled:number)=>void;
 constructor(private host:HTMLElement){
  this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance',preserveDrawingBuffer:true/* drawn only when something changes: Safari may lose a picture that stands still */});keepPicture(this.renderer);siteLit(this.renderer,'outdoors',{hour:()=>this.view==='show'?1:this.city?.85:0/* the city job is all at night, its yard under lamps */});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
  this.renderer.domElement.setAttribute('aria-label','3D drone show and crew bay');host.prepend(this.renderer.domElement);
  this.world.background=this.day;this.sun.position.set(-12,25,16);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:65});this.sun.shadow.bias=-.0003;this.world.add(this.sun,this.hemi,this.work,this.show,this.venue.crew,this.venue.show);
  this.orbit=new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enableDamping=true;this.orbit.maxPolarAngle=Math.PI*.49;this.orbit.minDistance=6;this.orbit.maxDistance=75;this.orbit.addEventListener('change',()=>this.dirty=true);
  this.van=new VehicleRig(vehicleDef('luton'),{primary:'#efc738',stripe:'#19283e'},true);this.van.root.scale.setScalar(VAN.scale);this.van.root.position.set(VAN.x,-GROUND_Y*VAN.scale,VAN.z);this.van.setCameraSide(1);this.van.setDoorOpenness(1,true);this.van.setTailLiftTarget(-.7,true);this.work.add(this.van.root);void this.van.loadFleetModel().then(()=>{if(this.active){this.host.dataset.vehicle=this.van.getFleetState().status;this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}}).catch(()=>{});
  this.buildWork();this.buildShow();this.yard=new CityYard(this.van,this.cases,VAN.z);this.work.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  batchStaticMeshes(this.work,new Set(this.bays));batchStaticMeshes(this.gate);for(const rack of this.displayKits){batchStaticMeshes(rack);for(const kit of rack.children)if(kit instanceof T.Group)batchStaticMeshes(kit);}batchStaticMeshes(this.show);if(this.fx)this.show.add(this.fx.group);
  // A single lightweight point pass: a luminous core and soft fall-off, not bloom postprocessing.
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.positions,3));geo.setAttribute('color',new T.BufferAttribute(this.pointColors,3));geo.setDrawRange(0,0);
  const pointMaterial=new T.ShaderMaterial({
   uniforms:{pointSize:{value:10},sparkle:{value:1}},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:`varying vec3 vTint;
    uniform float pointSize;
    void main(){vTint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=pointSize;}`,
   fragmentShader:`varying vec3 vTint;
    uniform float sparkle;
    void main(){float d=length(gl_PointCoord-vec2(0.5))*2.0;
      if(d>=1.0)discard;
      float core=1.0-smoothstep(0.20,0.44,d);
      float halo=0.30*pow(max(0.0,1.0-d),1.65);
      vec3 hue=mix(vTint,vec3(1.0),0.38*core);
      gl_FragColor=vec4(hue,(core+halo)*sparkle);
      #include <colorspace_fragment>
    }`
  });this.points=new T.Points(geo,pointMaterial);this.points.frustumCulled=false;this.show.add(this.points);
  this.ro=watchView(host,()=>this.resize(),()=>{this.aim();this.dirty=true;});this.resize();this.focus('crew');this.raf=requestAnimationFrame(()=>this.loop());
  void this.loadCases();
 }
 private buildWork(){
  const ground=mat(0x425647),tarmac=mat(0x454b52),trim=mat(0x182333),silver=mat(0xc1c6c9,.7,.38);box(this.work,ground,44,.15,36,0,-.12,0);box(this.work,tarmac,27,.09,20,0,-.02,0);
  // A truck loading apron and numbered, virtual inventory docks.
  for(let i=0;i<6;i++){const x=-7.5+(i%3)*3.1,z=1+Math.floor(i/3)*3.5;const pad=box(this.work,mat(0x74814d),2.7,.08,2.8,x,.04,z);this.bays.push(pad);const label=document.createElement('canvas');label.width=256;label.height=128;const ctx=label.getContext('2d')!;ctx.fillStyle='#172334';ctx.fillRect(0,0,256,128);ctx.fillStyle='#ffe08a';ctx.font='bold 44px system-ui';ctx.textAlign='center';ctx.fillText(['A','B','C','MEDIA','COMMS','TOOLS'][i],128,77);const tex=new T.CanvasTexture(label);const sign=new T.Mesh(new T.PlaneGeometry(1.7,.85),new T.MeshBasicMaterial({map:tex}));sign.rotation.x=-Math.PI/2;sign.position.set(x,.102,z+1);this.work.add(sign);}
  for(let i=0;i<6;i++){const all=new T.Group(),g=new T.Group();all.add(g);g.scale.setScalar(CASE_LONG/1.8);all.rotation.y=Math.PI/2;this.work.add(all);this.cases.push(all);this.targets.push(vec());box(g,trim,1.65,.74,1.0,0,.53,0);for(const x of [-.8,.8])box(g,silver,.08,.82,1.04,x,.53,0);for(const z of [-.5,.5])box(g,silver,1.73,.055,.05,0,.88,z);for(const x of [-.55,.55])for(const z of [-.34,.34])box(g,silver,.12,.15,.12,x,.10,z);}
  // Touring loading bay, van body, and crew shelter.
  const fence=mat(0x7e8e97,.6,.48);this.work.add(this.gate);
  for(let i=0;i<14;i++){const x=-20+i*3,post=GATE_BAYS.has(i)&&GATE_BAYS.has(i-1)?this.gate:this.work,bay=GATE_BAYS.has(i)?this.gate:this.work;box(post,fence,.10,2.5,.10,x,1.25,-14);box(bay,fence,2.9,.06,.08,x+1.45,2.4,-14);box(bay,fence,2.9,.06,.08,x+1.45,.2,-14);for(let k=0;k<7;k++)box(bay,fence,.035,2.2,.035,x+.22+k*.4,1.3,-14);}
  for(const x of [-17,14]){box(this.work,trim,.14,5,.14,x,2.5,-11);box(this.work,silver,.78,.23,.46,x,4.93,-10.8);}
  const canopy=mat(0xddd6c6);box(this.work,canopy,7,.18,4,-7,3.3,-6);for(const x of [-10.2,-3.8])for(const z of [-7.7,-4.3])box(this.work,silver,.10,3.3,.10,x,1.65,z);box(this.work,trim,5,.85,1.2,-7,.5,-6.4);
  // Three miniature exhibition props show the kind of kit being inventoried.
  const body=mat(0x1e2b36,.38,.5),white=mat(0xe6e9ec,.2,.44),lens=new T.MeshBasicMaterial({color:0x8bfaff});
  for(let k=0;k<3;k++){const rack=new T.Group();rack.position.set(-7.5+k*3.1,0,8.15);this.work.add(rack);this.displayKits.push(rack);box(rack,trim,2.7,.18,1.5,0,.52,0);for(const x of [-1.14,1.14])for(const z of [-.58,.58])box(rack,silver,.09,.48,.09,x,.24,z);
   for(let i=0;i<4;i++){const miniature=new T.Group();miniature.position.set((i%2-.5)*1.15,.74,(Math.floor(i/2)-.5)*.65);rack.add(miniature);box(miniature,white,.28,.14,.26,0,0,0);box(miniature,lens,.14,.07,.13,0,-.08,0);
    for(const x of [-.25,.25])for(const z of [-.2,.2]){const rotor=new T.Mesh(new T.TorusGeometry(.11,.018,6,18),body);rotor.rotation.x=Math.PI/2;rotor.position.set(x,.045,z);miniature.add(rotor);const cap=new T.Mesh(new T.SphereGeometry(.035,8,6),body);cap.position.set(x,.045,z);miniature.add(cap);}
    box(miniature,body,.66,.045,.04);box(miniature,body,.045,.045,.56);
   }
  }
  for(let i=0;i<8;i++)box(this.work,mat(0xffcd68),.28,.05,1.5,10.4,.04,-7+i*1.8);
 }
 private async loadCases(){
  try{const scene=bakeByMaterial((await new GLTFLoader().loadAsync(TOURING_MODEL_URLS['v3-protective-case-large'])).scene);if(!this.active){this.disposeObjects(scene);return;}
  const bounds=new T.Box3().setFromObject(scene),size=bounds.getSize(vec()),center=bounds.getCenter(vec()),k=CASE_LONG/Math.max(size.x,size.z);scene.scale.setScalar(k);scene.position.set(-center.x*k,-bounds.min.y*k,-center.z*k);
  scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.cases.forEach((g,i)=>{for(const c of g.children)c.visible=false;const copy=scene.clone(true);copy.scale.multiplyScalar(i>=3?.78:1);g.add(copy);});this.host.dataset.kit='glb';this.renderer.shadowMap.needsUpdate=true;this.dirty=true;
  }catch{if(this.active)this.host.dataset.kit='fallback';}
 }
 private buildShow(){
  const grass=mat(0x192e2c),black=mat(0x172734),steel=mat(0x8798ab,.55,.55);box(this.show,grass,70,.12,52,0,-.06,4);
  // A miniature concert viewing area, independent of any real drone operations.
  box(this.show,black,16,.65,5,0,.38,-9);box(this.show,black,15,4,.18,0,2.6,-11.6);
  const backdrop=document.createElement('canvas');backdrop.width=512;backdrop.height=156;const bc=backdrop.getContext('2d')!;const glow=bc.createLinearGradient(0,0,512,156);glow.addColorStop(0,'#101f48');glow.addColorStop(.5,'#132e50');glow.addColorStop(1,'#292650');bc.fillStyle=glow;bc.fillRect(0,0,512,156);bc.strokeStyle='#2e7d92';bc.lineWidth=2;bc.strokeRect(4,4,504,148);bc.fillStyle='#ffdd84';bc.font='bold 36px system-ui';bc.textAlign='center';bc.fillText('COCKNEY ENTERTAINMENT',256,84);bc.fillStyle='#e9f5ff';bc.font='bold 17px system-ui';bc.fillText('NIGHT SHOW',256,116);const bt=new T.CanvasTexture(backdrop);bt.colorSpace=T.SRGBColorSpace;const board=new T.Mesh(new T.PlaneGeometry(13.7,3.5),new T.MeshBasicMaterial({map:bt,toneMapped:false}));board.position.set(0,2.6,-11.45);this.show.add(board);
  const tube=(a:T.Vector3,b:T.Vector3,r=.044)=>{const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),steel);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());this.show.add(m);};
  for(const x of [-8.1,8.1]){for(const dx of [-.18,.18])for(const dz of [-.18,.18])tube(vec(x+dx,.15,-10+dz),vec(x+dx,5.4,-10+dz),.055);for(let i=0;i<7;i++){const y=.2+i*.72;for(const dz of [-.18,.18])tube(vec(x-.18,y,-10+dz),vec(x+.18,y+.68,-10+dz),.028);}box(this.show,black,1.25,2.3,1.1,x,1.2,-8.6);for(let i=0;i<4;i++)box(this.show,mat(0x253641),1.18,.52,.05,x,.4+i*.54,-8.02);}
  for(const y of [4.96,5.32])for(const z of [-10.18,-9.82])tube(vec(-8.3,y,z),vec(8.3,y,z),.055);
  for(let i=0;i<24;i++){const x=-8.25+i*.69;for(const z of [-10.18,-9.82])tube(vec(x,4.96,z),vec(x+.67,5.32,z),.028);}
  for(let i=0;i<9;i++){const x=-7+i*1.75;box(this.show,black,.40,.27,.42,x,4.67,-9.9);box(this.show,new T.MeshBasicMaterial({color:COLORS[i%3]}),.24,.16,.05,x,4.65,-9.66);}
  for(let k=0;k<5;k++){const x=-7+k*3.5;const beamColor=COLORS[k%3];if(k%2===0){const lamp=new T.PointLight(beamColor,22,18,1.4);lamp.position.set(x,4.4,-9.4);this.show.add(lamp);if(k!==2)this.lamps.push(lamp);}}
  // Warm footlights and coloured LED strips make the stage deck and audience read at night.
  const trimGlow=new T.MeshBasicMaterial({color:0x23d5ef,toneMapped:false});
  const goldGlow=new T.MeshBasicMaterial({color:0xffca66,toneMapped:false});
  box(this.show,trimGlow,15.7,.042,.055,0,.63,-6.47);
  for(let i=0;i<18;i++)box(this.show,i%3===0?goldGlow:trimGlow,.13,.13,.05,-7.65+i*.9,.73,-6.42);
  const crowdFill=new T.PointLight(0x79bbff,32,26,1.4);crowdFill.position.set(0,5.3,-6.4);this.show.add(crowdFill);
  const rail=mat(0x8895a2,.55,.45);for(let i=0;i<20;i++)box(this.show,rail,.06,.8,.07,-10+i, .4,-5);box(this.show,rail,20,.055,.06,0,.8,-5);
  // Low draw-call, distinct audience silhouettes: separate head, body, limbs.
  const n=240,skin=mat(0xb09583),clothes=mat(0x657387),jeans=mat(0x263344),dummy=new T.Object3D();
  const torso=new T.InstancedMesh(new T.CapsuleGeometry(.125,.28,3,6),clothes,n);
  const heads=new T.InstancedMesh(new T.SphereGeometry(.105,7,5),skin,n);
  const legs=new T.InstancedMesh(new T.CapsuleGeometry(.046,.27,2,5),jeans,n*2);
  const arms=new T.InstancedMesh(new T.CapsuleGeometry(.037,.22,2,5),clothes,n*2);
  for(let i=0;i<n;i++){const x=(i%24-11.5)*.7+.10*Math.sin(i*8),z=Math.floor(i/24)*.75-3+.06*Math.cos(i*9),h=.91+(i%7)*.035,col=new T.Color().setHSL((i%12)*.07,.33,.27+(i%5)*.075);
   dummy.scale.setScalar(h);dummy.rotation.set(0,0,0);dummy.position.set(x,.72*h,z);dummy.updateMatrix();torso.setMatrixAt(i,dummy.matrix);torso.setColorAt(i,col);dummy.position.set(x,1.09*h,z);dummy.updateMatrix();heads.setMatrixAt(i,dummy.matrix);heads.setColorAt(i,new T.Color().setHSL(.07+(i%5)*.009,.25,.37+(i%4)*.11));
   for(let j=0;j<2;j++){let sign=j===0?-1:1;dummy.position.set(x+sign*.075,.235*h,z);dummy.rotation.set(0,0,sign*.05);dummy.updateMatrix();legs.setMatrixAt(i*2+j,dummy.matrix);dummy.position.set(x+sign*.18,.75*h,z);dummy.rotation.set(i%9===0?-1.6:.13,0,sign*(i%9===0?.38:.13));dummy.updateMatrix();arms.setMatrixAt(i*2+j,dummy.matrix);arms.setColorAt(i*2+j,col);}
  }this.show.add(torso,heads,legs,arms);
  this.fx=new ShowFx(DRONE_SHOW,this.reduced,fxQuality());for(const m of [clothes,skin,jeans])this.fx.light(m);
  const festoon=new T.MeshBasicMaterial({color:0xffd38b});for(let i=0;i<22;i++){for(const x of [-10.3,10.3])box(this.show,festoon,.09,.10,.09,x,.95,-4+i*.63);}
  const starG=new T.BufferGeometry(),stars=new Float32Array(180*3);for(let i=0;i<180;i++){stars[i*3]=Math.sin(i*91.31)*42;stars[i*3+1]=7+(Math.sin(i*67.2)+1)*18;stars[i*3+2]=-30-(i%10);}starG.setAttribute('position',new T.BufferAttribute(stars,3));this.show.add(new T.Points(starG,new T.PointsMaterial({color:0x6782a8,size:.07,transparent:true,opacity:.55})));
 }
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.renderer.setSize(w,h,false);this.aim();(this.points.material as T.ShaderMaterial).uniforms.pointSize!.value=(this.city?.55:1)*Math.max(7,Math.min(15,Math.min(w,h)*.031))*this.renderer.getPixelRatio();this.dirty=true;}
 private aim(){frameTo(this.camera,this.host,this.view==='crew'?1.1:.85);}
 focus(view:DroneView){this.view=view;this.aim();const city=this.city;this.venue.crew.visible=city&&view==='crew';this.venue.show.visible=city&&view==='show';this.gate.visible=!city;for(const l of this.lamps)l.visible=!city;this.world.fog=city&&view==='crew'?this.fog:null;this.camera.fov=city?CITY_CAMERA[view].fov:46;this.camera.updateProjectionMatrix();
  this.work.visible=view==='crew';this.show.visible=view==='show';this.host.dataset.view=view;this.world.background=view==='show'?this.night:this.day;this.sun.intensity=view==='show'?1.05:2.6;this.hemi.intensity=view==='show'?1.22:1.6;this.renderer.shadowMap.enabled=view==='crew';
  if(view==='show'){this.camera.position.set(0,8,31.5);this.orbit.target.set(0,10.5,-9);this.orbit.maxPolarAngle=Math.PI*.57;}else{this.camera.position.set(16,13,18);this.orbit.target.set(-1,0,0);this.orbit.maxPolarAngle=Math.PI*.49;}
  if(city){const c=CITY_CAMERA[view];this.camera.position.set(...c.at);this.orbit.target.set(...c.look);if(view==='crew'){this.world.background=this.sky;this.sun.intensity=1.75;this.hemi.intensity=.95;}else this.hemi.intensity=.95;}
  this.orbit.update();this.dirty=true;
 }
 sync(s:DroneState,selected=-1){const last=this.lastState,first=last===null,city=s.variant==='celebration',changed=city!==this.city;this.lastState=s;if(city)void this.crew.fetch();if(changed){this.city=city;this.artCue=-1;this.resize();this.focus(this.view);}
  // A send-off needs this same City shift to have just been sent, and nothing else.
  const sent=city&&!first&&last.variant==='celebration'&&last.phase==='dispatch'&&s.phase==='complete'&&s.sent;
  if(city)this.syncCity(s,last,changed||first,sent);else if(changed)this.leaveCity();
  const going=city&&this.yard.leaving;this.live=s.phase==='show';this.points.visible=this.live&&s.cue>0;
  this.van.root.visible=s.phase!=='complete'||going;if(!going)this.van.setDoorOpenness(s.phase==='complete'?0:1,true);this.displayKits.forEach((g,i)=>{g.visible=s.stock[i]==='ready';g.position.x=-7.5+i*3.1+(city?3.4:0);});this.cases.forEach((g,i)=>{const p=s.stock[i];if(!(city&&this.yard.sendOff==='drive'))g.visible=s.phase!=='complete'||going;const target=this.targets[i];if(p==='truck'||p==='packed'){const d=deckSpot(i);target.set(d.x,d.y,d.z);}else if(p==='staged')target.set(-8.4+(i%3)*3.1,.1,-1.6-Math.floor(i/3)*2.0);else {const bay=bayFor(s,i);target.set(-7.5+(bay%3)*3.1,.12,1+Math.floor(bay/3)*3.5);}if(!city&&(first||this.reduced||changed))g.position.copy(target);g.scale.setScalar(i===selected?1.08:1);(this.bays[bayFor(s,i)].material as T.MeshStandardMaterial).color.set(p==='ready'?0x198467:i===selected?0xd6b34e:0x74814d);});
  if(this.live&&s.cue>0){if(city)this.drawCity(visualCue(s)!,s.cue);else this.drawGraphic(visualCue(s)!);}this.host.dataset.cue=String(s.cue);this.renderer.shadowMap.needsUpdate=true;this.dirty=true;
 }
 /** Follows the City shift with the yard's own marks. A single forward step
  * rolls; anything else (opening, restart, switching show) is placed at once. */
 private syncCity(s:DroneState,last:DroneState|null,place:boolean,sent:boolean){
  const spot=(i:number):Spot=>{const p=s.stock[i];return p==='staged'?stagedSpot(i):p==='ready'?baySpot(bayFor(s,i)):deckSpot(i);};
  const order=['truck','staged','ready','packed'],moved=place?[]:s.stock.flatMap((p,i)=>p===last!.stock[i]?[]:[i]);
  const forward=!place&&(!moved.length||moved.length===1&&order.indexOf(s.stock[moved[0]!]!)===order.indexOf(last!.stock[moved[0]!]!)+1);
  if(this.reduced||!forward){this.yard.snap(s.stock.map((_,i)=>spot(i)));return;}
  for(const i of moved)this.yard.send(i,spot(i));if(sent)this.yard.leave();
 }
 /** Hands the van and cases back to the other shows exactly as they were. */
 private leaveCity(){this.yard.snap(this.cases.map((_,i)=>deckSpot(i)));this.van.setTailLiftTarget(-.7,true);for(const g of this.cases)g.rotation.set(0,Math.PI/2,0);}
 private drawCity(index:number,cue:number){
  const art=cityArtwork(index);art.forEach((p,i)=>{this.positions.set([p.x*.76,12.7+p.y*.76,-12],i*3);this.pointColors.set([p.r,p.g,p.b],i*3);});
  if(cue!==this.artCue){this.artCue=cue;this.artAge=this.reduced?9:0;}
  const g=this.points.geometry;g.setDrawRange(0,art.length);g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;
 }
 /** Moves City scenery only. Returns true when a new frame is needed. */
 private playCity(dt:number){
  if(this.view==='show')this.yard.settle();
  let moved=this.yard.tick(dt);if(moved)this.renderer.shadowMap.needsUpdate=true;
  if(this.view==='crew'){if(!this.reduced){this.venue.pose(performance.now()/1000);moved=true;}const on=this.yard.active;if(this.crew.update(dt,this.reduced,this.yard.sendOff==='drive'?this.van.root.position:this.cases[on]?.position??null,this.camera,this.renderer.domElement?.height))moved=true;}
  if(this.live&&this.artAge<1){this.artAge+=dt;moved=true;}
  return moved;
 }
 private drawGraphic(index:number){
  // Purely decorative screen-space artwork, not positions, flight paths or control code for real UAVs.
  const dots: Array<[number,number]>=[];
  // These are deliberately a 2D decorative dot-matrix font and traced icons.
  // No duplicate sampled pixels: each rendered dot remains a distinct visible light.
  if(index===2){
   const font:Record<string,string[]>={
    L:['10000','10000','10000','10000','10000','10000','11111'],
    O:['01110','10001','10001','10001','10001','10001','01110'],
    A:['01110','10001','10001','11111','10001','10001','10001'],
    D:['11110','10001','10001','10001','10001','10001','11110'],
    U:['10001','10001','10001','10001','10001','10001','01110'],
    T:['11111','00100','00100','00100','00100','00100','00100']
   };
   ['LOAD','OUT'].forEach((line,row)=>{const width=line.length*6-1;
    [...line].forEach((letter,li)=>font[letter]!.forEach((bits,y)=>[...bits].forEach((bit,x)=>{
      if(bit==='1')dots.push([(li*6+x-(width-1)/2)*.91,(7.5-row*9-y)*.77]);
    })));
   });
  }else if(index===0){
   // Equal spacing along the edges keeps the star bright without muddy overlaps.
   const edges=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5+Math.PI/2,r=i%2?4.3:8.9;return [Math.cos(a)*r,Math.sin(a)*r] as [number,number];});
   for(let i=0;i<edges.length;i++){const a=edges[i]!,b=edges[(i+1)%edges.length]!;const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.48);
    for(let k=0;k<steps;k++){const q=k/steps;dots.push([a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]);}}
  }else{
   const curve=(t:number):[number,number]=>[.57*16*Math.pow(Math.sin(t),3),.57*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))+.8];
   let last=curve(0);dots.push(last);
   for(let i=1;i<720;i++){const p=curve(i/720*Math.PI*2);if(Math.hypot(p[0]-last[0],p[1]-last[1])>=.44){dots.push(p);last=p;}}
  }
  const color=new T.Color([0xffda66,0xff77be,0x65e5ff][index%3]!);
  for(let i=0;i<dots.length&&i<300;i++){const [x,y]=dots[i]!;this.positions[i*3]=x;this.positions[i*3+1]=14.4+y;this.positions[i*3+2]=-12;this.pointColors.set(color.toArray(),i*3);}
  this.points.geometry.setDrawRange(0,Math.min(dots.length,300));
  this.points.geometry.attributes.position.needsUpdate=true;this.points.geometry.attributes.color.needsUpdate=true;
 }
 /** Beams wait low until the first cue is called, then come up and move. */
 private playFx(dt:number){
  if(!this.fx||this.view!=='show')return;const to=this.live?1:.4,settling=Math.abs(to-this.fxPower)>.005;if(!settling&&(!this.live||this.reduced))return;
  this.fxPower=settling&&!this.reduced?this.fxPower+(to-this.fxPower)*Math.min(1,dt*2):to;this.fxTime+=dt;this.fx.setQuality(fxQuality());this.fx.update(this.fxTime,this.fxPower);this.dirty=true;
 }
 private loop(){if(!this.active)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now();if(document.hidden||now-this.lastFrame<45)return;const dt=Math.min(.1,(now-this.lastFrame)/1000);this.lastFrame=now;this.orbit.update();if(this.city){if(this.playCity(dt))this.dirty=true;this.onYard?.(this.yard.motion,this.yard.active);}else for(let i=0;i<this.cases.length;i++){const g=this.cases[i],target=this.targets[i];if(g.position.distanceToSquared(target)>.0003){g.position.lerp(target,.3);this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}}if(this.live&&!this.reduced&&performance.now()-this.showTick>100){this.showTick=performance.now();(this.points.material as T.ShaderMaterial).uniforms.sparkle!.value=.96+.04*Math.sin(performance.now()/550);this.dirty=true;}if(this.city)(this.points.material as T.ShaderMaterial).uniforms.sparkle!.value=T.MathUtils.smoothstep(this.artAge,0,.9)*(this.reduced?1:.96+.04*Math.sin(now/550));this.playFx(dt);if(this.dirty){this.renderer.render(this.world,this.camera);this.dirty=false;this.host.dataset.renderedCue=String(this.lastState?.cue??0);}}
 private disposeObjects(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)ts.add(v);}}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());}
 destroy(){this.active=false;cancelAnimationFrame(this.raf);this.fx?.dispose();this.crew.dispose();this.ro.disconnect();this.orbit.dispose();this.van.dispose();this.disposeObjects(this.world);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}
