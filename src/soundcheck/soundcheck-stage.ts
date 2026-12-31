import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,type CrewActor} from '../barrier/section-carry';
import {BOX,SHIFTS,fixedSolids,type ShiftPlan} from '../changeover/changeover-plan';
import {StageWalk,ease,walkable} from '../changeover/stage-walk';
import {ChangeVenue,Stock,canvasTexture,loadChangeArt,type ChangeArt} from '../changeover/changeover-venue';
import {addBox} from '../forklift/forklift-rigs';
import type {AudioEngine} from '../game/audio';
import {crewLineAt} from '../game/crew-chat';
import {onItsWay,place,type Hold} from '../hoists/truss-cast';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {loadPlantArt} from '../plant/native-plant';
import type {Solid} from '../plant/forklift-motion';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp,onFoot} from '../render/arrivals/crew-turns-up';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {blueprintKitAsset} from '../truss/kit-bench';
import {LIGHTS,STAND,STANDS,StageLights,type LampState,type LampHold,HANDLE_WAY} from './soundcheck-lights';
import {CHANNELS,HOLES,NAMES,WRONG_HOLE,type Channel,type Fault,type FixTask,type Place,type Step} from './soundcheck-plan';
import {HITS,LOOP,SNARE} from './soundcheck-sound';
/** The festival stage in the afternoon, set for the band and with nobody in the field yet. The desk is at the side of it.
 * The band play, the sound man goes between the desk and whatever is wrong. Metres; the crowd is +z. */
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0),clamp=T.MathUtils.clamp,smooth=(n:number)=>{const u=clamp(n,0,1);return u*u*(3-2*u);};
/** Where everything stands. Each one is drawn and solid from here. */
export const DRUMS={x:-.3,z:-3.2},BASS={x:-2.75,z:-3.1},GUITAR={x:2.35,z:-3.1},KEYS={x:-.3,z:1.35},DESK={x:4.95,z:-1.2,top:.6},LIGHT_DESK={x:4.95,z:.25},TRUNK={x:-5.55,z:-1.3};
/** The post of each mic, and which way its arm points when it is right. */
export const MICS={drums:{x:1.02,z:-2.35,yaw:-2.15,off:2.05},voice:{x:.56,z:1.02,yaw:-Math.PI/2-.06,off:0}} as const;
/** Where the plug goes in, on the thing itself: the hole, and which way out of it. */
export const JACKS:Record<'bass'|'guitar'|'keys',{at:T.Vector3;out:T.Vector3}>={bass:{at:V(BASS.x+.2,.86,BASS.z+.17),out:V(0,0,1)},guitar:{at:V(GUITAR.x+.14,.485,GUITAR.z+.02),out:V(0,1,0)},keys:{at:V(KEYS.x-.27,.93,KEYS.z+.19),out:V(0,0,1)}};
type Spot={x:number;z:number;yaw:number};
const facing=(x:number,z:number,tx:number,tz:number):Spot=>({x,z,yaw:Math.atan2(tx-x,tz-z)});
export const DESK_SPOT:Spot={x:DESK.x+.735,z:DESK.z,yaw:-Math.PI/2};
const AT_KNOBS:Spot={...DESK_SPOT,x:DESK.x+.68};
/** At the faders of the lights, on the same side as the sound. */
export const LIGHT_SPOT:Spot={...DESK_SPOT,z:LIGHT_DESK.z};
/** At a light: behind it, or in front of it for its colour. */
export const lampSpot=(i:number,front=false):Spot=>({x:LIGHTS[i].x,z:LIGHTS[i].z+(front?-.7:.62),yaw:front?0:Math.PI});
/** Where to stand for each job of work. */
export const SPOTS:{source:Record<Channel,Spot>;box:Spot;trunk:Spot;desk:Spot}={
 source:{drums:facing(1.42,-1.95,MICS.drums.x,MICS.drums.z),bass:facing(JACKS.bass.at.x+.08,BASS.z+.72,JACKS.bass.at.x+.08,BASS.z),guitar:facing(GUITAR.x+.02,GUITAR.z+.66,GUITAR.x+.02,GUITAR.z),keys:facing(JACKS.keys.at.x+.05,KEYS.z+.76,JACKS.keys.at.x+.05,KEYS.z),voice:facing(1.16,1.1,MICS.voice.x,MICS.voice.z)},
 box:facing(BOX.x-.04,BOX.z+.66,BOX.x-.04,BOX.z),trunk:facing(TRUNK.x+.74,TRUNK.z,TRUNK.x,TRUNK.z),desk:DESK_SPOT};
export const spotFor=(p:'source'|'box'|'trunk'|'desk',ch:Channel):Spot=>p==='source'?SPOTS.source[ch]:SPOTS[p];
/** The place for this step. */
export const placeFor=(p:Place,s:Step):Spot=>s.do==='light'?p==='lamp'?lampSpot(s.lamp,s.fault==='colour'):LIGHT_SPOT:spotFor(p==='lamp'?'desk':p,s.ch);
/** The drummer sits: the stool, how high it is wound, and the two pedals, each where the heel goes and how steep its plate is.
 * The kit is laid out with the hi-hat to the drummer's right, so the left foot has the kick. Whoever has the drums in PLAYERS sits here. */
export const STOOL={x:DRUMS.x-.26,z:DRUMS.z-.6,top:.5};
const PEDALS={L:{x:DRUMS.x-.08,z:DRUMS.z-.24,y:.045},R:{x:DRUMS.x-.66,z:DRUMS.z-.2,y:.045}} as const;
/** Who plays what. THE ONE PLACE to put the band in: change `who`, and take `standIn` off. Rule 79: the band play their own
 * instruments, never the site crew. Everybody here with `standIn` is only holding the place until the band are finished,
 * and tests/soundcheck-band.test.ts fails while one is left. */
export const PLAYERS:readonly {who:'jake'|'terry'|'rigger'|'dj';plays:readonly Channel[];x:number;z:number;yaw:number;standIn?:true}[]=[
 {who:'jake',plays:['drums'],x:STOOL.x,z:STOOL.z,yaw:0,standIn:true},{who:'terry',plays:['bass'],x:BASS.x-.75,z:BASS.z+1.05,yaw:.35,standIn:true},{who:'rigger',plays:['guitar'],x:GUITAR.x+.8,z:GUITAR.z+.95,yaw:-.2,standIn:true},{who:'dj',plays:['keys','voice'],x:KEYS.x,z:KEYS.z-.52,yaw:0,standIn:true}];
const WHO=['sound','jake','terry','rigger','dj','maya'] as const satisfies readonly CrewSkinId[];
type Who=(typeof WHO)[number];
const box=(id:string,x:number,z:number,hx:number,hz:number,y1=1,yaw=0):Solid=>({id,x,z,hx,hz,yaw,y1});
/** The stage with nothing of a changeover on it. */
const DAY:ShiftPlan={...SHIFTS[0],clear:[],set:[],risersOff:[],risersOn:[],prop:null,mc:false,blocks:[{kind:'case',x:20.4,z:2.6}]};
export const SOLIDS:readonly Solid[]=[...fixedSolids(DAY),box('drums',DRUMS.x,DRUMS.z+.14,.97,.52),box('bass',BASS.x,BASS.z,.32,.18),box('guitar',GUITAR.x,GUITAR.z,.29,.18),box('keys',KEYS.x,KEYS.z,.67,.25),box('desk',DESK.x,DESK.z,.44,.8),box('light-desk',LIGHT_DESK.x,LIGHT_DESK.z,.44,.58),...STANDS.map((q,i)=>box('lights-'+i,q.x,q.z,STAND.hx,STAND.hz,2.2)),box('trunk',TRUNK.x,TRUNK.z,.29,.43,.7),
 box('wedge-voice',.5,2.95,.29,.24,.33),box('wedge-guitar',2.6,-.75,.29,.24,.33),...(['drums','voice'] as const).map(m=>box('mic-'+m,MICS[m].x,MICS[m].z,.13,.13,1.6))];
const people=(list:readonly {id:string;x:number;z:number}[]):PedestrianSolid[]=>list.map(p=>({id:p.id,x:p.x,z:p.z,halfX:.17,halfZ:.17}));
export const GROUND:readonly PedestrianSolid[]=[...walkable(SOLIDS),...people(PLAYERS.map(p=>({id:p.who,x:p.x,z:p.z})))];
/** The holes on the front of the stage box, in the two rows the plan names. */
const PLATE={w:.72,h:.4,y:.64,tilt:.95} as const;
export function hole(i:number){const u=(i%4-1.5)*.17,v=(.5-(i>>2))*.17+.014,c=Math.cos(PLATE.tilt),n=Math.sin(PLATE.tilt);return V(BOX.x+u,PLATE.y+v*c,BOX.z-v*n+.05);}
/** A grab handle at the left end of the stage box, leaning out, for the hand that is not on a plug: the face is all sockets. */
const BOX_WAY=V(-Math.SQRT1_2,Math.SQRT1_2,0),BOX_HANDLE=V(BOX.x-.32,.52,BOX.z+.14).addScaledVector(BOX_WAY,.15);
const BOX_OUT=V(0,Math.sin(PLATE.tilt),Math.cos(PLATE.tilt));
/** From the wrong hole to its own: out, straight across over the top of the other plugs, and in. A little past it is as far as it goes. */
function between(v:number,ch:Channel){const own=HOLES.indexOf(ch),n=clamp((v-.06)/.88*7,0,7),t=clamp((n-WRONG_HOLE)/(own-WRONG_HOLE),-.1,1.15),far=Math.abs(own-WRONG_HOLE);return hole(WRONG_HOLE).lerp(hole(own),t).addScaledVector(BOX_OUT,.012+.17*smooth(Math.min(Math.abs(t),Math.abs(1-t))*far*2.2));}
const PLUG_OUT=.085;
/** From the hole to the middle of the grip of a plug, and to where its lead comes out. */
const PLUG_GRIP=.075,PLUG_END=.112;
/** The right-hand side of somebody who faces this way: a plug lies with its flat across, for whoever comes to it. */
const rightOf=(yaw:number)=>V(-Math.cos(yaw),0,Math.sin(yaw));
/** On the desk: a knob for each line, in a row under the right hand, and where the other hand rests. Out from its middle. */
const KNOB_Y=DESK.top+.335;
export const knobAt=(ch:Channel)=>V(DESK.x+.27,KNOB_Y,DESK.z-.33+CHANNELS.indexOf(ch)*.115);
/** The four faders of the lights: 0 is towards whoever stands there. */
export const faderAt=(i:number,v:number)=>V(DESK.x+.31-.09*v,KNOB_Y+.012,LIGHT_DESK.z-.2+i*.115);
const SWING=.4;
/** Which way the fin of a knob lies at half way: the further along the desk, the further round, so that the wrist stays straight. */
const restOf=(ch:Channel)=>.1+.075*CHANNELS.indexOf(ch);
/** How far over a knob the middle of its fin is: room for the finger ends over the desk. */
const FIN=.064;
/** A lead from one plug to the other. Straight out of the plug, over in one round droop, and it meets the boards lying flat: no corners.
 * The runs over the shoulder and out of the trunk in the Cable Crew job are bent the same way, through many close points. */
export function leadRun(a:T.Vector3,ao:T.Vector3,b:T.Vector3,bo:T.Vector3,bow:number){
 const y=.012,flat=(v:T.Vector3)=>V(v.x,0,v.z),go=flat(b).sub(flat(a)).normalize();
 const fall=(e:T.Vector3,o:T.Vector3,to:T.Vector3)=>{const way=flat(o).multiplyScalar(1.4).add(to).normalize(),high=Math.max(0,e.y-y),k=Math.min(.2,.07+high*.12),land=flat(e).addScaledVector(flat(o),k).addScaledVector(way,.12+high*.42).setY(y),c=new T.CubicBezierCurve3(e.clone(),e.clone().addScaledVector(o,k),land.clone().addScaledVector(way,-.16-high*.3),land);return {land,way,run:Array.from({length:15},(_,i)=>c.getPoint(i/14)).map(p=>p.setY(Math.max(y,p.y)))};};
 const p=fall(a,ao,go),q=fall(b,bo,go.clone().negate()),d=q.land.clone().sub(p.land),l=d.length()||1,n=V(-d.z/l,0,d.x/l).multiplyScalar(Math.min(bow,l*.22)),c=new T.CubicBezierCurve3(p.land,p.land.clone().addScaledVector(p.way,l*.36).add(n),q.land.clone().addScaledVector(q.way,l*.36).sub(n),q.land);
 return [...p.run,...Array.from({length:22},(_,i)=>c.getPoint((i+1)/23).setY(y)),...q.run.reverse()];
}
class Lead{
 readonly mesh:T.Mesh;private key='';constructor(parent:T.Object3D,color:number,private readonly bow:number){this.mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color,roughness:.65}));this.mesh.castShadow=true;this.mesh.frustumCulled=false;parent.add(this.mesh);}
 set(a:T.Vector3,ao:T.Vector3,b:T.Vector3,bo:T.Vector3){
  const key=[...a.toArray(),...b.toArray()].map(n=>n.toFixed(3)).join();if(key===this.key)return;this.key=key;this.mesh.geometry.dispose();const run=leadRun(a,ao,b,bo,this.bow);this.mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(run,false,'centripetal'),110,.009,6);this.mesh.userData.run=run;
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();}
}
export type SoundModels=Record<Who,CrewTemplate>;
export async function loadSoundcheck(){
 const extra={desk:blueprintKitAsset('models/foh-sound-desk.glb'),bassgtr:PUBLIC_BASE_URL+'assets/festival-kit/models/band-bass.glb',lightdesk:blueprintKitAsset('models/foh-lighting-desk.glb'),lamp:blueprintKitAsset('models/light-profile-static.glb')};
 const [art,desk,bassgtr,lightdesk,lamp,...skins]=await Promise.all([loadChangeArt(),loadPlantArt(extra.desk),loadPlantArt(extra.bassgtr),loadPlantArt(extra.lightdesk),loadPlantArt(extra.lamp),...WHO.map(w=>loadCrewSkin(w))]);
 if(skins.some(s=>!s))throw Error('One of the crew could not be loaded');return {art:{...art,desk,bassgtr,lightdesk,lamp},people:Object.fromEntries(WHO.map((w,i)=>[w,skins[i]!])) as SoundModels};
}
export type SoundArt=ChangeArt&{desk:T.Group;bassgtr:T.Group;lightdesk:T.Group;lamp:T.Group};
type Body={actor:CrewActor;skin:CrewSkin};
export type Work={kind:'knob';ch:Channel;turn:number}|{kind:'fix';task:FixTask;/** a broken lead is still in, or the good one is going in */}|{kind:'fader';lamp:number;turn:number}|{kind:'light';lamp:number;task:FixTask}|{kind:'aim';lamp:number}|null;
export class SoundStage{
 readonly scene=new T.Scene();readonly me=new StageWalk({x:DESK_SPOT.x,z:DESK_SPOT.z},2.1);readonly cast:CrewCast;readonly bodies:Record<Who,Body>;
 /** what the hands of the sound man are on */work:Work=null;/** a good lead over the shoulder... in the hand */carrying=false;
 /** who is being heard just now, and how far round the tune is */playing=new Set<Channel>();at=0;
 readonly lights:StageLights;private readonly faders:T.Object3D[]=[];private readonly stock:Stock<string>;private readonly venue:ChangeVenue;private readonly crews:ReturnType<typeof makeMojoCrew>[]=[];private readonly gait=new CrewWalk();private readonly props=new T.Group();private readonly textures:T.Texture[]=[];
 private readonly booms:Record<'drums'|'voice',T.Group>;private readonly knobs=new Map<Channel,T.Group>();private readonly leds=new Map<Channel,T.MeshBasicMaterial>();private readonly plugs=new Map<string,T.Group>();private readonly leads=new Map<Channel,Lead>();private readonly sticks:T.Mesh[]=[];private readonly guitars=new Map<string,T.Group>();private readonly coils:T.Object3D[]=[];private readonly inHand:T.Object3D;
 private faults=new Map<Channel,Fault>();private up=new Map<string,number>();private ending:CrewTurnsUp;private readonly arrive:()=>CrewTurnsUp;private time=0;private field=0;/** the daylight taken down a little while the lights are looked at */private dusk=0;private settle=0;/** how long the hand has been wanted on the clamp */private turned=0;private was:Work=null;/** half a step back from what they were at, before they turn away */private away:Spot|null=null;
 constructor(art:SoundArt,models:SoundModels,audio:AudioEngine,readonly reduced:boolean){
  const s=this.scene;this.stock=new Stock(art as unknown as Record<string,T.Group>);
  // The kit comes with its own seat, dead centre. It goes, and one stands where both pedals can be reached.
  const seat:T.Mesh[]=[];art.kit.updateMatrixWorld(true);art.kit.traverse(o=>{if(o instanceof T.Mesh){const b=new T.Box3().setFromObject(o),c=b.getCenter(V());if(c.z<-.34&&b.max.y<.62)seat.push(o);}});for(const m of seat){m.geometry.dispose();m.removeFromParent();}
  this.venue=new ChangeVenue(s,this.stock as unknown as Stock);this.venue.layout(DAY);this.venue.crowd.reveal(0);s.add(this.props);
  const put=(id:string,x:number,y:number,z:number,yaw=0)=>{const g=this.stock.put(id,x,y,z,yaw);this.props.add(g);return g;};
  put('kit',DRUMS.x,0,DRUMS.z);put('throne',STOOL.x+.02,0,STOOL.z).scale.y=STOOL.top/.59;put('bass',BASS.x,0,BASS.z);put('combo',GUITAR.x,0,GUITAR.z);put('keystand',KEYS.x,0,KEYS.z);put('keys',KEYS.x,.86,KEYS.z,Math.PI);put('wedge',.5,0,2.95,Math.PI);put('wedge',2.6,0,-.75,Math.PI);
  const boom=(m:{x:number;z:number})=>{const g=new T.Group(),mic=this.stock.put('mic',.065,0,.21);g.add(mic);g.position.set(m.x,0,m.z);this.props.add(g);return g;};this.booms={drums:boom(MICS.drums),voice:boom(MICS.voice)};
  this.desk(put);this.lightDesk(put);this.lights=new StageLights(this.props,art.lamp);this.boxFront();this.trunk();
  for(const ch of CHANNELS)this.leads.set(ch,new Lead(this.props,{drums:0x2f6fb5,bass:0xb5402f,guitar:0x2f8f56,keys:0xc99a2b,voice:0x7a52a8}[ch],.2+CHANNELS.indexOf(ch)*.09));
  for(const id of [...CHANNELS.map(c=>'box:'+c),'src:bass','src:guitar','src:keys','src:drums'])this.plugs.set(id,this.plug());
  this.inHand=this.coil(0x24282e);this.inHand.visible=false;this.props.add(this.inHand);
  this.cast=new CrewCast(audio);this.bodies=Object.fromEntries(WHO.map(w=>{const t=makeMojoCrew('crew',1),actor=t.actors[0];this.crews.push(t);s.add(actor.root);this.cast.add(w,actor,models[w]);return [w,{actor,skin:this.cast.skin(w)!}];})) as Record<Who,Body>;
  for(let i=0;i<2;i++){const m=new T.Mesh(new T.CylinderGeometry(.0065,.009,.4,8).translate(0,.13,0),new T.MeshStandardMaterial({color:0xd9b27a,roughness:.7}));m.castShadow=true;this.sticks.push(m);s.add(m);}
  for(const {who,plays} of PLAYERS){const id=plays.includes('bass')?'bassgtr':plays.includes('guitar')?'guitar':null;if(!id)continue;const g=this.stock.put(id,-.33,.8,.22);g.rotation.z=-1.08;this.bodies[who].actor.root.add(g);this.guitars.set(who,g);}
  this.arrive=()=>new CrewTurnsUp(this.bodies.maya.actor,onFoot([{x:9.6,z:-3},{x:7.2,z:-2.9},{x:5.5,z:-2.75}],-.75),{floor:floorOf(audio,{react:events=>audio.requestVoice(events)}),line:crewLineAt('soundcheck','signed'),skin:()=>this.bodies.maya.skin,reducedMotion:reduced});this.ending=this.arrive();this.toDesk(true);
 }
 private desk(put:(id:string,x:number,y:number,z:number,yaw?:number)=>T.Group){
  // On its own case, its working side towards whoever stands at it.
  const under=put('flight',DESK.x,0,DESK.z,Math.PI/2);under.scale.set(.96,DESK.top/.472,.92);put('desk',DESK.x,DESK.top,DESK.z,Math.PI/2);
  const strip=addBox(this.props,[.15,.03,.78],[DESK.x+.27,KNOB_Y-.045,DESK.z],'#20262c',{rough:.6});strip.castShadow=true;
  for(const ch of CHANNELS){const g=new T.Group(),m=(c:number)=>new T.MeshStandardMaterial({color:c,roughness:.5,metalness:.2}),base=new T.Mesh(new T.CylinderGeometry(.026,.031,.03,20),m(0x353d45)),bar=new T.Mesh(new T.BoxGeometry(.058,.058,.008).translate(0,FIN,0),m(0xe7b73c)),neck=new T.Mesh(new T.CylinderGeometry(.008,.01,FIN-.028,12).translate(0,(FIN-.028)/2,0),m(0x353d45));base.position.y=-.016;bar.castShadow=true;g.add(base,neck,bar);g.position.copy(knobAt(ch));this.props.add(g);this.knobs.set(ch,g);
   const lamp=new T.MeshBasicMaterial({color:0x2a3038}),dot=new T.Mesh(new T.CylinderGeometry(.01,.01,.01,12),lamp);dot.position.set(DESK.x+.215,KNOB_Y-.026,knobAt(ch).z);this.props.add(dot);this.leds.set(ch,lamp);}
 }
 private lightDesk(put:(id:string,x:number,y:number,z:number,yaw?:number)=>T.Group){
  put('flight',DESK.x,0,LIGHT_DESK.z,Math.PI/2).scale.set(.86,DESK.top/.472,.92);put('lightdesk',DESK.x,DESK.top,LIGHT_DESK.z,Math.PI/2);addBox(this.props,[.19,.03,.5],[DESK.x+.265,KNOB_Y-.02,LIGHT_DESK.z-.03],'#20262c',{rough:.6});/* where the other hand lies */addBox(this.props,[.15,.03,.24],[DESK.x+.27,KNOB_Y-.045,LIGHT_DESK.z+.35],'#20262c',{rough:.6});
  LIGHTS.forEach((_,i)=>{const a=faderAt(i,.5);addBox(this.props,[.13,.004,.01],[a.x,KNOB_Y-.003,a.z],'#0a0c0f');const c=addBox(this.props,[.024,.014,.03],[a.x,a.y,a.z],'#353d45'),fin=new T.Mesh(new T.BoxGeometry(.008,.058,.058).translate(0,FIN-.013,0),new T.MeshStandardMaterial({color:0xe7b73c,roughness:.5,metalness:.2})),neck=new T.Mesh(new T.CylinderGeometry(.007,.009,FIN-.035,10).translate(0,(FIN-.035)/2,0),c.material);fin.castShadow=true;c.add(fin,neck);this.faders.push(c);});
 }
 private boxFront(){
  const map=canvasTexture(1024,569,c=>{c.fillStyle='#12161b';c.fillRect(0,0,1024,569);c.strokeStyle='#59626c';c.lineWidth=10;c.strokeRect(8,8,1008,553);c.textAlign='center';HOLES.forEach((h,i)=>{const k=1024/PLATE.w,x=512+(i%4-1.5)*.17*k,y=284-((.5-(i>>2))*.17+.014)*k;c.fillStyle='#3a424b';c.beginPath();c.arc(x,y,66,0,7);c.fill();c.fillStyle='#050608';c.beginPath();c.arc(x,y,46,0,7);c.fill();c.fillStyle=h?'#f3f6fa':'#7f8a95';c.font='800 50px system-ui';c.fillText(h?NAMES[h].toUpperCase():'SPARE',x,y+118);});});this.textures.push(map);
  const plate=new T.Mesh(new T.PlaneGeometry(PLATE.w,PLATE.h),new T.MeshStandardMaterial({map,roughness:.6}));plate.position.set(BOX.x,PLATE.y,BOX.z+.045);plate.rotation.x=-PLATE.tilt;plate.receiveShadow=true;this.props.add(plate);addBox(this.props,[.72,.52,.4],[BOX.x,.26,BOX.z-.02],'#1b1f24',{rough:.7});
  const steel=new T.MeshStandardMaterial({color:0x9aa4ae,metalness:.6,roughness:.4}),rod=(a:T.Vector3,b:T.Vector3,r:number)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,a.distanceTo(b),14),steel);m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(UP,b.clone().sub(a).normalize());m.castShadow=true;this.props.add(m);};
  rod(BOX_HANDLE.clone().addScaledVector(BOX_WAY,-.15),BOX_HANDLE.clone().addScaledVector(BOX_WAY,.075),.0155);
 }
 private coil(color:number){const g=new T.Group(),m=new T.MeshStandardMaterial({color,roughness:.65});for(let i=0;i<4;i++){const r=new T.Mesh(new T.TorusGeometry(.115+(i%2)*.012,.0095,6,30),m);r.rotation.x=Math.PI/2+(i%3-1)*.05;r.position.y=.012+i*.014;r.castShadow=true;g.add(r);}const p=this.plugShape();p.position.set(.03,.05,-.125);p.rotation.z=1.3;g.add(p);return g;}
 private trunk(){addBox(this.props,[.56,.62,.84],[TRUNK.x,.31,TRUNK.z],'#191d22',{rough:.6});for(const y of [.02,.6])for(const e of [-1,1]){addBox(this.props,[.58,.03,.03],[TRUNK.x,y,TRUNK.z+e*.41],'#c3ccd2',{metal:.8,rough:.3});addBox(this.props,[.03,.03,.86],[TRUNK.x+e*.275,y,TRUNK.z],'#c3ccd2',{metal:.8,rough:.3});}
  for(let i=0;i<4;i++){const c=this.coil([0x24282e,0x2c3138,0x24282e,0x1e2227][i]);c.position.set(TRUNK.x+(i%2?-.12:.12),.62,TRUNK.z+(i<2?-.2:.18));this.props.add(c);this.coils.push(c);}}
 /** A plug with a flat moulded grip at the back, as thick and as wide as finger and thumb take (`pinch` in src/render/hand-holds.ts). Its hole is at 0, and it comes out along +y. */
 private plugShape(){const g=new T.Group(),steel=new T.MeshStandardMaterial({color:0xb9c2ca,metalness:.8,roughness:.3}),dark=new T.MeshStandardMaterial({color:0x2b3239,roughness:.6}),rod=(a:number,b:number,from:number,to:number,m:T.Material)=>new T.Mesh(new T.CylinderGeometry(b,a,to-from,14).translate(0,(from+to)/2,0),m),grip=new T.Mesh(new T.BoxGeometry(.056,.058,.008).translate(0,PLUG_GRIP,0),dark);for(const m of [rod(.0045,.0045,-.038,.002,steel),rod(.015,.013,0,.03,steel),rod(.005,.005,.03,PLUG_GRIP-.028,dark),grip,rod(.0085,.0085,PLUG_GRIP+.028,PLUG_END+.004,dark)]){m.castShadow=true;g.add(m);}return g;}
 private plug(){const g=this.plugShape();this.props.add(g);return g;}
 // ---- the day so far ---------------------------------------------------------------------------------------------------
 /** What is wrong on the stage, as it is found. */
 set(faults:ReadonlyMap<Channel,Fault>){this.faults=new Map(faults);}
 mend(ch:Channel){this.faults.delete(ch);}
 get lamps():LampState[]{return this.lights.state;}
 toDesk(lights:boolean){const s=lights?LIGHT_SPOT:DESK_SPOT;Object.assign(this.me,{x:s.x,z:s.z,heading:s.yaw});this.me.stop();this.away=null;}
 reset(){this.ending.dispose();this.bodies.maya.skin.thumbsUp=0;this.ending=this.arrive();this.work=this.was=this.away=null;this.carrying=false;this.field=0;this.venue.crowd.reveal(0);for(const c of this.coils)c.visible=true;this.toDesk(true);}
 /** The good lead comes off the trunk, or goes on the instrument. */
 take(on:boolean){this.carrying=on;const c=this.coils.find(o=>o.visible);if(on&&c)c.visible=false;}
 lamp(ch:Channel,color:number){this.leds.get(ch)!.color.setHex(color);}
 finish(){this.ending.start();}
 skip(){if(this.ending.stage!=='waiting')this.ending.skip();}
 get over(){return this.ending.over;}
 get signing(){return this.ending.stage!=='waiting';}
 // ---- hands ------------------------------------------------------------------------------------------------------------
 private hand(at:T.Vector3,palm:T.Vector3,from:T.Vector3,out:number,yaw:number):Hold{const w=(v:T.Vector3)=>v.applyAxisAngle(UP,yaw);return {pose:'Flat',at,palm:w(palm),from:w(from),elbow:w(V(out*.8,-.7,-.25))};}
 /** A palm laid on something flat: `at` is on its top, under the knuckles. */
 private rest(at:T.Vector3,side:number,yaw:number):Hold{const out=rightOf(yaw).multiplyScalar(-side);return {pose:'Flat',hold:'flat',at,thumb:out.clone().negate(),from:V(0,0,-1).applyAxisAngle(UP,yaw),elbow:V(side*.9,-.35,-.5).applyAxisAngle(UP,yaw)};}
 /** Finger and thumb of the right hand on the flat of something, from the back of it: `out` is the way back. */
 private pinch(at:T.Vector3,out:T.Vector3,thumb:T.Vector3,yaw:number):Hold{const h=this.grip(at,thumb,V(),-1,yaw);/* level with the shoulder the elbow goes out to the side, or the wrist would have to break */return {...h,hold:'pinch',from:out.clone(),elbow:(at.y>1.05?V(-.45,-.6,-.5):V(-.3,-1,-.25)).applyAxisAngle(UP,yaw)};}
 private grip(at:T.Vector3,thumb:T.Vector3,from:T.Vector3,out:number,yaw:number,pose:'Grip_Pin'|'Grip_Handle'='Grip_Handle'):Hold{return {pose,at,thumb,from:from.applyAxisAngle(UP,yaw),elbow:V(out*.8,-.6,-.15).applyAxisAngle(UP,yaw)};}
 /** The sound man's two hands for whatever is being done, right one first, and how far over they bend. */
 myHands():{holds:readonly [Hold,Hold]|null;lean:number;low:number}{
  const w=this.work,y=this.me.heading;
  if(!w)return this.carrying?{/* over the near edge of the coil, thumbs towards each other */holds:([1,-1] as const).map((e):Hold=>({...this.grip(this.palm(e*.095),V(e*.66,0,-.75).applyAxisAngle(UP,y),V(-e*.35,.1,-.9),-e,y),hold:'bar'})) as [Hold,Hold],lean:.02,low:0}:{holds:null,lean:0,low:0};
  if(w.kind==='knob'){const a=(w.turn-.5)*2*SWING,k=knobAt(w.ch);return {holds:[this.pinch(k.add(V(0,FIN,0)),UP,V(1,0,0).applyAxisAngle(UP,y+restOf(w.ch)-a),y),this.rest(V(DESK.x+.29,KNOB_Y-.029,DESK.z+.34),1,y)],lean:.14,low:0};}
  if(w.kind==='fader'){const f=faderAt(w.lamp,w.turn);return {holds:[this.pinch(f.add(V(0,FIN-.013,0)),UP,rightOf(y).negate(),y),this.rest(V(DESK.x+.29,KNOB_Y-.029,LIGHT_DESK.z+.35).setY(KNOB_Y-.025),1,y)],lean:.14,low:0};}
  if(w.kind==='aim'||w.kind==='light'){const l=this.lights,i=w.lamp,on=(what:LampHold)=>l.hold(i,what),/* the left hand has the handle, whatever the right one does */back=():Hold=>({...this.grip(on('back'),l.along(i,HANDLE_WAY.clone()),V(.35,-.45,-.8),1,y),hold:'tool',elbow:V(.5,-.6,-.6).applyAxisAngle(UP,y)}),clamp=(out:number):Hold=>({...this.grip(on('clamp'),l.onYoke(i,V(0,1,0),true),V(),out,y),hold:'lever',from:l.onYoke(i,V(0,0,-1),true)});
   // Swinging and clamping are one hold: the bar is slack in the hand until it is turned.
   if(w.kind==='aim')return {holds:[clamp(-1),back()],lean:.14,low:0};
   if(w.task.fault==='dead')return {holds:[{...this.grip(on('plug'),l.along(i,V(0,1,0)),V(-.5,-.3,-.8),-1,y),hold:'bar'},back()],lean:.04,low:0};
   /* finger and thumb of each hand on a tab, from under it */const tab=(what:LampHold,side:number):Hold=>({...this.grip(on(what),l.along(i,V(-side,0,0)),V(),-side,y),hold:'pinch',from:l.along(i,V(side*.25,-1,0))});
   return {holds:[tab('frame',1),tab('frame left',-1)],lean:.02,low:0};}
  const t=w.task,v=t.value,p=this.plugs;
  if(t.fault==='thin'){const g=this.booms.drums,on=(x:number,h:number,z:number)=>g.localToWorld(V(x,h,z));g.updateMatrixWorld(true);return {holds:[{...this.grip(on(0,.99,0),V(0,1,0),V(-.35+.7*v,-.1,-.9),-1,y),hold:'lever'},{...this.grip(on(0,.85,0),V(0,1,0),V(.4,-.1,-.9),1,y),hold:'lever'}],lean:.02,low:0};}
  if(t.fault==='dead'){const at=between(v,t.ch!).addScaledVector(BOX_OUT,PLUG_GRIP);return {holds:[{...this.pinch(at,BOX_OUT,rightOf(y).negate(),y),elbow:V(-.3,-1,-.25).applyAxisAngle(UP,y)},{...this.grip(BOX_HANDLE.clone(),BOX_WAY.clone(),V(.35,.3,-.8),1,y),hold:'tool',elbow:V(.5,-.6,-.6).applyAxisAngle(UP,y)}],lean:.26,low:.55};}
  const j=JACKS[t.ch as keyof typeof JACKS]??JACKS.bass,src=t.ch==='drums'?this.drumPlug():j,plug=p.get(t.ch==='drums'?'box:drums':'src:'+t.ch)!;void plug;const at=src.at.clone().addScaledVector(src.out,(1-v)*PLUG_OUT+PLUG_GRIP);
  const rest=t.ch==='bass'?V(BASS.x-.24,.942,BASS.z+.095):t.ch==='guitar'?V(GUITAR.x-.2,.486,GUITAR.z+.07):t.ch==='keys'?V(KEYS.x-.5,1.001,KEYS.z+.06):V(MICS.drums.x,.9,MICS.drums.z);
  return {holds:[this.pinch(at,src.out,rightOf(y).negate(),y),t.ch==='drums'?{...this.grip(rest,V(0,1,0),V(.4,-.1,-.9),1,y),hold:'lever'}:t.ch==='guitar'?/* low down: the elbow goes with it, or the hand could not lie flat */{...this.rest(rest,1,y),elbow:V(.35,-1,-.45).applyAxisAngle(UP,y)}:this.rest(rest,1,y)],lean:t.ch==='guitar'?.28:.08,low:t.ch==='guitar'?1:0};
 }
 /** A mic's own plug, at the foot of the thing it hangs from. */
 private drumPlug(){const g=this.booms.drums;g.updateMatrixWorld(true);return {at:g.localToWorld(V(0,1.12,0)).add(V(0,0,.035).applyAxisAngle(UP,SPOTS.source.drums.yaw+Math.PI)),out:V(0,0,1).applyAxisAngle(UP,SPOTS.source.drums.yaw+Math.PI)};}
 private palm(side:number){const y=this.me.heading,p=V(this.me.x,1.0,this.me.z);return p.add(V(-side,0,.31).applyAxisAngle(UP,y));}
 private stick(i:number,hand:T.Vector3,tip:T.Vector3){const m=this.sticks[i];m.position.copy(hand);m.quaternion.setFromUnitVectors(UP,tip.clone().sub(hand).normalize());}
 /** Seconds since this one was last struck, and until it is next. */
 private beat(hits:readonly number[]){const per=LOOP/8;let ago=LOOP,to=LOOP;for(const h of hits){const d=this.at-h*per,a=((d%LOOP)+LOOP)%LOOP;ago=Math.min(ago,a);to=Math.min(to,LOOP-a);}return {ago,to};}
 /** Sat on the stool with a foot on each pedal: the kick goes down on its beats, the hi-hat keeps time under the other. */
 private seat(skin:CrewSkin,u:number){
  const foot=(p:{x:number;z:number;y:number},hits:readonly number[],out:number)=>{const h=this.beat(hits),live=u>.6&&!this.reduced?1:0,off=live*(h.to<.14?Math.sin((1-h.to/.14)*Math.PI/2):Math.max(0,1-h.ago/.05));return {at:V(p.x-STOOL.x,p.y+off*.012,p.z-STOOL.z),up:.1+off*.2,out};};
  const feet={L:foot(PEDALS.L,HITS.drums.filter(h=>!SNARE.includes(h)),.08),R:foot(PEDALS.R,[0,1,2,3,4,5,6,7],.45)};
  if(skin.sat)skin.sat.feet=feet;else skin.sat={hips:V(0,STOOL.top+.1,.07),on:.16,round:0,over:0,neck:0,nod:.12,tilt:0,slouch:.08,feet};
 }
 private players(dt:number){
  for(const p of PLAYERS){
   const b=this.bodies[p.who],on=p.plays.some(c=>this.playing.has(c)),k=this.up.get(p.who)??0,u=clamp(k+(on?dt:-dt)/.45,0,1);this.up.set(p.who,u);const face={x:p.x,z:p.z,yaw:p.yaw},w=(v:T.Vector3)=>v.applyAxisAngle(UP,p.yaw).add(V(p.x,0,p.z));let holds:[Hold,Hold],lean=.02;
   if(p.plays.includes('drums')){this.seat(b.skin,u);const at=(side:number,tip:T.Vector3,hits:readonly number[])=>{const h=this.beat(hits),live=u>.6&&!this.reduced?1:0,lift=live*(h.to<.17?Math.cos(h.to/.17*Math.PI/2)*.13+.02*(1-h.to/.17):Math.min(1,h.ago/.2)*.15),hand=tip.clone().add(V(side*.21,.1+lift*.55+(1-u)*.05,-.21));this.stick(side<0?0:1,hand,tip.clone().add(V(0,.012+lift+(1-u)*.07,0)));return hand;};
    const snare=V(DRUMS.x-.44,.83,DRUMS.z-.2),low=V(DRUMS.x+.34,.645,DRUMS.z-.1),r=at(-1,snare,SNARE),l=at(1,low,HITS.drums.filter(h=>!SNARE.includes(h)));lean=.1;
    holds=[this.grip(r,V(.7,-.3,.7),V(.6,.3,-.7),-1,0),this.grip(l,V(-.7,-.3,.7),V(-.6,.3,-.7),1,0)];}
   else if(p.plays.includes('keys')){const both=this.playing.has('keys')?1:0,h=this.beat(HITS.keys),dip=both&&!this.reduced?(h.ago<.22?-.012:h.to<.12?.018:0):.01,side=this.at>LOOP/2?-.06:.04;holds=[this.hand(w(V(-.2+side,1.012+dip,.42)),V(0,-1,0),V(-.12,.32,-.94),-1,p.yaw),this.hand(w(V(.17+side,1.012+dip*.8,.42)),V(0,-1,0),V(.12,.32,-.94),1,p.yaw)];}
   else{const g=this.guitars.get(p.who)!;b.actor.root.position.set(p.x,0,p.z);b.actor.root.rotation.y=p.yaw;g.updateWorldMatrix(true,false);const on=(x:number,y:number,z:number)=>g.localToWorld(V(x,y,z)),hits=p.plays.includes('bass')?HITS.bass:HITS.guitar,h=this.beat(hits),reach=p.plays.includes('bass')?.022:.032,live=u>.6&&!this.reduced?1:0,stroke=live*(h.to<.1?1-h.to/.05:h.ago<.12?-1+h.ago/.06:1)*reach,neck=p.plays.includes('bass')?.72:.62,shift=(this.at>LOOP/2?.045:0)*u;
    const along=on(0,1,0).sub(on(0,0,0)).normalize();holds=[this.hand(on(.03+stroke,.24,.075),V(.25,.1,-.95),V(-.6,.65,-.45),-1,p.yaw),this.grip(on(.015,neck-shift,-.005),along.clone(),V(.35,-.75,-.25),1,p.yaw)];}
   place(this.gait,b.skin,face,0,holds,lean,dt,true);
  }
 }
 private kit(){
  const f=this.faults,t=this.work?.kind==='fix'?this.work.task:null;
  this.booms.drums.rotation.y=MICS.drums.yaw+MICS.drums.off*(1-(t?.fault==='thin'?clamp((t.value-.1)/.7,0,1.3):f.get('drums')==='thin'?0:1));this.booms.voice.rotation.y=MICS.voice.yaw;
  const seat=(id:string,at:T.Vector3,out:T.Vector3,off:number)=>{const g=this.plugs.get(id)!,[end,ch]=id.split(':') as ['src'|'box',Channel],x=rightOf((end==='box'?SPOTS.box:SPOTS.source[ch]).yaw);x.addScaledVector(out,-x.dot(out)).normalize();g.position.copy(at).addScaledVector(out,off);g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,out,x.clone().cross(out)));return g.position.clone();};
  for(const ch of CHANNELS){
   const wrong=f.get(ch)==='dead',mine=t?.ch===ch?t:null,at=mine?.fault==='dead'?between(mine.value,ch):hole(wrong?WRONG_HOLE:HOLES.indexOf(ch)),far=seat('box:'+ch,at,BOX_OUT,0);let near:T.Vector3,out:T.Vector3;
   if(ch==='drums'||ch==='voice'){const g=this.booms[ch];g.updateMatrixWorld(true);if(ch==='drums'){const d=this.drumPlug();out=d.out;near=seat('src:drums',d.at,out,mine?.fault==='crackle'||mine?.fault==='buzz'?(1-mine.value)*PLUG_OUT:0);}else{near=g.localToWorld(V(0,1.1,-.02));out=V(0,-.4,1).normalize();}}
   else{const j=JACKS[ch],loose=mine?.fault==='buzz'||mine?.fault==='crackle'?1-mine.value:f.get(ch)==='buzz'?.75:0;out=j.out;near=seat('src:'+ch,j.at,j.out,loose*PLUG_OUT);}
   this.leads.get(ch)!.set(near.clone().addScaledVector(out,ch==='voice'?.06:PLUG_END),out,far.clone().addScaledVector(BOX_OUT,PLUG_END),BOX_OUT);
  }
  if(this.carrying){const y=this.me.heading,s=this.bodies.sound.skin,m=s.fist('R',V()).add(s.fist('L',V())).multiplyScalar(.5);this.inHand.position.copy(m).add(V(0,-.033,.077).applyAxisAngle(UP,y));this.inHand.rotation.y=y;}this.inHand.visible=this.carrying&&!(t?.fault==='crackle'&&t.at===0&&false);
 }
 // ---- every frame ------------------------------------------------------------------------------------------------------
 /** `want` is which way the stick pushes, in the world. */
 step(dt:number,want:{x:number;z:number},ground:readonly PedestrianSolid[]=GROUND){
  this.time+=dt;this.gait.dt=dt;if(this.work!==this.was){if(!this.work&&this.was)this.away=this.was.kind==='knob'?DESK_SPOT:this.was.kind==='fader'?LIGHT_SPOT:this.was.kind==='aim'?lampSpot(this.was.lamp):this.was.kind==='light'?lampSpot(this.was.lamp,this.was.task.fault==='colour'):this.was.task.fault==='dead'?SPOTS.box:SPOTS.source[this.was.task.ch!];this.was=this.work;this.settle=Math.min(this.settle,.01);}
  if(!this.work&&this.away){const a=this.away,dx=a.x-this.me.x,dz=a.z-this.me.z,l=Math.hypot(dx,dz),go=Math.min(l,.7*dt);if(l>1e-4){this.me.x+=dx/l*go;this.me.z+=dz/l*go;}if(l-go<.004)this.away=null;this.settle=0;}
  else if(!this.work){this.me.step(dt,want,ground);this.settle=0;}
  else{const s=this.stand(this.work);/* the last half step, and square to it */const dx=s.x-this.me.x,dz=s.z-this.me.z,l=Math.hypot(dx,dz),go=Math.min(l,.9*dt);if(l>1e-4){this.me.x+=dx/l*go;this.me.z+=dz/l*go;}this.me.heading=ease(this.me.heading,s.yaw,dt,3);const hold=this.work.kind==='aim'&&this.settle>.7;this.settle=(hold?l<.3:l<.03)&&Math.abs(Math.atan2(Math.sin(s.yaw-this.me.heading),Math.cos(s.yaw-this.me.heading)))<(hold?.5:.05)?this.settle+dt:0;}
  this.turned=this.work?.kind==='aim'&&this.lamps[this.work.lamp].turning?this.turned+dt:0;
  /* the lamps first: hands go to where a thing is now, not where it was a picture ago */this.lights.step(dt,this.reduced);
  const h=this.work&&!this.settle?{holds:null,lean:0,low:0}:this.myHands();if(this.work?.kind==='knob')this.knobs.get(this.work.ch)!.rotation.y=restOf(this.work.ch)+DESK_SPOT.yaw-(this.work.turn-.5)*2*SWING;
  place(this.gait,this.bodies.sound.skin,{x:this.me.x,z:this.me.z,yaw:this.me.heading},h.low,h.holds,h.lean,dt,true);this.players(dt);this.kit();LIGHTS.forEach((_,i)=>this.faders[i].position.copy(faderAt(i,this.lamps[i].level)));this.ending.update(dt);
 }
 /** True once the hands are on it. */
 get ready(){return this.settle>.7;}
 /** The right hand is round the bar of the clamp, not on its way there. */
 get onClamp(){const w=this.work,s=this.bodies.sound.skin;return w?.kind==='aim'&&this.lamps[w.lamp].turning&&this.turned>.05&&s.grips.R.weight>=1&&onItsWay(s,'R').length()<.012;}
 private stand(w:NonNullable<Work>):Spot{if(w.kind==='knob')return AT_KNOBS;if(w.kind==='fader')return {...LIGHT_SPOT,x:AT_KNOBS.x};if(w.kind==='fix')return this.workSpot(w.task);const front=w.kind==='light'&&w.task.fault==='colour',s=lampSpot(w.lamp,front);return front?{...s,z:s.z+.1}:this.lights.behind(w.lamp,w.kind==='light'?.7:.545);}
 /** Half a step in from where they walked up to. */
 private workSpot(t:FixTask):Spot{const s=t.fault==='dead'?SPOTS.box:SPOTS.source[t.ch!],d=t.fault==='dead'?.03:t.fault==='thin'?.18:t.ch==='guitar'?-.03:t.ch==='drums'?.17:t.ch==='keys'?.12:.03;if(t.fault==='thin')return {x:s.x+Math.sin(s.yaw)*d,z:s.z+Math.cos(s.yaw)*d,yaw:s.yaw};
  /* the plug in front of the right shoulder, so that the arm goes straight to it */const at=t.fault==='dead'?hole(WRONG_HOLE).lerp(hole(HOLES.indexOf(t.ch!)),.5):t.ch==='drums'?this.drumPlug().at:JACKS[t.ch as keyof typeof JACKS].at,right=rightOf(s.yaw),off=at.clone().setY(0).sub(V(s.x,0,s.z)).dot(right)-(t.ch==='drums'&&t.fault!=='dead'?.1:.17);return {x:s.x+Math.sin(s.yaw)*d+right.x*off,z:s.z+Math.cos(s.yaw)*d+right.z*off,yaw:s.yaw};}
 /** People and light, once a picture, and the field filling at the end. */
 draw(dt:number,camera:T.PerspectiveCamera,dots:number,open:boolean){
  this.cast.update(dt,camera,dots);this.field+=((open?1:0)-this.field)*Math.min(1,dt*.7);if(open)this.venue.crowd.reveal(1);const lit=this.lamps.some(l=>l.level>.23)&&!this.lamps.every(l=>l.level>.23)||this.work?.kind==='fader'||this.work?.kind==='aim';this.dusk+=((lit&&!open?1:0)-this.dusk)*Math.min(1,dt*1.5);this.venue.light(Math.max(this.field*.7,this.dusk*.9));this.venue.step(dt,camera.position,{x:clamp(this.me.x*.5,-3,3),z:-.6});
 }
 dispose(){
  this.ending.dispose();this.cast.dispose();for(const c of this.crews)c.dispose();for(const l of this.leads.values())l.dispose();const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();for(const root of [this.props,...this.sticks])root.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m as T.Material);}});
  this.venue.dispose();this.stock.dispose();for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of [...this.textures,...this.lights.textures])t.dispose();
 }
}
