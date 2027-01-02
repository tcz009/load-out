import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {kitModel,loadKitModels} from '../truss/kit-models';
import type {KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {markCrew} from '../venues/creative-career';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {woodland} from '../render/event-scenery';
import {JobQuality} from '../render/job-quality';
import {JobLook,lookReady} from '../render/day-look/job-look';
import type {Moving} from '../render/day-look/day-look';
import {DriveControls,NEW_SHOT,driveGauge,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {PICTURE} from '../plant/picture-time';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {ForkliftAssist,ForkliftMotion,STILLAGE,at,axle,line,missedChannels,route,stillageSolids,type ForkInput,type Pt,type Solid,type StillagePose} from '../plant/forklift-motion';
import {PLANT_NATIVE_ASSETS,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewSkin,loadCrewSkin} from '../render/crew-skin';
/** Who the player is in this job: on foot, on the lift and in both forklifts. */const MY_DRIVER='terry';
import {smooth} from '../barrier/mojo-motion';
import {stackY} from '../barrier/pit-team-plan';
import {trainingKitArt} from '../barrier/training-kit-art';
import {dressSurface} from '../barrier/working-site-visuals';
import {buildBarrierVenue,logisticsBarrierVenue} from '../barrier/barrier-venues';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import {CAGE,MACHINES,RAMP_SWEEP,SPOTS} from './plant-drop-data';
import {STEPS,strapsOf,type StepId} from './plant-drop-steps';
import {restMachine,solidsFor,surfacesFor,type PlantSolid} from './plant-drop-surface';
import {blockedLine,lorryTerrain} from './plant-drop-terrain';
import {rollingWheels} from './rolling-wheels';
import {LowLoader,TieStrap,siteArt} from './low-loader';
import {CrewVerbs,V,all,clamp,lerp,spin,tween,wait,type Actor,type Script} from './crew-verbs';
import {BAY,CAGE_AT,DIESEL,EDGE,GAS,LOAD_FOR,MACHINE_NAME,SCISSOR,SITE,STAGE,DELIVERY,deckGap,deckPlace,fullSlot,freeSlot,machine,newPair,nextSwap,onStage,parkedInBay,parkedOnDeck,planDeliver,planFetch,planHome,planOff,planOn,readPair,stock,strapsLeft,swapStep,task,trailerStep,whyDrive,writePair,type Load,type MachineKey,type PairState,type SwapId} from './forklift-pair';
import {setHtml} from '../ui/steady-text';

const KIT=['pit-folded','pit-dolly-empty','site-wheelie-bin','site-fire-point','heras-stillage'];
export const preloadPlantDrop=()=>loadKitModels(KIT);
const kit=(id:string)=>{const m=kitModel(id as KitModelId);if(!m)throw new Error('Approved kit art unavailable: '+id);const root=new T.Group();root.add(m.clone(true));root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});return root;};
const FORKS=[GAS,DIESEL] as const;type ForkKey=typeof FORKS[number];
const REST=[[-5,-15.5],[-5.9,-15.5]] as const,OWN=[-6.8,-15.5] as const,FAR=-64,GUIDE=SPOTS.guide.stand;
/** Off the ramps, round behind the lorry and into the lift bay. */
const TURN:Pt[]=route([{x:0,z:-24.3},{x:0,z:-21.2},{x:3.6,z:-21.2},{x:3.6,z:BAY[SCISSOR].z},{x:BAY[SCISSOR].x,z:BAY[SCISSOR].z}],1.5);
type Truck={art:ManualForklift;motion:ForkliftMotion};
/** Plant Drop, job one. The player drives both forklifts; the crew work the
 * lorry, the straps and the gas. Every step goes through the shared rules. */
export class PlantDropShift{
 readonly root:HTMLElement;
 private state:PairState;private scene=new T.Scene();private camera=new T.PerspectiveCamera(48,1,.08,150);private renderer:T.WebGLRenderer;private quality:JobQuality;private view:HTMLElement;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private dead=false;
 private site3d:JobLook;private shaded:Moving[]=[];private trees:ReturnType<typeof woodland>;private venues:T.Group[]=[];private owned:T.Object3D[]=[];
 private trucks:Record<ForkKey,Truck>;private lift={x:0,z:deckPlace(SCISSOR).z,heading:0};private lorryZ:number=FAR;private straps=new Map<string,TieStrap>();private bottles=new Map<string,T.Group>();private loads=new Map<string,T.Group>();private cradle:T.Object3D;private hose:T.Object3D;private door:T.Object3D;private latch:T.Object3D;private cageOpen=0;private swing=0;
 private crew=makeMojoCrew('steward',2);/** The same person on foot as in the seat. */private onFoot:CrewSkin|null=null;private own=makeMojoCrew('crew',1);private verbs:CrewVerbs;private held=new Map<T.Object3D,{a:Actor;ahead:number;y:number;turn:number;side:number}>();private marker=new T.Group();
 private scripts:Script[]=[];private busy=false;private doing='';private at:ForkKey|null=null;private assist:ForkliftAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}/** a plan that ran out short of the mark is made again after this long */private short=0;private assistKey='';private input:ForkInput={throttle:0,steer:0,lift:0};
 private viewMode:ForkView='chase';private carryView=0;private eye=V(-8,6,-26);private target=V(0,1,-10);private cut=true;private raise=0;private shot:(()=>{eye:T.Vector3;target:T.Vector3;fov:number})|null=null;
 private note='';private noteTime=0;private time=0;private dt=0;private publish=0;private prompt='';private gauge='';private kept=0;private soundOpen=false;private byKey=false;private engine:ReturnType<AudioEngine['startYardLoop']>|null=null;private pull:ReturnType<AudioEngine['startYardLoop']>|null=null;private rolling=false;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private lorry:LowLoader,forks:[ManualForklift,ManualForklift],private scissor:T.Object3D,art:{gas:T.Group;cage:T.Group;bottle:T.Group;strap:T.Group}){
  this.state=readPair();const venue=logisticsBarrierVenue('arena-dolly');
  this.root=document.createElement('section');this.root.className='bc-shift pit-team plant-drop';this.root.dataset.job='forklift-pair';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>SITE SERVICES · PLANT DROP</small><h2>Forklift Pair</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Venue'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="pt-actions"></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.voice=new ChapterVoice(audio,q('.pt-voice'));
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.domElement.setAttribute('aria-label','3D plant yard with the low-loader');this.view.append(this.renderer.domElement);this.quality=new JobQuality('plant-drop',this.renderer,this.scene,1.5,()=>this.resize());
  this.site3d=new JobLook(this.scene,this.renderer,'outdoors','day',{from:[-9,20,-11],reach:16});
  for(const [id,x,z,yaw] of [['service',-20,-8,Math.PI/2],['highstreet',21,-12,-Math.PI/2],['service',-20,-34,Math.PI/2],['community',21,-40,-Math.PI/2]] as const){const g=buildBarrierVenue({...venue,id:'plant-'+id+z,profile:id,name:id==='community'?'Assembly Rooms':'Site Stores',accent:id==='highstreet'?'#7b4a3c':'#46718c'} as typeof venue,'logistics');g.position.set(x,0,z);g.rotation.y=yaw;this.scene.add(g);this.venues.push(g);}
  this.trees=woodland(62,130,37,[0,0,-77],true);this.trees.group.position.z=-12;this.scene.add(this.trees.group);this.site(venue.ground);
  // ---- machines
  this.trucks={[GAS]:{art:forks[0],motion:new ForkliftMotion(0,deckPlace(GAS).z,0)},[DIESEL]:{art:forks[1],motion:new ForkliftMotion(0,deckPlace(DIESEL).z,0)}};
  forks[0].note=1.2;
  for(const k of FORKS){const t=this.trucks[k];t.motion.terrain=lorryTerrain(()=>this.state.yard.lorry==='gone'?null:{lorry:{x:0,z:0,heading:0},state:lorry.state,others:this.onDeck(k)});this.scene.add(t.art.root);t.art.seat(false);}
  const part=(g:T.Object3D,n:string)=>{const o=g.getObjectByName(n);if(!o)throw new Error('Approved part unavailable: '+n);return o;};
  forks[0].fit(art.gas);art.gas.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.cradle=part(art.gas,'Cradle_Swing');this.hose=part(art.gas,'Hose_Supply');part(art.gas,'Cylinder').visible=false;
  this.scene.add(lorry.root,scissor);this.liftWheels=rollingWheels(scissor,MACHINES['site-scissor-lift']);this.liftWas={...this.lift};scissor.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
  // ---- counted stock: one object for every record
  for(const id of Object.keys(this.state.yard.straps)){const s=new TieStrap(art.strap);this.straps.set(id,s);}
  art.cage.position.set(CAGE_AT.x,0,CAGE_AT.z);art.cage.rotation.y=CAGE_AT.yaw;art.cage.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.scene.add(art.cage);this.cage=art.cage;this.door=part(art.cage,'Door');this.latch=part(art.cage,'Latch');
  for(const b of this.state.bottles){const g=art.bottle.clone(true);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.bottles.set(b.id,g);}
  for(const l of this.state.loads){const g=new T.Group(),d=kit('pit-dolly-empty');d.rotation.y=Math.PI/2;g.add(d);for(const x of [-.563,.563])addBox(d,[.05,.05,1.3],[x,1.4,0],'#22272b',{metal:.34,rough:.51});for(let i=0;i<4;i++){const f=kit('pit-folded');f.position.y=stackY(i);f.rotation.y=Math.PI;d.add(f);}this.loads.set(l.id,g);this.scene.add(g);}
  this.templates=[art.strap,art.bottle];
  // ---- people
  this.verbs=new CrewVerbs(()=>this.walls(),()=>this.say('The crew cannot get through, so they are waiting for a clear way.',5));
  for(const a of [...this.crew.actors,this.me])this.verbs.mates.add(a);
  this.crew.actors.forEach((a,i)=>{this.scene.add(a.root);this.verbs.place(a,REST[i][0],REST[i][1],Math.PI/2);});this.scene.add(this.me.root);this.verbs.place(this.me,OWN[0],OWN[1],Math.PI/2);
  const cone=new T.Mesh(new T.ConeGeometry(.24,.5,4),new T.MeshBasicMaterial({color:'#ffcf49'}));cone.rotation.x=Math.PI;this.marker.add(cone);this.scene.add(this.marker);this.owned.push(cone);
  host.append(this.root);
  new GlassControls(this.root,PIT_GLASS,this.abort.signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,this.abort.signal,{driving:()=>!!this.at,manual:()=>{if(this.assistOn){this.turn.off();this.assist=null;this.say('You have the forklift.');this.hud();}},press:(k,v,byKey)=>{this.byKey=byKey;this.press(k,v);},escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>this.keep()});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.6});void audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.mast_up','machine.air_brake','machine.tail_lift','machine.lift_stop','machine.forks_in','machine.forks_out','machine.artic_idle','machine.artic_pull','machine.electric_drive','kit.ratchet','kit.strap_pull','kit.steeldeck_2','kit.butterfly_latch','kit.chain_run','kit.pallet_1']);
  this.site3d.dress({still:[...SITE,...this.furniture].filter(s=>s.hx<6&&s.hz<6).map(s=>({x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0})),moving:14,kit:this.venues});
  this.resize();this.restore();
 }
 /** What stands on the ground just now, for the soft shade under it. */
 private standing(){const out=this.shaded;out.length=0;for(const m of this.state.yard.machines)if(m.place!=='deck'){const b=this.box(m.key as MachineKey);out.push({x:b.x,z:b.z,y:0,hx:b.hx*.8,hz:b.hz*.8,yaw:b.yaw??0,show:true});}for(const {pose:l} of this.state.loads)out.push({x:l.x,z:l.z,y:l.y,hx:STILLAGE.hx,hz:STILLAGE.hz,yaw:l.yaw,show:true});for(const a of [...this.crew.actors,this.me])out.push({x:a.root.position.x,z:a.root.position.z,y:a.root.position.y,hx:.24,hz:.2,yaw:a.root.rotation.y,show:a.root.visible});return out;}
 private cage:T.Group;private templates:T.Group[];
 private get me(){return this.own.actors[0];}
 private get look(){return this.controls.look;}
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,signal?:AbortSignal){
  await Promise.all([preloadPlantDrop(),lookReady()]);
  // Approved models only. A missing model stops the job; nothing is faked.
  const [lorry,a,b,scissor,gas,cage,bottle,strap,mine]=await Promise.all([LowLoader.create('#8d2f2a'),ManualForklift.create(audio,undefined,undefined,MY_DRIVER),ManualForklift.create(audio,undefined,undefined,MY_DRIVER),loadPlantArt(PLANT_NATIVE_ASSETS.scissor),siteArt('model.vehicle.f25-gas-kit'),siteArt('model.equipment.gas-cylinder-cage'),siteArt('model.equipment.forklift-gas-cylinder'),siteArt('model.equipment.plant-tie-strap'),loadCrewSkin(MY_DRIVER)]);
  if(signal?.aborted){lorry.dispose();a.dispose();b.dispose();return null;}
  const shift=new PlantDropShift(host,audio,exit,lorry,[a,b],scissor,{gas,cage,bottle,strap});if(mine)shift.onFoot=new CrewSkin(shift.me,mine,7);return shift;
 }
 // ---- Site -----------------------------------------------------------------
 private label(text:string,x:number,z:number,w:number,yaw=0,color='#ffe28a'){
  const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d')!;g.fillStyle=color;g.font='800 60px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50,500);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.rotation.set(-Math.PI/2,0,yaw);m.position.set(x,.03,z);this.scene.add(m);this.owned.push(m);
 }
 private bay(text:string,x:number,z:number,w:number,d:number,color:string){for(const [bx,bz,bw,bd] of [[0,-d/2,w,.09],[0,d/2,w,.09],[-w/2,0,.09,d],[w/2,0,.09,d]])addBox(this.scene,[bw,.012,bd],[x+bx,.014,z+bz],color);this.label(text,x-w/2-1.05,z,2,Math.PI/2);}
 private site(ground:string){
  const surface=(w:number,d:number,x:number,y:number,z:number,tint:string)=>{const m=addBox(this.scene,[w,.12,d],[x,y,z],ground);dressSurface(m,'track',w/5,d/5);(m.material as T.MeshStandardMaterial).color.set(tint);};
  surface(170,230,0,-.075,-12,'#8a9197');surface(4.2,226,0,-.066,-12,'#686f78');
  for(const x of [-2,2])for(let z=-110;z<70;z+=3)addBox(this.scene,[.09,.014,1.7],[x,.008,z],'#e9e4ce');
  for(const k of [GAS,DIESEL,SCISSOR] as const)this.bay(BAY[k].label,BAY[k].x+.75,BAY[k].z,4.6,k===SCISSOR?1.9:2.1,k===GAS?'#ff9d5c':'#8fe0a2');
  for(const id of ['A','B'] as const){const d=DELIVERY[id],s=STAGE[id];for(const [x,z,t,c] of [[d.x,d.z,'BARRIERS '+id,'#ffcf49'],[s.x,s.z,'STAGE '+id,'#9ec9e8']] as const){for(const [bx,bz,bw,bd] of [[0,-1.1,2.4,.08],[0,1.1,2.4,.08],[-1.2,0,.08,2.2],[1.2,0,.08,2.2]])addBox(this.scene,[bw,.012,bd],[x+bx,.014,z+bz],c);this.label(t,x,z+1.45,2.1);}}
  // Fence line: real panels in real feet, open where the lorry comes and goes.
  const foot=(x:number,z:number,turn:number)=>{const g=trainingKitArt('foot',.62);g.position.set(x,0,z);g.rotation.y=turn;this.scene.add(g);this.owned.push(g);},panel=(x:number,z:number,w:number,along:boolean)=>{const g=trainingKitArt('heras',w);g.position.set(x,0,z);g.rotation.y=along?Math.PI/2:0;this.scene.add(g);this.owned.push(g);};
  for(const x of [-EDGE.x-.25,EDGE.x+.25]){for(let i=0;i<15;i++)panel(x,EDGE.z0+1.75+i*3.5,3.5,true);for(let i=0;i<=15;i++)foot(x,EDGE.z0+i*3.5,Math.PI/2*0);}
  for(const side of [-1,1]){for(let i=0;i<3;i++)panel(side*(EDGE.x+.25-1.75-i*3.5),EDGE.z0-.25,3.5,false);for(let i=0;i<=3;i++)foot(side*(EDGE.x+.25-i*3.5),EDGE.z0-.25,Math.PI/2);}
  this.label('KEEP CLEAR',0,-20.4,2.6);for(let z=-19.4;z<-17.8;z+=.55)addBox(this.scene,[2.6,.01,.14],[0,.012,z],'#ffcf49');
  for(const [id,x,z] of [['site-wheelie-bin',-11.6,-20],['site-wheelie-bin',-11.6,-20.9],['site-fire-point',8.4,-26.9],['heras-stillage',-10.8,-7]] as const){const g=kit(id);g.position.set(x,0,z);this.scene.add(g);}
 }
 private furniture:Solid[]=[{id:'bins',x:-11.6,z:-20.45,hx:.45,hz:.9,y0:0,y1:1.2},{id:'fire-point',x:8.4,z:-26.9,hx:.5,hz:.4,y0:0,y1:1.6},{id:'fence-stock',x:-10.8,z:-7,hx:1.2,hz:1.9,y0:0,y1:1.6}];
 // ---- What is solid ----------------------------------------------------------
 private place(k:MachineKey){return machine(this.state,k).place;}
 private poseOf(k:MachineKey){return k===SCISSOR?this.lift:this.trucks[k as ForkKey].motion.pose;}
 private box(k:MachineKey):PlantSolid{const p=this.poseOf(k),b=MACHINES[k===SCISSOR?'site-scissor-lift':'F25'].box,c=at(p,0,(b.z0+b.z1)/2),deck=this.place(k)==='deck';return {id:'machine',...c,hx:b.x,hz:(b.z1-b.z0)/2,yaw:p.heading,y0:deck?.9:0,y1:deck?3.4:2.5};}
 private onDeck(not?:MachineKey){return this.state.yard.machines.filter(m=>m.key!==not&&m.place==='deck').map(m=>this.box(m.key as MachineKey));}
 private get here(){return this.state.yard.lorry==='parked';}
 private solids(k:ForkKey):Solid[]{
  const out:Solid[]=[...SITE,...this.furniture];
  for(const m of this.state.yard.machines)if(m.key!==k&&m.place!=='deck')out.push(this.box(m.key as MachineKey));
  for(const l of this.state.loads)if(l!==this.load())out.push(...stillageSolids(l.pose));
  if(this.state.yard.lorry!=='gone')out.push({id:'low-loader',x:0,z:.2,hx:1.32,hz:2.2,y0:0,y1:3.6});
  for(const a of [...this.crew.actors,this.me])if(a.root.visible)out.push({id:'person',x:a.root.position.x,z:a.root.position.z,hx:.4,hz:.4,y0:a.root.position.y,y1:a.root.position.y+1.8});
  return out;
 }
 private walls():PedestrianSolid[]{
  const box=(s:{id:string;x:number;z:number;hx:number;hz:number;yaw?:number})=>({id:s.id,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,...s.yaw?{yaw:s.yaw}:{}}),out:PedestrianSolid[]=[...SITE,...this.furniture].map(box);
  if(this.state.yard.lorry!=='gone')for(const s of solidsFor(this.lorry.state))if(s.y0<1.8&&s.y1>.05)out.push(box({...s,z:s.z+this.lorryZ}));
  for(const m of this.state.yard.machines)if(m.place!=='deck')out.push(box(this.box(m.key as MachineKey)));
  for(const l of this.state.loads)out.push(box({id:'load',x:l.pose.x,z:l.pose.z,hx:STILLAGE.hx,hz:STILLAGE.hz,yaw:l.pose.yaw}));
  if(this.cageOpen>.5){const p=this.cageAt(-.61,.464),a=CAGE.door.open*Math.PI/180,q=this.cageAt(-.61+1.2*Math.cos(a),.464-1.2*Math.sin(a));out.push({id:'cage-door',x:(p.x+q.x)/2,z:(p.z+q.z)/2,halfX:.6,halfZ:.04,yaw:-Math.atan2(q.z-p.z,q.x-p.x)});}
  return out;
 }
 private cageAt(x:number,z:number,y=0){return this.cage.localToWorld(V(x,y,z));}
 /** Nobody and nothing in the ramps' way: looked at, not assumed. */
 private laneClear(){const r=RAMP_SWEEP,inside=(x:number,z:number,g:number)=>x>r.x0-g&&x<r.x1+g&&z>r.z0-g&&z<r.z1+g;return ![...this.crew.actors,this.me].some(a=>a.root.visible&&inside(a.root.position.x,a.root.position.z,.1))&&!this.state.yard.machines.some(m=>{if(m.place==='deck')return false;const p=this.poseOf(m.key as MachineKey);return inside(p.x,p.z,1.4);});}
 // ---- State ------------------------------------------------------------------
 private say(text:string,seconds=3.4){this.note=text;this.noteTime=seconds;}
 private save(){writePair(this.state);this.hud();}
 private commit(id:StepId,target?:string){this.state={...this.state,yard:{...this.state.yard,laneClear:this.laneClear()}};const r=trailerStep(this.state,id,target);if(r.refused){this.say(r.refused);this.audio.play('invalid');return false;}this.state=r.state;this.save();return true;}
 private load():Load|null{const t=task(this.state);return t.id==='work'?this.state.loads.find(l=>l.id===LOAD_FOR[t.machine!])!:null;}
 /** Puts everything exactly where the record says it is. */
 private restore(){
  const s=this.state,y=s.yard;this.lorryZ=y.lorry==='arriving'?FAR:0;this.lorry.pose(y.trailer);this.lorry.z=this.lorryZ;
  for(const k of FORKS){const m=this.trucks[k].motion,p=s.forks[k],fresh=this.place(k)==='yard'?BAY[k]:{x:0,z:deckPlace(k).z,heading:0};if(p)m.restore(p);else{Object.assign(m.pose,{x:fresh.x,z:fresh.z,heading:fresh.heading});m.settle();}}
  Object.assign(this.lift,this.place(SCISSOR)==='yard'||this.place(SCISSOR)==='driving'&&y.phase==='collect'?{x:BAY[SCISSOR].x,z:BAY[SCISSOR].z,heading:BAY[SCISSOR].heading}:{x:0,z:deckPlace(SCISSOR).z,heading:0});
  this.swing=s.cradle==='swungOut'?1:0;this.cageOpen=nextSwap(s)&&s.cradle!=='fitted'?1:0;this.syncStock();
  this.at=s.atWheel as ForkKey|null;if(this.at){const t=this.trucks[this.at];t.art.seat(true);t.art.start();this.me.root.visible=false;this.say('Back where you left off.',4);}
  if(task(s).id==='arrive')this.begin('The low-loader is on its way in.',this.rollIn());this.voice.enter(task(s).id,task(s).id==='arrive'?'gaffer.v3.blueprint.delivery':null);this.cut=true;this.hud();
 }
 private keep(){if(this.dead)return;const forks:PairState['forks']={};for(const k of FORKS)forks[k]=this.trucks[k].motion.save();this.state={...this.state,forks};writePair(this.state);}
 /** Every strap, bottle and load drawn from its one record. */
 private syncStock(){
  for(const m of this.state.yard.machines)for(const q of strapsOf(this.state.yard,m.key)){
   const s=this.straps.get(q.ring)!;if(this.held.has(s.root))continue;const on=this.state.yard.straps[q.ring]==='fitted';if(!on||this.state.yard.lorry==='gone'){s.root.removeFromParent();continue;}
   if(s.root.parent!==this.lorry.root)this.lorry.root.add(s.root);s.stretch(q.from,this.hook(m.key as MachineKey,q.to));}
  for(const b of this.state.bottles){const g=this.bottles.get(b.id)!;if(this.held.has(g)||b.at==='hand')continue;
   if(b.at==='f25'){if(g.parent!==this.cradle)this.cradle.add(g);g.position.set(.66,.19,0);g.rotation.set(0,0,Math.PI/2);}
   else{if(g.parent!==this.cage)this.cage.add(g);const p=CAGE.slots[Number(b.at.slice(5))-1];g.position.set(p[0],p[1],p[2]);g.rotation.set(0,0,0);}}
 }
 /** Where a strap meets the machine, for wherever the machine really stopped. */
 private hook(k:MachineKey,to:readonly [number,number,number]):[number,number,number]{const p=this.poseOf(k);return [to[0]+p.x,to[1],to[2]+p.z-deckPlace(k).z];}
 private run(g:Script){this.scripts.push(g);}
 /** One crew job at a time. It has the crew from the moment it is queued, so a
  * quick second press can never set two jobs pulling on the same people. */
 private begin(doing:string,g:Script){this.busy=true;this.doing=doing;this.hud();this.run(this.job(g));}
 private *job(g:Script):Script{try{yield* g;}finally{this.busy=false;this.shot=null;}this.hud();}
 // ---- Lorry --------------------------------------------------------------------
 private engineOn(on:boolean,moving=false){this.rolling=moving;if(on&&!this.engine){this.engine=this.audio.startYardLoop('machine.artic_idle',{volume:.05,rate:1,fadeIn:.4});this.pull=this.audio.startYardLoop('machine.artic_pull',{volume:.0001,rate:.9,fadeIn:.2});}if(!on){this.engine?.stop(.5);this.pull?.stop(.5);this.engine=this.pull=null;}}
 private *rollIn():Script{
  this.engineOn(true,true);this.shot=()=>({eye:V(-8.6,3.4,-22),target:V(0,1.4,clamp(this.lorryZ-7,-34,-6)),fov:52});this.cut=true;
  yield* tween(12,u=>{this.lorryZ=lerp(FAR,0,1-(1-u)*(1-u));},false);this.engineOn(true,false);void this.audio.playYard('machine.air_brake',{volume:.9});yield* wait(.9);this.engineOn(false);
  this.state={...this.state,yard:{...this.state.yard,lorry:'parked'}};this.save();
 }
 private *leave():Script{
  this.engineOn(true,false);yield* wait(1.2);void this.audio.playYard('machine.air_brake',{volume:.7});this.engineOn(true,true);this.shot=()=>({eye:V(-9,3.6,-21),target:V(0,1.4,clamp(this.lorryZ-6,-6,30)),fov:52});
  let v=0;while(this.lorryZ<74){const dt=yield;v=Math.min(9,v+.95*dt);this.lorryZ+=v*dt;}this.engineOn(false);
  if(this.commit('depart')){this.keep();this.audio.play('complete');markCrew('Forklift');this.voice.enter('complete','gaffer.v3.ops.festival.dispatch');}
 }
 // ---- Crew verbs on the trailer -------------------------------------------------
 private left=0;private right=1;
 private toSpot(i:number,spot:string,speed=BRISK):Script{const p=SPOTS[spot].stand,h=SPOTS[spot].hand;return this.verbs.walk(this.crew.actors[i],p[0],p[1],Math.atan2(h[0]-p[0],h[2]-p[1]),speed);}
 /** One trailer step: walk to its real spots, work the control, watch it move. */
 private *trailer(id:StepId):Script{
  const st=STEPS.find(s=>s.id===id)!;if(st.from&&this.state.yard.trailer===st.to)return;
  const who=st.spots.map((spot,i)=>st.spots.length>1?i:spot.endsWith('right')?this.right:this.left);
  yield* all(...st.spots.map((spot,i)=>this.toSpot(who[i],spot)));
  // Only the steps that move the back ramps sweep the lane behind the trailer.
  while(['drop-ramps','unfold-toes','fold-toes','raise-ramps'].includes(id)&&!this.laneClear()){this.say('Waiting for the ramp lane to clear.');yield;}
  if(st.from&&this.state.yard.trailer!==st.from)return;const from=st.from!,to=st.to!,powered=['set-legs','drop-ramps','unfold-toes','lower-neck','raise-neck','fold-toes','raise-ramps','lift-legs'].includes(id),loop=powered?this.audio.startYardLoop('machine.tail_lift',{volume:.6,rate:id.includes('ramps')?.85:1,fadeIn:.1}):null;
  if(!powered)void this.audio.playYard(id.includes('locker')?'kit.butterfly_latch':'kit.chain_run',{volume:.8});
  try{yield* all(...st.spots.map((spot,i)=>this.verbs.work(this.crew.actors[who[i]],()=>V(...SPOTS[spot].hand),st.seconds,{crouch:.15,...i?{}:{each:u=>this.lorry.pose(from,to,u)}})));}finally{loop?.stop(.15);}
  this.lorry.pose(to);if(['drop-ramps','unfold-toes'].includes(id))void this.audio.playYard('kit.steeldeck_2',{volume:.9});else if(powered)void this.audio.playYard('machine.lift_stop',{volume:.6});
  if(!this.commit(id))this.lorry.pose(this.state.yard.trailer);
 }
 /** Off to their waiting places while the player gets on with the next thing. */
 private drift(...who:number[]){for(const i of who)this.verbs.stroll(this.crew.actors[i],REST[i][0],REST[i][1],Math.PI/2,BRISK);}
 private meHome(){this.verbs.stroll(this.me,OWN[0],OWN[1],Math.PI/2,BRISK);}
 /** Stays with somebody on their way to the work, then settles on the work. */
 private withWalker(a:Actor,at:()=>{x:number;z:number},there:()=>ReturnType<PlantDropShift['orbit']>,yaw:number){return ()=>{const q=a.root.position,g=at();return Math.hypot(q.x-g.x,q.z-g.z)>4.2?this.orbit(V(q.x,1.1,q.z),7.5,yaw,.38):there();};}
 private crewHome(...who:number[]):Script{return all(...who.map(i=>this.verbs.walk(this.crew.actors[i],REST[i][0],REST[i][1],Math.PI/2,BRISK)));}
 private *open():Script{this.shot=()=>this.orbit(V(0,1.1,-14.6),8.6,Math.PI+.75,.34);for(const id of ['set-legs','unlatch','drop-ramps','unfold-toes'] as const)yield* this.trailer(id);}
 /** Goes with the near-side hand: locker, ring, machine and back. The lift
  * stands behind its own ramp, so that one is seen from square on. */
 private strapShot(k:MachineKey){return ()=>{const q=this.crew.actors[this.right].root.position;return this.orbit(V(clamp(q.x*.35,-1.6,0),1.2,clamp(q.z,-17,1)),7,Math.PI+(k===SCISSOR?1.3:.95),.4);};}
 private *strapRound(k:MachineKey,on:boolean):Script{
  if(k===SCISSOR&&on)yield* this.trailer('raise-neck');this.shot=this.strapShot(k);yield* this.trailer('open-lockers');
  const todo=strapsLeft(this.state,k,on?'fitted':'locker');yield* all(...[this.left,this.right].map(i=>this.strapSide(i,k,todo.filter(q=>q.from[0]>0===(i===this.left)),on)));
  // Whoever drives it next is on the way while the lockers are shut.
  if(!on){const z=k===SCISSOR?this.lift.z:this.side(k as ForkKey).z;this.verbs.stroll(this.me,1.62,z,-Math.PI/2,BRISK);}
  yield* this.trailer('close-lockers');if(k===SCISSOR&&!on)yield* this.trailer('lower-neck');
 }
 private *strapSide(i:number,k:MachineKey,list:ReturnType<typeof strapsOf>,on:boolean):Script{
  const a=this.crew.actors[i],side=i===this.left?1:-1,locker=side>0?'locker-left':'locker-right',grab=()=>V(...SPOTS[locker].hand),carry=(ring:string,n:number)=>{const s=this.straps.get(ring)!;s.coil();this.scene.add(s.root);this.held.set(s.root,{a,ahead:.36,y:.92+n*.09,turn:Math.PI/2,side:-.18});this.verbs.carrying.add(a);},drop=(ring:string)=>{const s=this.straps.get(ring)!;this.held.delete(s.root);if(![...this.held.values()].some(h=>h.a===a))this.verbs.carrying.delete(a);return s;};
  if(on&&list.length){yield* this.toSpot(i,locker);yield* this.verbs.work(a,grab,.7);void this.audio.playYard('kit.strap_pull',{volume:.55});list.forEach((q,n)=>carry(q.ring,n));}
  for(const q of list){
   const ring=()=>V(...q.from),to=this.hook(k,q.to),tip=()=>V(...to),face=-side*Math.PI/2;
   yield* this.verbs.walk(a,q.stand[0],q.stand[1],face,BRISK);
   if(on){const s=drop(q.ring);this.lorry.root.add(s.root);yield* this.verbs.work(a,ring,.6);s.stretch(q.from,this.slack(q.from,to));}
   const far=q.far;
   const hook=function*(this:PlantDropShift):Script{void this.audio.playYard('kit.strap_pull',{volume:.6});yield* this.verbs.work(a,tip,.9,{crouch:.55});};
   if(typeof far==='string')yield* hook.call(this);
   else{yield* this.verbs.climb(a,V(far[0],far[1],far[2]),Math.atan2(to[0]-far[0],to[2]-far[2]));yield* hook.call(this);if(on)this.straps.get(q.ring)!.stretch(q.from,to);yield* this.verbs.climb(a,V(q.stand[0],0,q.stand[1]),face);}
   if(on)this.straps.get(q.ring)!.stretch(q.from,to);void this.audio.playYard('kit.ratchet',{volume:.85});yield* this.verbs.work(a,ring,1.3,{turn:.09});
   if(!this.commit(on?'fit-strap':'release-strap',q.ring))return;if(!on)carry(q.ring,list.indexOf(q));this.syncStock();
  }
  if(!on&&list.length){yield* this.toSpot(i,locker);yield* this.verbs.work(a,grab,.7);void this.audio.playYard('kit.butterfly_latch',{volume:.5});for(const q of list)drop(q.ring).root.removeFromParent();}
 }
 /** Hooked at the ring, laid towards the machine, not yet on it. */
 private slack(from:readonly [number,number,number],to:readonly [number,number,number]):[number,number,number]{return [lerp(from[0],to[0],.75),from[1]+.02,lerp(from[2],to[2],.75)];}
 // ---- Getting on and off -----------------------------------------------------------
 private side(k:ForkKey){const p=this.poseOf(k);if(this.place(k)==='deck')return {x:1.62,z:p.z-.1};return at(p,1.12,-.1);}
 private *board(k:ForkKey):Script{
  const p=this.poseOf(k),s=this.side(k),t=this.trucks[k],y=t.motion.lie.y,c=at(p,.35,-.2),guide=task(this.state).id!=='work';this.me.root.visible=true;
  this.shot=()=>{const q=this.me.root.position;return this.orbit(V((q.x+c.x)/2,1.2+y*.5,(q.z+c.z)/2),7,Math.PI-.7,.4);};
  yield* all(this.verbs.walk(this.me,s.x,s.z,Math.atan2(c.x-s.x,c.z-s.z),BRISK),guide?this.verbs.walk(this.crew.actors[1],GUIDE[0],GUIDE[1],Math.PI/2+.4,BRISK):this.crewHome(1),this.crewHome(0));
  yield* this.verbs.climb(this.me,V(c.x,y+.55,c.z),p.heading,1.1);this.me.root.visible=false;t.art.seat(true);t.art.start();yield* wait(.5);
 }
 private *alight(k:ForkKey):Script{
  const t=this.trucks[k],p=this.poseOf(k),y=t.motion.lie.y,s=this.side(k),c=at(p,.35,-.2);t.art.stop();t.art.seat(false);this.me.root.visible=true;this.verbs.place(this.me,c.x,c.z,p.heading,y+.55);
  this.shot=()=>this.orbit(V(p.x,1.1+y*.5,p.z),7.2,Math.PI-.7,.4);yield* this.verbs.climb(this.me,V(s.x,0,s.z),Math.atan2(s.x-c.x,s.z-c.z),1.1);this.meHome();
 }
 private *take(k:ForkKey):Script{
  const why=whyDrive(this.state,k),id=task(this.state).id;if(why){this.say(why);return;}yield* this.board(k);
  if(id==='off'&&this.place(k)==='deck'&&!this.commit('drive-off',k))return;if(id==='on'&&this.place(k)==='yard'&&!this.commit('drive-on',k))return;
  this.state={...this.state,atWheel:k};this.at=k;this.assist=null;this.controls.resetLook();this.viewMode=id==='work'?this.viewMode:'chase';this.cut=true;this.keep();
  this.voice.enter('drive-'+id+k,id==='off'&&k===GAS?'forklift.start':id==='work'&&k===GAS?'forklift.delivery':null);
 }
 private finish(k:ForkKey,after:()=>void){this.at=null;this.assist=null;this.controls.clear();this.input={throttle:0,steer:0,lift:0};this.state={...this.state,atWheel:null};after();this.keep();this.audio.play('complete');this.begin('Parked. Handing over to the crew.',this.alight(k));}
 // ---- Scissor lift: the operator drives it, the player calls it ----------------------
 private *ride(off:boolean):Script{
  const k=SCISSOR,loop=()=>this.audio.startYardLoop('machine.electric_drive',{volume:.6,fadeIn:.15}),rest=()=>restMachine(surfacesFor(this.lorry.state),MACHINES['site-scissor-lift'],this.lift);
  // On the neck it is seen past the end of its ramp, then from behind as it comes down.
  this.shot=this.withWalker(this.me,()=>this.lift,()=>this.orbit(V(this.lift.x*.8,1.4,this.lift.z),9,Math.PI+lerp(.7,1.25,clamp((this.lift.z+9)/6,0,1)),.4),Math.PI+.9);
  // Also when the job was left between the last strap and the ramp.
  const deck=off,s=deck?{x:1.62,z:this.lift.z}:at(this.lift,.95,0),crew=function*(this:PlantDropShift):Script{yield* this.trailer('lower-neck');yield* all(this.verbs.walk(this.crew.actors[1],GUIDE[0],GUIDE[1],Math.PI/2+.4,BRISK),this.crewHome(0));};
  let up=rest();const aboard=function*(this:PlantDropShift):Script{yield* this.verbs.walk(this.me,s.x,s.z,null,BRISK);while(this.lorry.state!=='neckOpen')yield;up=rest();
   if(deck)yield* this.verbs.climb(this.me,V(.92,up.y,this.lift.z),-Math.PI/2);yield* this.verbs.climb(this.me,V(this.lift.x,up.y+FLOOR,this.lift.z),this.lift.heading,1.5);};
  yield* all(aboard.call(this),crew.call(this));
  if(this.place(k)!=='driving'&&!this.commit(off?'drive-off':'drive-on',k))return;this.riding=true;const drone=loop();
  try{
   const down=line({x:0,z:deckPlace(k).z},TURN[0]);
   if(off){yield* this.follow(down,-1);yield* this.follow(TURN,1);}else{yield* this.follow([...TURN].reverse(),-1);yield* this.follow([...down].reverse(),1);}
  }finally{drone.stop(.2);}
  this.riding=false;void this.audio.playYard('machine.lift_stop',{volume:.6});if(!this.commit(off?'parked-in-yard':'parked-on-deck',k))return;
  const q=rest();if(off)yield* this.verbs.climb(this.me,V(at(this.lift,.95,0).x,0,at(this.lift,.95,0).z),this.lift.heading+Math.PI/2,1.5);else{yield* this.verbs.climb(this.me,V(.92,q.y,this.lift.z),0,1.5);yield* this.verbs.climb(this.me,V(1.62,0,this.lift.z),Math.PI/2);}
  this.meHome();
 }
 private riding=false;private liftWheels:T.Group[]=[];private liftWas={x:0,z:0};
 private *follow(path:readonly Pt[],dir:1|-1):Script{
  const seg=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.z-path[i].z)),total=seg.reduce((a,b)=>a+b,0);let d=0,v=0;
  while(d<total-1e-4){const dt=yield,slope=this.lift.z>-17.6&&Math.abs(this.lift.x)<1.2,top=slope?.75:1.5;v=Math.min(top,v+1.2*dt,Math.max(.12,Math.sqrt(2*.8*(total-d))));d=Math.min(total,d+v*dt);
   let i=0,r=d;while(i<seg.length-1&&r>seg[i])r-=seg[i++];const a=path[i],b=path[i+1],u=seg[i]?r/seg[i]:1;this.lift.x=lerp(a.x,b.x,u);this.lift.z=lerp(a.z,b.z,u);const h=Math.atan2((b.x-a.x)*dir,(b.z-a.z)*dir);this.lift.heading=spin(this.lift.heading,h,Math.min(1,dt*9));}
 }
 // ---- Gas bottle ----------------------------------------------------------------------
 private *gasStep(id:SwapId):Script{
  const a=this.crew.actors[0],b=this.crew.actors[1],p=this.poseOf(GAS),spot=(x:number,z:number)=>at(p,x,z),face=p.heading,close=spot(.12,-1.5),back=spot(.15,-1.95),cylinder=(at:'f25'|'hand')=>this.bottles.get(this.state.bottles.find(q=>q.at===at)!.id)!,mid=(g:T.Object3D,y=.41)=>()=>g.localToWorld(V(0,y,0));
  const done=()=>{const r=swapStep(this.state,id);if(r.refused){this.say(r.refused);return false;}this.state=r.state;this.save();return true;};
  if(id==='hose-off'||id==='hose-on'){yield* this.verbs.walk(a,close.x,close.z,face,1.6);const g=cylinder('f25');void this.audio.playYard('machine.hydraulic_release',{volume:.45});yield* this.verbs.work(a,mid(g,.7),1.4,{crouch:.1,turn:.05});done();this.syncStock();return;}
  if(id==='swing-out'||id==='swing-in'){const out=id==='swing-out',g=cylinder('f25');yield* this.verbs.walk(a,back.x,back.z,face,1.6);void this.audio.playYard('kit.butterfly_latch',{volume:.8});yield* this.verbs.work(a,()=>{const q=mid(g,.1)();return q.distanceTo(a.root.position.clone().setY(q.y))<.85?q:a.root.position.clone().add(V(Math.sin(face)*.6,1.25,Math.cos(face)*.6));},1.5,{crouch:.1,each:u=>{this.swing=out?smooth(u):1-smooth(u);}});done();return;}
  if(id==='take-empty'){yield* this.verbs.walk(a,back.x,back.z,face,1.6);const g=cylinder('f25');yield* tween(.4,u=>a.pose(0,false,.2*u,u,1.2));yield* this.lift2(g,a);done();return;}
  if(id==='fit-full'){yield* this.verbs.walk(a,back.x,back.z,face,1.4);const g=cylinder('hand');yield* this.set2(g,a,this.cradle,V(.66,.19,0),new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2)),1.2);done();this.syncStock();return;}
  // At the cage: one person works the door, the other carries.
  const slot=Number((id==='store-empty'?freeSlot(this.state):fullSlot(this.state))!.slice(5))-1,col=slot%3,w=CAGE.slots[slot],stand=this.cageAt(CAGE.stand.take[col][0],CAGE.stand.take[col][1]);
  if(this.cageOpen<1){const d=this.cageAt(CAGE.stand.door[0],CAGE.stand.door[1]);yield* this.verbs.walk(b,d.x,d.z,Math.atan2(CAGE_AT.x+.6-d.x,CAGE_AT.z+.49-d.z),1.6);void this.audio.playYard('kit.chain_run',{volume:.7});yield* this.verbs.work(b,()=>this.cageAt(CAGE.latch[0],CAGE.latch[2]+.04,CAGE.latch[1]),.7);yield* tween(1.3,u=>{this.cageOpen=u;});}
  yield* this.verbs.walk(a,stand.x,stand.z,Math.PI,1.4);
  if(id==='store-empty'){const g=cylinder('hand');yield* this.set2(g,a,this.cage,V(w[0],w[1],w[2]),new T.Quaternion(),.5);done();this.syncStock();return;}
  const g=this.bottles.get(this.state.bottles.find(q=>q.at==='slot-'+(slot+1))!.id)!;yield* tween(.4,u=>a.pose(0,false,.75*u,u,.75));yield* this.lift2(g,a);done();
 }
 private grip(a:Actor){const r=a.root;return V(r.position.x+Math.sin(r.rotation.y)*.36,r.position.y+.52,r.position.z+Math.cos(r.rotation.y)*.36);}
 /** Both hands on the collar, up out of its seat and in against the chest. */
 private *lift2(g:T.Object3D,a:Actor):Script{
  this.scene.attach(g);this.held.set(g,{a,ahead:.36,y:.52,turn:0,side:0});const from=g.position.clone(),q0=g.quaternion.clone(),q1=new T.Quaternion().setFromEuler(new T.Euler(0,a.root.rotation.y,0));this.free.add(g);
  void this.audio.playYard('kit.spigot',{volume:.5});yield* tween(1.1,u=>{g.position.lerpVectors(from,this.grip(a),u).y+=.12*Math.sin(Math.PI*u);g.quaternion.slerpQuaternions(q0,q1,u);this.hug(a,g,.75*(1-u));});this.free.delete(g);this.verbs.carrying.add(a);
 }
 private *set2(g:T.Object3D,a:Actor,parent:T.Object3D,to:T.Vector3,turn:T.Quaternion,high:number):Script{
  this.free.add(g);parent.attach(g);const from=g.position.clone(),q0=g.quaternion.clone();yield* tween(1.2,u=>{g.position.lerpVectors(from,to,u);g.quaternion.slerpQuaternions(q0,turn,u);this.hug(a,g,high<1?.75*u:.1*u);});
  this.free.delete(g);this.held.delete(g);this.verbs.carrying.delete(a);void this.audio.playYard('kit.pallet_1',{volume:.45});yield* tween(.35,u=>a.pose(0,false,(high<1?.75:.1)*(1-u),1-u,.8));
 }
 private free=new Set<T.Object3D>();
 private hug(a:Actor,g:T.Object3D,crouch:number){const c=g.getWorldPosition(new T.Vector3()),top=g.localToWorld(V(0,.7,0)),low=g.localToWorld(V(0,.3,0));void c;a.pose(0,false,crouch,1,.8,{hands:this.verbs.wrists(a,[top.add(V(Math.cos(a.root.rotation.y)*.12,0,-Math.sin(a.root.rotation.y)*.12)),low.sub(V(Math.cos(a.root.rotation.y)*.12,0,-Math.sin(a.root.rotation.y)*.12))])});}
 private *swapJob():Script{
  this.shot=this.withWalker(this.crew.actors[0],()=>this.poseOf(GAS),()=>{const p=this.poseOf(GAS);return this.orbit(V(p.x-1.7,1.05,p.z-1.2),this.camera.aspect<1?7.6:5.6,-Math.PI*.62,.4);},-Math.PI*.62);
  if(nextSwap(this.state)==='hose-off'){const d=this.cageAt(CAGE.stand.door[0],CAGE.stand.door[1]);this.verbs.stroll(this.crew.actors[1],d.x,d.z,Math.PI,1.6);}
  // One press does one natural piece: off, away, back with a full one, on.
  const stop:SwapId[]=['swing-out','store-empty','fit-full','hose-on'];while(true){const id=nextSwap(this.state);if(!id)break;yield* this.gasStep(id);if(stop.includes(id))break;}
  if(nextSwap(this.state))return;
  const b=this.crew.actors[1],d=this.cageAt(CAGE.stand.door[0],CAGE.stand.door[1]);yield* this.verbs.walk(b,d.x,d.z,Math.PI,1.6);yield* tween(1.2,u=>{this.cageOpen=1-u;});void this.audio.playYard('kit.butterfly_latch',{volume:.8});yield* this.verbs.work(b,()=>this.cageAt(CAGE.latch[0],CAGE.latch[2]+.04,CAGE.latch[1]),.5);this.drift(0,1);
 }
 private *close():Script{this.shot=()=>this.orbit(V(0,1.1,-14.6),8.6,Math.PI+.75,.34);for(const id of ['fold-toes','raise-ramps','latch','lift-legs'] as const)yield* this.trailer(id);yield* this.crewHome(0,1);yield* this.leave();}
 // ---- Buttons ----------------------------------------------------------------------------
 private press(k:string,_v:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(k==='view'){if(this.at){const o:ForkView[]=['chase','cab','forks','top'];this.viewMode=o[(o.indexOf(this.viewMode)+1)%4];this.cut=true;}this.controls.resetLook();this.hud();return;}
  if(k==='creep'){this.controls.creep=!this.controls.creep;this.hud();return;}
  if(k==='horn'){if(this.at)this.trucks[this.at].art.horn();return;}
  const asked=this.turn.press(k);if(asked!==null){if(asked){this.assist=null;this.controls.clear();if(this.assistOn&&this.at)this.trucks[this.at].motion.release();}this.hud();return;}
  if(k==='reset'){this.turn.off();this.scripts=[];this.busy=false;this.held.clear();this.state=newPair();for(const f of FORKS)this.trucks[f].motion.restore({pose:{x:0,z:deckPlace(f).z,heading:0,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0},hold:{x:0,z:0,yaw:0},carrying:false,trimmed:false});writePair(this.state);this.voice.reset();this.restore();return;}
  if(k!=='go'||this.busy||this.at)return;this.audio.play('click');const t=task(this.state),m=t.machine;
  if(t.id==='open')this.begin('Legs, latches, ramps and toes.',this.open());
  if(t.id==='unstrap'||t.id==='strap')this.begin((t.id==='strap'?'Tying down the ':'Straps off the ')+MACHINE_NAME[m!]+'.',this.strapRound(m!,t.id==='strap'));
  if((t.id==='off'||t.id==='on')&&m===SCISSOR)this.begin('The operator has the scissor lift.',this.ride(t.id==='off'));
  else if(t.id==='off'||t.id==='on'||t.id==='work')this.begin('Climbing aboard.',this.take(m as ForkKey));
  if(t.id==='swap')this.begin('Changing the gas bottle.',this.swapJob());
  if(t.id==='return'&&this.commit('start-return'))this.say('Job done on site. The lift goes on first, up against the neck.',5);
  if(t.id==='close')this.begin('Closing up the trailer.',this.close());this.hud();
 }
 // ---- Driving ------------------------------------------------------------------------------
 private leg():'off'|'on'|'fetch'|'deliver'|'home'{const t=task(this.state);if(t.id==='off'||t.id==='on')return t.id;const l=this.load();return !l?'home':l.at==='stage'?'home':this.trucks[this.at!].motion.carrying?'deliver':'fetch';}
 /** One of these is one "next move": one machine's straps, one machine off and parked, one load fetched or set down, one piece of the gas change. */
 private get move(){const t=task(this.state);return [t.id,t.machine??'',t.id==='work'?this.at?this.leg():'fetch':'',nextSwap(this.state)??'',this.state.loads.filter(l=>l.at==='stage').length].join();}
 private crewWork(){
  if(!this.turn.on||this.busy)return;if(this.turn.over(this.move)){this.assist=null;this.hud();return;}
  const id=task(this.state).id;if(id==='complete'){this.turn.off();this.hud();}else if(!this.at&&id!=='arrive')this.press('go','');
 }
 private drive(dt:number){
  const k=this.at!,m=this.trucks[k].motion,leg=this.leg(),load=this.load();
  if(this.assistOn){const key=k+leg;if(!this.assist||this.assistKey!==key){const from=axle(m.pose);this.assist=new ForkliftAssist(leg==='off'?planOff(k,from):leg==='on'?planOn(k,from):leg==='fetch'?planFetch(k,from,load!.pose):leg==='deliver'?planDeliver(load!.id,from):planHome(k,from));this.assistKey=key;}
   this.input=this.assist.input(m,load?.pose??null,dt);if(!this.assist.done)this.short=0;else if((this.short+=dt)>1.5){this.short=0;this.assist=null;}}
  else this.input=this.controls.read();
  const was=Math.abs(m.pose.speed);m.bump=null;const r=m.step(this.input,dt,this.solids(k),[],load?.pose??null);
  if(load&&r.stillage){load.pose=r.stillage;}
  if(r.issue)this.say(r.issue);if(r.event==='bump'&&this.assistOn){this.assist=null;if(m.bump!=='person'){this.turn.off();this.hud();}}
  if(r.event==='pickup'){load!.at='forks';this.noteTime=0;void this.audio.playYard('machine.forks_in',{volume:.95});this.voice.enter('pickup'+k,k===GAS?'forklift.pickup':null);this.keep();this.hud();}
  if(r.event==='drop'){const ok=onStage(load!.id,load!.pose);load!.at=ok?'stage':'delivery';void this.audio.playYard('machine.forks_out',{volume:.8});void this.audio.playYard('kit.pallet_1',{volume:.9});this.say(ok?'Down and delivered. Back the forks out.':'Bring it fully into STAGE '+load!.id+'.',4);this.keep();this.hud();}
  const pushing=!!m.bump&&Math.abs(this.input.throttle)>.2&&was<=.25&&this.noteTime<=0;
  if(pushing||r.event==='bump'&&was>.25){const id:string=(m.bump as string|null)??'';this.say(id==='person'?'Crew in the way. Stop and wait.':id.startsWith('stillage')?(load?missedChannels(m.entry(load.pose)):'Not lined up with the channels. Back off and straighten.'):id.startsWith('edge-')?'That is the site fence. Go the other way.':/^(strike|edge|solid):/.test(id)?blockedLine(id):'Mind that. Back off and go round.');if(!pushing)void this.audio.playYard('machine.tyre_squeak',{volume:.5});}
  const p=m.pose;
  if(leg==='off'&&parkedInBay(k,p))this.finish(k,()=>this.commit('parked-in-yard',k));
  else if(leg==='on'&&parkedOnDeck(k,p))this.finish(k,()=>this.commit('parked-on-deck',k));
  else if(leg==='home'&&!m.carrying&&parkedInBay(k,p))this.finish(k,()=>{this.state={...this.state,worked:[...this.state.worked,k]};});
 }
 private guide():[string,T.Vector3|null]{
  const t=task(this.state),k=this.at;
  if(k){
   const m=this.trucks[k].motion,p=m.pose,leg=this.leg(),bay=BAY[k],load=this.load(),home=():[string,T.Vector3|null]=>[Math.hypot(p.x-bay.x,p.z-bay.z)<bay.reach?(p.fork>=.25?'In the bay. Lower the forks and stop.':'Stop square in the bay.'):'Take it round to the '+bay.label+'.',V(bay.x+.7,2.9,bay.z)];
   if(leg==='off'){if(m.lie.y>.02)return [p.fork<.445?'Raise the forks clear of the deck and ramps: 0.5 m or more.':'Back straight down the ramps. Creep, and keep both wheels on.',null];if(p.z>-19.6&&Math.abs(p.x)<1.6)return ['Off the ramps. Keep backing until you are well clear.',null];return home();}
   if(leg==='on'){const g=deckGap(k,p),on=m.lie.y>.02;if(!on)return [Math.abs(p.x)>.25||Math.abs(g.turn)>.12||p.z>-19.5?'Back out and line up square behind the ramps, nose to the lorry.':p.fork<.445?'Lined up. Raise the forks to 0.5 m or more.':'Lined up. Creep up the ramps.',V(0,2.9,-16.4)];
    if(g.ahead>.16)return ['On. '+g.ahead.toFixed(1)+' m more to its place.',V(0,3.6,deckPlace(k).z)];if(g.ahead<-.16)return ['Too far. Back '+(-g.ahead).toFixed(1)+' m.',null];return [Math.abs(g.across)>=.1||Math.abs(g.turn)>=.05?'Not square on the deck. Back down a little and straighten.':'In place. Lower the forks and stop.',null];}
   if(leg==='home')return home();const s=load!.pose,from=V(s.x,s.y+2.1,s.z);
   if(leg==='fetch'){const e=m.entry(s);if(e.engaged)return ['Forks are home. Raise to take the weight.',from];if(e.inserted>-2.2&&Math.abs(e.across)<1.2&&Math.abs(e.yaw)<.5)return [!e.square?'Off to one side. Back off and come '+(e.offset<0?'right':'left')+' a touch.':Math.abs(e.level)>.03?(e.level<0?'Raise':'Lower')+' the forks to the channels.':e.aside?'Side-shift the forks '+(e.aside>0?'left':'right')+' to meet the channels.':'Lined up. Creep into the fork channels.',from];return ['Fetch BARRIERS '+load!.id+'. Drive in from the lorry side.',from];}
   const g=STAGE[load!.id];return [Math.hypot(s.x-g.x,s.z-g.z)<g.reach?'In the bay. Lower it to the floor.':'Take the barriers to STAGE '+load!.id+', low and steady.',V(g.x,2.2,g.z)];
  }
  if(this.busy)return [this.doing,null];const name=t.machine?MACHINE_NAME[t.machine]:'';
  return [({arrive:'The low-loader is on its way in.',open:'Low-loader in. Get the legs, ramps and toes down.',unstrap:'Next off: the '+name+'. Send the crew up for its straps.',off:t.machine===SCISSOR?'Straps off, neck ramp down. Call the scissor lift off.':'Straps off. Take the '+name+' and back it down the ramps.',swap:({'hose-off':'The gas forklift came in on an empty bottle. Change it before it works.','take-empty':'Cradle is out. Take the empty to the cage.','take-full':'Empty is locked away. Bring a full one.','swing-in':'Full bottle is on. Swing it in and connect.'} as Record<string,string>)[nextSwap(this.state)??'']??'Carry on with the gas bottle.',work:'Two loads of barriers for the stage. Take the '+name+'.',return:'Both loads are at the stage. Send the plant home.',on:t.machine===SCISSOR?'The scissor lift goes on first, up on the neck.':'Next on: the '+name+'. Drive it up the ramps.',strap:'On and in place. Tie the '+name+' down.',close:'All three on, twelve straps tight. Close up and send it.',complete:'Low-loader away with both forklifts, the lift and every strap.'} as Record<string,string>)[t.id],null];
 }
 // ---- Screen ---------------------------------------------------------------------------------
 private hud(){
  const s=this.state,y=s.yard,t=task(s),q=(k:string)=>this.root.querySelector<HTMLElement>(k)!,B=(k:string,x:string,main=false)=>'<button type="button" data-pt="'+k+'"'+(main?' class="main"':'')+'>'+x+'</button>',d=this.root.dataset;
  d.task=t.id;d.machine=t.machine??'';d.busy=String(this.busy);d.driving=String(!!this.at);d.phase=y.phase;
  q('.pt-sound').hidden=!this.soundOpen;d.sound=this.soundOpen?'open':'';placeSoundPanel(this.root);q('[data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));q('.pt-drive').hidden=!this.at;setHtml(q('[data-pt=view]'),this.at?'<span>VIEW · </span>'+{chase:'CHASE',cab:'CAB',forks:'FORKS',top:'TOP'}[this.viewMode]:'<span>RESET </span>VIEW');
  q('[data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));d.assist=String(this.assistOn);d.crew=String(t.id!=='complete');this.turn.draw(this.root,this.busy);
  const c=stock(s);q('.pt-stock').textContent='Machines on lorry '+y.machines.filter(m=>m.place==='deck').length+'/'+c.machines+' · straps on '+Object.values(y.straps).filter(v=>v==='fitted').length+'/'+c.straps+' · full gas '+c.full+'/'+c.bottles+' · loads at stage '+s.loads.filter(l=>l.at==='stage').length+'/2';d.stock=String(c.right);
  const name=t.machine?MACHINE_NAME[t.machine]:'';const go=({open:'Ramps down',unstrap:'Straps off the '+name,off:t.machine===SCISSOR?'Scissor lift off':'Drive the '+name+' off',swap:({'hose-off':'Hose off, cradle out','swing-out':'Cradle out','take-empty':'Empty bottle to the cage','store-empty':'Empty bottle to the cage','take-full':'Bring a full bottle','fit-full':'Fit the full bottle','swing-in':'Swing in and connect','hose-on':'Connect the hose'} as Record<string,string>)[nextSwap(s)??''],work:'Drive the '+name,return:'Send the plant home',on:t.machine===SCISSOR?'Scissor lift on':'Drive the '+name+' on',strap:'Tie down the '+name,close:'Close up and send it'} as Record<string,string|undefined>)[t.id];
  const html=t.id==='complete'?B('reset','Play again')+B('exit','Back to Jobs',true)+photoButton('Plant Drop'):go?B('go',go,true):'',el=q('.pt-actions');setHtml(el,html);el.hidden=!html||this.busy||!!this.at;if(this.byKey&&!el.hidden&&document.activeElement===document.body)el.querySelector('button')?.focus({preventScroll:true});
 }
 private orbit(center:T.Vector3,dist:number,side=.42,above=.42){const a=this.camera.aspect,d=dist*this.look.zoom*(a<1?1.3:1),yaw=side+this.look.yaw,pitch=clamp(above+this.look.pitch,.12,1.3);return {eye:center.clone().add(V(Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d)),target:center,fov:46};}
 private idle(){const t=task(this.state);if(t.id==='swap'||t.id==='work'&&t.machine===GAS)return this.orbit(V(6.4,1,-24),8.5,-Math.PI*.62,.42);if(t.id==='work'||t.id==='return')return this.orbit(V(4,1,-25),14,-Math.PI*.75,.5);if(t.id==='complete')return this.orbit(V(0,1,-22),17,Math.PI+.7,.45);const z=t.machine?deckPlace(t.machine).z:-13.5;return this.orbit(V(0,1.3,Math.min(z,-8)),9.6,Math.PI+.8,.4);}
 private wanted={eye:V(0,0,0),target:V(0,0,0)};
 private frame(dt:number){
  let v:{eye:T.Vector3;target:T.Vector3;fov:number};const k=this.at,rigid=!!k&&!this.shot&&this.viewMode!=='chase';
  if(this.shot)v=this.shot();else if(k){const m=this.trucks[k].motion,load=this.load();let lean=m.carrying?1:0;if(!lean&&load){const e=m.entry(load.pose);if(Math.abs(e.across)<.4&&Math.abs(e.yaw)<.2&&Math.abs(e.level)<.2)lean=clamp((e.inserted-.05)/.95,0,1);}this.carryView+=clamp(lean-this.carryView,-1.8*dt,1.8*dt);v=this.trucks[k].art.view(this.viewMode,m.pose,this.look,smooth(this.carryView),this.camera.aspect<.75?1.24:1);}
  else v=this.idle();
  const ex=EDGE.x-.5;if(v.eye.y<9){const over=(e:number,t:number,lo:number,hi:number)=>e<lo&&t>lo?(e-lo)/(e-t):e>hi&&t<hi?(e-hi)/(e-t):0,u=Math.min(.7,Math.max(over(v.eye.x,v.target.x,-ex,ex),over(v.eye.z,v.target.z,-38.2,13)));if(u>0){const y=v.eye.y;v.eye.lerp(v.target,u);v.eye.y=y+u*1.6;}}
  // A new shot is cut to, never swept to.
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(v.eye),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(v.eye);this.wanted.target.copy(v.target);
  const e=this.cut||rigid?1:1-Math.exp(-dt*(k?6:3.2));this.cut=false;this.eye.lerp(v.eye,e);this.target.lerp(v.target,e);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);
  const fov=v.fov*(this.camera.aspect<.75?1.22:1);if(Math.abs(this.camera.fov-fov)>.05){this.camera.fov=lerp(this.camera.fov,fov,e);this.camera.updateProjectionMatrix();}
  const lift=k&&!this.shot&&this.camera.aspect<.75?.055:0;if(this.raise!==lift){this.raise=Math.abs(this.raise-lift)<.002||e===1?lift:lerp(this.raise,lift,e);const w=this.view.clientWidth,h=this.view.clientHeight;if(this.raise)this.camera.setViewOffset(w,h,0,this.raise*h,w,h);else this.camera.clearViewOffset();}
 }
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;if(this.raise){this.raise=0;this.camera.clearViewOffset();}this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 private step(dt:number){
  this.dt=dt;this.time+=dt;this.verbs.tick(dt);const live=this.scripts;this.scripts=[];const keep=live.filter(g=>!g.next(dt).done);this.scripts=[...keep,...this.scripts];
  this.crewWork();if(this.at){this.drive(dt);if((this.kept-=dt)<=0){this.kept=1;this.keep();}}this.noteTime=Math.max(0,this.noteTime-dt);
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,this.at&&!this.assistOn&&!this.busy?PICTURE.machine:.3);this.turn.run(total,d=>{this.step(d);return !this.dead;},()=>this.busy);if(this.dead)return;
  this.lorry.z=this.lorryZ;this.lorry.root.visible=this.state.yard.lorry!=='gone';
  for(const k of FORKS){const t=this.trucks[k],deck=this.place(k)==='deck';t.art.sync(t.motion.pose,this.at===k?total:0,t.motion.lie,this.at===k?this.input:undefined);if(deck)t.art.root.position.z+=this.lorryZ;t.art.root.visible=!(deck&&!this.lorry.root.visible);if(this.at===k)t.art.sound(total,t.motion.pose,this.input);}
  {const deck=this.place(SCISSOR)==='deck',p=this.lift,r=this.state.yard.lorry==='gone'||Math.abs(p.x)>3||p.z<-19.5?{y:0,pitch:0,roll:0}:restMachine(surfacesFor(this.lorry.state),MACHINES['site-scissor-lift'],p),o=this.scissor;o.position.set(p.x,r.y,p.z+(deck?this.lorryZ:0));o.rotation.set(-r.pitch,p.heading,r.roll,'YXZ');o.visible=!(deck&&!this.lorry.root.visible);
   // Its wheels turn by exactly how far it has gone.
   const go=(p.x-this.liftWas.x)*Math.sin(p.heading)+(p.z-this.liftWas.z)*Math.cos(p.heading);this.liftWas={x:p.x,z:p.z};if(Math.abs(go)<.6)for(const w of this.liftWheels)w.rotation.x+=go/MACHINES['site-scissor-lift'].rear.r;
   if(this.riding){o.updateMatrixWorld(true);const q=o.localToWorld(V(0,FLOOR,-.1));this.me.root.position.copy(q);this.me.root.rotation.y=p.heading;this.me.pose(0,false,0,.85,1.05);}}
  this.cradle.rotation.y=this.swing*75*Math.PI/180;this.hose.visible=this.state.cradle==='fitted';this.door.rotation.y=CAGE.door.open*Math.PI/180*this.cageOpen;this.latch.visible=true;
  for(const [o,h] of this.held)if(!this.free.has(o)){this.verbs.hold(h.a,o,h.ahead,h.y,h.turn);const y=h.a.root.rotation.y;o.position.x+=Math.cos(y)*h.side;o.position.z-=Math.sin(y)*h.side;}
  for(const l of this.state.loads){const g=this.loads.get(l.id)!,p=l.pose;g.position.set(p.x,p.y,p.z);g.rotation.set(-(p.pitch??0),p.yaw,0,'YXZ');}
  if(this.engine){const near=clamp(1-(Math.hypot(this.eye.x,this.eye.z-this.lorryZ)-8)/62,0,1)**1.6;this.engine.setVolume(.03+.52*near);this.pull?.setVolume(this.rolling?.02+.83*near:0);}
  const [text,mark]=this.guide();this.marker.visible=!!mark&&this.viewMode!=='cab';if(mark)this.marker.position.copy(mark).add(V(0,.45+.09*Math.sin(this.time*3.4),0));const words=this.noteTime>0?this.note:text;if(words!==this.prompt){this.prompt=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);
  this.publish-=total;if(this.publish<=0){this.publish=.05;const d=this.root.dataset;d.clock=this.time.toFixed(3);if(this.at){const m=this.trucks[this.at].motion,p=m.pose;d.wheel=p.steer.toFixed(3);d.fork=[p.x,p.z,p.heading,p.fork,p.speed,m.lie.y].map(n=>n.toFixed(3)).join(',');d.carrying=String(m.carrying);d.leg=this.leg();const l=this.state.loads.find(q=>q.id===LOAD_FOR[this.at!])!.pose;d.load=[l.x,l.z,l.y,l.yaw].map(n=>n.toFixed(3)).join(',');const html=driveGauge(p,m.trimmed,this.assistOn);if(html!==this.gauge){this.gauge=html;this.root.querySelector('.pt-gauge')!.innerHTML=html;}}d.lorry=this.here?'parked':this.state.yard.lorry==='gone'?'gone':'moving';}
  this.frame(total);if(this.onFoot&&this.me.root.visible){this.onFoot.show(this.camera,this.renderer.domElement.height);this.onFoot.update(total);}this.quality.frame();this.site3d.frame(this.camera,this.target,this.standing());this.root.dataset.rendered='true';
 }
 destroy(){
  this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.engineOn(false);this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  for(const s of this.straps.values())s.root.removeFromParent();for(const b of this.bottles.values())b.removeFromParent();for(const g of this.templates)disposePlantTree(g);disposePlantTree(this.cage);disposePlantTree(this.scissor);
  for(const k of FORKS)this.trucks[k].art.dispose();this.lorry.dispose();this.onFoot?.dispose();this.crew.dispose();this.own.dispose();for(const o of this.trees.owned)o.dispose();for(const g of this.venues)disposePlantTree(g);for(const o of this.owned)disposePlantTree(o);
  this.quality.end();this.site3d.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
/** Platform floor above the ground on the folded scissor lift. */
const FLOOR=1.17;
/** Walking pace with a lorry waiting, metres a second. */
const BRISK=2.05;
export type {StillagePose};
