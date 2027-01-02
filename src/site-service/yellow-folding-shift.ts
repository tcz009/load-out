import {siteLit} from '../render/day-look/site-lit';
import {inSteps} from '../plant/picture-time';
import {SupportCompletionRun} from './support-completions';
import {welded} from '../render/scene-performance';
import {publishYardWalk} from './yard-locomotion';
import {YardHand,glide,type Both,type Grip,type Script} from './small-crew';
import {CrewView,yardBlocks} from './crew-view';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {disposePlantTree} from '../plant/native-plant';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import type {AudioEngine} from '../game/audio';
import {FOLD_ASSETS,ID,STEPS,initialFoldState,beginFold,pickupFold,completeFold,returned,foldingSolids,TROLLEY,DISPLAY,CREW_HOME,FOOT_HOME,FOOT_DISPLAY,FOOT_TRAY,footTrayApproach,FRAME_SHELF,TROLLEY_CLEAR,DISPLAY_APPROACH,type Step,type StockId,type P,type CommitEvidence} from './yellow-folding-plan';
import {FOLDING_YARD,briefly,buildEventYard,loadYardDressing,yardLight} from './event-yard';
import {crewBox,siteFocus,type ViewBox} from './site-view';
import '../barrier/barrier-shift.css';import './yellow-folding-shift.css';
import {JobQuality} from '../render/job-quality';
import {setText} from '../ui/steady-text';
const VIEW:readonly ViewBox[]=[[TROLLEY.x+.25,TROLLEY.z,1.1,.5,1.3],[DISPLAY.x,DISPLAY.z,.95,.6,1.4],crewBox(CREW_HOME)];
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),Y=V(0,1,0),Z=V(0,0,1),X=V(1,0,0),qY=(a:number)=>new T.Quaternion().setFromAxisAngle(Y,a),qZ=new T.Quaternion().setFromAxisAngle(Z,-Math.PI/2),stockQ=new T.Quaternion().setFromAxisAngle(X,-Math.PI/2).multiply(qZ),C=V(0,.60,0);
/** Who does it. */
const WHO='colin',BEHIND=yardBlocks(FOLDING_YARD);
/** Where the hands go: under one long edge of a pad, and on the posts of the bay, so high up. A pad tips up on its far edge to let the fingers under. */
const PAD={x:.085,z:.17,tip:.44},LOW=.40,HIGH=.88,OPEN=.86,MID=(LOW+HIGH)/2;
/** Feet: at the shelf, by the tray, at a pad on the ground, and close in between the two pads. */
const AT_SHELF={x:TROLLEY.x+MID-C.y,z:TROLLEY.z+.645},OFF_SHELF={x:AT_SHELF.x,z:TROLLEY_CLEAR.z},AT_BAY={x:DISPLAY.x,z:DISPLAY.z+.445};
/** They come to the open end of the tray, and to the outer side of a pad on the ground. */
const AT_TRAY={x:FOOT_TRAY.x+FOOT_TRAY.halfX+.275,z:FOOT_TRAY.z,h:-Math.PI/2},atPad=(id:typeof ID.a|typeof ID.b)=>{const m=id===ID.a?-1:1;return {x:FOOT_DISPLAY[id].x+m*(PAD.x+.275),z:FOOT_DISPLAY[id].z,h:-m*Math.PI/2};};
const actions:Record<Step,[string,string]>={'foot-a-out':['Place first foot pad','Carry the first foot pad to its mark.'],'foot-b-out':['Place second foot pad','Carry the second foot pad to its mark.'],'bay-out':['Set out folding bay','Fetch the folded bay, open it out and stand it on the two pads.'],'inspect':['Inspect display','Check the bay is open and sitting on both feet.'],'bay-back':['Fold and return bay','Fold the bay up and put it back on its shelf.'],'foot-b-back':['Return second foot pad','Carry the second foot pad back to the trolley.'],'foot-a-back':['Return first foot pad','Carry the first foot pad back to the trolley.'],'complete':['Play again','The bay and both foot pads are back on the trolley.']};
type Pose={p:T.Vector3;q:T.Quaternion};
const pose=(p:T.Vector3,q=new T.Quaternion()):Pose=>({p,q}),blend=(a:Pose,b:Pose,u:number)=>pose(a.p.clone().lerp(b.p,u),a.q.clone().slerp(b.q,u));
/** A small, visible storage accessory mounted on the EXISTING native trolley.
 * It supports the two separate native pads rather than hiding/replacing them.
 * Each physical part contributes its own collision bounds (not a filled tray AABB).
 */
export function attachFoldingFootTray(rack:T.Group):T.Box3[]{
 const tray=new T.Group();tray.name=FOOT_TRAY.id;tray.position.set(FOOT_TRAY.x-TROLLEY.x,0,FOOT_TRAY.z-TROLLEY.z);
 const metal=new T.MeshStandardMaterial({color:0x46515a,metalness:.35,roughness:.66});
 const yellow=new T.MeshStandardMaterial({color:0xd8aa24,metalness:.25,roughness:.72});
 const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;tray.add(m);};
 box('Foot tray deck',0,FOOT_TRAY.topY-.02,0,FOOT_TRAY.halfX*2,.04,FOOT_TRAY.halfZ*2,metal);
 // Two visible mounting brackets overlap the existing trolley's end frame.
 for(const z of [-.22,.22])box('Tray mounting rail',-.16,.25,z,.35,.065,.07,metal);
 for(const x of [-.244,0,.244])box('Foot slot divider',x,FOOT_TRAY.topY+.017,0,.024,.034,.62,yellow);
 box('Tray rear retaining edge',0,FOOT_TRAY.topY+.024,-.305,.52,.048,.025,yellow);
 rack.add(tray);rack.updateWorldMatrix(true,true);
 return tray.children.map(o=>new T.Box3().setFromObject(o));
}
/** Clearance of the actual imported mesh in the crew's local upright frame.
 * World-aligned boxes overestimate a long folded frame when the actor turns.
 * Mesh-local boxes are conservative fast bounds; only any bound entering the
 * torso cylinder's radius is refined against its native, height-clipped faces.
 * The cylinder retains the original game radius/height and excludes hand contact.
 */
export function nativeTorsoClearance(object:T.Object3D,actor:T.Object3D,radius=.20,low=.22,high=1.6){
 actor.updateWorldMatrix(true,false);object.updateWorldMatrix(true,true);
 const inv=actor.matrixWorld.clone().invert(),m=new T.Matrix4(),box=new T.Box3();let nearest=Infinity;
 const v=V(0,0,0),clip=(poly:T.Vector3[],limit:number,above:boolean)=>{
  const out:T.Vector3[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a.y>=limit:a.y<=limit,ib=above?b.y>=limit:b.y<=limit;
   if(ia)out.push(a);if(ia!==ib)out.push(a.clone().lerp(b,(limit-a.y)/(b.y-a.y)));}return out;
 };
 function footprint(poly:T.Vector3[]){let d2=Infinity,pos=false,neg=false,area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?T.MathUtils.clamp(-(a.x*dx+a.z*dz)/l,0,1):0;
  d2=Math.min(d2,(a.x+t*dx)**2+(a.z+t*dz)**2);const cross=a.x*b.z-a.z*b.x;area+=cross;if(cross>1e-10)pos=true;else if(cross< -1e-10)neg=true;
 }return Math.abs(area)>1e-10&&!(pos&&neg)?0:Math.sqrt(d2);}
 object.traverse(n=>{if(!(n instanceof T.Mesh)||!n.visible)return;const g=n.geometry,pos=g.getAttribute('position');if(!pos)return;if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingBox)return;
  m.multiplyMatrices(inv,n.matrixWorld);box.copy(g.boundingBox).applyMatrix4(m);if(box.max.y<=low||box.min.y>=high)return;
  const bound=Math.hypot(Math.max(box.min.x,0,-box.max.x),Math.max(box.min.z,0,-box.max.z));if(bound>=radius){nearest=Math.min(nearest,bound);return;}
  const ix=g.getIndex(),count=ix?ix.count:pos.count;for(let i=0;i+2<count;i+=3){let poly=[0,1,2].map(k=>v.fromBufferAttribute(pos,ix?ix.getX(i+k):i+k).applyMatrix4(m).clone());
   poly=clip(poly,low,true);if(poly.length)poly=clip(poly,high,false);if(poly.length)nearest=Math.min(nearest,footprint(poly));}
 });return nearest;
}
/** Game-only work presentation. Reuses crew animation + pedestrian-disc nav.
 * The displayed art is the verified native GLB, never a substitute primitive.
 * One display bay and two separate IDs: no real vehicle/restraint usage or road plan. */
export class YellowFoldingShift{
 readonly root:HTMLElement;private scene=new T.Scene();private camera=new T.PerspectiveCamera(48,1,.06,65);private renderer:T.WebGLRenderer;private observer:ResizeObserver;private abort=new AbortController();private crew=makeMojoCrew('crew',1);private actor=this.crew.actors[0];private model=new T.Group();private mixer:T.AnimationMixer;private clip:T.AnimationAction;private feet:Record<typeof ID.a|typeof ID.b,T.Group>;private state=initialFoldState();private phase=0;private time=0;private updateTime=0;private task:Script|null=null;private note='';private dead=false;private failed=false;private overview=true;private crewView=new CrewView(Math.PI/3);private cast:CrewCast|null=null;private hand:YardHand;private minBodyClear=100;private worldBodyFalsePositives=0;private carryFrames=0;private carryClearSamples=0;private nativePoseSamples=0;private stockMoved=0;private frameTravel=0;private lastBayPos=V(0,0,0);private carrying:StockId|null=null;private rackBounds=new T.Box3();private trayBounds:T.Box3[]=[];private allIds:readonly StockId[]=[ID.bay,ID.a,ID.b];
 private completionRun=new SupportCompletionRun();
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private rack:T.Group,asset:T.Group,animation:T.AnimationClip,foot:T.Group,private onComplete:()=>void,dressing:Promise<T.Group>,person:CrewTemplate|null){
  this.cast=new CrewCast(audio);this.cast.add(WHO,this.actor,person);this.hand=new YardHand(this.actor,()=>this.cast?.skin(WHO),()=>this.solids());this.hand.pace=1.38;this.wire();
  this.model.name=ID.bay;this.model.add(asset);this.mixer=new T.AnimationMixer(asset);this.clip=this.mixer.clipAction(animation);this.clip.setLoop(T.LoopOnce,1);this.clip.clampWhenFinished=true;this.clip.play();this.feet={[ID.a]:foot,[ID.b]:foot.clone(true)};this.feet[ID.a].name=ID.a;this.feet[ID.b].name=ID.b;this.rack.name=ID.trolley;this.rack.position.set(TROLLEY.x,0,TROLLEY.z);this.scene.add(this.rack,this.model,this.feet[ID.a],this.feet[ID.b],this.actor.root);this.rack.updateMatrixWorld(true);this.rackBounds.setFromObject(this.rack);this.trayBounds=attachFoldingFootTray(this.rack);for(const o of [this.rack,this.model,...Object.values(this.feet)])o.traverse(n=>{if(n instanceof T.Mesh){n.castShadow=true;n.receiveShadow=true;}});
  this.root=document.createElement('section');this.root.className='bc-shift yellow-folding-shift';this.root.innerHTML='<header class="yf-head"><button type="button" data-yf="exit">‹ Jobs</button><div><small>SITE CREW · DISPLAY YARD</small><h2>Folding Kit</h2></div><button type="button" data-yf="view" aria-pressed="false">Crew view</button></header><div class="yf-scene"><span class="yf-tag">DISPLAY YARD · 1 CREW</span></div><footer class="yf-footer"><div class="yf-ledger"><div><small>FOLDING BAY</small><strong data-yf="bay"></strong></div><div><small>FOOT PADS</small><strong data-yf="feet"></strong></div><div><small>CHECK</small><strong data-yf="check"></strong></div></div><div class="yf-status" aria-live="polite"><small data-yf="stage"></small><p data-yf="note"></p></div><button type="button" data-yf="action" class="yf-primary"></button></footer>';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D folding kit yard: folding bay, two foot pads, trolley and one crew');this.q('.yf-scene').append(this.renderer.domElement);
  yardLight(this.scene,FOLDING_YARD.light,this.renderer);this.quality=new JobQuality('yellow-folding',this.renderer,this.scene,1.5,()=>this.resize());this.makeYard();void dressing.then(yard=>{if(this.dead)disposePlantTree(yard);else this.scene.add(welded(yard));});this.reset();host.append(this.root);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-yf]');if(!b)return;if(b.dataset.yf==='exit'){this.exit();return;}if(b.dataset.yf==='view'){this.overview=!this.overview;b.textContent=this.overview?'Crew view':'Site view';b.setAttribute('aria-pressed',String(!this.overview));this.publish();return;}if(b.dataset.yf==='action'&&!this.task&&!this.failed)this.start();},{signal:this.abort.signal});this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.q('.yf-scene'));this.resize();this.audio.setMusicCue('loading');this.audio.setAmbience('venue.loading_bay',{fade:.3});void this.audio.preloadYard(['kit.rubber_ramp_1','kit.barrier_1','kit.barrier_2']);this.publish();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,onComplete:()=>void=()=>{}){const l=new GLTFLoader(),base=PUBLIC_BASE_URL+'assets/yellow-folding-kit/',dressing=loadYardDressing(FOLDING_YARD),person=loadCrewSkin(WHO),r=await Promise.all([l.loadAsync(base+FOLD_ASSETS.trolley),l.loadAsync(base+FOLD_ASSETS.bay),l.loadAsync(base+FOLD_ASSETS.foot),briefly(dressing)]);const animation=r[1].animations.find(a=>a.name==='FOLD_OPEN_FOLD_ART');if(!animation||Math.abs(animation.duration-4.8)>.02)throw Error('Original folding animation missing');return new YellowFoldingShift(host,audio,exit,r[0].scene,r[1].scene,animation,r[2].scene,onComplete,dressing,await person);}
 private q<E extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<E>(s)!;}
 private makeYard(){const foot=(at:P)=>({x:at.x,z:at.z,w:.24,d:.62,name:''});this.scene.add(welded(buildEventYard(FOLDING_YARD,[{x:TROLLEY.x+.25,z:TROLLEY.z,w:2.2,d:1.05,name:'KIT STORE'},{x:DISPLAY.x,z:DISPLAY.z,w:1.5,d:.95,name:'DISPLAY'},...([ID.a,ID.b] as const).map(id=>foot(FOOT_DISPLAY[id]))])));
  // The workshop's own sign, on the wall between the two shutters.
  const signCanvas=document.createElement('canvas');signCanvas.width=768;signCanvas.height=170;const ctx=signCanvas.getContext('2d')!;ctx.fillStyle='#172c40';ctx.fillRect(0,0,768,170);ctx.font='bold 60px Arial';ctx.fillStyle='#ffcf5a';ctx.textAlign='center';ctx.fillText('LOAD OUT',384,77);ctx.font='29px Arial';ctx.fillStyle='#e7edf1';ctx.fillText('CREW DISPLAY WORKSHOP',384,125);const st=new T.CanvasTexture(signCanvas),sign=new T.Mesh(new T.PlaneGeometry(3.8,.86),new T.MeshBasicMaterial({map:st}));sign.position.set(FOLDING_YARD.venue.x,1.62,FOLDING_YARD.venue.z-7.22);this.scene.add(sign);
 }
 private native(p:number){this.phase=T.MathUtils.clamp(p,0,1);this.clip.enabled=true;this.clip.paused=false;this.clip.time=this.phase*2.4;this.mixer.update(0);this.model.updateMatrixWorld(true);this.nativePoseSamples++;}
 private set(o:T.Object3D,v:Pose){o.position.copy(v.p);o.quaternion.copy(v.q);o.updateMatrixWorld(true);if(o===this.model){this.frameTravel+=this.lastBayPos.distanceTo(o.position);this.lastBayPos.copy(o.position);}}
 private get(o:T.Object3D):Pose{return pose(o.position.clone(),o.quaternion.clone());}
 private frameHome(){return pose(V(FRAME_SHELF.x,FRAME_SHELF.y,FRAME_SHELF.z),stockQ.clone());}
 /** The side with the latch faces away from whoever opened it. */
 private frameDisplay(y=0){return pose(V(DISPLAY.x,y,DISPLAY.z),qY(Math.PI));}
 private footPose(at:P & {y?:number},h=0){return pose(V(at.x,at.y??0,at.z),qY(h));}
 private footStorageValid(id:typeof ID.a|typeof ID.b){const o=this.feet[id],at=FOOT_HOME[id],b=new T.Box3().setFromObject(o);return o.visible&&o.parent===this.scene&&o.position.distanceTo(this.footPose(at).p)<.001&&Math.abs(b.min.y-FOOT_TRAY.topY)<.002&&b.min.x>=at.x-FOOT_TRAY.slotHalfX&&b.max.x<=at.x+FOOT_TRAY.slotHalfX&&b.min.z>=FOOT_TRAY.z-FOOT_TRAY.halfZ&&b.max.z<=FOOT_TRAY.z+FOOT_TRAY.halfZ;}
 private frameAround(center:T.Vector3,q:T.Quaternion){return pose(center.clone().sub(C.clone().applyQuaternion(q)),q.clone());}
 private actorWorld(x:number,y:number,z:number){return this.actor.root.localToWorld(V(x,y,z));}
 /** Under the near long edge of a pad, palms up. */
 private footGrip(o:T.Object3D):Grip{return ()=>{o.updateMatrixWorld(true);const r=this.actor.root,out=V(1,0,0).applyQuaternion(r.quaternion),[R,L]=[-1,1].map(m=>o.localToWorld(V(PAD.x,0,m*PAD.z))).sort((a,b)=>r.worldToLocal(a.clone()).x-r.worldToLocal(b.clone()).x);return {R:{at:R,thumb:out.clone().negate(),hold:'tray'},L:{at:L,thumb:out,hold:'tray'},lean:.1+.42*(1-T.MathUtils.smoothstep(o.position.y,.35,.7))};};}
 /** A pad tipped up on its far edge. */
 private tipped(k:Pose,u:number){const q=k.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Z,PAD.tip*(k.p.y>.1?1:1.25)*u)),far=V(-PAD.x,0,0);return pose(k.p.clone().add(far.clone().applyQuaternion(k.q)).sub(far.applyQuaternion(q)),q);}
 /** One fist on one of the two posts of the bay, this high up it; the thumb to the top of it or to the foot. */
 private onPost(side:1|-1,y:number,thumb:T.Vector3,out=0){const m=this.model;m.updateMatrixWorld(true);return {at:m.localToWorld(V(side*(.12+.33*this.phase),y,-out)),thumb:thumb.clone().applyQuaternion(m.quaternion)};}
 /** Both on the near post, as it lies on the shelf and as it hangs from them on the way. `turned`: the right hand has gone down to the other post and the left slid along, ready to stand it up. */
 private bayGrip(turned=0,slid=0):Grip{return ()=>{const t=Math.PI*turned;return {L:this.onPost(1,T.MathUtils.lerp(LOW,OPEN,slid),Y),R:turned<1?{at:this.onPost(1,HIGH,Y).at.lerp(this.onPost(-1,OPEN,Y).at,turned).add(V(0,0,-.09*Math.sin(t)).applyQuaternion(this.model.quaternion)),thumb:this.onPost(1,0,V(Math.sin(t),-Math.cos(t),0)).thumb}:this.onPost(-1,OPEN,Y),lean:.12} as Both;};}
 /** One fist on each post, thumbs up. */
 private openGrip!:Grip;private wire(){this.openGrip=()=>({L:this.onPost(1,OPEN,Y),R:this.onPost(-1,OPEN,Y),lean:.1});}
 /** The bay in their hands: this high, this far in front, and from lying flat (0) to hanging (1) by its near post. */
 private bayHeld(y:number,z:number,hang:number){const a=hang*Math.PI/2,x=V(0,Math.sin(a),-Math.cos(a)),up=V(-1,0,0),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,up,x.clone().cross(up))).premultiply(qY(this.actor.root.rotation.y));return pose(this.actorWorld(0,y,z).sub(V(.12,MID,0).applyQuaternion(q)),q);}
 private bayCarry(){return this.bayHeld(.86,.37,1);}
 private footCarry(){return pose(this.actorWorld(0,.84,.40),qY(this.actor.root.rotation.y+Math.PI/2));}
 private placeActor(at:P,yaw:number){this.actor.root.position.set(at.x,0,at.z);this.actor.root.rotation.y=yaw;this.actor.root.updateMatrixWorld(true);this.hand.hands();}
 private solids(){return foldingSolids(this.state);}
 private checkClear(o:T.Object3D,allowRackSeated=false){const b=new T.Box3().setFromObject(o);if(b.min.y<-.008)throw Error('Carried model crossed the floor');const ap=this.actor.root.position,dx=Math.max(b.min.x-ap.x,0,ap.x-b.max.x),dz=Math.max(b.min.z-ap.z,0,ap.z-b.max.z),worldBody=Math.hypot(dx,dz),body=nativeTorsoClearance(o,this.actor.root);this.minBodyClear=Math.min(this.minBodyClear,body);if(worldBody<.20&&b.max.y>.22&&b.min.y<1.6&&body>=.20)this.worldBodyFalsePositives++;if(body<.20)throw Error('Carried native object entered crew torso footprint');if(allowRackSeated){/* over the side of the trolley, never through its rail */if(b.max.z>TROLLEY.z+.30&&b.min.z<TROLLEY.z+.345&&b.min.y<.962)throw Error('Carried model crossed the trolley rail');}else if(b.intersectsBox(this.rackBounds)){const q=b.clone().intersect(this.rackBounds);const s=q.getSize(V(0,0,0));if(s.x>.006&&s.y>.006&&s.z>.006)throw Error('Carried model crossed carrier volume');}for(const tray of this.trayBounds){if(!b.intersectsBox(tray))continue;const s=b.clone().intersect(tray).getSize(V(0,0,0));if(s.x>.006&&s.y>.006&&s.z>.006)throw Error('Carried model crossed foot-tray hardware');}this.carryClearSamples++;}
 private *moveHeld(o:T.Object3D,to:Pose,seconds:number,grip:Grip,label:string,{from=[0,0],shelf=false,pivot=V(0,0,0)}:{/** how deep the knees are at each end */from?:readonly [number,number];shelf?:boolean;pivot?:T.Vector3}={}):Script{const was=this.get(o),[a,b]=[was,to].map(k=>pivot.clone().applyQuaternion(k.q).add(k.p));yield* this.hand.tween(label,seconds,u=>{const q=was.q.clone().slerp(to.q,u);this.set(o,pose(a.clone().lerp(b,u).sub(pivot.clone().applyQuaternion(q)),q));this.checkClear(o,shelf);this.hand.hands(grip,/* down a little before it, up a little after it */T.MathUtils.lerp(from[0],from[1],from[1]>from[0]?Math.min(1,u*1.25):Math.max(0,1-(1-u)*1.2)));this.carryFrames++;});}
 /** What they hold goes along with them. */
 private along(o:T.Object3D,at:()=>Pose,shelf=false){return ()=>{this.set(o,at());this.checkClear(o,shelf);this.carryFrames++;};}
 private pick(id:StockId){const n=pickupFold(this.state,id);if(!n)throw Error('Duplicate or out-of-order stock pickup');this.state=n;this.carrying=id;}
 private commit(id:StockId|undefined,want:Pose|undefined,step:Step){const o=id===ID.bay?this.model:id?this.feet[id]:undefined;let positionError=0;if(o&&want)positionError=Math.max(o.position.distanceTo(want.p),o.quaternion.angleTo(want.q)*.10);const e:CommitEvidence={...(id?{id}:{}),positionError,gripError:this.cast?.skin(WHO)?0:this.hand.maxHandError,nativePose:this.phase,allVisible:[this.rack,this.model,...Object.values(this.feet)].every(x=>x.visible&&x.parent===this.scene)};const n=completeFold(this.state,step,e);if(!n)throw Error('Visible stock handover did not match the exact requested identity/pose');this.state=n;this.carrying=null;if(id)this.stockMoved++;this.note='';if(n.step==='complete'){if(!returned(n)||this.stockMoved!==6||Math.abs(this.phase)>.0001||this.model.position.distanceTo(this.frameHome().p)>.001||([ID.a,ID.b] as const).some(id=>!this.footStorageValid(id))||![this.rack,this.model,...Object.values(this.feet)].every(o=>o.visible&&o.parent===this.scene))throw Error('Return ledger incomplete');this.completionRun.finish(this.onComplete);this.overview=true;this.q('[data-yf=view]').textContent='Crew view';this.q('[data-yf=view]').setAttribute('aria-pressed','false');}}
 private *footMove(id:typeof ID.a|typeof ID.b,out:boolean,step:Step):Script{
  const h=this.hand,o=this.feet[id],yard=atPad(id),from=out?AT_TRAY:yard,to=out?yard:AT_TRAY,home=this.footPose(FOOT_HOME[id]),laid=this.footPose(FOOT_DISPLAY[id],yard.h+Math.PI/2),grip=this.footGrip(o),low=(t:boolean)=>t?1.5:3,start=out?home:laid,dst=out?laid:home;
  yield* h.walk(out?[from]:[{x:from.x,z:from.z+.95},from],from.h,'Walk round the kit');yield* h.tween('Take hold',.7+.36*low(out),u=>{this.set(o,this.tipped(start,T.MathUtils.smoothstep(u,.7,1)));h.hands(grip,low(out)*Math.min(1,u*1.25),false,undefined,u);});
  yield* this.moveHeld(o,this.footCarry(),1.85,grip,out?'Lift the foot pad off the trolley':'Lift the foot pad',{from:[low(out),0]});this.pick(id);
  yield* h.walk([to],to.h,out?'Carry the foot pad across the yard':'Carry the foot pad to the trolley tray',{grip,speed:1.3,carry:this.along(o,()=>this.footCarry())});
  yield* this.moveHeld(o,this.tipped(dst,1),1.85,grip,out?'Set the foot pad on its mark':'Set the foot pad on the trolley tray',{from:[0,low(!out)]});
  void this.audio.playYard('kit.rubber_ramp_1',{volume:.35});yield* h.release(grip,low(!out),'Release the kit',u=>this.set(o,this.tipped(dst,1-T.MathUtils.smoothstep(u,.15,.35))));
  if(!out&&!this.footStorageValid(id))throw Error('Foot pad is not visibly seated in its trolley slot');
  if(step==='foot-a-back')yield* h.walk([CREW_HOME],undefined,'Step clear of the returned kit');
  this.commit(id,dst,step);
 }
 private raised(){const k=this.frameHome();k.p.y+=.14;return k;}
 /** As it lay on the shelf, moved along with them. */
 private level(){const k=this.raised(),r=this.actor.root.position;k.p.add(V(r.x-AT_SHELF.x,0,r.z-AT_SHELF.z));return k;}
 private *bayOut(step:Step):Script{const h=this.hand,m=this.model,g=this.bayGrip();
  yield* h.walk([{x:AT_SHELF.x,z:1.35},AT_SHELF],Math.PI,'Walk round the kit');yield* h.touch(g,0,'Take hold');yield* this.moveHeld(m,this.raised(),.9,g,'Lift the folded bay off the trolley',{shelf:true});this.pick(ID.bay);
  yield* h.walk([OFF_SHELF],Math.PI,'Back clear with the folded bay',{grip:g,back:true,speed:.7,carry:this.along(m,()=>this.level(),true)});
  yield* this.moveHeld(m,this.bayCarry(),.9,g,'Bring the clear folded bay into carry position',{pivot:V(.12,MID,0)});
  yield* h.walk([{x:DISPLAY.x,z:1.18},AT_BAY],Math.PI,'Carry the folded bay to the display side',{grip:g,speed:1.25,carry:this.along(m,()=>this.bayCarry())});
  yield* this.turnover(true);
  yield* this.stand(true);yield* h.tween('Open the bay out',2.2,u=>{this.native(u);h.hands(this.openGrip);this.checkClear(m);});yield* this.moveHeld(m,this.frameDisplay(0),.8,this.openGrip,'Lower the bay onto its feet');void this.audio.playYard('kit.barrier_1',{volume:.3});yield* h.release(this.openGrip,0,'Release the kit');this.commit(ID.bay,this.frameDisplay(0),step);}
 private bayReady(){return this.bayHeld(1.02,.42,1);}
 /** Up a little, and the right hand goes from the post it hangs by to the other one; or back again. */
 private *turnover(out:boolean):Script{const a=this.bayCarry(),b=this.bayReady(),m=this.model;yield* this.hand.tween(out?'Take the other post':'Hold the folded bay for its return',.9,u=>{const k=out?u:1-u;this.set(m,blend(a,b,k));this.checkClear(m);this.hand.hands(this.bayGrip(T.MathUtils.smoothstep(k,.3,1)));this.carryFrames++;});}
 /** Hanging by one post, and a quarter turn to standing over the pads; or back again. */
 private *stand(up:boolean):Script{const h=this.hand,m=this.model,was=this.get(m),to=up?this.frameDisplay(.18):this.bayReady(),mid=(k:Pose)=>C.clone().applyQuaternion(k.q).add(k.p),a=mid(was),b=mid(to);yield* h.tween(up?'Stand the folded bay up over the foot pads':'Turn the folded bay',1.4,u=>{this.set(m,this.frameAround(a.clone().lerp(b,u),was.q.clone().slerp(to.q,u)));this.checkClear(m);h.hands(this.bayGrip(1,up?u:1-u));this.carryFrames++;});}
 private *bayBack(step:Step):Script{const h=this.hand,m=this.model,g=this.bayGrip();
  yield* h.walk([AT_BAY],Math.PI,'Walk up to the bay');yield* h.touch(this.openGrip,0,'Take hold');yield* this.moveHeld(m,this.frameDisplay(.18),.8,this.openGrip,'Lift the bay off its feet');yield* h.tween('Fold the bay up',2.2,u=>{this.native(1-u);h.hands(this.openGrip);this.checkClear(m);});this.pick(ID.bay);
  yield* this.stand(false);yield* this.turnover(false);
  yield* h.walk([OFF_SHELF],Math.PI,'Carry the bay to the trolley',{grip:g,speed:1.25,carry:this.along(m,()=>this.bayCarry())});yield* this.moveHeld(m,this.level(),1,g,'Lift clear of the carrier frame',{pivot:V(.12,MID,0)});
  yield* h.walk([AT_SHELF],Math.PI,'Walk up to the empty shelf',{grip:g,speed:.7,carry:this.along(m,()=>this.level(),true)});const home=this.frameHome();yield* this.moveHeld(m,home,.9,g,'Lower the bay onto its shelf',{shelf:true});void this.audio.playYard('kit.barrier_2',{volume:.3});yield* h.release(g,0,'Release the kit');this.commit(ID.bay,home,step);}
 private *run(step:Step):Script{switch(step){case 'foot-a-out':yield* this.footMove(ID.a,true,step);break;case 'foot-b-out':yield* this.footMove(ID.b,true,step);break;case 'bay-out':yield* this.bayOut(step);break;case 'inspect':yield* this.hand.walk([DISPLAY_APPROACH],Math.PI,'Step back from the bay',{back:true,speed:.7});yield* this.hand.tween('Checking the bay and both feet',1.2,()=>this.hand.hands());this.commit(undefined,undefined,step);break;case 'bay-back':yield* this.bayBack(step);break;case 'foot-b-back':yield* this.footMove(ID.b,false,step);break;case 'foot-a-back':yield* this.footMove(ID.a,false,step);break;}}
 private reset(){this.completionRun.reset();this.state=initialFoldState();this.task=null;this.failed=false;delete this.root.dataset.error;this.note='';this.carrying=null;this.hand.reset();this.minBodyClear=100;this.worldBodyFalsePositives=0;this.carryFrames=this.carryClearSamples=this.nativePoseSamples=this.stockMoved=this.frameTravel=0;this.native(0);this.set(this.model,this.frameHome());this.lastBayPos.copy(this.model.position);this.frameTravel=0;for(const id of [ID.a,ID.b] as const)this.set(this.feet[id],this.footPose(FOOT_HOME[id]));this.placeActor(CREW_HOME,Math.PI);this.overview=true;this.q('[data-yf=view]').textContent='Crew view';this.q('[data-yf=view]').setAttribute('aria-pressed','false');this.publish();}
 private start(){if(this.state.step==='complete'){this.reset();return;}const step=this.state.step,n=beginFold(this.state,step);if(!n)throw Error('Game work is out of order');this.state=n;this.overview=false;this.q('[data-yf=view]').textContent='Site view';this.q('[data-yf=view]').setAttribute('aria-pressed','true');this.task=this.run(step);this.task.next();this.publish();}
 private quality:JobQuality;
 private resize(){const h=this.q('.yf-scene'),w=Math.max(1,h.clientWidth),z=Math.max(1,h.clientHeight);this.renderer.setSize(w,z,false);this.camera.aspect=w/z;this.camera.updateProjectionMatrix();}
 private cameraFrame(dt:number){const a=this.actor.root,portrait=this.camera.aspect<.82,off=portrait?V(6.2,9.8,8.7):V(6.5,7.5,7.8);this.camera.fov=portrait?53:48;let site=null;if(this.overview){const look=siteFocus(VIEW,off,this.camera.fov,this.camera.aspect);site={eye:look.clone().add(off),look};}
  const step=this.state.step,bay=this.model.position,pad=step.startsWith('foot-b')?this.feet[ID.b].position:this.feet[ID.a].position,near:ViewBox=step.startsWith('foot')?[pad.x,pad.z,.1,.28,pad.y+.1]:this.state.stock[ID.bay]==='display'||this.state.open?[DISPLAY.x,DISPLAY.z,.5,.28,1.12]:[bay.x,bay.z,.1,.1,1.1],work=Math.hypot(near[0]-a.position.x,near[1]-a.position.z)<1.3?[near]:[];this.crewView.frame(this.camera,dt,{people:[{x:a.position.x,z:a.position.z,yaw:a.rotation.y}],work,blocks:this.blocks()},site);}
 /** What stands between the camera and them. Trolley and bay are open frames: better round them, but they are seen through them. */
 private blocks(){return [...this.solids().map(s=>({...s,thin:s.id===ID.trolley||s.id===ID.bay,height:s.id===ID.trolley?1.26:s.id===ID.bay?1.12:s.id===FOOT_TRAY.id?.42:.1})),...BEHIND];}
 private publish(){const d=this.root.dataset,s=this.state,step=s.step;setText(this.q('[data-yf=bay]'),s.stock[ID.bay]==='trolley'?'On trolley':s.stock[ID.bay]==='display'?'Open display':'In crew hands');setText(this.q('[data-yf=feet]'),step==='complete'?'2 / 2 stored':([ID.a,ID.b] as const).filter(id=>s.stock[id]==='display').length+' / 2 placed');setText(this.q('[data-yf=check]'),step==='complete'?'All returned':s.inspected?'Checked':'Pending');setText(this.q('[data-yf=stage]'),step==='complete'?'SHIFT COMPLETE':`STEP ${STEPS.indexOf(step)+1} / 7`);setText(this.q('[data-yf=note]'),(this.task&&this.hand.note)||this.note||actions[step][1]);const button=this.q<HTMLButtonElement>('[data-yf=action]');button.disabled=!!this.task||this.failed;setText(button,this.task?'Crew working…':actions[step][0]);Object.assign(d,{phase:step,busy:String(!!this.task),stockIds:this.allIds.join(','),stockLedger:JSON.stringify(s.stock),active:s.active??'',open:String(s.open),inspected:String(s.inspected),returned:String(returned(s)),stockMoved:String(this.stockMoved),modelPose:this.phase.toFixed(5),nativePoseSamples:String(this.nativePoseSamples),routeSamples:String(this.hand.routeSamples),carryFrames:String(this.carryFrames),carryClearSamples:String(this.carryClearSamples),handSamples:String(this.hand.handSamples),maxHandError:this.hand.maxHandError.toFixed(6),maxReach:this.hand.maxReach.toFixed(4),maxReachStage:this.hand.reachNote,crew3d:this.cast?.skin(WHO)?WHO:'',minBodyClear:this.minBodyClear.toFixed(4),frameTravel:this.frameTravel.toFixed(3),frameX:this.model.position.x.toFixed(4),frameY:this.model.position.y.toFixed(4),frameZ:this.model.position.z.toFixed(4),assetCount:'3',storedFeet:String(([ID.a,ID.b] as const).filter(id=>s.stock[id]==='foot-home'&&this.footStorageValid(id)).length),crewCount:'1',camera:this.overview?'site':'crew'});this.hand.nav.publish(this.root);publishYardWalk(this.root,this.hand.nav);}
 update(dt:number,raw=dt){if(this.dead)return;let gone=0;try{gone=inSteps(raw,d=>{this.time+=d;if(this.task&&this.task.next(d).done){this.task=null;this.publish();}return !this.dead;});if(this.dead)return;}catch(error){console.error(error);this.failed=true;this.task=null;this.note=error instanceof Error?error.message:String(error);this.root.dataset.error=this.note;this.publish();}this.cameraFrame(raw);this.cast?.update(raw,this.camera,this.renderer.domElement.height,gone);this.hand.fists();this.quality.frame();this.renderer.render(this.scene,this.camera);if(this.time-this.updateTime>.10){this.updateTime=this.time;this.publish();}}
 destroy(){if(this.dead)return;this.dead=true;this.quality.end();this.abort.abort();this.observer.disconnect();this.clip.stop();this.mixer.stopAllAction();this.cast?.dispose();this.crew.dispose();this.audio.setAmbience(null,{fade:.2});disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
