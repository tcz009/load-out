import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {vehicleDef} from '../game/vehicles';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {CrewVerbs,V,clamp,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {Copies,Squad} from './crew-instancing';
import {HANDLES,MAT_SIZE,NumberPlates,box,flameJets,flamePattern,headset,kitArt,matArt,vanRamp} from './riverside-art';
import {MatchMoves,ROOM} from './match-moves';
import {Turnstile,aroundBlocks} from './riverside-moves';
import {CARRY,PUSH,RUN,clear,drive,fit,guide,inSpray,type Body,type Fit,type Gait,type Goal,type HandInput,type Round} from './hand-drive';
import {Match} from './stadium-match';
import {NOZZLE,fiveMats,flameCase,unrolled} from './stadium-match-night';
import {AISLE,BAY,BLOCKS,CONSOLE,FLAMES,FOOT,GRASS_Z,KIT_TASKS,LANE_Z,LINE_Z,RUN_ON,SEAT,SOLID,TASKS,VAN,WALK_Z,YOU,clearAt,deck,flameX,gatherAt,goesLeft,leftWay,groundAt,readyAt,restAt,stageAt,stageTasks,waitAt,type Place,type Point,type Task} from './stadium-pyro-plan';
import {Puffs,buildGround} from './stadium-pyro-set';
import {COMPLETE,cameBack,marksShown,openTasks,placeOf,stageOf,stillLit,type StadiumPyroState} from './stadium-pyro-state';
import {frameTo,watchView} from '../venues/clear-view';
/** The stadium shift in 3D. The saved job decides where kit belongs; this moves
 * it there in somebody's hands, and frames whatever the player is working on. */
const PI=Math.PI,HOLD=HANDLES.flame,GRIP=HOLD.back+.4,MAT_STRETCH=1.42,MAT_LONG=MAT_SIZE.length*MAT_STRETCH;
/** Kit coming back stops here, clear of the front row, on its way to the van. */
const LOAD_Z=-32.2;
/** Off the foot of the ramp straight to this side, so the next unit can come on. */
const OFF_X=28.9;
/** Out along the mats, inside the lane the kit comes back down. */
const OUT_Z=-27.3;
/** Past the front rank: over to the van nearer them, back from the bay further off, so nobody meets head-on. */
const OVER_Z=-31.75,BACK_Z=-32.65;
/** Out of the back of the bay side by side, not all through one spot. */
const outBy=(n:number):Point=>[BAY.exit[0]-1.8+n*2%5*.9,BAY.exit[1]-1.5];
type Mat={root:T.Object3D;roll:T.Object3D;flat:T.Object3D};
/** What is in the player's hands right now. */
export type Hands={kind:'push'|'carry'|'spray'|'rounds';label:string;actor:Actor;body:Body;gait:Gait;size:number;route:Point[];goal?:Goal;fit?:Fit;own?:T.Object3D;clock:number;hiss:boolean};
/** 'help': the clock ran out and the others run on. */
export type HandsEvent='yours'|'bang'|'down'|'knock'|'grass'|'hiss'|'help';
/** See a script already under way through to its end. Stepped by hand: `yield*` would hand it an empty first step. */
function* seeOut(s:Script):Script{let step=s.next(0);while(!step.done)step=s.next(yield);}
type Shot={pts:T.Vector3[];dir:T.Vector3;fill:number}|{eye:T.Vector3;at:T.Vector3};
export class StadiumPyroScene{
 readonly world=new T.Scene();private readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(42,1,.2,320);
 private readonly verbs=new CrewVerbs(()=>[],()=>{});private readonly crew:Actor[];private readonly operator:Actor;private readonly squad:Squad;private readonly people:ReturnType<typeof makeMojoCrew>[]=[];
 private readonly loaded=new Set<Actor>();private readonly busy=new Map<Actor,Script>();private readonly moves:MatchMoves;private readonly gate=new Turnstile();private readonly crossing=new Turnstile();private readonly round=new Turnstile();
 private readonly queue:{task:Task;turn:number;hands:boolean}[]=[];private readonly working=new Set<string>();
 private readonly flames:T.Object3D[]=[];/** A rolled mat across the arms. */private readonly matHands=new Set<Actor>();
 private readonly kit=new Map<string,T.Object3D>();private readonly mats=new Map<string,Mat>();private readonly units:Copies;private readonly plates:NumberPlates;
 private readonly ground:ReturnType<typeof buildGround>;private readonly match=new Match();private readonly puffs=new Puffs();private readonly jets;private readonly embers;private readonly burning=new Float32Array(FLAMES);
 private readonly rig:VehicleRig;private readonly ramp:T.Object3D;private readonly home:T.Vector3;
 private readonly sun=new T.DirectionalLight(0xffe4c4,2.2);private readonly fill=new T.HemisphereLight(0xc2d2f2,0x4b5148,1.5);private readonly glow=new T.PointLight(0xff8a2c,0,95,1.25);
 private readonly dusk=new T.Color(0x6f86b4);private readonly night=new T.Color(0x060a18);private readonly sky=new T.Color(0x6f86b4);
 private state!:StadiumPyroState;private time=0;private last=performance.now();private raf=0;private dead=false;private readonly observer:{disconnect():void};private newSize=false;
 private eyeAt=V(20,14,-12);private lookAt=V(20,0,-36);private framed=false;private overview=false;private look=0;private dark=0;private readonly fired:{cue:number;at:number;power:number}[]=[];private lead?:Actor;private cheer=0;
 private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 onFrame?:()=>void;/** Whoever has the job sets how fast the crew's clock runs, in small steps. */onClock?:(dt:number,step:(dt:number)=>void)=>void;onGoal?:()=>void;onHands?:(event:HandsEvent)=>void;
 /** The stick, as the job reads it, and what it is moving. */
 hand:HandInput={throttle:0,steer:0,spray:false};you:Hands|null=null;private easy=false;private tape!:T.Group;private arrow!:T.Mesh;private grassAt=-9;private knockAt=-9;
 static async create(host:HTMLElement,state:StadiumPyroState,onDone:(id:string)=>void){
  const [extinguisher,desk]=await Promise.all([kitArt('prolight-crew-extinguisher'),loadPlantArt(KIT_MODEL_URLS['foh-lighting-desk']).catch(()=>new T.Group())]);
  return new StadiumPyroScene(host,state,onDone,flameCase(),extinguisher,desk);
 }
 private constructor(private readonly host:HTMLElement,state:StadiumPyroState,private readonly onDone:(id:string)=>void,flame:T.Object3D,extinguisher:T.Object3D,desk:T.Group){if(import.meta.env.DEV)(window as any).__sp=this;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});keepPicture(this.renderer);Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.12});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D football stadium');host.prepend(this.renderer.domElement);
  this.world.background=this.sky;this.world.environment=yardSky(this.renderer);this.world.environmentIntensity=.22;
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:70});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;this.world.add(this.sun,this.sun.target,this.fill,this.glow);
  this.ground=buildGround(this.world,this.reduced);this.world.add(this.match.group,this.puffs.mesh);this.match.onGoal=()=>{this.cheer=this.time;this.onGoal?.();};
  // Fifteen crew, one for each unit, and the controller on the desk.
  for(let i=0;i<8;i++){const c=makeMojoCrew('effects',2);this.people.push(c);for(const a of c.actors)a.root.children[0].add(headset());}
  const all=this.people.flatMap(c=>c.actors);((all[YOU-1].root.children[0].children[5] as T.Mesh).material as T.MeshStandardMaterial).color.setHex(0xe2452f);
  this.crew=all.slice(0,FLAMES);this.operator=all[FLAMES];this.squad=new Squad(all);this.world.add(this.squad.group);
  this.moves=new MatchMoves(this.verbs,this.crew,this.loaded,{ground:groundAt,around:c=>aroundBlocks(c,BLOCKS)},{units:()=>this.flames,wide:a=>this.matHands.has(a),walls:SOLID.slice(0,6)});
  this.plates=new NumberPlates(TASKS.flame.map(t=>t.label));const units=this.flames;
  for(const t of TASKS.flame){const root=new T.Group(),back=this.plates.plate(t.label,.17),nose=this.plates.plate(t.label,.2);back.rotation.y=PI;back.position.set(-.02,.71,-.2);nose.position.set(0,.36,.195);root.add(back,nose);this.world.add(root);this.kit.set(t.id,root);units.push(root);}
  this.units=new Copies(flame,units);this.world.add(this.units.group);
  for(const t of TASKS.mat){const m=matArt();fiveMats(m.flat,MAT_LONG);this.mats.set(t.id,m);this.kit.set(t.id,m.root);this.world.add(m.root);}
  for(const t of TASKS.extinguisher){const root=new T.Group();root.add(extinguisher.clone(true));this.kit.set(t.id,root);this.world.add(root);}
  const def=vehicleDef(VAN.model);this.rig=new VehicleRig(def,{primary:'#f3f5f7',stripe:'#d8452e'},true);this.rig.root.scale.setScalar(VAN.scale);this.home=V(VAN.x-def.grid[0]/2*VAN.scale,-GROUND_Y*VAN.scale,VAN.tail-def.grid[2]*VAN.scale);this.rig.root.position.copy(this.home);this.rig.setCameraSide(-1);this.rig.setDoorOpenness(1,true);this.world.add(this.rig.root);
  void this.rig.loadFleetModel().then(()=>{if(!this.dead){this.rig.fleetModel?.setVisible('TailLift',false);this.rig.fleetModel?.setShadows(true,true);}}).catch(()=>{});
  this.ramp=vanRamp(VAN.ramp,deck,1.95);this.setRamp(0);this.world.add(this.ramp);
  this.buildDesk(desk);
  const places=Array.from({length:FLAMES},(_,i)=>V(flameX(i+1),NOZZLE.y,LINE_Z+NOZZLE.z));this.jets=flameJets(places,1.45);this.embers=flameJets(places,.2);this.world.add(this.jets.mesh,this.embers.mesh);
  this.buildTape();this.sync(state);
  this.observer=watchView(host,()=>{this.newSize=true;},()=>frameTo(this.camera,host));this.resize();this.raf=requestAnimationFrame(()=>this.loop());
 }
 private buildDesk(desk:T.Group){
  compactPlantProp(desk,true);const b=new T.Box3().setFromObject(desk),s=b.getSize(V(0,0,0)),k=s.x?1.3/Math.max(s.x,s.z):1,table=new T.Group(),steel=new T.MeshStandardMaterial({color:0x2a3038,roughness:.6});
  desk.scale.setScalar(k);desk.position.set(-(b.min.x+b.max.x)/2*k,.76-b.min.y*k,-(b.min.z+b.max.z)/2*k);table.add(desk);box(table,steel,1.5,.05,.8,0,.73,0);for(const x of [-.66,.66])for(const z of [-.32,.32])box(table,steel,.05,.72,.05,x,.36,z);
  table.position.set(CONSOLE.x,0,CONSOLE.z);table.rotation.y=PI;this.world.add(table);const a=this.operator;a.root.position.set(CONSOLE.x,0,CONSOLE.z-.72);a.root.rotation.y=0;a.pose(0,false,0,.75,.84);
 }
 /** 0 down on the ground, 1 stowed in the back of the van. */
 private setRamp(u:number){this.ramp.rotation.set(0,-PI/2,0);this.ramp.rotateZ(-Math.atan2(deck,VAN.ramp)*(1-u));this.ramp.position.set(VAN.x,lerp(deck/2-.022,deck-.03,u),VAN.tail+VAN.ramp*(.5-u));}
 // ---- where everything rests ---------------------------------------------
 private rest(t:Task,place:Place){
  const root=this.kit.get(t.id)!,at=restAt(t,place,cameBack(this.state)),m=this.mats.get(t.id);
  if(m){this.layMat(m,t,place==='mark'?1:0,at);return;}
  root.position.set(at.x,at.y,at.z);root.rotation.set(0,at.yaw,0);
 }
 private layMat(m:Mat,t:Task,u:number,at=restAt(t,'mark')){
  const l=MAT_LONG,r=MAT_SIZE.roll;m.flat.visible=u>0;m.roll.visible=u<1;m.root.rotation.set(0,0,0);
  if(u===0){m.root.position.set(at.x,at.y+r,at.z);m.roll.position.set(0,0,0);m.roll.rotation.y=0;m.roll.scale.setScalar(1);return;}
  const k=Math.max(.3,Math.sqrt(1-u*.92)),x=flameX((t.n-1)*5+3);m.root.position.set(x-l/2,0,LINE_Z);unrolled(m.flat,u*l);m.roll.rotation.y=PI/2;m.roll.scale.set(1,k,k);m.roll.position.set(u*l,r*k,0);
 }
 /** Where crew member `n` stands when nobody has asked them for anything. */
 private post(n:number):{at:Point;face:number;away?:boolean}{
  const s=this.state,i=stageAt(s.stage),after=(id:string)=>i<0||i>=stageAt(id),t=TASKS.flame.find(t=>t.n===n)!,[rx,rz]=readyAt(n);
  if(s.stage===COMPLETE||s.stage==='stand-by'&&s.cue===0)return {at:[0,-90-n*2],face:0,away:true};
  if(!after('stand-by'))return {at:waitAt(n),face:PI};
  const place=placeOf(s,t);
  if(!after('stand-back')||s.stage==='stand-back'&&s.cue===0||after('wheel-out')&&place==='mark')return place==='mark'?{at:[flameX(n),LINE_Z-GRIP],face:0}:{at:[rx,rz-GRIP],face:0};
  if(!after('wheel-out'))return {at:clearAt(n),face:0};
  return place==='ready'?{at:[rx,rz+GRIP],face:PI}:{at:gatherAt([...TASKS.flame].reverse().indexOf(t)),face:PI};
 }
 /** Everything not in somebody's hands stands where the saved job says. */
 sync(s:StadiumPyroState){
  const was=this.state?.stage;this.state=s;for(const t of KIT_TASKS)if(!this.working.has(t.id))this.rest(t,placeOf(s,t));
  for(const n of stillLit(s))this.burning[n-1]=1;
  if(was===s.stage)return;
  const i=stageAt(s.stage),after=(id:string)=>i<0||i>=stageAt(id);this.look=0;this.overview=false;
  if(was===undefined){
   this.posts();
   if(after('stand-by'))s.stage==='stand-by'&&s.cue===0?this.ground.crowd.empty():this.ground.crowd.fill();
   if(after('hold')&&!after('check'))this.match.walkOut(60);else if(s.stage==='walk-out'&&s.cue)this.match.walkOut(5+s.cue*6);
   this.dark=after('stand-by')?1:0;if(s.stage===COMPLETE)this.vanGone();if(s.stage===COMPLETE&&s.ending==='football')this.takeSeat(true);
  }
  if(s.stage==='wheel-out'&&was!==undefined)this.toUnits();
  if(after('check'))this.match.play();
 }
 private posts(){this.crew.forEach((a,k)=>{const p=this.post(k+1);a.root.visible=!p.away;this.verbs.place(a,p.at[0],p.at[1],p.face);});}
 /** Straight to a later moment of the shift, as if the save had been opened there. Only ever in the dark. */
 cut(s:StadiumPyroState){
  for(const g of [this.gate,this.crossing,this.round])g.clear();for(const c of [this.busy,this.working,this.loaded,this.matHands])c.clear();this.queue.length=0;this.stacking=null;this.leaving=undefined;this.you=null;this.moves.forget();this.easy=false;
  this.sync(s);this.busy.clear();this.posts();if(s.stage===COMPLETE)this.vanGone();this.framed=false;
 }
 /** Time nobody is shown: the work goes on as it would, unseen. */
 hurry(dt:number){this.time+=dt;this.advance(dt);}
 /** The next picture goes straight to where it should look. */
 reframe(){this.framed=false;}
 /** Nobody left out by the units: the first cue waits for this. */
 get lineClear():boolean{return this.crew.every(a=>!a.root.visible||!this.busy.has(a)||a.root.position.z<-31.5);}
 get claimed():string[]{return [...new Set([...this.queue.map(q=>q.task.id),...this.working])];}
 get idle(){return !this.busy.size&&!this.queue.length;}
 // ---- work ---------------------------------------------------------------
 /** Whose job it is: everybody has their own unit, the front row do the rest. */
 private get me(){return this.crew[YOU-1];}
 /** Onto the van: you bring the second mat, and nobody carries just before their own unit is due. */
 private who(t:Task,hands=false):Actor{if(hands)return this.me;if(this.state.stage==='load'&&t.kit!=='flame')return this.crew[(t.kit==='mat'?[2,YOU,4]:[3,1,5])[t.n-1]-1];if(t.kit==='spot'&&this.state.hands)return this.crew[t.n<=YOU?0:2];return this.crew[(t.kit==='mat'?t.n:t.kit==='extinguisher'?[4,5,2][t.n-1]:t.kit==='spot'?Math.floor((t.n-1)/5)+1:t.n)-1];}
 begin(task:Task,hands=false){const s=this.state.stage;if(hands&&s==='load'&&task.kit==='flame'&&task.n!==YOU)this.toGather(task.n);this.queue.push({task,hands,turn:this.usesVan(task,s)?this.gate.ticket():task.kit==='flame'?(s==='wheel-out'&&goesLeft(task.n)?this.round:this.crossing).ticket():0});this.working.add(task.id);}
 private usesVan(t:Task,stage:string){return stage==='setup'&&t.kit==='flame'||stage==='mats'||stage==='load';}
 private dispatch(){for(let i=0;i<this.queue.length;i++){const {task,turn,hands}=this.queue[i],a=this.who(task,hands);if(this.busy.has(a))continue;this.queue.splice(i--,1);this.busy.set(a,this.script(task,a,turn,hands));}}
 private script(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const s=this.state.stage;
  if(t.kit==='tick')return this.lookOver(t,a);if(t.kit==='spot')return this.putOut(t,a);
  if(t.kit!=='flame')return s==='mats'?this.bringOut(t,a,turn,hands):s==='mats-out'?this.bringBack(t,a,hands):this.stow(t,a,turn,hands);
  return s==='setup'?this.offVan(t,a,turn,hands):s==='push-on'?this.pushOn(t,a,turn,hands):s==='wheel-out'?this.wheelOut(t,a,turn,hands):this.ontoVan(t,a,turn,hands);
 }
 /** The piece is down: count it now, not when the crew have strolled back. */
 private finish(t:Task){this.working.delete(t.id);if(!this.state.done.includes(t.id))this.onDone(t.id);}
 /** Line up beside the foot of the van's ramp, moving up as the one in front goes. */
 private *lineUp(a:Actor,turn:number):Script{
  const {x,z}=a.root.position;const front=z<-30.5;
  // Straight in when the ramp is free, on the near side of anyone still queueing.
  if(x<26&&this.gate.open(turn)){yield* this.moves.walk(a,[...(front?[[x,OVER_Z]]:[[x,-28.9],[26.3,-28.9]]) as Point[],[front?25.9:26.3,OVER_Z],[25.9,-33.8]],null,2.9);return;}
  if(x<26){yield* wait(this.gate.ahead(turn)*.8);yield* this.moves.walk(a,[...(front?[[x,OVER_Z],[26.8,OVER_Z]]:[[x,-28.9],[27.4,-28.9]]) as Point[],[29.2,-31.4]],null,2.8);}
  while(!this.gate.open(turn)){const n=this.gate.ahead(turn);if(n>3){yield;this.verbs.step(a);continue;}yield* this.whileStill(()=>this.gate.ahead(turn)===n,this.moves.walk(a,[[VAN.x+2.2,-35.35+n*.95]],PI));while(!this.gate.open(turn)&&this.gate.ahead(turn)===n){yield;this.verbs.step(a);}}
 }
 /** Goes on only while it still makes sense: the place in the line belongs to the next one as soon as the line moves up. */
 private *whileStill(so:()=>boolean,script:Script):Script{let r=script.next();while(!r.done&&so()){const dt=yield;r=script.next(dt);}}
 private *toWait(a:Actor,n:number,from:'bay'|'pitch'):Script{const [x,z]=waitAt(n),wall:Point=[AISLE.down,BACK_Z];yield* this.moves.walk(a,z<-30.5?[wall,[x,BACK_Z],[x,z]]:[...(from==='bay'?[wall]:[]),[17,-28.9],[x,-28.9],[x,z]],PI,2.5);}
 private *hold(a:Actor,kit:T.Object3D):Script{this.loaded.add(a);yield* this.moves.takeHold(a,kit,HOLD);}
 private *drop(a:Actor,kit:T.Object3D):Script{yield* this.moves.letGo(a,kit,HOLD);this.loaded.delete(a);}
 private *offVan(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const g=this.gate,kit=this.kit.get(t.id)!,[x,z]=readyAt(t.n),lane=z-AISLE.behind,fz=FOOT[1];
  yield* this.lineUp(a,turn);yield* this.moves.walk(a,[[kit.position.x,fz+.2],this.moves.behind(kit,HOLD)],PI,3);
  yield* this.hold(a,kit);g.set(turn,kit);const near=()=>this.crowded(g,turn,kit);yield* this.moves.roll(a,kit,HOLD,[[kit.position.x,fz]],2.3,true,false,near);yield* this.moves.swing(a,kit,HOLD,-PI/2);g.done();
  yield* this.push(hands,t,a,kit,[[AISLE.up,fz],[AISLE.up,lane],[x,lane],[x,z]],0,2.5,near);yield* this.moves.swing(a,kit,HOLD,0);g.set(turn,null);yield* this.drop(a,kit);this.finish(t);
  yield* this.moves.walk(a,[[x,lane],[AISLE.down,lane]],null,hands?2.9:2.4);if(hands&&this.queue.some(q=>q.hands))yield* this.moves.walk(a,[[AISLE.down,-32.1]],null,2.9);else yield* this.toWait(a,hands?YOU:t.n,'bay');
 }
 /** Somebody earlier in the line is right ahead, and not themselves waiting for this one. */
 private crowded(g:Turnstile,turn:number,kit:T.Object3D){return g.crowded(turn,kit.position,undefined,o=>this.moves.mustGo(kit,o));}
 private *pushOn(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const g=this.crossing,kit=this.kit.get(t.id)!,x=flameX(t.n);yield* this.hold(a,kit);while(this.crowded(g,turn,kit)){yield;this.moves.still(a,kit,HOLD);}g.set(turn,kit);
  yield* this.push(hands,t,a,kit,[[kit.position.x,LANE_Z],[x,LANE_Z],[x,LINE_Z]],0,2.9,()=>this.crowded(g,turn,kit));yield* this.moves.swing(a,kit,HOLD,0);g.set(turn,null);yield* this.drop(a,kit);this.finish(t);
 }
 private *wheelOut(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const left=goesLeft(t.n),g=left?this.round:this.crossing,kit=this.kit.get(t.id)!,[x,z]=readyAt(t.n),near=()=>this.crowded(g,turn,kit);yield* this.moves.walk(a,[this.moves.behind(kit,HOLD)],0);yield* this.hold(a,kit);while(near()){yield;this.moves.still(a,kit,HOLD);}g.set(turn,kit);
  yield* this.moves.roll(a,kit,HOLD,[[kit.position.x,LANE_Z]],1.7,true,false,near);yield* this.moves.swing(a,kit,HOLD,left?-PI/2:PI/2);
  yield* this.push(hands,t,a,kit,left?leftWay(t.n):[[x,LANE_Z],[x,z]],PI,left?3.1:2.9,near);yield* this.moves.swing(a,kit,HOLD,PI);g.set(turn,null);yield* this.drop(a,kit);this.finish(t);
 }
 private *ontoVan(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const g=this.gate,kit=this.kit.get(t.id)!,at=restAt(t,'van'),near=()=>this.crowded(g,turn,kit);
  if(hands){const [hx,hz]=this.moves.behind(kit,HOLD);if(Math.hypot(a.root.position.x-hx,a.root.position.z-hz)>.2)yield* this.moves.walk(a,[...this.outOfBay(a),[hx,-31.9],[hx,hz]],PI,2.9);}
  yield* this.hold(a,kit);/* nobody backs out across one still on its way past */while(near()||!hands&&!g.mayJoin(turn,kit.position.x,VAN.x)){yield;this.moves.still(a,kit,HOLD);}g.set(turn,kit);yield* this.moves.roll(a,kit,HOLD,[[kit.position.x,LOAD_Z]],1.7,true,false,near);yield* this.moves.swing(a,kit,HOLD,PI/2);
  if(!hands&&kit.position.x<25.4)yield* this.moves.roll(a,kit,HOLD,[[25.5,LOAD_Z]],2.6,false,true,near);// Next up stands square to the ramp, just off the foot of it, while the one in front walks out past.
  if(!hands){while(g.ahead(turn)>1){yield;this.moves.still(a,kit,HOLD);}if(!g.open(turn)){while(near()){yield;this.moves.still(a,kit,HOLD);}yield* this.moves.roll(a,kit,HOLD,[[at.x-.1,LOAD_Z],[at.x,LOAD_Z-1]],2.6,false,true,near);yield* this.moves.swing(a,kit,HOLD,PI);}}
  yield* g.wait(turn,()=>this.moves.still(a,kit,HOLD));if(!hands&&at.x>VAN.x+.3)yield* wait(.25);
  const on:Point[]=[...(kit.position.z>LOAD_Z-.5?[[at.x-.1,LOAD_Z],[at.x,LOAD_Z-1.1]]:[]) as Point[],[at.x,FOOT[1]]];
  if(hands){yield* this.push(hands,t,a,kit,on,PI,2.8);yield* this.moves.roll(a,kit,HOLD,[[at.x,at.z]],2.7);}else yield* this.moves.roll(a,kit,HOLD,[...on,[at.x,at.z]],2.8);yield* this.moves.swing(a,kit,HOLD,at.yaw);g.set(turn,null);yield* this.drop(a,kit);kit.position.y=at.y;kit.rotation.x=0;this.finish(t);
  yield* this.moves.walk(a,[[at.x,FOOT[1]]],null,3);g.done();yield* this.moves.walk(a,[[OFF_X,FOOT[1]+.05],[OFF_X,-33]],null,3);if(hands&&this.queue.some(q=>q.hands))return;const n=hands?YOU:t.n,i=[...TASKS.flame].reverse().findIndex(x=>x.n===n),[x,z]=gatherAt(i),via=i<8?-28.6:-27.5;yield* this.moves.walk(a,[[28.6,via],[x,via],[x,z]],PI,2.5);
 }
 /** Out from between the rows by the nearer aisle, before crossing in front of them. */
 private outOfBay(a:Actor):Point[]{const {x,z}=a.root.position;if(z>-32.6||x>25.4)return [];const aisle=x>21.6?AISLE.up:AISLE.down,mid=z>-34.1?-33:z>-36.9?-35.8:z>-39.7?-38.6:-41.5;return [[x,mid],[aisle,mid],[aisle,-32.1]];}
 /** Whoever's unit the player has taken goes over to watch by the pitch. */
 private toGather(n:number){const a=this.crew[n-1],[x,z]=gatherAt([...TASKS.flame].reverse().findIndex(t=>t.n===n)),row=readyAt(n)[1];this.send(n,0,[...(row<-34.6?[[a.root.position.x,row+1.55],[AISLE.down,row+1.55],[AISLE.down,-32.1]]:[[a.root.position.x,-31.9]]) as Point[],[x,-31.6],[x,z]],PI,2.4);}
 // ---- in the player's hands ----------------------------------------------
 /** Roll it there: the player steers, or whoever has hold of it knows the way. */
 private *push(hands:boolean,t:Task,a:Actor,kit:T.Object3D,route:readonly Point[],yaw:number,speed:number,near=()=>false):Script{
  let way:readonly Point[]=route;if(hands){const [x,z]=route.at(-1)!;kit.rotation.order='YXZ';
   way=yield* this.steer({kind:'push',label:t.label,actor:a,body:{x:kit.position.x,z:kit.position.z,yaw:kit.rotation.y,speed:0},gait:PUSH,size:.34,route:[...route],goal:{x,z,yaw},own:kit,clock:0,hiss:false},b=>{kit.position.set(b.x,0,b.z);kit.rotation.set(0,b.yaw,0);this.moves.still(a,kit,HOLD);});}
  if(way.length)yield* this.moves.roll(a,kit,HOLD,way,speed,false,true,near);yield* this.moves.swing(a,kit,HOLD,yaw);
 }
 /** The same for something in the arms. */
 private *haul(hands:boolean,t:Task,a:Actor,route:readonly Point[],yaw:number):Generator<void,readonly Point[],number>{
  if(!hands)return route;const kit=this.kit.get(t.id)!,p=a.root.position,[x,z]=route.at(-1)!;
  return yield* this.steer({kind:'carry',label:t.label,actor:a,body:{x:p.x,z:p.z,yaw:a.root.rotation.y,speed:0},gait:CARRY,size:.29,route:[...route],goal:{x,z,yaw},own:kit,clock:0,hiss:false},b=>{p.set(b.x,groundAt(b.x,b.z),b.z);a.root.rotation.y=b.yaw;this.moves.carryStep(a,kit,this.lift(t));});
 }
 /** Everything near enough to walk into, bar what is in hand. */
 private rounds(h:Hands):Round[]{
  const out:Round[]=[],near=(p:T.Vector3)=>Math.abs(p.x-h.body.x)<3&&Math.abs(p.z-h.body.z)<3;
  for(const t of TASKS.flame){const k=this.kit.get(t.id)!;if(k!==h.own&&k.position.y<.1&&near(k.position))out.push({x:k.position.x,z:k.position.z,r:.27});}
  for(const o of this.crew)if(o!==h.actor&&o.root.visible&&near(o.root.position))out.push({x:o.root.position.x,z:o.root.position.z,r:.2});return out;
 }
 /** One step under the stick: move, keep off things and off the grass. */
 private handle(h:Hands,dt:number){
  const slow=h.fit&&h.fit.off<1?.5:1,moved=drive(h.body,this.hand,{...h.gait,forward:h.gait.forward*slow},dt),{body,hit}=clear(h.goal?guide(moved,h.goal,dt):moved,this.rounds(h),SOLID,h.size,h.kind==='push'?GRIP:0);
  if(hit>.7&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.onHands?.('knock');}
  // With an extinguisher you stay behind the units, on the crew's side of them.
  if(h.kind==='spray')body.z=Math.min(body.z,LINE_Z-.78);
  if(body.z>GRASS_Z){body.z=GRASS_Z;if(this.time-this.grassAt>6&&Math.abs(body.speed)>.4){this.grassAt=this.time;this.onHands?.('grass');}}
  h.body=body;h.clock+=dt;
  while(h.route.length>1){const [a,b]=h.route,d=(p:Point)=>Math.hypot(p[0]-body.x,p[1]-body.z);if(d(a)<1.3||d(b)<Math.hypot(a[0]-b[0],a[1]-b[1])*.96)h.route.shift();else break;}
  if(h.goal)h.fit=fit(body,h.goal);
 }
 /** Theirs until it sits on the tape. Hands back whatever is left of the way if the crew are told to finish it. */
 private *steer(h:Hands,pose:(b:Body)=>void):Generator<void,readonly Point[],number>{
  h.fit=fit(h.body,h.goal!);if(!this.state.hands)return h.route;this.you=h;this.easy=false;this.look=0;this.onHands?.('yours');let on=0;
  while(!this.easy){const dt=yield;this.handle(h,dt);pose(h.body);on=h.fit!.on&&Math.abs(h.body.speed)<1?on+dt:0;if(on>.18)break;}
  const {fit:f,body:from,goal:g}=h;if(this.easy){this.easy=false;this.you=null;return h.route;}
  this.onHands?.(f!.bang?'bang':'down');yield* tween(.3,u=>pose({x:lerp(from.x,g!.x,u),z:lerp(from.z,g!.z,u),yaw:spin(from.yaw,g!.yaw,u),speed:0}));this.you=null;return [];
 }
 /** Let the crew finish what is in hand. */
 letCrew(){this.easy=true;}
 /** Hands on or just watching, from now on; whatever is on its way to the player goes to the crew. */
 setHands(hands:boolean){this.state={...this.state,hands};if(!hands)this.letCrew();}
 /** Go round the rows yourself: stand by each one and it gets its tick. */
 startRounds(){if(!this.busy.has(this.me)&&!this.you)this.busy.set(this.me,this.goRound());}
 private *goRound():Script{
  const a=this.me,p=a.root.position,h:Hands={kind:'rounds',label:'',actor:a,body:{x:p.x,z:p.z,yaw:a.root.rotation.y,speed:0},gait:CARRY,size:.27,route:[],clock:0,hiss:false};this.you=h;this.easy=false;this.look=0;this.onHands?.('yours');let dwell=0,at='';
  while(this.state.stage==='check'&&!this.easy){
   const dt=yield;this.handle(h,dt);p.set(h.body.x,0,h.body.z);a.root.rotation.y=h.body.yaw;this.verbs.step(a);
   const rows=TASKS.tick.filter(t=>!this.state.done.includes(t.id)&&!this.working.has(t.id)).map(t=>{const [x,z]=readyAt(t.n);return {t,x,z,mid:z+1.72,d:Math.hypot(x-p.x,z-p.z)};});if(!rows.length)continue;
   // The arrow keeps to the gangways: along this one first, then round by the aisle.
   const to=rows.reduce((a,b)=>Math.abs(b.mid-p.z)*3+Math.abs(b.x-p.x)<Math.abs(a.mid-p.z)*3+Math.abs(a.x-p.x)?b:a),here=Math.abs(to.mid-p.z)<.9,aisle=Math.abs(p.x-AISLE.down)<Math.abs(p.x-AISLE.up)?AISLE.down:AISLE.up;
   h.route=[here?[to.x,to.mid]:Math.abs(p.x-aisle)<.7?[aisle,to.mid]:[aisle,-38.38+2.8*Math.round((p.z+38.38)/2.8)]];
   const f=V(Math.sin(h.body.yaw),0,Math.cos(h.body.yaw)),seen=rows.filter(r=>r.d<1.95&&(f.x*(r.x-p.x)+f.z*(r.z-p.z))/r.d>-.25).sort((a,b)=>a.d-b.d)[0];
   if(seen){dwell=at===seen.t.id?dwell+dt:0;at=seen.t.id;if(dwell>.32){dwell=0;const o=this.crew[seen.t.n-1];if(o!==a&&!this.busy.has(o))this.busy.set(o,this.thumbsUp(o));this.finish(seen.t);}}
  }
  this.easy=false;this.you=null;
 }
 private *thumbsUp(a:Actor):Script{const up=():T.Vector3[]=>[V(-.17,.8,.08),V(.3,1.45,.24)];yield* tween(.22,u=>this.verbs.step(a,0,u,.9,up()));yield* wait(.5);yield* tween(.25,u=>this.verbs.step(a,0,1-u,.9,up()));}
 /** An extinguisher on the run: by its handle in the right hand, the hose out in the left when `raise` is up. */
 private aim(a:Actor,kit:T.Object3D,raise:number,side=1){
  const y=a.root.rotation.y,p=a.root.position,f=V(Math.sin(y),0,Math.cos(y)),at=(right:number,up:number,ahead:number)=>V(p.x-Math.cos(y)*right+f.x*ahead,p.y+up,p.z+Math.sin(y)*right+f.z*ahead),was=this.moves.inArms(a,.62);
  kit.position.lerpVectors(was,at(.29,.36,.1),side);kit.rotation.set(0,y,0);this.verbs.step(a,0,1,.85,this.verbs.wrists(a,[kit.position.clone().setY(kit.position.y+.5),at(lerp(-.24,-.03,raise),lerp(.84,1.02,raise),lerp(.1,.44,raise))]));
 }
 /** Run on with an extinguisher and find the ones still going, against the clock. */
 startRun(){if(!this.busy.has(this.me)&&!this.you)this.busy.set(this.me,this.runOn());}
 /** Close to a flame the feet slow down and the nozzle finds it, unless the player is steering hard. */
 private steady(h:Hands,dt:number){
  const b=h.body,near=stillLit(this.state).map(n=>{const dx=flameX(n)-b.x,dz=LINE_Z-b.z;return {d:Math.hypot(dx,dz),by:Math.atan2(Math.sin(Math.atan2(dx,dz)-b.yaw),Math.cos(Math.atan2(dx,dz)-b.yaw))};}).filter(o=>o.d<3.1&&Math.abs(o.by)<1.25).sort((x,y)=>x.d-y.d)[0];
  h.gait=near?{...RUN,forward:near.d<1.35?.7:1.9,turn:2.2}:RUN;if(near&&Math.abs(this.hand.steer)<.6)h.body={...b,yaw:b.yaw+clamp(near.by,-dt*2.4,dt*2.4)};
 }
 private *runOn():Script{
  const a=this.me,p=a.root.position,e=TASKS.extinguisher[1],kit=this.kit.get(e.id)!,at=restAt(e,'mark'),up=this.lift(e),home=this.post(YOU);this.working.add(e.id);
  yield* this.moves.walk(a,[[p.x+.62,p.z],[p.x+.62,-31.8],[17.4,-30.3],[at.x,WALK_Z],[at.x,at.z+.42]],PI,4.2);this.loaded.add(a);yield* this.moves.pickUp(a,kit,up);yield* tween(.25,u=>this.aim(a,kit,0,u));yield* this.moves.walk(a,[[at.x-.4,LANE_Z]],-PI/2,3,()=>this.aim(a,kit,0));
  const h:Hands={kind:'spray',label:'',actor:a,body:{x:p.x,z:p.z,yaw:a.root.rotation.y,speed:0},gait:RUN,size:.28,route:[],own:kit,clock:0,hiss:false};this.you=h;this.easy=false;this.look=0;this.onHands?.('yours');let puff=0,helped=false,raise=0;
  while(this.state.stage==='still-alight'&&!this.easy){
   const dt=yield;this.steady(h,dt);this.handle(h,dt);const b=h.body,f=V(Math.sin(b.yaw),0,Math.cos(b.yaw));p.set(b.x,0,b.z);a.root.rotation.y=b.yaw;raise=lerp(raise,Number(this.hand.spray),Math.min(1,dt*12));this.aim(a,kit,raise);
   if(this.hand.spray!==h.hiss){h.hiss=this.hand.spray;this.onHands?.('hiss');}
   puff-=dt;if(h.hiss&&puff<0){puff=.045;const side=(n:number)=>Math.sin(this.time*n)*.35;this.puffs.puff(V(b.x+f.x*.6,1.0,b.z+f.z*.6),V(f.x*3.6+side(31),.05,f.z*3.6+side(37)),.75,.85);}
   const lit=stillLit(this.state);for(const n of lit){if(this.working.has(TASKS.spot[n-1].id))continue;const x=flameX(n);if(h.hiss&&inSpray(b,x,LINE_Z)){this.burning[n-1]-=dt/.9;if(this.burning[n-1]<=0){this.burning[n-1]=0;this.finish(TASKS.spot[n-1]);}}else this.burning[n-1]=Math.min(1,this.burning[n-1]+dt*.22);}
   // Eyes first; a hint only for anybody still hunting.
   const near=lit.map(flameX).sort((x,y)=>Math.abs(x-b.x)-Math.abs(y-b.x))[0];h.route=near!==undefined&&h.clock>6?[[near,LINE_Z]]:[];
   if(h.clock>RUN_ON&&!helped){helped=true;this.onHands?.('help');}
  }
  this.easy=false;this.you=null;if(h.hiss){h.hiss=false;this.onHands?.('hiss');}
  const carry=()=>this.aim(a,kit,0);yield* this.moves.walk(a,[[p.x,WALK_Z],[at.x,WALK_Z],[at.x,at.z+.42]],PI,3.2,carry);yield* this.moves.setDown(a,kit,V(at.x,0,at.z),0);this.loaded.delete(a);this.working.delete(e.id);
  yield* this.moves.walk(a,[[17.2,-29.9],[home.at[0]+.62,-31.8],[home.at[0]+.62,home.at[1]],home.at],home.face,2.8);
 }
 /** Tape on the ground where the piece goes, and an arrow that points the way. */
 private buildTape(){
  const g=new T.Group(),m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false}),strip=(w:number,d:number,x:number,z:number)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),m);o.position.set(x,.03,z);g.add(o);};
  for(const s of [-1,1]){strip(.07,1,s*.46,0);strip(.99,.07,0,s*.5);}const tip=(z:number)=>{const s=new T.Shape([new T.Vector2(-.24,-.1),new T.Vector2(0,.14),new T.Vector2(.24,-.1),new T.Vector2(.24,-.19),new T.Vector2(0,.05),new T.Vector2(-.24,-.19)]),o=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),m);o.position.set(0,.03,z);(o.material as T.Material).side=T.DoubleSide;g.add(o);};tip(-.12);tip(.16);
  g.visible=false;this.tape=g;const s=new T.Shape([new T.Vector2(-.2,-.25),new T.Vector2(0,.4),new T.Vector2(.2,-.25),new T.Vector2(0,-.12)]);this.arrow=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}));this.arrow.visible=false;this.world.add(g,this.arrow);
 }
 private pointTheWay(){
  const h=this.you,g=h?.goal;this.tape.visible=!!g;if(g){this.tape.position.set(g.x,0,g.z);this.tape.rotation.y=g.yaw;const m=(this.tape.children[0] as T.Mesh).material as T.MeshBasicMaterial;m.color.setHex(h!.fit?.on?0x5df09a:0xffcf59);m.opacity=this.reduced?.95:.75+.25*Math.sin(this.time*5);}
  const to=h?.route[0];this.arrow.visible=!!to&&!(h!.fit&&h!.fit.off<1.3);if(to&&h){const dx=to[0]-h.body.x,dz=to[1]-h.body.z,d=Math.hypot(dx,dz)||1,o=Math.min(1.25,d*.8);this.arrow.position.set(h.body.x+dx/d*o,.05,h.body.z+dz/d*o);this.arrow.rotation.y=Math.atan2(dx,dz);}
 }
 /** Rolled mats go across the arms, an extinguisher by its handle in front. */
 private lift=(t:Task)=>t.kit==='mat'?.98:.62;
 private *carryTo(t:Task,a:Actor,corners:readonly Point[],face:number,to:T.Vector3,yaw:number,speed=2.1):Script{
  const kit=this.kit.get(t.id)!,h=this.lift(t);yield* this.moves.walk(a,corners,face,speed,()=>this.moves.carryStep(a,kit,h));yield* this.moves.turn(a,face,()=>this.moves.carryStep(a,kit,h));yield* this.moves.setDown(a,kit,to,yaw);this.loaded.delete(a);this.matHands.delete(a);
 }
 private *bringOut(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const kit=this.kit.get(t.id)!,p=kit.position,g=this.gate,at=restAt(t,'mark'),mat=t.kit==='mat';yield* this.lineUp(a,turn);yield* this.moves.walk(a,[[VAN.x,FOOT[1]],[VAN.x,VAN.tail],[p.x*.75+VAN.x*.25,p.z+.5]],PI);
  this.loaded.add(a);if(t.kit==='mat')this.matHands.add(a);yield* this.moves.pickUp(a,kit,this.lift(t));
  const h=this.lift(t),carry=()=>this.moves.carryStep(a,kit,h);yield* this.moves.walk(a,[[VAN.x,VAN.tail],[VAN.x,-34.6]],null,2.2,carry);g.set(turn,null);g.done();
  if(mat){const x=at.x-MAT_LONG/2;yield* this.carryTo(t,a,yield* this.haul(hands,t,a,[[27,-33],[27,LANE_Z],[x-.55,LANE_Z],[x-.55,LINE_Z]],PI/2),PI/2,V(x,MAT_SIZE.roll,LINE_Z),PI/2);yield* this.unroll(a,t,0,1);}
  else yield* this.carryTo(t,a,yield* this.haul(hands,t,a,[[27,-33],[27,LANE_Z],[at.x,LANE_Z],[at.x,at.z+.42]],PI),PI,V(at.x,0,at.z),0);
  this.finish(t);yield* this.moves.walk(a,[[a.root.position.x,mat?WALK_Z:LANE_Z],[13.8,mat?WALK_Z:LANE_Z],[17,-28.4]],null,2.5);yield* this.toWait(a,this.crew.indexOf(a)+1,'pitch');
 }
 /** One at a time at the pile of mats. */
 private stacking:Actor|null=null;
 /** Somebody else is still standing there. */
 private taken(a:Actor,x:number,z:number){return this.crew.some(o=>o!==a&&o.root.visible&&Math.hypot(o.root.position.x-x,o.root.position.z-z)<1.7);}
 /** The next mat along is on its way down right where this one ends: whoever has it in their arms needs the room first. */
 private nextComing(t:Task,x:number){const k=TASKS.mat.some(m=>m.n===t.n+1)&&this.kit.get('mat-'+(t.n+1)),end=flameX(t.n*5+3)-MAT_LONG/2;return !!k&&k.position.y>.5&&k.position.z>LANE_Z-1&&Math.abs(k.position.x-end)<2.5&&x>end-2&&x<end-1.1;}
 private *unroll(a:Actor,t:Task,from:number,to:number):Script{const m=this.mats.get(t.id)!,l=MAT_LONG,x0=flameX((t.n-1)*5+3)-l/2,dir=to>from?1:-1;this.loaded.add(a);a.root.rotation.y=dir*PI/2;let far=0;
  // On their knees at a walk, waiting for anybody still at the end of it.
  while(far<l){const dt=yield,on=Math.min(l,far+1.5*dt*Math.min(1,.3+far*1.5,.3+(l-far)*1.5)),k0=lerp(from,to,on/l);if(this.moves.free(a,x0+k0*l-dir*.55,LINE_Z,ROOM)&&!(dir>0&&this.nextComing(t,x0+k0*l)))far=on;const u=far/l,k=Math.max(.002,lerp(from,to,u));this.layMat(m,t,k);const x=x0+k*l;a.root.position.set(x-dir*.55,0,LINE_Z);const y=.16*Math.max(.3,Math.sqrt(1-k*.92))+.09;this.verbs.step(a,.95,1,.3,this.verbs.wrists(a,[V(x-dir*.1,y,LINE_Z-.2),V(x-dir*.1,y,LINE_Z+.2)]));}yield* tween(.25,u=>this.verbs.step(a,.95*(1-u),1-u,.6));this.loaded.delete(a);}
 /** The next mat along is nearly rolled up, or lies there in a roll, right where this end is. */
 private rolledUpBy(n:number){const t=TASKS.mat.find(m=>m.n===n),m=t&&this.mats.get(t.id);return !!m&&this.working.has(t.id)&&m.root.position.z>LINE_Z-1&&m.roll.position.x<MAT_LONG*.6;}
 private *bringBack(t:Task,a:Actor,hands:boolean):Script{
  const kit=this.kit.get(t.id)!,at=restAt(t,'yard'),home=this.post(this.crew.indexOf(a)+1),out=this.outOfBay(a);if(a===this.me)yield* this.moves.walk(a,out,null,2.8);const x=a.root.position.x;
  if(t.kit==='mat'){const x0=flameX((t.n-1)*5+3)-MAT_LONG/2;yield* this.moves.walk(a,[[x,OUT_Z],[x0+MAT_LONG+.55,OUT_Z]],null,2.8);while(this.rolledUpBy(t.n+1)){yield;this.verbs.step(a);}yield* this.moves.walk(a,[[x0+MAT_LONG+.55,LINE_Z]],-PI/2,2.8);yield* this.unroll(a,t,1,0);const m=this.mats.get(t.id)!;this.layMat(m,t,0,{x:x0,y:0,z:LINE_Z,yaw:0});kit.rotation.y=PI/2;yield* this.moves.walk(a,[[x0+.42,LINE_Z]],-PI/2,1.2);
   this.loaded.add(a);if(t.kit==='mat')this.matHands.add(a);yield* this.moves.pickUp(a,kit,this.lift(t));const carry=()=>this.moves.carryStep(a,kit,this.lift(t));if(!hands){yield* this.moves.walk(a,[[x0,LANE_Z],[28.9,LANE_Z],[29.1,-29.9]],null,2.4,carry);while(this.stacking||this.taken(a,at.x,at.z+.4)){yield;carry();}this.stacking=a;}
   yield* this.carryTo(t,a,yield* this.haul(hands,t,a,[...(hands?[[x0,LANE_Z],[28.9,LANE_Z]]:[]) as Point[],[29.3,-30.7],[at.x,-31.6],[at.x,at.z+.42]],PI),PI,V(at.x,MAT_SIZE.roll,at.z),0,2.4);}
  else{yield* this.moves.walk(a,[[x,-31.9],[kit.position.x,WALK_Z],[kit.position.x,kit.position.z+.42]],PI,2.6);this.loaded.add(a);yield* this.moves.pickUp(a,kit,this.lift(t));yield* this.carryTo(t,a,[[kit.position.x,LANE_Z],[28.8,LANE_Z],[29.4,-32],[at.x+.42,at.z]],-PI/2,V(at.x,0,at.z),at.yaw,2.4);}
  this.finish(t);if(this.stacking===a){yield* this.moves.walk(a,[[29.2,-32.8]],null,2.4);this.stacking=null;}yield* this.moves.walk(a,[...(t.kit==='mat'?[[28.6,-32.8],[28,-32.7]]:[[29.5,-32.6],[28,-32.4]]) as Point[],[26.6,-31.7],...(a===this.me?[[AISLE.down,-31.8],[AISLE.down,home.at[1]+.85],[home.at[0],home.at[1]+.85]]:[[home.at[0],-31.8]]) as Point[],home.at],home.face,2.4);
 }
 /** Up the ramp with a mat or an extinguisher. The next one is picked up and stood
  * ready beside the foot of the ramp while this one goes in and comes out. */
 private *stow(t:Task,a:Actor,turn:number,hands:boolean):Script{
  const kit=this.kit.get(t.id)!,p=kit.position,at=restAt(t,'van'),mat=t.kit==='mat',g=this.gate,h=this.lift(t),me=a===this.me,home=this.post(this.crew.indexOf(a)+1),last=t.kit==='extinguisher'&&t.n===1,IN=VAN.x+.45,OUT=VAN.x-.5;
  if(me)yield* this.moves.walk(a,this.outOfBay(a),null,2.9);while(g.ahead(turn)>2){yield;this.verbs.step(a);}
  /* the one after next hangs back, so nobody is overtaken at the pile */yield* this.moves.walk(a,g.ahead(turn)>1?[[a.root.position.x,-31],[25.4,-31],[26.3,-30]]:[[a.root.position.x,-31],[29.5,-31]],null,3);while(g.ahead(turn)>1){yield;this.verbs.step(a);}
  yield* this.moves.walk(a,mat?[[p.x,p.z+.42]]:[[29.5,p.z],[p.x+.42,p.z]],mat?PI:-PI/2,3);this.loaded.add(a);if(mat)this.matHands.add(a);yield* this.moves.pickUp(a,kit,h);const carry=()=>this.moves.carryStep(a,kit,h);
  // Yours starts a few steps clear of the stand, square to the ramp, so the view behind you is open.
  if(hands){yield* this.moves.walk(a,[[29.3,-32],[28.2,-30.6]],null,2.6,carry);yield* this.moves.turn(a,PI,carry);}
  /* up to the ramp only once the one in front has left it */if(!hands)while(!g.open(turn)&&this.crew.some(o=>o!==a&&this.loaded.has(o)&&o.root.position.x>27.7)){yield;carry();}if(!g.open(turn)){if(!hands)yield* this.moves.walk(a,t.id==='mat-1'&&this.state.hands?[[30.7,-31.9]]:[[29.4,-32.4],[28.7,-32.9]],null,2.6,carry);while(!g.open(turn)){yield;carry();}}
  const way=yield* this.haul(hands,t,a,hands?[[27.8,-33],[IN,FOOT[1]]]:[...(a.root.position.x>29?[[29.4,-32.4]]:[]) as Point[],[28.4,-32.9],[IN+.1,-33.9],[IN,FOOT[1]]],PI);
  if(last&&way.length)yield* this.moves.walk(a,way,PI,2.6,carry);
  // From here the units may line up behind: everybody is out of their lane.
  g.set(turn,null);yield* this.carryTo(t,a,[...(last?[]:way),[IN,VAN.tail],[at.x*.75+VAN.x*.25,at.z+.45]],PI,V(at.x,at.y+(mat?MAT_SIZE.roll:0),at.z),mat?0:at.yaw,2.9);
  this.finish(t);if(!last)g.done();
  // In by one side of the ramp and out by the other, then home in front of the lane the units use.
  if(last){yield* this.moves.walk(a,[[VAN.x,VAN.tail],[VAN.x,FOOT[1]]],null,3);g.done();yield* this.moves.walk(a,[[OFF_X,FOOT[1]+.05],[OFF_X,-31]],null,2.7);}
  else yield* this.moves.walk(a,[[OUT,VAN.tail-.4],[OUT,FOOT[1]],[25.6,-33.6],[25.6,-31]],null,2.8);if(hands&&this.queue.some(q=>q.hands))return;
  yield* this.moves.walk(a,(me?[[AISLE.down,-31],[AISLE.down,home.at[1]+.85],[home.at[0],home.at[1]+.85],home.at]:[[home.at[0],-31],home.at]) as Point[],home.face,2.5);
 }
 private *lookOver(t:Task,a:Actor):Script{
  /* the tick is for somebody's flame unit */const p=this.kit.get(TASKS.flame.find(f=>f.n===t.n)!.id)!.position;yield* this.verbs.work(a,()=>V(p.x,.62,p.z+.12),.75,{crouch:.75,spread:.13,turn:.04});this.finish(t);yield* this.thumbsUp(a);
 }
 /** Run on with a small extinguisher, a puff until the flame has gone, and back. A picture, not a drill. */
 private *putOut(t:Task,a:Actor):Script{
  const k=this.crew.indexOf(a),e=TASKS.extinguisher[k],kit=this.kit.get(e.id)!,at=restAt(e,'mark'),x=flameX(t.n),home=this.post(k+1),h=this.lift(e);this.working.add(e.id);
  yield* this.moves.walk(a,[[a.root.position.x,-31.6],[17.2,-30.3],[at.x,WALK_Z],[at.x,at.z+.42]],PI,3.3);this.loaded.add(a);yield* this.moves.pickUp(a,kit,h);yield* tween(.25,u=>this.aim(a,kit,0,u));
  yield* this.moves.walk(a,[[at.x,LANE_Z],[x,LANE_Z],[x,LINE_Z-1.05]],0,3.6,()=>this.aim(a,kit,0));
  let next=0;yield* tween(1.5,u=>{this.aim(a,kit,Math.min(1,u*5));if(this.time>next){next=this.time+.055;this.puffs.puff(V(x+Math.sin(this.time*9)*.05,1.0,LINE_Z-.58),V(Math.sin(this.time*31)*.35,.12,1.9),.62,.9);}this.burning[t.n-1]=Math.max(0,1-u*1.5);},false);
  this.burning[t.n-1]=0;this.finish(t);
  yield* this.moves.walk(a,[[x,WALK_Z],[at.x,WALK_Z],[at.x,at.z+.42]],PI,3,()=>this.aim(a,kit,0));yield* this.moves.setDown(a,kit,V(at.x,0,at.z),0);this.loaded.delete(a);this.working.delete(e.id);
  yield* this.moves.walk(a,[[17.2,-29.9],[home.at[0],-31.8],home.at],home.face,2.6);
 }
 // ---- everybody at once --------------------------------------------------
 private send(n:number,delay:number,path:readonly Point[],face:number|null,speed=2.3,then?:(a:Actor)=>void){const a=this.crew[n-1],moves=this.moves,verbs=this.verbs,before=this.busy.get(a);this.busy.set(a,(function*():Script{if(before)yield* seeOut(before);let t=delay;while(t>0){t-=yield;verbs.step(a);}yield* moves.walk(a,path,face,speed);then?.(a);})());}
 /** Out through the back of the bay, front rank first. */
 crewOut(){const line=Array.from({length:FLAMES},(_,i)=>i+1).sort((a,b)=>waitAt(a)[1]-waitAt(b)[1]||waitAt(a)[0]-waitAt(b)[0]);line.forEach((n,i)=>{const [x,z]=waitAt(n);this.send(n,i*.5+(i>7?1.2:0),[...(z<-30.5?[[x,-32.1]]:[[x,-28.9],[17,-28.9]]) as Point[],[AISLE.down,-32.3],[AISLE.down,-42.4],outBy(n)],null,2.4,a=>this.gone(a));});}
 private gone(a:Actor){a.root.visible=false;a.root.position.set(0,0,-90-this.crew.indexOf(a)*2);}
 /** Back in, front row first, each to their own unit. */
 crewIn(){
  this.ground.crowd.fill();const line=Array.from({length:FLAMES},(_,i)=>i+1).sort((a,b)=>readyAt(b)[1]-readyAt(a)[1]||readyAt(b)[0]-readyAt(a)[0]);
  line.forEach((n,i)=>{const [x,z]=readyAt(n),lane=z-AISLE.behind,a=this.crew[n-1];this.busy.delete(a);this.verbs.place(a,BAY.exit[0],BAY.exit[1]-i*1.15,0);a.root.visible=true;this.send(n,0,[BAY.exit,[AISLE.down,-43.4],...(lane<-41?[[x,lane]]:[[AISLE.down,lane],[x,lane]]) as Point[],[x,z-GRIP]],0,2.8);});
 }
 radioCheck(){for(const a of this.crew){const verbs=this.verbs,ear=():T.Vector3[]=>[V(-.15,1.0,.2),V(.17,1.5,.1)],before=this.busy.get(a);this.busy.set(a,(function*():Script{if(before)yield* seeOut(before);yield* tween(.3,u=>verbs.step(a,0,u,.9,ear()));yield* wait(1.2);yield* tween(.3,u=>verbs.step(a,0,1-u,.9,ear()));})());}}
 standBack(){for(let n=FLAMES;n>=1;n--){const [x,z]=clearAt(n);this.send(n,(FLAMES-n)*.3,[[flameX(n),LANE_Z],[x,LANE_Z],[x,z]],0,2.7);}}
 private toUnits(){for(let n=1;n<=FLAMES;n++){const [x]=clearAt(n);this.send(n,(n-1)*.34,[[x,WALK_Z],[flameX(n),WALK_Z],[flameX(n),LINE_Z-GRIP]],0,2.9);}}
 fire(cue:number,power=1){this.fired.push({cue,at:this.time,power});this.cheer=this.time;if(cue===0)this.match.walkOut(5);}
 private vanGone(){this.rig.root.visible=this.ramp.visible=false;for(const t of KIT_TASKS)this.kit.get(t.id)!.visible=false;}
 /** Doors shut, van away, and the crew walk out behind it. `sneak` leaves one behind. */
 async sendVan(sneak:boolean){
  const kit=KIT_TASKS.map(t=>this.kit.get(t.id)!),z=kit.map(k=>k.position.z);
  [...TASKS.flame].reverse().forEach((t,i)=>{const x=gatherAt(i)[0];if(sneak&&t.n===YOU)return;this.send(t.n,1.4+(i<8?i*.42:3.6+(i-8)*.42),[[x-(i<8?0:.5),-31.5],[AISLE.down+.6,-34],[AISLE.down+.6,-42.4],outBy(t.n)],null,2.4,a=>this.gone(a));});
  if(sneak)this.takeSeat(false);
  const run=function*(this:StadiumPyroScene):Script{
   yield* tween(.9,u=>{this.setRamp(u);this.rig.setDoorOpenness(1-u);});this.ramp.visible=false;this.rig.setDoorOpenness(0,true);yield* wait(.5);for(const k of kit)k.visible=false;this.rig.setDriving(true);
   yield* tween(4.2,u=>{this.rig.root.position.z=this.home.z-60*u*u;kit.forEach((k,i)=>{k.position.z=z[i]-60*u*u;});},false);this.rig.setDriving(false);this.vanGone();yield* wait(sneak?.2:3.4);
  }.call(this);
  await new Promise<void>(done=>{this.leaving={script:run,done};});
 }
 private leaving?:{script:Script;done:()=>void};
 private seated=false;
 /** The free seat in the front row, for number 8 only. */
 takeSeat(now:boolean){
  const a=this.crew[YOU-1],y=.416;this.seated=now;a.root.visible=true;this.busy.delete(a);if(now){a.root.position.set(SEAT.x,y,SEAT.z);a.root.rotation.y=.35;return;}
  const from=a.root.visible&&a.root.position.z>-50?null:[AISLE.down+.6,-41] as Point,verbs=this.verbs,moves=this.moves,here=()=>{this.seated=true;};if(from)verbs.place(a,from[0],from[1],0);
  this.busy.set(a,(function*():Script{yield* wait(1.2);yield* moves.walk(a,[[AISLE.down+.6,-31.4],[SEAT.x,-31.6]],PI,1.5);const p=a.root.position,z=p.z;yield* tween(1.6,u=>{p.set(SEAT.x,y*clamp(u*1.6,0,1),lerp(z,SEAT.z,u));verbs.step(a);});yield* tween(.6,u=>{a.root.rotation.y=spin(PI,.35,u);verbs.step(a);});here();})());
 }
 // ---- picture ------------------------------------------------------------
 setOverview(on:boolean){this.overview=on;this.look=0;}
 orbit(by:number){this.look=clamp(this.look+by,-.75,.75);}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);frameTo(this.camera,this.host);this.renderer.setSize(w,h,false);this.framed=false;}
 private get upright(){return this.camera.aspect<1.2;}
 private shot():Shot{
  const s=this.state,stage=stageOf(s),pts:T.Vector3[]=[],add=(x:number,z:number,h=1.6,r=.7)=>{for(const y of [0,h])pts.push(V(x-r,y,z),V(x+r,y,z));},whole=(fill=.95)=>{pts.push(V(-11.6,0,LINE_Z),V(11.6,0,LINE_Z),V(0,12.6,LINE_Z));return {pts,dir:V(.05,.13,1),fill};};
  if(!stage){if(s.ending==='football'){const wide=this.upright?0:1;return {eye:V(14.1-wide*.5,3.4,-36.7),at:V(22+wide*2,.2,-14)};}return {pts:[V(16.5,0,-44),V(30,0,-44),V(16.5,5,-32),V(30,0,-31)],dir:V(-.1,.34,1),fill:.95};}
  const me=this.me;if(!this.overview&&s.hands&&stage.jobs&&this.busy.has(me)){const p=me.root.position;add(p.x,p.z,2,this.upright?1.7:3.2);return {pts,dir:V(p.z<-31.5?-.14:.06,.42,1),fill:.86};}
  if(this.overview||stage.look==='filling'){const w=this.upright?13:23;pts.push(V(-w,0,LINE_Z),V(w,0,LINE_Z),V(0,14,LINE_Z));if(!this.overview&&s.cue>0){pts.length=0;for(let n=1;n<=FLAMES;n++)add(...readyAt(n),1.9,.5);return {pts,dir:V(-.22,.5,1),fill:.92};}return {pts,dir:V(.12,.17,1),fill:.95};}
  if(stage.look==='show')return whole();
  if(stage.look==='gate'){add(15.8,-31,2);add(29,-31,2);add(27,-44,3);return {pts,dir:V(-.12,.4,1),fill:.92};}
  if(stage.id==='hold'){add(-11,LINE_Z,3);add(11,LINE_Z,3);return {pts,dir:V(.1,.26,1),fill:.95};}
  if(stage.id==='stand-back'){if(s.cue===0){add(-11,LINE_Z,2);add(11,LINE_Z,2);return {pts,dir:V(.3,.42,1),fill:.95};}const still=this.crew.filter(a=>this.busy.has(a)).map(a=>a.root.position).sort((a,b)=>b.x-a.x);if(still.length>6){const p=still[still.length>>1];add(p.x,p.z,2,this.upright?2.6:5);return {pts,dir:V(.35,.3,1),fill:.9};}for(const n of [1,5,11,15])add(...clearAt(n),2,.6);return {pts,dir:V(-.3,.42,1),fill:.8};}
  if(stage.id==='crew-out'){for(const n of [3,8,13,7,14])add(...waitAt(n),2,.6);add(21,-38,2);return {pts,dir:V(-.1,.46,1),fill:.9};}
  const claimed=this.claimed,open=marksShown(s,claimed);
  if(!open.length&&this.busy.size){
   if(!this.lead||!this.loaded.has(this.lead))this.lead=[...this.busy.keys()].find(a=>this.loaded.has(a))??(this.lead&&this.busy.has(this.lead)?this.lead:[...this.busy.keys()][0]);
   const p=this.lead!.root.position;add(p.x,p.z,2,this.upright?1.9:3.4);return {pts,dir:V(p.z<-31.5?-.14:.06,.5,1),fill:.86};
  }
  const first=open[0]??openTasks(s,claimed)[0],group=!first?[]:first.kit==='flame'?stageTasks(stage,s.lit).filter(t=>t.group===first.group&&t.kit==='flame'):open;
  for(const t of group){const p=this.markAt(t);add(p.x,p.z,1.3,t.kit==='mat'?3.4:.8);}
  if(!this.upright){for(const [a] of this.busy)if(stage.id!=='wheel-out'||a.root.position.z>-33)add(a.root.position.x,a.root.position.z,1.9,.6);if(!this.busy.size&&/setup|load|mats$/.test(stage.id))add(VAN.x,VAN.tail+1,1.9,.8);}
  if(!pts.length)add(21,-37,2,4);return {pts,dir:stage.look==='bay'?V(-.1,.66,1):V(.06,.5,1),fill:.86};
 }
 /** Ease to the new shot, or cut to it when that would swing the camera right round. */
 private aimCamera(eye:T.Vector3,at:T.Vector3,k:number){
  const was=this.lookAt.clone().sub(this.eyeAt).setY(0),now=at.clone().sub(eye).setY(0);if(was.dot(now)<0){k=1;const lens=this.you&&!this.overview?this.upright?60:52:42;this.camera.fov=lens;this.camera.updateProjectionMatrix();}
  this.framed=true;this.eyeAt.lerp(eye,k);this.lookAt.lerp(at,k);this.camera.position.copy(this.eyeAt);this.camera.lookAt(this.lookAt);
 }
 private view(dt:number){
  const h=this.overview?null:this.you,lens=h?(this.upright?60:52):42;if(Math.abs(this.camera.fov-lens)>.05){this.camera.fov=this.reduced?lens:lerp(this.camera.fov,lens,Math.min(1,dt*5));this.camera.updateProjectionMatrix();}if(h){this.follow(h,dt);return;}
  const s=this.shot(),k=!this.framed||this.reduced?1:1-Math.exp(-dt*2.6);let eye:T.Vector3,focus:T.Vector3;
  if('eye' in s){eye=s.eye;focus=s.at.clone();const d=focus.clone().sub(eye).applyAxisAngle(V(0,1,0),this.look);focus.copy(eye).add(d);}
  else{
   const {pts,fill}=s,look=this.overview?'':stageOf(this.state)?.look??'',work=(look==='bay'||look==='line')&&!/stand-back|crew-out/.test(this.state.stage),dir=s.dir.normalize().applyAxisAngle(V(0,1,0),this.look),right=V(dir.z,0,-dir.x).normalize(),up=dir.clone().cross(right),tv=Math.tan(this.camera.fov*PI/360)*fill,th=tv*this.camera.aspect;
   focus=new T.Box3().setFromPoints(pts).getCenter(V(0,0,0));let far=9;for(const p of pts){const q=p.clone().sub(focus),z=q.dot(dir);far=Math.max(far,z+Math.abs(q.dot(right))/th,z+Math.abs(q.dot(up))/tv);}
   // Upright, the work sits low in the picture with the full stand rising behind it.
   if(this.upright&&work)focus.addScaledVector(up,far*tv*.3);eye=focus.clone().addScaledVector(dir,far);
  }
  this.aimCamera(eye,focus,k);
  // The lamp that throws the shadows follows the work.
  const t=this.lookAt;this.sun.target.position.set(t.x,0,t.z);this.sun.position.set(t.x-9,24,t.z+15);
 }
 /** Over the shoulder while the player is steering, tucked in where a wall is close behind. */
 private follow(h:Hands,dt:number){
  const b=h.body,yaw=b.yaw+this.look,f=V(Math.sin(yaw),0,Math.cos(yaw)),k=!this.framed||this.reduced?1:1-Math.exp(-dt*4.5),run=h.kind==='spray';let d=run?4.6:4.4,eye=V(0,0,0);
  for(;d>1.7;d-=.25){eye=V(b.x-f.x*d,(h.kind==='rounds'?3.9:2.6)+(4.6-d)*.35,b.z-f.z*d);if(!SOLID.some((s,i)=>i!==0&&i!==3&&eye.x>s.x0-.3&&eye.x<s.x1+.3&&eye.z>s.z0-.3&&eye.z<s.z1+.3))break;}
  this.aimCamera(eye,V(b.x+f.x*2.6,.75,b.z+f.z*2.6),k);this.sun.target.position.set(b.x,0,b.z);this.sun.position.set(b.x-9,24,b.z+15);
 }
 private markAt(t:Task):T.Vector3{
  const s=this.state;if(t.kit==='spot')return V(flameX(t.n),.1,LINE_Z);if(t.kit==='tick'){const [x,z]=readyAt(t.n);return V(x,.1,z);}
  const to=stageOf(s)?.to;if(t.kit==='mat'&&placeOf(s,t)==='mark')return V(flameX((t.n-1)*5+3),.1,LINE_Z);
  // Going out you tap where it goes. Coming back you tap the kit itself.
  const at=to&&(s.stage==='setup'||s.stage==='mats'||s.stage==='push-on')?restAt(t,to):restAt(t,placeOf(s,t),cameBack(s));return V(at.x,.1,at.z);
 }
 /** Screen place of a mark in view pixels, or null when it is out of shot. */
 mark(t:Task):{x:number;y:number}|null{return this.onScreen(this.markAt(t));}
 /** The way back in, once everything is done. */
 way():{x:number;y:number}|null{return this.onScreen(V(SEAT.x+.6,1.2,-32));}
 private onScreen(p:T.Vector3){p.project(this.camera);if(p.z>1||Math.abs(p.x)>1.1||Math.abs(p.y)>1.1)return null;return {x:(p.x+1)/2*this.host.clientWidth,y:(1-p.y)/2*this.host.clientHeight};}
 private flameLevel(i:number):number{let v=0;for(const f of this.fired)v=Math.max(v,f.power*flamePattern(f.cue,this.time-f.at,i,FLAMES));return v;}
 private loop(){if(this.dead)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now(),dt=Math.min(.05,(now-this.last)/1000);this.last=now;if(document.hidden)return;
  // With the next picture, once: inside the observer itself Safari complains when the phone is turned.
  if(this.newSize){this.newSize=false;this.resize();}const step=(d:number)=>{this.time+=d;this.advance(d);};if(this.onClock)this.onClock(dt,step);else step(dt);if(!this.dead)this.draw(dt);}
 /** Everybody's work, one step on. */
 private advance(dt:number){
  this.verbs.tick(dt);this.moves.watch(dt);this.dispatch();for(const [a,g] of [...this.busy])if(g.next(dt).done&&this.busy.get(a)===g)this.busy.delete(a);
  for(const a of this.crew)if(a.root.visible&&!this.busy.has(a)){if(this.seated&&a===this.crew[YOU-1]){const p=Math.max(0,1-this.match.since/6),y=1.75+.07*Math.sin(this.time*9);this.verbs.step(a,0,Math.min(1,p*3),1.4,[V(-.32,y,.06),V(.32,y,.06)]);}else this.verbs.step(a);}
  this.match.update(dt);if(this.leaving&&this.leaving.script.next(dt).done){const d=this.leaving.done;this.leaving=undefined;d();}
 }
 private draw(dt:number){
  const s=this.state,i=stageAt(s.stage),after=(id:string)=>i<0||i>=stageAt(id),show=s.stage==='walk-out',ease=(k:number)=>Math.min(1,dt*k),party=Math.max(0,1-(this.time-this.cheer)/5),out=after('stand-by');
  // Afternoon light for the set-up, floodlights once the crowd is in, down again for the walk-out.
  this.dark=lerp(this.dark,out?1:0,ease(.5));this.sky.lerpColors(this.dusk,this.night,this.dark);(this.ground.sky.mat as T.PointsMaterial).opacity=this.dark*.8;this.sun.color.lerpColors(new T.Color(0xffe4c4),new T.Color(0xeaf1ff),this.dark);
  this.sun.intensity=lerp(this.sun.intensity,show?.6:out?2.3:2.2,ease(2));this.fill.intensity=lerp(this.fill.intensity,show?.55:out?1.25:1.7,ease(2));
  this.ground.night.update(dt,this.time,{dark:this.dark,watering:!after('stand-back'),still:this.reduced,px:this.renderer.domElement.height});
  this.ground.crowd.update(dt,this.time,{full:out?1:0,joy:show?(s.cue?.55+party*.45:.35):this.match.since<7?1:out?.12+party*.4:0,standing:show||s.stage==='hold'||this.match.since<8?1:.12});
  this.ground.screens.show(...((s.stage===COMPLETE||after('check'))?['HOME '+this.match.score+' AWAY','FIRST HALF']:show?['HERE THEY COME','MAKE SOME NOISE']:out?['WELCOME','FULL HOUSE TONIGHT']:['WELCOME','GATES OPEN SOON']) as [string,string]);
  let heat=0;this.jets.set(this.time,k=>{const v=this.flameLevel(k);heat+=v;return v;});this.embers.set(this.time*.8,k=>this.burning[k]*(.75+.25*Math.sin(this.time*7+k)));
  this.glow.position.set(0,5,LINE_Z+2);this.glow.intensity=heat/15*620*(this.reduced?1:.85+.15*Math.sin(this.time*31));if(heat>4&&Math.floor(this.time*7)!==Math.floor((this.time-dt)*7)){const n=1+Math.floor(this.time*37)%FLAMES;this.puffs.puff(V(flameX(n),8.4,LINE_Z-.3),V(.5,1.2,-.3),4.2,3.4);}
  while(this.fired.length&&this.time-this.fired[0].at>5)this.fired.shift();
  this.puffs.update(dt);this.squad.update();this.units.update();this.rig.update(dt);this.pointTheWay();this.view(dt);this.renderer.render(this.world,this.camera);
  Object.assign(this.host.dataset,{rendered:'true',calls:String(this.renderer.info.render.calls),triangles:String(this.renderer.info.render.triangles),seated:String(this.seated)});this.onFrame?.();
 }
 destroy(){this.dead=true;cancelAnimationFrame(this.raf);this.observer.disconnect();this.rig.dispose();this.match.destroy();for(const c of this.people)c.dispose();this.plates.dispose();this.world.environment?.dispose();
  this.world.traverse(o=>{if(o instanceof T.Points){o.geometry.dispose();const m=o.material as T.PointsMaterial;m.map?.dispose();m.dispose();}if(o instanceof T.InstancedMesh)o.dispose();});disposePlantTree(this.world);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}
