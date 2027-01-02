import './barrier-shift.css';
import {siteLit} from '../render/day-look/site-lit';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {kitModel,loadKitModels} from '../truss/kit-models';
import type {KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {JimReactions,pitImpactKind} from '../game/jim-reactions';
import {markCrew} from '../venues/creative-career';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {makeBeamTexture,showBeamMaterial} from '../render/show-presentation';
import {SITE_WALK,PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {compactPlantProp,loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {NativeRigid} from '../plant/native-rigid';
import {DriveControls,NEW_SHOT,driveGauge,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {PICTURE} from '../plant/picture-time';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {F25,ForkliftAssist,ForkliftMotion,CHANNEL,STILLAGE,at,axle,missedChannels,type ForkInput,type Solid,type StillagePose} from '../plant/forklift-motion';
import {CROWD_IN,CROWD_OUT,PitAudience} from './pit-audience';
import {loadPitDressing} from './pit-dressing';
import {BACKSTAGE,TOWERS,TRUSS_Z} from './pit-dressing-solids';
import {wornYard} from './pit-yard-wear';
import {trainingKitArt} from './training-kit-art';
import {buildMojoFoldMotion} from './pit-variant-art';
import {dressSurface} from './working-site-visuals';
import {HOP,hop} from './barrier-hop';
import {makeMojoCrew,type Rail} from './mojo-crew-actor';
import {smooth} from './mojo-motion';
import {tidyTin} from './hardware-tin';
import {CrewWalk,DRAWN,handsRound,holdCrouch,inTurn,leafHold,lowCrouch,FLOOR_ROUND,floorRound,floorStance,type Grip,sectionEdge,sectionFaces,sectionPlaces,sectionRail,BOLT_STAND,boltGrip,railGrip,TOP_RAIL,wrists} from './section-carry';
import {woodland} from '../render/event-scenery';
import {JobQuality} from '../render/job-quality';
import {logisticsBarrierVenue,buildBarrierVenue} from './barrier-venues';
import {logisticsStep,newLogisticsState,readLogistics,writeLogistics,type LogisticsAction,type LogisticsJob,type LogisticsSlot,type LogisticsState} from './logistics-plan';
import {BAYS,carryView,FENCE_FEET,FENCE_PANELS,GATE,IN_BODY,LAYDOWN,LEG_DROP,LEAF,LEG_FOR_PHASE,LEG_START,ON_LIFT,PARK,PIT_Z,SITE_SOLIDS,STORE,TAIL_EDGE,TIN_ON_STACK,TIN_SPOT,TRUCK,assistPlan,assistReaches,clearOfTail,delivered,gateSolid,parked,stackY,tailZone,truckSolids,truckSupport,type Leg} from './pit-team-plan';
import {LORRY,clearPlace,lorryStep,readPlace,roadGap,writePlace} from './pit-team-place';
import './pit-team-shift.css';
import {setHtml} from '../ui/steady-text';
import {SkipEnding} from '../ui/skip-ending';
import {crewLineAt} from '../game/crew-chat';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {CALL_FROM,CALL_WAY,callerWay} from './pit-show-call';

/** Same approved pit system as the main Mojo job: folded sections on the castor
 * dolly, opened by two people into the installed 1 m barrier. */
/** Slides a following camera in along its sight line, and up a little, until it
 * is on the yard side of everything built round the edge. Past the west wall it
 * would look down on a roof, not the yard. */
/** A roof well under the sight line still fills the bottom of the picture, so the
 * camera only looks across one from this far above it. */
const OVER=3;
export function insideYard(eye:T.Vector3,target:T.Vector3,tall:readonly Solid[]=[],body:readonly {x:number;z:number}[]=[]){
 // High above the roofs the edge matters less and less, so it lets go gradually.
 const over=(e:number,t:number,lo:number,hi:number)=>e<lo&&t>lo?(e-lo)/(e-t):e>hi&&t<hi?(e-hi)/(e-t):0,edge=Math.min(.7,Math.max(over(eye.x,target.x,-18,14.6),over(eye.z,target.z,-18.1,24)))*clamp((9-eye.y)/2,0,1);
 if(edge>0){const y=eye.y;eye.lerp(target,edge);eye.y=y+edge*1.6;}
 // Then in front of whatever stands between it and the machine, corners and all.
 if(!body.length)return;const y=eye.y,from=eye.clone(),put=(u:number)=>{eye.copy(from);eye.lerp(target,u);eye.y=y+u*1.6;},blocked=()=>body.some(p=>tall.some(b=>{let a=0,c=1;for(const [e,d,m,h] of [[eye.x,p.x-eye.x,b.x,b.hx],[eye.z,p.z-eye.z,b.z,b.hz]] as const){if(Math.abs(d)<1e-6){if(Math.abs(e-m)>h)return false;continue;}const g=(m-h-e)/d,q=(m+h-e)/d;a=Math.max(a,Math.min(g,q));c=Math.min(c,Math.max(g,q));}return a<c&&lerp(eye.y,.2,c)<(b.y1??4)+OVER;}));
 if(!blocked())return;let far=0,near=.9;for(let u=.05;u<.9;u+=.05){put(u);if(!blocked()){near=u;break;}far=u;}
 // Down to a few millimetres, so it glides instead of stepping.
 for(let i=0;i<8;i++){const u=(far+near)/2;put(u);if(blocked())far=u;else near=u;}
 put(near);
 // Close in, it looks at the machine rather than the ground ahead of it.
 target.lerp(new T.Vector3(body[0].x,.9,body[0].z),near);
}
/** Seconds before Maya sets off, and how long the thumb is seen before the stage is. */
const CALL_SET_OFF=.6,THUMB_SHOT=1.9;
/** The nearest to the gate a section is turned, with a person each side of it. */
const TURN_X=-5.4;
/** The machine's middle and its two back corners. */
export const corners=(p:{x:number;z:number;heading:number})=>[at(p,0,0),at(p,F25.half,F25.rear),at(p,-F25.half,F25.rear)];
export {missedChannels};
/** Yard things a following camera must never look across. */
export const TALL:readonly Solid[]=SITE_SOLIDS.filter(s=>/cabin$|-van$|portable-wc$|^stage$/.test(s.id??''));
export const PIT_KIT=['pit-straight-1m','pit-folded','pit-dolly-empty','stage-hardware-tin','truss-spigot-pin','light-moving-wash','pa-ground-sub','led-cabinet-1000','boom-mic-stand','foh-sound-desk','foh-lighting-desk','foh-sound-desk-case','signal-audio-trunk','control-audio-rack','site-wheelie-bin','site-fire-point','heras-stillage','pipe-drape-black','pipe-drape-base','base-plate'];
export const preloadPitTeam=()=>loadKitModels(PIT_KIT);
type Script=Generator<void,void,number>;
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
const lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const kit=(id:string)=>{const m=kitModel(id as KitModelId);if(!m)throw new Error('Approved kit art unavailable: '+id);const root=new T.Group();root.add(m.clone(true));root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});return root;};
/** Height of the shut desk case the front-of-house desks stand on. */
const DESK_CASE=.47;
/** High enough for the lift, or already over it and coming down: nothing to raise. */
export const aboveLift=(s:StillagePose)=>s.y>=TRUCK.deck+.03||s.y>=TRUCK.deck-.005&&s.z-STILLAGE.hz<TAIL_EDGE;
/** Would the lorry take it, set down here, for line and angle? The same limits as `delivered`. */
export const inLine=(s:StillagePose)=>Math.abs(s.x-TRUCK.x)<.25&&Math.abs(Math.sin(s.yaw))<.119;
const LINE_UP='Not in line with the deck. Reverse clear, straighten up and come again.';
/** Straight on the lift but not far enough on is not the same as crooked. */
export const setDownWords=(issue:string,s:StillagePose)=>issue.startsWith('Not square on the truck')&&inLine(s)&&s.z>ON_LIFT.z?'Not far enough on. Lift it a touch and drive on.':issue;
/** What stops at the edge of the tail lift, and so what to do about it. */
export const tailWords=(leg:Leg,part:string,m:ForkliftMotion,s:StillagePose)=>{
 if(part==='fetch'&&s.y>1)return m.pose.fork<TRUCK.deck?'That is the tail lift. Forks go in at deck height.':missedChannels(m.entry(s));
 if(part==='deliver'&&leg==='load')return !aboveLift(s)?'That is the tail lift. Reverse a little and raise the load above it.':!inLine(s)?LINE_UP:'That is as far on as it goes. Lower it onto the lift.';
 return 'That is the tail lift. Reverse clear of it.';
};
const LEVEL=.72,PIN_Y=.62;
/** Half as wide as somebody stands, on top of half of whoever is passing. */
const MATE=.2;
/** How near its mark a walk has to end: the route finder may stand someone just
 * outside a solid, never on the far side of it. */
const AT_MARK=.3;
/** The driver gets in and out on the far side of the cab, and walks round its nose. */
const CAB_DOOR=[TRUCK.x-1.7,0,TRUCK.z-1.1,Math.PI] as const,NOSE_Z=TRUCK.z-TRUCK.nose-.7,ROUND_CAB:readonly [number,number][]=[[TRUCK.x-1.7,NOSE_Z],[TRUCK.x+1.75,NOSE_Z]];
/** From over the pit, looking out past the sound desk to the food vans. */
const AUDIENCE_SIDE=()=>({eye:V(-.9,2.9,-2.9),target:V(5.4,.7,4.2),fov:50});

/** Backstage, then up the steps at the side of the deck. */
const WINGS=[[-.5,-6.6],[-2.7,-6.6],[-2.7,-5.2],[-2.3,-5.2],[-1.45,-5.2]] as const,BAND_SPOTS=[[.5,-4.4],[2.5,-4.4]] as const;
/** Jim's approved recordings, chosen for what this job really shows: a dolly,
 * a front-of-stage line and a store behind the stage. */
const JIM:Partial<Record<LogisticsState['phase'],string>>={delivery:'gaffer.v3.blueprint.delivery',pair:'gaffer.barrier.mojo_intro',build:'gaffer.v3.ops.mojo.bolts',inspect:'gaffer.v3.ops.mojo.handover',show:'gaffer.barrier.mojo_done',strike:'gaffer.v3.ops.mojo.strike',complete:'gaffer.v3.ops.festival.dispatch'};
const spin=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
/** Playable shift built on the shared manual forklift and native fleet truck. */
export class PitTeamShift{
 readonly root:HTMLElement;
 private state:LogisticsState;private scene=new T.Scene();private camera=new T.PerspectiveCamera(48,1,.08,140);private renderer:T.WebGLRenderer;private quality:JobQuality;
 private view:HTMLElement;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private reactions=new JimReactions();private dead=false;
 private hemi=new T.HemisphereLight(0xdce9f7,0x9a957f,2);private sun=new T.DirectionalLight(0xfff1d9,2.5);private venueSet:T.Group;private trees:ReturnType<typeof woodland>;private extras:T.Group[]=[];private merged:T.BufferGeometry[]=[];private owned:T.Object3D[]=[];
 private motion=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);private stillage:StillagePose={...ON_LIFT};private stillageArt=new T.Group();private dolly=kit('pit-dolly-empty');private stock:T.Group[]=[];
 private panels=new Map<string,T.Group>();private pins=new Map<string,T.Group>();private fold=buildMojoFoldMotion(true);/** The same hinged section, shut: what the pair carry is what they open. */private load=buildMojoFoldMotion(true);private carried=this.load.root;private tin=kit('stage-hardware-tin');private tinOwn=tidyTin(this.tin);
 private crew=makeMojoCrew();private driver=makeMojoCrew('steward',1);private band=makeMojoCrew('performer',2);private people=new PedestrianActors();private audience=new PitAudience();private caller=makeMojoCrew('crew',1);private cast:CrewCast;private call:CrewTurnsUp|null=null;private mayaAsked=false;private readonly reduced:boolean;private readonly skipper:SkipEnding;
 private gates:T.Group[]=[];private gateOpen=1;private beams:T.Mesh[]=[];private spots:T.SpotLight[]=[];private marker=new T.Group();private evening=0;private dt=0;private gait=new CrewWalk();private handsFull=false;private tool=new T.Group();private truckMoving=false;private byKey=false;private soundOpen=false;private heardPickup=false;
 private leg:Leg|null=null;private truckHere=false;private truckReady=false;private truckScripted=false;private driving=false;private released=false;
 private scripts:Script[]=[];private busy=false;private assist:ForkliftAssist|null=null;private assistPart='';private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private viewMode:ForkView='chase';private carryView=0;private get look(){return this.controls.look;}private eye=V(-3,5,12);private target=V(-9,1,-3);private cut=true;private shot:(()=>{eye:T.Vector3;target:T.Vector3;fov:number})|null=null;
 private controls!:DriveControls;private input:ForkInput={throttle:0,steer:0,lift:0};
 private note='';private noteTime=0;private time=0;private publish=0;private prompt='';private truckIdle:ReturnType<AudioEngine['startYardLoop']>|null=null;private truckPull:ReturnType<AudioEngine['startYardLoop']>|null=null;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private job:LogisticsJob,private rigid:NativeRigid,private fork:ManualForklift,stageArt:{pa:T.Group;truss:T.Group;yard:T.Object3D},pair:readonly (CrewTemplate|null)[]){
  const venue=logisticsBarrierVenue(job.id);this.state=readLogistics(job);
  this.root=document.createElement('section');this.root.className='bc-shift pit-team';Object.assign(this.root.dataset,{logistics:job.id,venue:venue.id,venueScale:String(venue.scale),venueProfile:venue.profile,venueArt:'0',truckArt:'glb',machineArt:'glb'});
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to shifts">‹ Shifts</button><div><small>'+venue.name+'</small><h2>'+job.title.replace(/^(.*· )/,'<span>$1</span>')+'</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Venue'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'
   +crewPad()
   +'<div class="pt-actions"></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.voice=new ChapterVoice(audio,q('.pt-voice'));
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{hour:()=>this.evening*.85});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.42;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D loading yard and pit');this.view.append(this.renderer.domElement);this.quality=new JobQuality('pit-team',this.renderer,this.scene,1.5,()=>this.resize());
  this.scene.background=new T.Color(venue.sky);this.scene.fog=new T.Fog(venue.sky,45,110);this.scene.add(this.hemi,this.sun,this.sun.target);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});this.sun.shadow.mapSize.set(1536,1536);this.sun.shadow.normalBias=.03;
  this.venueSet=buildBarrierVenue(venue,'logistics');this.venueSet.position.set(1.4,0,-11.5);this.scene.add(this.venueSet);
  // Real buildings round the yard: service docks west, high street east and south.
  for(const [id,x,z,yaw] of [['service',-11.4,0,Math.PI/2],['highstreet',8.2,2,-Math.PI/2],['community',4.2,18,Math.PI],['service',-22.6,18,Math.PI],['service',-11.4,-23,Math.PI/2],['highstreet',-27.5,-41,0]] as const){const g=buildBarrierVenue({...venue,id:'yard-'+id+z,profile:id,name:id==='community'?'Assembly Rooms':'Goods In',accent:id==='highstreet'?'#7b4a3c':'#46718c'} as typeof venue,'logistics');g.position.set(x,0,z);g.rotation.y=yaw;this.scene.add(g);this.extras.push(g);}
  this.trees=woodland(52,150,37,[TRUCK.x,0,-83],true);this.scene.add(this.trees.group);
  this.site(venue.ground,venue.lane,stageArt);this.scene.add(stageArt.yard,this.audience.root);this.owned.push(stageArt.yard);
  this.scene.add(rigid.root,fork.root,this.stillageArt,this.carried,this.fold.root);this.carried.visible=this.fold.root.visible=false;
  // Fork channels run along the dolly's X, so it stands across the forks.
  this.dolly.rotation.y=Math.PI/2;this.stillageArt.add(this.dolly);
  // The supplied model's push bars stop short of the posts; this rail joins them.
  for(const x of [-.563,.563])addBox(this.dolly,[.05,.05,1.3],[x,1.4,0],'#22272b',{metal:.34,rough:.51});
  for(let i=0;i<job.slots.length;i++){const g=kit('pit-folded');g.position.y=stackY(i);g.rotation.y=Math.PI;this.dolly.add(g);this.stock.push(g);}
  for(const s of job.slots){const g=kit('pit-straight-1m');g.position.set(s.x,0,s.z);this.scene.add(g);this.panels.set(s.id,g);const pin=new T.Group();{const p=kit('truss-spigot-pin');p.scale.setScalar(2);p.position.set(-.5,PIN_Y,.03);p.rotation.y=Math.PI/2;pin.add(p);}pin.position.copy(g.position);this.scene.add(pin);this.pins.set(s.id,pin);}
  // Ratchet: shown only in the hand that is using it.
  addBox(this.tool,[.024,.024,.24],[0,0,.1],'#c3ccd1',{metal:.7,rough:.3});addBox(this.tool,[.05,.05,.05],[0,0,-.02],'#7c878d',{metal:.7,rough:.35});addBox(this.tool,[.036,.036,.15],[0,0,.23],'#c8352b',{rough:.6});this.tool.visible=false;this.scene.add(this.tool);
  for(const a of [...this.crew.actors,...this.driver.actors,...this.band.actors])this.scene.add(a.root);
  // Maya calls the show. Without the model the plain figure does it.
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;this.caller.actors[0].root.visible=false;this.cast=new CrewCast(audio,true);(['terry','jake'] as const).forEach((who,i)=>this.cast.add(who,this.crew.actors[i],pair[i]));this.skipper=new SkipEnding(this.root,()=>this.call?.skip());
  let meshes=0;this.scene.traverse(o=>{if(o instanceof T.Mesh)meshes++;});this.root.dataset.venueArt=String(meshes);
  // Shown only once it is complete, so a missing model never leaves a blank page.
  host.append(this.root);new GlassControls(this.root,PIT_GLASS,this.abort.signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,this.abort.signal,{driving:()=>this.driving,manual:()=>this.manual(),press:(k,v,byKey)=>{this.byKey=byKey;this.press(k,v);},escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>this.keep()});this.controls.resetLook();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.6});void audio.preloadYard(['machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.mast_up','machine.air_brake','machine.tail_lift','machine.lift_stop','machine.forks_in','machine.forks_out','machine.artic_idle','machine.artic_pull','kit.barn_doors','kit.barrier_1','kit.barrier_2','kit.ratchet','kit.truss_pin','kit.castors_rough','kit.steeldeck_2','kit.butterfly_latch','kit.chain_run']);
  this.resize();this.enter();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,job:LogisticsJob,signal?:AbortSignal){
  // Approved models only. A missing model stops the shift; nothing is faked.
  const [rigid,fork,pa,truss,yard,terry,jake]=await Promise.all([NativeRigid.create(TRUCK.x,'#253f71'),ManualForklift.create(audio,undefined,undefined,'rigger'),loadPlantArt(FESTIVAL_MODEL_URLS['festival-line-array']),loadPlantArt(FESTIVAL_MODEL_URLS['festival-truss-4m']),loadPitDressing(),loadCrewSkin('terry'),loadCrewSkin('jake')]);
  if(signal?.aborted){rigid.dispose();fork.dispose();return null;}
  // The 1 m sections stand edge to edge; ids and saved progress are unchanged.
  return new PitTeamShift(host,audio,exit,{...job,slots:job.slots.map((s,i)=>({...s,x:BAYS[i]}))},rigid,fork,{pa,truss,yard},[terry,jake]);
 }
 // ---- Site -----------------------------------------------------------------
 private label(text:string,x:number,z:number,w:number,yaw=0,color='#ffe28a'){
  const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d')!;g.fillStyle=color;g.font='800 60px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50,500);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.rotation.set(-Math.PI/2,0,yaw);m.position.set(x,.03,z);this.scene.add(m);this.owned.push(m);
 }
 private bay(text:string,x:number,z:number,w:number,d:number,color:string){for(const [bx,bz,bw,bd] of [[0,-d/2,w,.09],[0,d/2,w,.09],[-w/2,0,.09,d],[w/2,0,.09,d]])addBox(this.scene,[bw,.012,bd],[x+bx,.014,z+bz],color);this.label(text,x,z+d/2+.34,Math.min(3,w));}
 private site(ground:string,lane:string,art:{pa:T.Group;truss:T.Group}){
  const surface=(w:number,d:number,x:number,y:number,z:number,tint:string)=>{const m=addBox(this.scene,[w,.12,d],[x,y,z],ground);dressSurface(m,'track',w/5,d/5);(m.material as T.MeshStandardMaterial).color.set(tint);};
  surface(170,230,0,-.075,0,'#8a9197');surface(4.4,226,TRUCK.x,-.066,0,'#686f78');surface(14,17.4,5.25,-.064,6.9,'#c9c6bb');void lane;
  for(const x of [TRUCK.x-2.05,TRUCK.x+2.05])for(let z=-104;z<46;z+=3)addBox(this.scene,[.09,.014,1.7],[x,.008,z],'#e9e4ce');
  this.bay('CREW DROP',LAYDOWN.x,LAYDOWN.z,2.6,2.6,'#ffcf49');this.bay('DOLLY STORE',STORE.x,STORE.z,2.8,2.6,'#9ec9e8');this.bay('FORKLIFT BAY',PARK.x+.75,PARK.z,4.6,2.1,'#8fe0a2');
  // Drawing run on the floor: numbered bays for the four real sections.
  for(const s of this.job.slots){addBox(this.scene,[1,.008,.05],[s.x,.012,s.z+.7],'#ffcf49');for(const x of [-.5,.5])addBox(this.scene,[.04,.008,.95],[s.x+x,.012,s.z+.24],'#ffcf49');this.label(s.id,s.x,s.z+1.0,.9);}
  // Every joint stands in a rubber foot; the panel tubes go down into it.
  const foot=(x:number,z:number,along:boolean)=>{const g=trainingKitArt('foot',.62);g.position.set(x,0,z);g.rotation.y=along?0:Math.PI/2;this.owned.push(g);return g;};
  for(const f of FENCE_PANELS){const g=trainingKitArt('heras',f.width);g.position.set(f.x,0,f.z);g.rotation.y=f.along?Math.PI/2:0;this.scene.add(g);this.owned.push(g);}
  for(const f of FENCE_FEET)this.scene.add(foot(f.x,f.z,f.along));
  // The first section is bolted back to this tie on the wing fence.
  addBox(this.scene,[.2,.07,.014],[-.69,PIN_Y,PIT_Z+.005],'#8c9ba3',{metal:.5,rough:.4});
  for(const [z,s] of [[GATE.z0,1],[GATE.z1,-1]]){const pivot=new T.Group(),leaf=trainingKitArt('heras',LEAF);leaf.rotation.y=Math.PI/2;leaf.position.z=s*LEAF/2;pivot.position.set(GATE.x,0,z);pivot.add(leaf,foot(0,s*(LEAF-.08),true));this.scene.add(pivot);this.gates.push(pivot);this.owned.push(pivot);}
  // Limit line across the south of the yard, clear of the public side.
  for(let x=-18;x<-2;x+=1.1)addBox(this.scene,[.6,.012,.16],[x,.012,15.3],'#ffcf49');this.label('SITE LIMIT',-5.4,14.7,3);
  for(let x=-18;x<-9.4;x+=1.1)addBox(this.scene,[.6,.012,.16],[x,.012,-18.45],'#ffcf49');this.label('SITE LIMIT',-14.9,-17.7,3);
  // Stage: deck, steps, rails and backline come with the yard dressing. Here go
  // its black drapes, the tower base plates, the PA and the front truss.
  const stage=new T.Group(),set=(id:string,x:number,y:number,z:number,turn:readonly [number,number,number]=[0,0,0],scale:readonly [number,number,number]=[1,1,1])=>{const g=kit(id);g.position.set(x,y,z);g.rotation.set(...turn);g.scale.set(...scale);stage.add(g);};
  // Drapes hang from their top edge: full height behind, a skirt round the deck.
  for(const x of [-.467,1.4,3.267]){set('pipe-drape-black',x,3.92,-5.97,[0,0,0],[.95,1.98,1]);set('pipe-drape-black',x,.64,-3.49,[0,0,0],[.94,.325,.6]);}
  for(const x of [-1.37,4.17])set('pipe-drape-black',x,.64,-4.72,[0,Math.PI/2,0],[1.2,.325,.6]);
  for(const x of [-1.4,.467,2.333,4.2])set('pipe-drape-base',x,0,-6.12);
  for(const x of TOWERS){set('base-plate',x,0,TRUSS_Z,[0,0,0],[.8,1,.64]);}
  const joined=compactPlantProp(stage);stage.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=o.receiveShadow=true;if(joined)this.merged.push(o.geometry);}});this.scene.add(stage);
  const wear=wornYard();this.scene.add(wear);this.owned.push(wear);
  // A worn working yard: tarmac repairs, drain covers and a hatched keep-clear strip.
  for(const [x,z,w,d,c] of [[-5.6,-13.6,3.4,2.2,'#565d65'],[-15,3.4,2.4,4.6,'#5a6169'],[-3.6,-7.2,2.2,1.5,'#5f666e'],[4.6,-14.8,3.2,1.9,'#5a6169'],[-7.4,11.9,2.8,2,'#5f666e'],[-14.6,-14,1.9,3.2,'#5a6169']] as const)addBox(this.scene,[w,.008,d],[x,-.009,z],c);
  for(const [x,z] of [[-7.4,-2.6],[-14.3,8.6],[-2.8,-14.6],[-7.3,8.7]] as const){addBox(this.scene,[.62,.01,.46],[x,.004,z],'#3c4349',{metal:.5});for(let i=0;i<5;i++)addBox(this.scene,[.05,.012,.38],[x-.22+i*.11,.006,z],'#22282d');}
  const c=document.createElement('canvas');c.width=768;c.height=168;const g=c.getContext('2d')!;g.fillStyle='#182b47';g.fillRect(0,0,768,168);g.textAlign='center';g.fillStyle='#ffcf49';g.font='800 72px system-ui';g.fillText('LOAD OUT',384,80);g.fillStyle='#dfe9f7';g.font='700 27px system-ui';g.fillText('COCKNEY ENTERTAINMENT',384,130);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const banner=new T.Mesh(new T.PlaneGeometry(4,.88),new T.MeshBasicMaterial({map}));banner.position.set(1.4,3.3,-5.86);this.scene.add(banner);this.owned.push(banner);
  for(const x of [-.6,3.4]){const t=art.truss.clone(true);t.position.set(x,3.56,TRUSS_Z);this.scene.add(t);}
  for(const x of [-.95,3.75])for(let i=0;i<4;i++){const p=art.pa.clone(true);p.position.set(x,.78+i*.43,-4.1);this.scene.add(p);}
  // LED wall (cabinets are anchored at their top left corner), subs, mic and front-of-house desk from the approved event kit.
  for(let c=0;c<8;c++)for(let r=0;r<2;r++){const g=kit('led-cabinet-1000');g.position.set(-.6+c*.5,1.78+r,-5.7);this.scene.add(g);}
  const at=(id:string,x:number,y:number,z:number,yaw=0)=>{const g=kit(id);g.position.set(x,y,z);g.rotation.y=yaw;this.scene.add(g);};
  for(const x of [-1.0,3.8])at('pa-ground-sub',x,0,-3.0);at('boom-mic-stand',1.5,.78,-4.0);
  // Both desks stand on the lids of their own cases, at working height.
  for(const [id,x] of [['foh-sound-desk',.82],['foh-lighting-desk',2.38]] as const){at('foh-sound-desk-case',x,.2,8.2,Math.PI);at(id,x,.2+DESK_CASE,8.2,Math.PI);}
  for(const [id,x,z] of BACKSTAGE)at(id,x,0,z);
  const beam=makeBeamTexture();
  for(const [i,x] of [-.7,.7,2.1,3.5].entries()){
   const lamp=kit('light-moving-wash');lamp.scale.setScalar(1.35);lamp.position.set(x,3.56,TRUSS_Z);this.scene.add(lamp);
   const cone=new T.Mesh(new T.ConeGeometry(.75,4.4,20,1,true),showBeamMaterial(beam,[0x73bbff,0xffc477,0xb28aff,0x68dbe9][i]));cone.geometry.translate(0,-2.2,0);cone.position.copy(lamp.position);cone.visible=false;this.scene.add(cone);this.beams.push(cone);this.owned.push(cone);
   if(i%2===0){const s=new T.SpotLight([0x73bbff,0,0xb28aff][i],0,14,.6,.6,1.3);s.position.copy(lamp.position);s.target.position.set(x,.8,-4.7);this.scene.add(s,s.target);this.spots.push(s);}
  }
  const cone=new T.Mesh(new T.ConeGeometry(.24,.5,4),new T.MeshBasicMaterial({color:'#ffcf49'}));cone.rotation.x=Math.PI;this.marker.add(cone);this.scene.add(this.marker);this.owned.push(cone);
 }
 // ---- State ----------------------------------------------------------------
 private act(a:LogisticsAction){const {state,issue}=logisticsStep(this.job,this.state,a);const changed=state.phase!==this.state.phase;this.state=state;writeLogistics(this.job,state);if(issue){this.say(issue);this.audio.play('invalid');}if(changed)this.enter();else this.hud();}
 private say(text:string,seconds=3.2){this.note=text;this.noteTime=seconds;}
 private count(){return this.job.slots.length-this.state.placed.length;}
 /** Places everything exactly where the saved phase says it is. */
 /** Maya's model, fetched while there is still a show to come. The load-out after it has neither the model nor the figure. */
 private sendForMaya(){
  if(this.mayaAsked||this.state.handover&&this.state.phase!=='show')return;this.mayaAsked=true;this.scene.add(this.caller.actors[0].root);
  void loadCrewSkin('maya').then(m=>{if(!m||this.dead)return;this.cast.add('maya',this.caller.actors[0],m);void this.renderer.compileAsync(this.scene,this.camera);});
 }
 private enter(){
  this.sendForMaya();
  const s=this.state,p=s.phase;this.leg=LEG_FOR_PHASE[p]??null;this.closing=false;this.released=false;this.assist=null;this.controls.resetLook();this.shot=null;
  this.voice.enter(p,JIM[p]??null);
  const first=this.time===0;let back=false;if(!first)clearPlace(this.job.id);
  if(first){
   if(this.leg)this.stillage={...LEG_START[this.leg]};else if(p==='inspect'||p==='show')this.stillage={...LEG_START.bring};else if(p!=='complete')this.stillage={...LEG_START.collect};
   this.gateOpen=p==='show'?0:1;if(!['delivery'].includes(p))this.crew.actors.forEach((a,i)=>a.root.position.copy(this.rest(i)));
  }
  if(p==='delivery'){this.stillage={...IN_BODY};this.crew.actors.forEach((a,i)=>{a.root.position.copy(this.rest(i));a.root.rotation.y=-Math.PI/2;});}
  if(first&&this.leg)back=this.resume(this.leg);
  this.syncStock();this.driving=this.leg!==null;
  if(this.driving)this.fork.start();else this.fork.stop();
  if(!back&&(this.leg==='unload'||this.leg==='load'))this.run(this.arrive(this.leg==='unload'));
  if(p==='show')this.run(this.busyRun(this.showtime()));
  this.cut=first;this.hud();
 }
 /** Part-way through a drive when the player left: the machine, the dolly and
  * the lorry are put back exactly where they stood. */
 private resume(leg:Leg):boolean{
  const p=readPlace(this.job.id,this.state.phase),lorry=leg==='unload'||leg==='load',fresh={fork:this.motion.save(),stillage:this.stillage};if(!p||leg==='load'&&p.lorry==='gone')return false;
  this.motion.restore(p.fork);this.stillage=p.fork.carrying?this.motion.carried():{...p.stillage};
  if(lorry&&p.lorry==='here'){
   this.truckHere=this.truckReady=true;this.rigid.z=TRUCK.z;this.rigid.setStow(0);this.rigid.setDoors(1);this.rigid.setLift(0);
   // Left while the driver was still rolling it out: that part is done now.
   if(leg==='unload'&&!p.fork.carrying&&this.stillage.y>1&&this.stillage.z<ON_LIFT.z-.3)this.stillage={...ON_LIFT};
   this.driverAt(TRUCK.x+(leg==='unload'?.2:-.5),TRUCK.deck,ON_LIFT.z-2.55,0);
  }else if(leg==='unload')this.released=true;
  if(this.motion.overlap(this.motion.pose,this.obstacles(),this.stillage)>.03){
   // Not a place the machine can stand: start this drive from the bay instead.
   this.motion.restore(fresh.fork);this.stillage=fresh.stillage;this.truckHere=this.truckReady=this.released=false;this.driver.actors[0].root.visible=false;return false;
  }
  this.carryView=this.lean();this.heardPickup=true;this.say('Back where you left off.',4);return true;
 }
 private kept=0;
 /** Remembers the plant part way through a drive, once the player can move it. */
 private keep(){
  if(!this.driving||!this.leg)return;const lorry=this.leg==='unload'||this.leg==='load',here=this.truckHere&&!this.released;
  if(lorry&&!this.released&&(!this.truckHere||Math.abs(this.rigid.z-TRUCK.z)>.05))return;
  writePlace(this.job.id,{phase:this.state.phase,lorry:lorry&&here?'here':'gone',fork:this.motion.save(),stillage:{...this.stillage}});
 }
 private syncStock(){
  const s=this.state,n=this.count();this.stock.forEach((g,i)=>g.visible=i<n);
  for(const slot of this.job.slots){this.panels.get(slot.id)!.visible=s.placed.includes(slot.id);this.pins.get(slot.id)!.visible=s.installed.includes(slot.id);}
  const aboard=['delivery','pair','dispatch','complete'].includes(s.phase);this.setTin(aboard?'stillage':'pit');
 }
 private setTin(where:'stillage'|'pit'|'hand'){this.root.dataset.tin=where;if(where==='stillage'){this.dolly.add(this.tin);this.tin.position.set(TIN_ON_STACK.x,TIN_ON_STACK.y,TIN_ON_STACK.z);this.tin.rotation.set(0,0,0);}else{this.scene.add(this.tin);if(where==='pit')this.tin.position.set(TIN_SPOT.x,0,TIN_SPOT.z);}}
 private run(g:Script){this.scripts.push(g);}
 /** Holds the buttons from this moment until the work is done. Work that starts
  * the next piece (closing the gate brings the audience in) hands the hold on:
  * its own end never frees buttons the next piece is still holding. */
 private busyRun(g:Script):Script{const mine=++this.work,self=this;this.busy=true;this.hud();return (function*(){try{yield* g;}finally{if(self.work===mine)self.busy=false;}self.hud();})();}
 private work=0;
 private *wait(t:number):Script{while(t>0)t-=yield;}
 private *tween(t:number,fn:(u:number)=>void,ease=true):Script{let e=0;while(e<t){e+=yield;const u=clamp(e/t,0,1);fn(ease?smooth(u):u);}fn(1);}
 private *all(...gs:Script[]):Script{const live=gs.map(g=>{g.next();return g;});let list=live;while(list.length){const dt=yield;list=list.filter(g=>!g.next(dt).done);}}
 private get dir(){return V(Math.sin(this.stillage.yaw),0,Math.cos(this.stillage.yaw));}
 // ---- Truck ----------------------------------------------------------------
 private truckSound(on:boolean,moving=false){
  this.truckMoving=moving;
  if(on&&!this.truckIdle){this.truckIdle=this.audio.startYardLoop('machine.artic_idle',{volume:.05,rate:1.08,fadeIn:.4});this.truckPull=this.audio.startYardLoop('machine.artic_pull',{volume:.0001,rate:.95,fadeIn:.2});}
  if(!on){this.truckIdle?.stop(.5);this.truckPull?.stop(.5);this.truckIdle=this.truckPull=null;}
 }
 /** The lorry is as loud as it is near. */
 private hearTruck(){if(!this.truckIdle)return;const near=clamp(1-(Math.hypot(this.eye.x-TRUCK.x,this.eye.z-this.rigid.z)-8)/62,0,1)**1.6;this.truckIdle.setVolume(.03+.52*near);this.truckPull?.setVolume(this.truckMoving?.02+.83*near:0);}
 /** Tail lift folding on its own hydraulics. */
 private *stow(to:number):Script{const from=1-to,loop=this.audio.startYardLoop('machine.tail_lift',{volume:.55,rate:.92,fadeIn:.1});try{yield* this.tween(1.5,u=>this.rigid.setStow(lerp(from,to,u)));}finally{loop.stop(.15);}}
 private driverAt(x:number,y:number,z:number,yaw:number,visible=true){const d=this.driver.actors[0];d.root.visible=visible;d.root.position.set(x,y,z);d.root.rotation.y=yaw;d.pose(0,false,0,0);}
 private *driverWalk(points:readonly [number,number][],y:()=>number,speed=1.35):Script{
  const d=this.driver.actors[0];let waited=0;
  for(const [x,z] of points){while(true){const dt=yield,dx=x-d.root.position.x,dz=z-d.root.position.z,l=Math.hypot(dx,dz);
   // Wait for a clear way: a person never walks into the machine.
   const f=this.motion.pose,near=Math.hypot(f.x+Math.sin(f.heading)*.8-d.root.position.x,f.z+Math.cos(f.heading)*.8-d.root.position.z)<2.9&&d.root.position.y<.3;
   if(near){d.pose(0,false,0,0);waited+=dt;if(waited>1.2){waited=-6;this.say('The driver needs to get by. Move the forklift away.',5);}continue;}
   if(l<=speed*dt){d.root.position.set(x,y(),z);break;}d.root.position.x+=dx/l*speed*dt;d.root.position.z+=dz/l*speed*dt;d.root.position.y=y();d.root.rotation.y=spin(d.root.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*9));this.walk(d);}}
  d.pose(0,false,0,0);
 }
 private *lift(to:number,rider=false):Script{const from=this.rigid.liftY-1.18,loop=this.audio.startYardLoop('machine.tail_lift',{volume:.65,fadeIn:.1});try{yield* this.tween(Math.max(.5,Math.abs(to-from)*2.3),u=>{this.rigid.setLift(lerp(from,to,u));if(rider)this.driver.actors[0].root.position.y=this.rigid.liftY;});}finally{loop.stop(.15);}void this.audio.playYard('machine.lift_stop',{volume:.6});}
 private *arrive(loaded:boolean):Script{
  this.truckHere=true;this.truckReady=false;this.truckScripted=true;this.truckSound(true,true);this.driverAt(0,0,0,0,false);
  const start=30;this.rigid.setDoors(0);this.rigid.setLift(0);this.rigid.setStow(1);this.rigid.root.visible=true;this.rigid.z=start;
  const inside=IN_BODY.z-STILLAGE.hz-.95;
  this.shot=()=>({eye:V(-3.2,3.1,7.5),target:V(TRUCK.x+.6,1.5,clamp(this.rigid.z+1,-6,15)),fov:50});this.cut=true;
  if(loaded){this.stillage={...IN_BODY,z:start+IN_BODY.z-TRUCK.z};}
  yield* this.tween(10,u=>{const v=1-(1-u)*(1-u);this.rigid.z=lerp(start,TRUCK.z,v);if(loaded)this.stillage.z=IN_BODY.z-TRUCK.z+this.rigid.z;},false);
  this.truckSound(true,false);void this.audio.playYard('machine.air_brake',{volume:.9});yield* this.wait(.5);this.shot=null;this.truckSound(false);
  // Unfold the lift, open the barn doors, then the driver rides up to the deck.
  yield* this.stow(0);void this.audio.playYard('kit.barn_doors',{volume:.9});yield* this.tween(2.2,u=>this.rigid.setDoors(u));
  const side=TRUCK.x+1.75;this.driverAt(...CAB_DOOR);yield* this.all(this.driverWalk([...ROUND_CAB,[side,TAIL_EDGE+.55],[TRUCK.x+.2,TAIL_EDGE+.55]],()=>0,1.7),this.lift(-1.04));
  yield* this.driverWalk([[TRUCK.x-.85,TAIL_EDGE-.7]],()=>Math.max(0,this.driver.actors[0].root.position.z<TAIL_EDGE+.05?this.rigid.liftY:0));yield* this.lift(0,true);
  yield* this.driverWalk([[TRUCK.x-.86,loaded?inside+.3:ON_LIFT.z-2.6],[TRUCK.x+(loaded?.2:-.5),loaded?inside:ON_LIFT.z-2.6]],()=>TRUCK.deck);this.driver.actors[0].root.rotation.y=0;
  if(loaded)yield* this.roll(IN_BODY,ON_LIFT,true);
  this.truckReady=true;this.truckScripted=false;this.say(loaded?'Dolly is on the tail lift. Bring the forks in at deck height.':'Truck is open. Load the dolly onto the tail lift.',5);this.hud();
 }
 /** The driver walks the dolly along the deck on its castors, hands on its bar. */
 private *roll(from:StillagePose,to:StillagePose,out:boolean):Script{
  const d=this.driver.actors[0],bar=.565+.40,place=(x:number,z:number)=>{d.root.position.set(x,TRUCK.deck,z);d.root.rotation.y=0;},a=d.root.position.clone();
  yield* this.tween(Math.max(.5,Math.hypot(a.x-from.x,a.z-(from.z-bar))/1.1),u=>{place(lerp(a.x,from.x,u),lerp(a.z,from.z-bar,u));this.walk(d);});
  yield* this.tween(.5,u=>d.pose(0,false,0,u,1.42));
  const loop=this.audio.startYardLoop('kit.castors_rough',{volume:.7,fadeIn:.1,fallback:null});
  try{yield* this.tween(3.4,u=>{const x=lerp(from.x,to.x,u),z=lerp(from.z,to.z,u);this.stillage={x,z,y:TRUCK.deck,yaw:out?to.yaw:spin(from.yaw,to.yaw,u)};place(x,z-bar);this.walk(d,.1,1,1.42);});}finally{loop.stop(.15);}
  this.stillage={...to};void this.audio.playYard('kit.steeldeck_1',{volume:.6});yield* this.tween(.4,u=>d.pose(0,false,0,1-u,1.42));
  if(out)yield* this.tween(1.3,u=>{place(to.x,lerp(to.z-bar,to.z-bar-1.5,u));this.walk(d);});d.pose(0,false,0,0);
 }
 private *leave():Script{
  // From here the deck is the driver's again: nothing can be set down on it.
  this.truckReady=false;this.truckScripted=true;const d=this.driver.actors[0],side=TRUCK.x+1.75;
  yield* this.driverWalk([[TRUCK.x-.86,d.root.position.z+.3],[TRUCK.x-.86,TAIL_EDGE-1.6],[TRUCK.x,TAIL_EDGE-.7]],()=>TRUCK.deck);yield* this.lift(-1.04,true);
  yield* this.driverWalk([[TRUCK.x+.3,TAIL_EDGE+.6]],()=>d.root.position.z<TAIL_EDGE?this.rigid.liftY:0);yield* this.lift(0);
  void this.audio.playYard('kit.barn_doors',{volume:.9});yield* this.tween(2.2,u=>this.rigid.setDoors(1-u));yield* this.stow(1);
  yield* this.driverWalk([[side,TAIL_EDGE+.6],...[...ROUND_CAB].reverse(),[CAB_DOOR[0],CAB_DOOR[2]]],()=>0,2.1);d.root.visible=false;this.truckSound(true,false);
  // The lorry pulls away only with a clear road, and brakes if anything gets in front of it.
  const loaded=this.state.phase==='dispatch',z0=this.stillage.z-this.rigid.z,gap=()=>roadGap(this.rigid.z,this.motion.pose,loaded?null:this.stillage),ask=()=>this.say('The lorry cannot leave. Clear the service road in front of it.',5);
  let waited=0;while(gap()<LORRY.clear){waited-=yield;if(waited<0){waited=6;ask();}}
  this.truckSound(true,true);void this.audio.playYard('machine.air_brake',{volume:.7});
  let v=0;waited=0;
  while(this.rigid.z>TRUCK.z-LORRY.run){
   const dt=yield,g=gap(),next=lorryStep(this.rigid.z,v,g,dt),moving=next.v>.05;
   if(moving!==this.truckMoving&&(moving||v>.05||g<=LORRY.room)){this.truckSound(true,moving);if(!moving)void this.audio.playYard('machine.air_brake',{volume:.8});}
   if(!moving&&g<LORRY.clear&&(waited-=dt)<0){waited=6;ask();}
   v=next.v;this.rigid.z=next.z;if(loaded)this.stillage.z=this.rigid.z+z0;
  }
  this.truckSound(false);this.truckHere=false;this.truckScripted=false;this.rigid.root.visible=false;this.hud();
 }
 // ---- Crew -----------------------------------------------------------------
 private rest(i:number){return V(-4.0+i*.95,0,.95);}
 private solids():PedestrianSolid[]{
  const out:PedestrianSolid[]=[...SITE_SOLIDS,...gateSolid(this.gateOpen>.5)].map(s=>({id:s.id,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz}));
  for(const s of this.job.slots)if(this.state.placed.includes(s.id))out.push({id:s.id,x:s.x,z:s.z-.21,halfX:.5,halfZ:.29});// braces and step stand behind it
  if(this.stillage.y<.5)out.push({id:'stillage',x:this.stillage.x,z:this.stillage.z,halfX:STILLAGE.hx,halfZ:STILLAGE.hz,yaw:this.stillage.yaw});
  const f=this.motion.pose;out.push({id:'forklift',x:f.x+Math.sin(f.heading)*.75,z:f.z+Math.cos(f.heading)*.75,halfX:.72,halfZ:1.92,yaw:f.heading});return out;
 }
 /** Whoever else is working here is as solid as a fence: the way goes round them. */
 private others(i:number):PedestrianSolid[]{return this.crew.actors.flatMap((o,k)=>k===i?[]:[{id:'mate-'+k,x:o.root.position.x,z:o.root.position.z,halfX:MATE,halfZ:MATE}]);}
 private *crewTo(goals:(T.Vector3|null)[],face:number[]):Script{
  // Nobody ever walks through anything. With no way through they stand, keep
  // looking for one and say so; a walk only ends where it was meant to.
  let stuck=0;
  while(true){const dt=yield;let done=true,moved=false;const solids=this.solids();
   this.crew.actors.forEach((a,i)=>{const g=goals[i];if(!g)return;const b=a.root.position.clone();if(this.people.move(a.root,g,[...solids,...this.others(i)],dt*SITE_WALK)&&Math.hypot(a.root.position.x-g.x,a.root.position.z-g.z)<AT_MARK){const d=Math.atan2(Math.sin(face[i]-a.root.rotation.y),Math.cos(face[i]-a.root.rotation.y));a.root.rotation.y+=clamp(d,-dt*5,dt*5);a.pose(0,false,0,0);if(Math.abs(d)>.06)done=false;}
    else{done=false;const m=a.root.position.clone().sub(b);if(m.x*m.x+m.z*m.z>1e-7){moved=true;a.root.rotation.y=spin(a.root.rotation.y,Math.atan2(m.x,m.z),Math.min(1,dt*9));}const full=this.handsFull&&i===1;this.walk(a,0,full?1:0,.9);}
    a.root.position.y=this.ground(a.root.position.x,a.root.position.z);if(done&&this.handsFull&&i===1)a.pose(0,false,0,1,.9);
   });if(done)return;
   stuck=moved?0:stuck+dt;if(stuck>4){stuck=-4;this.say('The crew cannot get through, so they are waiting. Leave and reopen the shift to send them again.',6);}}
 }
 /** Feet stand on the plate of a barrier that is already up, not through it. */
 private ground(x:number,z:number){return this.job.slots.some(s=>this.panels.get(s.id)!.visible&&Math.abs(x-s.x)<.52&&z>s.z-.57&&z<s.z+.66)?.065:0;}
 private walk(a:Actor,crouch=0,reach=0,grip=.76,hands?:T.Vector3[],rail?:Rail){this.gait.dt=this.dt;this.gait.pose(a,crouch,reach,grip,hands,undefined,rail);}
 private wrists(a:Actor,points:[T.Vector3,T.Vector3]):T.Vector3[]{return wrists(a,points);}
 private places(at:T.Vector3,yaw:number,end:Grip,back=1){return sectionPlaces(at,yaw,end,back);}
 private faces(yaw:number,end:Grip,wide=0){return sectionFaces(yaw,end,wide);}
 /** The section and both people are one carry: hands stay on its edges. */
 private hold(at:T.Vector3,yaw:number,end:Grip,hands:Grip=1,show=true,back=1){
  this.carried.visible=show;this.carried.position.copy(at);this.carried.rotation.y=yaw;const p=this.places(at,yaw,end,back),f=this.faces(yaw,end,floorStance(at.y,back));
  this.crew.actors.forEach((a,i)=>{const reach=typeof hands==='number'?hands:hands[i],low=holdCrouch(at.y,end,i)*reach;a.root.position.copy(p[i]);a.root.position.y=this.ground(p[i].x,p[i].z);a.root.rotation.y=f[i];this.walk(a,low,reach,.8,this.wrists(a,[sectionEdge(i,end,-1,at,yaw,back),sectionEdge(i,end,1,at,yaw,back)]),sectionRail(a,i,end,at,yaw,back));});
 }
 private *travel(from:T.Vector3,to:T.Vector3,yaw:number,speed=1.3,back=1,then=back):Script{const d=from.distanceTo(to);yield* this.tween(d/speed+.25,u=>this.hold(from.clone().lerp(to,u),yaw,0,1,true,lerp(back,then,u)));}
 private *pivot(at:T.Vector3,a:number,b:number,back=1):Script{const turn=Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));yield* this.tween(turn/1.35,u=>this.hold(at,spin(a,b,u),0,1,true,back));}
 /** From the end to the sides, or back, one after the other, while the far edge lies on the stack. */
 private *sides(at:T.Vector3,yaw:number,from:number,to:number):Script{yield* this.tween(2.6,u=>this.hold(at,yaw,inTurn(from,to,u),handsRound(u),true,0),false);}
 /** Round a section that lies on the floor, between its sides and its crowd edge. */
 private *round(at:T.Vector3,from:number,to:number):Script{yield* this.tween(FLOOR_ROUND,u=>{const {way,hands}=floorRound(u*FLOOR_ROUND,FLOOR_ROUND);this.hold(at,0,lerp(from,to,way),hands);},false);}
 /** Two people at the crowd edge raise or lower the hinged leaf together. */
 private leaf(slot:LogisticsSlot,open:number,reach=1){
  const hold=leafHold({...slot,yaw:0},open);
  this.fold.setOpen(open);this.fold.root.position.set(slot.x,0,slot.z);
  this.crew.actors.forEach((a,i)=>{const p=hold.people[i];a.root.position.copy(p.at);a.root.rotation.y=p.yaw;this.walk(a,lowCrouch(hold.y),reach,.8,wrists(a,p.hands),hold.rail(a,i));});
 }
 private atPanel(slot:LogisticsSlot){return [-.42,.3].map(x=>V(slot.x+x,0,slot.z+.42));}
 /** Folded stack to drawing bay, opened there; or folded and the exact reverse.
  * Off a dolly near the gate the pair bear away first, so whoever is on that
  * side does not turn into the open leaf. */
 private *carry(slot:LogisticsSlot,home:boolean):Script{
  const index=home?this.count():this.count()-1,yaw=this.stillage.yaw-Math.PI/2,north=V(-Math.sin(yaw),0,-Math.cos(yaw)),base=V(this.stillage.x,0,this.stillage.z);
  // Off a dolly left at an angle towards the gate it is squared up a little as it
  // slides out, as far as the cage lets it turn, so there is room to go round it.
  const seat=base.clone().setY(stackY(index)),skew=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.18,0),square=yaw-skew,drawn=base.clone().addScaledVector(north,DRAWN-.66-.72*skew).add(V(-Math.sin(square),0,-Math.cos(square)).multiplyScalar(.66)).setY(seat.y+.01),up=drawn.clone().setY(LEVEL),end=base.clone().addScaledVector(north,2.05).setY(LEVEL),out=V(Math.min(end.x,TURN_X),LEVEL,end.z),way=[up,out],lane=1.8,a=V(out.x,LEVEL,lane),b=V(slot.x,LEVEL,lane+.1),above=V(slot.x,LEVEL,PIT_Z),down=V(slot.x,0,PIT_Z),panel=this.panels.get(slot.id)!;
  // From the open yard side, above fence height: no panel ever stands in the way.
  this.shot=()=>{const p=this.carried.visible?this.carried.position:this.fold.root.visible?this.fold.root.position:this.crew.actors[0].root.position;return this.orbit(V(p.x,.85,p.z),5.6,...carryView(p));};
  if(!home){
   yield* this.crewTo(this.places(seat,yaw,-1),this.faces(yaw,-1));
   yield* this.tween(.45,u=>this.hold(seat,yaw,-1,u,false));
   this.stock[index].visible=false;this.stockLine();this.hold(seat,yaw,-1);void this.audio.playYard('kit.barrier_1',{volume:.6});
   yield* this.tween(1.2,u=>this.hold(seat.clone().lerp(drawn,u),lerp(yaw,square,u),-1));yield* this.sides(drawn,square,-1,0);yield* this.tween(.9,u=>this.hold(drawn.clone().lerp(up,u),square,0,1,true,0));for(let i=1;i<way.length;i++)yield* this.travel(way[i-1],way[i],square,.95,0);
   yield* this.pivot(out,square,0,0);yield* this.travel(out,a,0,1.3,0,1);yield* this.pivot(a,0,-Math.PI/2);yield* this.travel(a,b,-Math.PI/2);yield* this.pivot(b,-Math.PI/2,0);yield* this.travel(b,above,0,1.05);
   yield* this.tween(1.3,u=>this.hold(above.clone().lerp(down,u),0,0));void this.audio.playYard('kit.steeldeck_2',{volume:.5});yield* this.round(down,0,1);
   this.shot=()=>this.orbit(V(slot.x,.6,slot.z+.2),4.2,1.02);this.cut=true;this.carried.visible=false;this.fold.root.visible=true;this.leaf(slot,0);void this.audio.playYard('kit.barrier_1',{volume:.6});yield* this.tween(2.6,u=>this.leaf(slot,u));
   this.fold.root.visible=false;panel.visible=true;void this.audio.playYard('kit.barrier_2',{volume:.9});yield* this.tween(.35,u=>this.leaf(slot,1,1-u));
  }else{
   yield* this.crewTo([-.3,.3].map(x=>V(slot.x+x,0,slot.z+.44)),[Math.PI,Math.PI]);yield* this.tween(.35,u=>this.leaf(slot,1,u));
   this.shot=()=>this.orbit(V(slot.x,.6,slot.z+.2),4.2,1.02);panel.visible=false;this.fold.root.visible=true;void this.audio.playYard('kit.barrier_1',{volume:.7});yield* this.tween(2.6,u=>this.leaf(slot,1-u));
   this.fold.root.visible=false;this.shot=()=>{const p=this.carried.position;return this.orbit(V(p.x,.85,p.z),5.6,...carryView(p));};this.cut=true;this.hold(down,0,1);void this.audio.playYard('kit.barrier_2',{volume:.6});
   yield* this.round(down,1,0);yield* this.tween(1.3,u=>this.hold(down.clone().lerp(above,u),0,0));yield* this.travel(above,b,0,1.05);
   yield* this.pivot(b,0,Math.PI/2);yield* this.travel(b,a,Math.PI/2);yield* this.pivot(a,Math.PI/2,0);yield* this.travel(a,out,0,1.1,1,0);yield* this.pivot(out,0,square,0);
   for(let i=way.length-1;i;i--)yield* this.travel(way[i],way[i-1],square,.95,0);yield* this.tween(.9,u=>this.hold(up.clone().lerp(drawn,u),square,0,1,true,0));yield* this.sides(drawn,square,0,-1);yield* this.tween(1.2,u=>this.hold(drawn.clone().lerp(seat,u),lerp(square,yaw,u),-1));
   this.carried.visible=false;this.stock[index].visible=true;this.stockLine();void this.audio.playYard('kit.barrier_2',{volume:.8});yield* this.tween(.35,u=>this.hold(seat,yaw,-1,1-u,false));
  }
  this.shot=null;
 }
 /** From further along the pit, over the braces: ratchet, hand and bolt are
  * nearer than the person using them, and nobody's back is to the camera. */
 private boltView(slot:LogisticsSlot){const v=this.orbit(V(slot.x-.5,.86,slot.z-.36),2.15,Math.PI/2+.2,.3);v.eye.x=Math.min(v.eye.x,4.6);v.eye.z=Math.max(v.eye.z,-3.15);return v;}
 /** The hop, from the open yard: both sides of the barrier and all of him. */
 private hopView(slot:LogisticsSlot){return this.orbit(V(slot.x-.35,.85,slot.z),4.3,-.62,.34);}
 /** Terry into the pit or out of it. Round the open end while there is one;
  * the last section shuts the pit wall to wall, so then it is over the top. */
 private against=false;/** Up against the barrier on purpose: on its base plate, or over the top. */
 private *across(slot:LogisticsSlot,out:boolean):Script{
  const a=this.crew.actors[0],x=.1,shut=this.job.slots.every(s=>this.state.placed.includes(s.id)),at=V(slot.x,0,slot.z);if(!shut)return;
  const from=V(slot.x+x,0,slot.z+(out?HOP.stage:HOP.crowd));this.shot=()=>this.hopView(slot);this.cut=true;
  // Jake stands back out of the way first.
  yield* this.crewTo([from,V(slot.x+.55,0,slot.z+1.5)],[out?0:Math.PI,Math.PI+.35]);
  this.against=true;let grip=false,land=false;yield* this.tween(HOP.time,u=>{hop(a,this.cast?.skin('terry'),at,0,x,out,-1,u);if(!grip&&u>.2){grip=true;void this.audio.playYard('kit.barrier_1',{volume:.35});}if(!land&&u>(out?.86:.64)){land=true;void this.audio.playYard('kit.steeldeck_2',{volume:.5});}},false);if(out)yield* this.tween(.45,()=>a.pose(0,false,0,0));this.against=false;
 }
 /** The bolt is done from the stage side, where the joint is. */
 private *ratchet(slot:LogisticsSlot,fit:boolean):Script{
  const [a,b]=this.crew.actors,joint=slot.x-.5,pin=V(joint,PIN_Y,slot.z-.05),rail=V(joint-BOLT_STAND.x,TOP_RAIL,slot.z);
  yield* this.across(slot,false);
  // Near enough to see him go round the back.
  if(!this.shot){this.shot=()=>this.hopView(slot);this.cut=true;}
  yield* this.crewTo([V(joint-BOLT_STAND.x,0,slot.z+BOLT_STAND.clear),V(slot.x+.38,0,slot.z+.44)],[0,Math.PI]);this.shot=()=>this.boltView(slot);this.cut=true;
  // One hand works the ratchet on the bolt, the other steadies the top rail; the
  // second person holds the top rail from the crowd side.
  const plate=(u:number)=>{a.root.position.z=slot.z+lerp(BOLT_STAND.clear,BOLT_STAND.z,u);a.root.position.y=BOLT_STAND.plate*Math.min(1,u*2);this.walk(a);b.pose(0,false,0,0);};
  this.against=true;yield* this.tween(.4,plate);
  const work=(u:number,turn:number)=>{const grip=V(pin.x+.02,pin.y+Math.sin(turn)*.09,pin.z-BOLT_STAND.out);a.pose(0,false,.15*u,u,.7,{hands:this.wrists(a,[grip,rail]),lean:.35*u,rail:boltGrip(a,grip,pin,rail)});b.pose(0,false,0,u,1.08,{hands:this.wrists(b,[V(slot.x+.24,1.16,slot.z+.03),V(slot.x+.46,1.16,slot.z+.03)]),rail:railGrip(b,[V(slot.x+.24,TOP_RAIL,slot.z),V(slot.x+.46,TOP_RAIL,slot.z)])});this.tool.visible=u>=1&&turn>3;/* never before the hand has got there */this.tool.position.copy(pin);this.tool.lookAt(grip);};
  yield* this.tween(.5,u=>work(u,0));void this.audio.playYard('kit.ratchet',{volume:.95});yield* this.tween(1.5,u=>work(1,u*25),false);
  this.pins.get(slot.id)!.visible=fit;void this.audio.playYard('kit.truss_pin',{volume:.8});yield* this.tween(.4,u=>work(1-u,0));this.tool.visible=false;yield* this.tween(.4,u=>plate(1-u));this.against=false;
  yield* this.across(slot,true);this.shot=null;
 }
 /** Follow whoever has the hardware tin, from the open yard side: no fence stands
  * between camera and carrier anywhere on the walk. */
 private tinShot=()=>{const p=this.crew.actors[1].root.position;return this.orbit(V(p.x,.95,p.z),5.2,-.8,.6);};
 private *moveTin(aboard:boolean):Script{
  const dir=this.dir,yaw=this.stillage.yaw,by=V(this.stillage.x,0,this.stillage.z).addScaledVector(dir,STILLAGE.hz+.30),pit=V(TIN_SPOT.x,0,TIN_SPOT.z+.52),a=this.crew.actors[1];
  const carry=()=>{const r=a.root;this.tin.position.set(r.position.x+Math.sin(r.rotation.y)*.40,.86,r.position.z+Math.cos(r.rotation.y)*.40);this.tin.rotation.y=r.rotation.y;};
  const from=aboard?pit:by,to=aboard?by:pit,f0=aboard?Math.PI:yaw+Math.PI,f1=aboard?yaw+Math.PI:Math.PI;
  yield* this.crewTo([null,from],[0,f0]);yield* this.tween(.7,u=>a.pose(0,false,aboard?u:0,u,aboard?.4:.8));const w0=this.tin.getWorldPosition(new T.Vector3());this.setTin('hand');void this.audio.playYard('kit.butterfly_latch',{volume:.7});
  yield* this.tween(.6,u=>{const q=a.root,to=V(q.position.x+Math.sin(q.rotation.y)*.42,.86,q.position.z+Math.cos(q.rotation.y)*.42);this.tin.position.lerpVectors(w0,to,u);a.pose(0,false,aboard?1-u:0,1,lerp(w0.y+.2,.9,u));});carry();
  this.handsFull=true;const walk=this.crewTo([null,to],[0,f1]);walk.next();while(true){const dt=yield;const done=walk.next(dt).done;carry();if(done)break;}this.handsFull=false;
  const p0=this.tin.position.clone(),p1=aboard?this.dolly.localToWorld(V(TIN_ON_STACK.x,TIN_ON_STACK.y,TIN_ON_STACK.z)):V(TIN_SPOT.x,0,TIN_SPOT.z);
  yield* this.tween(.8,u=>{a.pose(0,false,aboard?0:u,1,lerp(.9,p1.y+.2,u));this.tin.position.lerpVectors(p0,p1,u);});this.setTin(aboard?'stillage':'pit');void this.audio.playYard('kit.flight_case_1',{volume:.6});a.pose(0,false,0,0);
 }
 private leafman(i:number,open:number){const p=open*Math.PI/2,m=i?-1:1,d=V(-Math.sin(p),0,m*Math.cos(p)),n=V(-Math.cos(p),0,-m*Math.sin(p));return {at:V(GATE.x,0,i?GATE.z1:GATE.z0).addScaledVector(d,1.05).addScaledVector(n,.46),yaw:Math.atan2(-n.x,-n.z)};}
 private *swing(open:boolean):Script{const from=this.gateOpen,men=[0,1].map(i=>this.leafman(i,from));yield* this.crewTo(men.map(m=>m.at),men.map(m=>m.yaw));void this.audio.playYard('kit.chain_run',{volume:.4});yield* this.tween(2.6,u=>{this.gateOpen=lerp(from,open?1:0,u);this.crew.actors.forEach((a,i)=>{const m=this.leafman(i,this.gateOpen);a.root.position.copy(m.at);a.root.rotation.y=m.yaw;this.walk(a,0,1,1.05);});});this.crew.actors.forEach(a=>a.pose(0,false,0,0));void this.audio.playYard('kit.barrier_1',{volume:.6});}
 // ---- Show -----------------------------------------------------------------
 private publicOpen=false;private playing=false;private jam=0;private tinMoving=false;private closing=false;
 private *showtime():Script{
  this.publicOpen=true;this.audio.setMusicCue('doors');this.audio.setAmbience('venue.festival',{fade:1.2});const from=this.time;
  // The front rows come in, Maya walks up to the desk and gives the word, and the lights come up on it.
  this.scene.add(this.caller.actors[0].root);const call=this.call=new CrewTurnsUp(this.caller.actors[0],callerWay(),{floor:floorOf(this.audio,this.voice),line:crewLineAt('pit-team','show-called'),reducedMotion:this.reduced,skin:()=>this.cast.skin('maya')});
  this.shot=()=>this.time-from<CALL_FROM?AUDIENCE_SIDE():this.called?this.orbit(V(1.4,1.35,-2.4),9.2):this.callShot();
  this.audience.enter();yield* this.all(this.wait(CROWD_IN),this.lightsUp(),this.bandWalk(true));void this.audio.playYard('venue.nye_crowd_cheer',{volume:.75});
 }
 /** Maya has given the word and had a moment, or the player has skipped it. */
 private get called(){const c=this.call;return !c||c.over||c.stage==='thumbs up'&&c.wait>THUMB_SHOT;}
 private *lightsUp():Script{const call=this.call!;let t=0;while(t<CALL_SET_OFF&&!call.over)t+=yield;call.start();while(call.stage!=='thumbs up'&&!call.over)yield;yield* this.tween(call.over?1:2.4,u=>{this.evening=u;});}
 /** From the desk, waiting: Maya walks up into the picture. */
 private callShot(){const m=CALL_WAY.at(-1)!,tall=this.camera.aspect<1;return {eye:V(m.x-.72,1.6,m.z-(tall?2.55:1.95)),target:V(m.x+(tall?.05:.16),tall?1.36:1.44,m.z),fov:tall?37:42};}
 private *endShow():Script{
  this.closing=true;void this.audio.playYard('venue.nye_crowd_cheer',{volume:.7});yield* this.wait(1.6);this.audio.setMusicCue('loading');
  // Watch them out from the pit, past the sound desk and between the vans.
  this.audience.leave();this.shot=AUDIENCE_SIDE;
  yield* this.all(this.wait(CROWD_OUT),this.tween(6,u=>{this.evening=1-u;}),this.bandWalk(false));this.audio.setAmbience('venue.loading_bay',{fade:1.5});this.publicOpen=false;this.hud();this.shot=()=>this.orbit(V(GATE.x,1,1.6),7.5);yield* this.swing(true);this.shot=null;this.busy=false;this.act({type:'close'});
 }
 /** The band walk on from behind the back wall, and off the same way. */
 private *bandWalk(on:boolean):Script{
  const deck=(x:number)=>x>-1.42?.78:clamp(.195*Math.ceil((x+2.46)/.26),0,.78);
  yield* this.all(...this.band.actors.map((a,i)=>this.bandOne(a,i,on,deck)));this.playing=on;
 }
 private *bandOne(a:Actor,i:number,on:boolean,deck:(x:number)=>number):Script{
  const spot=BAND_SPOTS[1-i],way=[...WINGS,[-1.2,-5.2],[spot[0]-.3,-5.0],spot] as readonly (readonly [number,number])[],path=on?way:[...way].reverse(),r=a.root;this.playing=false;
  // Whoever stands nearer the wing goes off first, so nobody passes on the steps.
  r.visible=!on;yield* this.wait((on?i:1-i)*1.3);r.position.set(path[0][0],deck(path[0][0]),path[0][1]);r.visible=true;
  for(const [x,z] of path.slice(1))while(true){const dt=yield,dx=x-r.position.x,dz=z-r.position.z,l=Math.hypot(dx,dz),d=dt*1.45;if(l<=d){r.position.set(x,deck(x),z);break;}
   r.position.x+=dx/l*d;r.position.z+=dz/l*d;r.position.y+=clamp(deck(r.position.x)-r.position.y,-dt*1.5,dt*1.5);r.rotation.y=spin(r.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*8));this.walk(a);}
  if(!on){r.visible=false;return;}yield* this.tween(.5,u=>{r.rotation.y=spin(r.rotation.y,0,u);a.pose(0,false,0,0);});
 }
 // ---- Buttons --------------------------------------------------------------
 private press(k:string,v:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='view'){if(this.driving){const o:ForkView[]=['chase','cab','forks','top'];this.viewMode=o[(o.indexOf(this.viewMode)+1)%4];this.cut=true;}this.controls.resetLook();this.hud();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(k==='creep'){this.controls.creep=!this.controls.creep;this.hud();return;}
  if(k==='horn'){this.fork.horn();return;}
  const was=this.assistOn,asked=this.turn.press(k);
  if(asked!==null){
   if(!was&&this.assistOn&&this.driving&&this.part()==='fetch'&&!assistReaches(this.leg!,this.stillage)){this.turn.off();this.say('The crew cannot reach the dolly where it stands. Pick it up by hand.',5);}
   else if(asked){this.assist=null;this.controls.clear();if(this.assistOn&&this.driving)this.motion.release();}this.hud();return;
  }
  if(k==='reset'){this.turn.off();clearPlace(this.job.id);this.scripts=[];this.busy=false;this.state=newLogisticsState(this.job);writeLogistics(this.job,this.state);this.motion=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);this.time=0;this.reactions.reset();this.voice.reset();this.enter();return;}
  if(this.busy)return;this.busy=true;this.audio.play('click');const slot=this.job.slots.find(s=>s.id===v);
  if(k==='pair')this.run(this.busyRun(this.pairUp()));
  if(k==='fit'&&slot)this.run(this.busyRun(this.fit(slot)));
  if(k==='bolt'&&this.state.active){const s=this.job.slots.find(q=>q.id===this.state.active)!;this.run(this.busyRun(this.bolt(s)));}
  if(k==='inspect')this.run(this.busyRun(this.handover()));
  if(k==='close')this.run(this.busyRun(this.endShow()));
  if(k==='strike'){const id=this.state.active??this.state.installed.at(-1),s=this.job.slots.find(q=>q.id===id);if(s)this.run(this.busyRun(this.strike(s)));}
  if(!this.scripts.length)this.busy=false;
 }
 private *pairUp():Script{this.shot=this.tinShot;yield* this.moveTin(false);this.shot=null;this.busy=false;this.act({type:'pair',members:2});}
 private *fit(slot:LogisticsSlot):Script{yield* this.carry(slot,false);this.act({type:'select',kind:slot.kind});this.act({type:'fit',slot:slot.id});this.syncStock();}
 private *bolt(slot:LogisticsSlot):Script{yield* this.ratchet(slot,true);const last=this.state.installed.length===this.job.slots.length-1;this.busy=false;this.act({type:'bolt'});
  // The forklift is the player's at once; the pair clear off to their waiting place meanwhile.
  if(last)yield* this.crewTo([this.rest(0),this.rest(1)],[0,0]);}
 private *handover():Script{this.shot=()=>this.orbit(V(GATE.x+1,1,.5),8);yield* this.swing(false);this.shot=null;this.busy=false;this.act({type:'inspect',matches:true});}
 private *strike(slot:LogisticsSlot):Script{
  if(!this.state.active){yield* this.ratchet(slot,false);this.act({type:'unbolt',slot:slot.id});}
  yield* this.carry(slot,true);const last=this.state.placed.length===1;
  if(last){this.tinMoving=true;this.shot=this.tinShot;yield* this.moveTin(true);this.tinMoving=false;yield* this.crewTo([this.rest(0),this.rest(1)],[-Math.PI/2,-Math.PI/2]);this.shot=null;}
  this.busy=false;this.act({type:'return'});this.syncStock();
 }
 // ---- Input ----------------------------------------------------------------
 /** Touching any control hands the machine straight back to the player. */
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.say('You have the forklift.');this.hud();}}
 /** What the crew are on: part of a drive, a section carried, a section bolted. One of them is one "next move". */
 private get move(){const s=this.state;return [s.phase,this.driving?this.part():'',s.active,s.placed.length,s.installed.length].join();}
 /** While the crew have the job they start the next piece of it themselves. */
 private crewWork(){
  // A picture being shown holds them, but the show's own picture stays up until somebody ends it.
  const s=this.state,show=s.phase==='show';if(!this.turn.on||this.busy||this.shot&&!show)return;if(this.turn.over(this.move)){this.assist=null;this.hud();return;}if(this.driving||show&&!this.called)return;
  if(s.phase==='complete'){this.turn.off();this.hud();return;}
  if(s.phase==='build')s.active?this.press('bolt',''):this.press('fit',this.job.slots.find(t=>!s.placed.includes(t.id))?.id??'');
  else if(s.phase==='pair'||s.phase==='inspect'||s.phase==='strike')this.press(s.phase,'');else if(show)this.press('close','');
 }
 // ---- Driving --------------------------------------------------------------
 private obstacles():Solid[]{
  const out:Solid[]=[...SITE_SOLIDS,...gateSolid(this.gateOpen>.5)];if(this.truckHere){out.push(...truckSolids(this.rigid.z));if(!this.truckReady&&(this.leg==='unload'||this.leg==='load'))out.push(tailZone(this.rigid.z));}
  for(const s of this.job.slots)if(this.state.placed.includes(s.id))out.push({id:'barrier',x:s.x,z:s.z+.15,hx:.5,hz:.6,y0:0,y1:1.1});
  for(const a of [...this.crew.actors,...this.driver.actors])if(a.root.visible)out.push({id:'person',x:a.root.position.x,z:a.root.position.z,hx:.45,hz:.45,y0:a.root.position.y,y1:a.root.position.y+1.8});return out;
 }
 private part():'fetch'|'deliver'|'park'{return this.motion.carrying?'deliver':delivered(this.leg!,this.stillage,false)?'park':'fetch';}
 private drive(dt:number){
  const leg=this.leg!,needsTruck=leg==='unload'||leg==='load',part=this.part();
  // Plant is held at the bay until the lorry has stopped and its driver is clear.
  const held=needsTruck&&(!!this.shot||this.truckHere&&!this.truckReady&&!this.released&&Math.abs(this.rigid.z-TRUCK.z)>.05);
  if(this.assistOn){const key=leg+part;if(!this.assist||this.assistPart!==key){this.assist=new ForkliftAssist(assistPlan(leg,part,this.stillage,axle(this.motion.pose)));this.assistPart=key;}
   // Assist waits for the load to be released by the driver before it goes in.
   const near=(leg==='unload'&&part==='fetch'||leg==='load'&&part==='deliver')&&!this.truckReady&&this.assist.step?.kind!=='drive';this.input=held||near?{throttle:0,steer:0,lift:0}:this.assist.input(this.motion,this.stillage,dt);if(this.assist.done&&part!=='park')this.assist=null;}
  else this.input=held?{throttle:0,steer:0,lift:0}:this.controls.read();
  if(held&&(this.controls.read().throttle||this.controls.read().lift))this.say('Hold in the bay. The lorry is still moving.');
  const usable=!(leg==='unload'&&!this.truckReady&&!this.motion.carrying&&this.stillage.z<TAIL_EDGE&&this.stillage.y>1),box=usable?this.stillage:null;
  const wasSpeed=Math.abs(this.motion.pose.speed),wasAssisted=this.assistOn;this.motion.bump=null;
  const r=this.motion.step(this.input,dt,this.obstacles(),needsTruck&&this.truckHere&&this.truckReady?[truckSupport(this.rigid.z)]:[],box);if(r.stillage)this.stillage=r.stillage;
  if(r.issue)this.say(setDownWords(r.issue,this.stillage));
  /* Somebody walked into the way: stop, and carry on when they are clear. Anything else is for the player to sort out. */if(r.event==='bump'&&this.assistOn){this.assist=null;if(this.motion.bump!=='person'){this.turn.off();this.hud();}}
  if(r.event==='pickup'){this.noteTime=0;void this.audio.playYard('machine.forks_in',{volume:.95});if(!this.heardPickup){this.heardPickup=true;this.voice.enter('pickup-'+leg,'forklift.pickup');}this.hud();}
  if(r.event==='drop'){void this.audio.playYard('machine.forks_out',{volume:.8});void this.audio.playYard(this.stillage.y>1?'kit.steeldeck_2':'kit.pallet_1',{volume:.9});if(!delivered(leg,this.stillage,false))this.say(LEG_DROP[leg]==='truck'?'Set it down on the tail lift, in line with the deck.':Math.hypot(this.stillage.x-(leg==='collect'?STORE:LAYDOWN).x,this.stillage.z-(leg==='collect'?STORE:LAYDOWN).z)<.75?'Right bay, wrong way round. Pick it up and drive in from the service road side.':'Bring it fully into the marked bay.',6);else {this.say('Down and delivered. Back the forks out.',4);this.reactions.recovered(this.time,events=>this.voice.react(events));}this.hud();}
  // Said on contact, and again for as long as the player keeps pushing.
  const pushing=!!this.motion.bump&&Math.abs(this.input.throttle)>.2&&wasSpeed<=.25&&this.noteTime<=0;
  if(pushing||r.event==='bump'&&wasSpeed>.25){const id:string=(this.motion.bump as string|null)??'';if(id==='person'){if(!pushing)this.fork.horn();this.say('Crew in the way. Stop and wait.');}else this.say(id.startsWith('stillage')?missedChannels(this.motion.entry(this.stillage)):id==='tail-lift'?tailWords(this.leg!,this.part(),this.motion,this.stillage):id==='tail-busy'?'Stand off. The driver is still working on the tail lift.':id.startsWith('edge-')?'That is the site limit. '+(this.input.throttle<0?'Drive forward.':'Reverse back into the yard.'):'Mind that. Back off and go round.');if(!pushing){void this.audio.playYard('machine.tyre_squeak',{volume:.5});const kind=pitImpactKind(id);if(kind&&!wasAssisted)this.reactions.impact(kind,this.time,events=>this.voice.react(events));}}
  const p=this.motion.pose;
  // Lorry leaves as soon as its load is off and the machine is clear of the tail.
  if(leg==='unload'&&!this.released&&this.truckReady&&(this.motion.carrying||this.stillage.y<.5)&&clearOfTail(p)){this.released=true;this.run(this.leave());this.hud();}
  if(leg==='load'&&!this.released&&part==='park'&&clearOfTail(p)&&roadGap(this.rigid.z,p,null)>LORRY.clear){this.released=true;this.driving=false;this.fork.stop();this.run(this.busyRun(this.depart()));return;}
  if(leg!=='load'&&part==='park'&&parked(p)&&(leg!=='unload'||!this.truckHere)){this.audio.play('complete');this.act(leg==='unload'?{type:'delivery',truck:'Rigid'}:leg==='collect'?{type:'collect'}:{type:'return-rack'});}
 }
 private *depart():Script{
  this.shot=()=>({eye:V(-6.8,2.8,3.6),target:V(TRUCK.x+.5,1.8,Math.max(-14,this.rigid.z+5.5)),fov:54});const at={...this.stillage};
  yield* this.roll(at,{...IN_BODY},false);yield* this.leave();this.audio.play('complete');markCrew('Barriers');this.shot=null;this.busy=false;this.act({type:'dispatch'});
 }
 private guide():[string,T.Vector3|null]{
  const s=this.state,p=s.phase;if(this.leg&&this.driving){
   const m=this.motion,part=this.part(),e=m.entry(this.stillage),deck=this.stillage.y>1,from=V(this.stillage.x,this.stillage.y+2.05,this.stillage.z),there=LEG_DROP[this.leg];
   if((this.leg==='unload'||this.leg==='load')&&this.truckHere&&!this.truckReady&&!this.released&&this.leg==='unload'&&part==='fetch')return [Math.abs(this.rigid.z-TRUCK.z)>.05?'The rigid is arriving with your barriers. Hold in the bay.':'Drive round to the tail of the rigid. The driver is rolling the dolly out.',V(TRUCK.x,2.6,TAIL_EDGE+1)];
   if(part==='fetch'){
    if(this.leg==='load'&&(!this.truckHere||Math.abs(this.rigid.z-TRUCK.z)>.05))return ['The rigid is coming back for your barriers. Hold in the bay until it stops.',V(TRUCK.x,2.6,TAIL_EDGE+1)];
    if(e.engaged)return ['Forks are home. Raise to take the weight.',from];
    if(deck&&e.inserted>0&&e.level<-CHANNEL&&Math.abs(e.across)<1.5)return ['Forks are under the tail lift. Reverse clear, then raise them.',from];
    if(e.inserted>-2.2&&Math.abs(e.across)<1.2&&Math.abs(e.yaw)<.5)return [!e.square?(Math.abs(e.offset)<.1?'Nearly square. Turn ':'Off to one side. Back off and come ')+((Math.abs(e.offset)<.1?e.yaw:e.offset)<0?'right':'left')+' a touch.':Math.abs(e.level)>.03?(e.level<0?'Raise':'Lower')+' the forks to '+(deck?'the tail lift.':'the fork channels.'):e.aside?'Side-shift the forks '+(e.aside>0?'left':'right')+' to meet the channels.':'Lined up. Creep into the fork channels.',from];
    return [deck?'Go to the tail of the rigid and face its deck.':this.leg==='bring'?'Pick the empty dolly up from the store.':'Drive to the dolly at CREW DROP and line up with its fork channels.',from];
   }
   if(part==='deliver'){
    if(there==='truck'){if(!this.truckReady)return ['Hold the load. The driver is opening up.',V(TRUCK.x,2.7,TAIL_EDGE)];const over=this.stillage.z<TAIL_EDGE+.8;return [this.stillage.z>TAIL_EDGE+9.5||Math.abs(this.stillage.x-TRUCK.x)>3?'Take the dolly round to the tail of the rigid, low and steady.':!aboveLift(this.stillage)?'Raise the load above the tail lift.':over?!inLine(this.stillage)?LINE_UP:this.stillage.z<=ON_LIFT.z+.1?'On the lift. Lower it.':'Ease it fully on, then lower.':'Face the tail and bring it over the lift.',V(TRUCK.x,2.7,ON_LIFT.z)];}
    const b=there==='laydown'?LAYDOWN:STORE,close=Math.hypot(this.stillage.x-b.x,this.stillage.z-b.z)<b.reach;return [close?'In the bay. Lower it to the floor.':m.pose.fork>.7&&this.leg==='unload'?'Reverse clear of the lorry, then lower to travel height.':'Take the dolly to '+(there==='laydown'?'CREW DROP, coming in from the lorry side.':'DOLLY STORE behind the stage.'),V(b.x,2,b.z)];
   }
   if(this.leg==='load')return ['Loaded. Back away so the driver can shut up.',null];
   return [parked(m.pose)?(this.truckHere?'Parked. Waiting for the lorry to leave.':'Parked.'):Math.hypot(m.pose.x-PARK.x,m.pose.z-PARK.z)<PARK.reach?m.pose.tilt?'Level the forks, lower them and stop.':'Lower the forks and stop.':'Back out and park in the FORKLIFT BAY behind the stage.',V(PARK.x+.7,1.9,PARK.z)];
  }
  if(this.busy&&p!=='show'){const doing=this.job.slots.length;return [p==='pair'?'Crew coming over. Hardware tin goes to the pit first.':p==='build'?(s.active?'Bolting '+s.active+' to the run.':'Two-person lift. Section '+(doing-this.count()+1)+' of '+doing+' on its way.'):p==='inspect'?'Closing the gate. Public and plant are now separate.':p==='strike'?this.tinMoving?'Hardware tin going back aboard, on top of the stack.':'Folding the section and carrying it back to the stack.':'The driver is shutting up. Your load is going home.',null];}
  const text:Partial<Record<LogisticsState['phase'],string>>={pair:'Lorry gone, forklift parked. Call both crew to the dolly.',build:s.active?'Section '+s.active+' is standing. Bolt it from the hardware tin.':'Next bay on the drawing is marked. The pair carry the section over and unfold it.',inspect:'All four sections bolted, plant put away. Check the drawing and close the gate.',show:this.busy?(this.closing?(this.publicOpen?'Show down. Audience leaving.':'Audience gone. The crew are opening the gate for plant.'):'Doors open. Audience coming in.'):'Show time. Your pit line is holding the front row.',strike:s.active?'Section '+s.active+' is loose. Carry it back.':'Audience gone. Strike in reverse, last section first.',dispatch:'Loaded. The driver is shutting up.',complete:'All four barriers, the dolly and the hardware tin are on the lorry and away.'};
  return [text[p]??'',null];
 }
 // ---- Screen ---------------------------------------------------------------
 /** Where the work is on the screen from the cab: fork tips, half way along each
  * tine, the dolly's two fork channels and its stock. Nothing may cover them. */
 private taskPoints(){
  const p=this.motion.pose,s=this.stillage,w=this.view.clientWidth,h=this.view.clientHeight,out:string[]=[],put=(n:string,x:number,y:number,z:number)=>{const q=V(x,y,z).project(this.camera);if(q.z<1&&Math.abs(q.x)<1&&Math.abs(q.y)<1)out.push(n+':'+((q.x+1)/2*w).toFixed(0)+':'+((1-q.y)/2*h).toFixed(0));};
  const f=(x:number,z:number,y:number,n:string)=>{const c=Math.cos(p.heading),k=Math.sin(p.heading);put(n,p.x+x*c+z*k,y,p.z-x*k+z*c);};
  if(!this.motion.carrying)for(const i of [-1,1]){f(i*.38+p.shift,2.6,p.fork,'tip');f(i*.38+p.shift,2.25,p.fork,'tine');}
  const c=Math.cos(s.yaw),k=Math.sin(s.yaw),near=(p.x-s.x)*k+(p.z-s.z)*c>0?1:-1;for(const i of [-1,1]){const x=i*.38,z=near*STILLAGE.hz;put('channel',s.x+x*c+z*k,s.y+.1,s.z-x*k+z*c);}
  for(const y of [.35,.75])put('stock',s.x,s.y+y,s.z);if(this.motion.carrying)f(0,6,0,'way');return out.join(' ');
 }
 /** Counts what is really standing on the dolly at this moment. */
 private stockLine(){const s=this.state,n=this.job.slots.length;this.root.querySelector('.pt-stock')!.textContent='Barriers fitted '+s.installed.length+'/'+n+' · folded on dolly '+this.stock.filter(g=>g.visible).length+'/'+n+' · bolts in tin '+(s.phase==='delivery'?n:s.bolts)+'/'+n;}
 private hud(){
  const s=this.state,q=(k:string)=>this.root.querySelector<HTMLElement>(k)!,B=(k:string,t:string,v='',main=false)=>'<button type="button" data-pt="'+k+'" data-value="'+v+'"'+(main?' class="main"':'')+(this.busy?' disabled':'')+'>'+t+'</button>';
  this.root.dataset.phase=s.phase;this.root.dataset.busy=String(this.busy);this.root.dataset.driving=String(this.driving);this.root.dataset.installed=String(s.installed.length);this.root.dataset.placed=String(s.placed.length);
  q('.pt-sound').hidden=!this.soundOpen;this.root.dataset.sound=this.soundOpen?'open':'';placeSoundPanel(this.root);q('[data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));q('.pt-drive').hidden=!this.driving;setHtml(q('[data-pt=view]'),this.driving?'<span>VIEW · </span>'+{chase:'CHASE',cab:'CAB',forks:'FORKS',top:'TOP'}[this.viewMode]:'<span>RESET </span>VIEW');
  q('[data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.root.dataset.assist=String(this.assistOn);this.root.dataset.crew=String(s.phase!=='complete');this.turn.draw(this.root,this.busy);
  this.stockLine();
  let html='';if(!this.driving){
   if(s.phase==='pair')html=B('pair','Call both crew','',true);
   if(s.phase==='build')html=s.active?B('bolt','Bolt '+s.active,'',true):this.job.slots.filter(t=>!s.placed.includes(t.id)).slice(0,1).map(t=>B('fit','Carry section to '+t.id,t.id,true)).join('');
   if(s.phase==='inspect')html=B('inspect','Drawing matches · close gate','',true);if(s.phase==='show')html=B('close','End the show','',true)+photoButton('Pit Barriers');/* all built, crowd in: by the finish it has gone home */
   if(s.phase==='strike')html=B('strike',s.active?'Carry '+s.active+' back':'Unbolt and carry '+s.installed.at(-1),'',true);
   if(s.phase==='complete')html=B('reset','Play again')+B('exit','Back to shifts','',true);
  }
  const el=q('.pt-actions');setHtml(el,html);el.hidden=!html||this.busy;if(this.byKey&&!el.hidden&&document.activeElement===document.body)el.querySelector('button')?.focus({preventScroll:true});
 }
 private orbit(center:T.Vector3,dist:number,side=.42,above=.42){const a=this.camera.aspect,d=dist*this.look.zoom*(a<1?1.28:1),yaw=side+this.look.yaw,pitch=clamp(above+this.look.pitch,.12,1.3);return {eye:center.clone().add(V(Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d)),target:center,fov:46};}
 /** How far the operator leans out to see past the load. It follows the tines
  * into the channels, so the view only moves because the machine does. */
 private lean(){if(this.motion.carrying)return 1;const e=this.motion.entry(this.stillage);return Math.abs(e.across)<.4&&Math.abs(e.yaw)<.2&&Math.abs(e.level)<.2?clamp((e.inserted-.05)/.95,0,1):0;}
 private raise=0;private gauge='';private wanted={eye:V(0,0,0),target:V(0,0,0)};
 private frame(dt:number){
  let v:{eye:T.Vector3;target:T.Vector3;fov:number};const rigid=this.driving&&!this.shot&&this.viewMode!=='chase';
  if(this.shot)v=this.shot();else if(this.driving){this.carryView+=clamp(this.lean()-this.carryView,-1.8*dt,1.8*dt);v=this.fork.view(this.viewMode,this.motion.pose,this.look,smooth(this.carryView),this.camera.aspect<.75?1.24:1);}
  else if(this.state.phase==='complete')v=this.orbit(V(-3,1,-1),14);else if(this.state.phase==='pair')v=this.orbit(V(-3.8,.9,3.2),8.5);else v=this.camera.aspect<1?this.orbit(V(.6,1.6,-1.6),11.2):this.orbit(V(-.2,.75,-.55),8.9);
  // Keep following cameras inside the yard: slide in along the sight line, and
  // up a little, rather than letting a building stand between lens and truck.
  const follow=this.driving&&!rigid&&!this.shot;insideYard(v.eye,v.target,TALL,follow?corners(this.motion.pose):[]);
  // The wanted view itself leaping is a new shot: cut to it. Easing would sweep
  // the camera across the floor and through the stage.
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(v.eye),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(v.eye);this.wanted.target.copy(v.target);
  const k=this.cut||rigid?1:1-Math.exp(-dt*(this.driving?6:3.2));this.cut=false;this.eye.lerp(v.eye,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);
  const fov=v.fov*(this.camera.aspect<.75?1.22:1);if(Math.abs(this.camera.fov-fov)>.05){this.camera.fov=lerp(this.camera.fov,fov,k);this.camera.updateProjectionMatrix();}
  // Upright, the levers fill the bottom of the screen: the picture sits a little higher.
  const lift=this.driving&&!this.shot&&this.camera.aspect<.75?.055:0;if(this.raise!==lift){this.raise=Math.abs(this.raise-lift)<.002||k===1?lift:lerp(this.raise,lift,k);const w=this.view.clientWidth,h=this.view.clientHeight;if(this.raise)this.camera.setViewOffset(w,h,0,this.raise*h,w,h);else this.camera.clearViewOffset();}
  this.sun.target.position.set(this.target.x,0,this.target.z);this.sun.position.set(this.target.x-9,20,this.target.z+11);
 }
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;if(this.raise){this.raise=0;this.camera.clearViewOffset();}this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 private step(dt:number){
  this.dt=dt;this.time+=dt;const live=this.scripts;this.scripts=[];const keep=live.filter(g=>!g.next(dt).done);this.scripts=[...keep,...this.scripts];
  this.crewWork();if(this.driving){this.drive(dt);if((this.kept-=dt)<=0){this.kept=1;this.keep();}}else this.input={throttle:0,steer:0,lift:0};
  this.noteTime=Math.max(0,this.noteTime-dt);
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;
  // Real time on slow frames too: physics takes several small steps, never slow motion.
  const total=clamp(raw,0,this.driving&&!this.assistOn&&!this.busy?PICTURE.machine:.3),job=this.turn.run(total,d=>{this.step(d);return !this.dead;},()=>this.busy);if(this.dead)return;
  const p=this.motion.pose,s=this.stillage;this.fork.sync(p,total,undefined,this.driving&&!this.shot?this.input:{throttle:0,steer:0,lift:0});this.fork.sound(total,p,this.input);
  this.stillageArt.position.set(s.x,s.y,s.z);this.stillageArt.rotation.set(-(s.pitch??0),s.yaw,0,'YXZ');this.stillageArt.visible=this.state.phase!=='complete';this.rigid.root.visible=this.truckHere;if(!this.truckHere)this.driver.actors[0].root.visible=false;
  this.gates.forEach((g,i)=>{g.rotation.y=(i?1:-1)*this.gateOpen*Math.PI/2;});
  const show=this.publicOpen,e=this.evening;this.sun.intensity=lerp(2.5,.5,e);this.hemi.intensity=lerp(2,.75,e);this.beams.forEach((b,i)=>{b.visible=e>.05;b.rotation.set(.32+.18*Math.sin(this.time*.9+i),0,.3*Math.sin(this.time*.7+i*1.4));(b.material as T.Material).opacity=.5*e;});this.spots.forEach(l=>l.intensity=60*e);
  if(!show){this.audience.clear();if(this.call){this.call.dispose();this.call=null;this.caller.actors[0].root.removeFromParent();this.root.dataset.ending='';}}else this.audience.update(total,this.time);this.jam=clamp(this.jam+(this.playing?1:-1)*total*1.6,0,1);
  if(!show)for(const a of this.band.actors)a.root.visible=false;else if(this.playing)this.band.actors.forEach((a,i)=>{const n=1-i,j=this.jam;a.root.rotation.y=j*((n?-.2:.2)+.12*Math.sin(this.time*1.3+n));a.pose(this.time*4+n,false,j*(.12+.12*Math.sin(this.time*5+n)),.75*j,1.12+.08*Math.sin(this.time*5));});
  this.call?.update(total);if(this.call?.stage==='thumbs up')this.cast.feel('maya','well-done');this.cast.update(total,this.camera,this.renderer.domElement.height,show?total:job);this.skipper.shown=!!this.call&&!this.called;if(this.call)this.root.dataset.ending=this.call.stage;
  const [text,at]=this.guide();this.marker.visible=!!at&&this.viewMode!=='cab';if(at)this.marker.position.copy(at).add(V(0,.45+.09*Math.sin(this.time*3.4),0));
  const line=this.noteTime>0?this.note:text;if(line!==this.prompt){this.prompt=line;this.root.querySelector('.pt-step')!.textContent=line;}if(this.soundOpen)placeSoundPanel(this.root);
  this.publish-=total;if(this.publish<=0){this.publish=.04;const d=this.root.dataset;d.clock=this.time.toFixed(3);d.fork=[p.x,p.z,p.heading,p.fork,p.speed].map(n=>n.toFixed(3)).join(',');d.stillage=[s.x,s.z,s.y,s.yaw].map(n=>n.toFixed(3)).join(',');d.carrying=String(this.motion.carrying);d.mast=[p.tilt,p.shift].map(n=>n.toFixed(4)).join(',');d.operator=JSON.stringify(this.fork.operatorState());d.truck=this.truckReady?'ready':this.truckHere?(Math.abs(this.rigid.z-TRUCK.z)<.05?'parked':'moving'):'away';d.part=this.leg&&this.driving?this.part():'';d.public=String(show);d.task=this.driving&&!this.shot&&(this.viewMode==='cab'||this.viewMode==='forks')?this.taskPoints():'';
   if(this.driving){
    const html=driveGauge(p,this.motion.trimmed,this.assistOn,this.controls.creep);if(html!==this.gauge){this.gauge=html;this.root.querySelector('.pt-gauge')!.innerHTML=html;}
   }}
  this.hearTruck();this.frame(total);this.quality.frame();this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 destroy(){
  this.dead=true;this.call?.dispose();this.cast.dispose();this.caller.dispose();this.voice.destroy();this.abort.abort();this.observer.disconnect();this.truckSound(false);this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.fork.dispose();this.rigid.dispose();this.crew.dispose();this.fold.dispose();this.load.dispose();for(const o of this.trees.owned)o.dispose();for(const g of [this.venueSet,...this.extras])disposePlantTree(g);this.driver.dispose();this.band.dispose();this.audience.dispose();for(const g of [...this.merged,...this.tinOwn])g.dispose();for(const o of this.owned)disposePlantTree(o);
  // Shared kit templates stay in their cache; only this scene's own meshes go.
  this.quality.end();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
