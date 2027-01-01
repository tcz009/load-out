import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {CrewKitDef} from '../game/progression';
import {vehicleDef} from '../game/vehicles';
import {JobSound} from '../game/job-sound';
import {place} from '../plant/seated-driver';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkin,type CrewSkinId,type CrewTemplate,type Sat} from '../render/crew-skin';
import {disposeSceneResources,rememberBorrowedResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import {EQUIPMENT_MATERIAL} from '../render/materials';
import {grassTexture} from '../render/event-scenery';
import {GuardDog,loadGuardDog} from '../render/guard-dog';
import {ModelBuilder} from '../render/model-builder';
import {SiteJim} from '../render/site-jim';
import {GROUND_Y,VehicleRig} from '../render/vehicle-model';
import {yardSkyTarget} from '../site-service/event-yard-wear';
import {BEATS,CASES,CAUGHT,DOG_AT,DROPS,HIT,JIM_AT,LAND,MUG,NEEDED,POURED,SEAT,SIP,SIPS,SITTERS,SPILL,STREAM,framing,span,teaInTheAir,terrysMug,type Beat,type Look,type Shot,type Sitter} from './story-tea-plan';
import {sunsetSky,sunsetTrees} from './story-tea-sunset';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
/** Hip joints over the case, and how far apart the boots are. */
const BUILD:Partial<Record<CrewSkinId,{sit?:number;apart?:number;/** nearer the edge, for shorter legs */on?:number}>>={rosa:{sit:.168,on:.165},colin:{sit:.175,apart:.17,on:.07},rigger:{sit:.105},dj:{sit:.12},sound:{sit:.165,on:.09},lee:{sit:.155,on:.06}};
const BENT=.9;
/** The string of bulbs: its poles stand wide, clear of everybody's head. */
const WIRE={x:5.4,z:-2.3};
type Hand={at:T.Vector3;up:T.Vector3;fingers:T.Vector3;elbow:T.Vector3|null;hold:'mug'|'flat'};
type Person={plan:Sitter;lap:{L:T.Vector3;R:T.Vector3}|null;thick:number;skin:CrewSkin;root:T.Object3D;sat:Sat;mug:T.Group|null;neck:number;nod:number;turn:number;delay:number};

const TEA=0x8a5228;
/** An enamel mug with its middle at the origin and the handle to one side. The tea is its own piece, so that it can be spilt. */
export function buildCrewMug(colour:number):{root:T.Group;tea:T.Mesh}{
 const b=new ModelBuilder(),{r,h}=MUG,hex='#'+colour.toString(16).padStart(6,'0');
 b.addGeometry(new T.LatheGeometry([[0,0],[r*.94,0],[r,.006],[r,h],[r-.004,h],[r-.004,.01],[0,.01]].map(([x,y])=>new T.Vector2(x,y-h/2)),24),hex);
 b.addGeometry(new T.TorusGeometry(r-.001,.0035,8,24),'#1c2c63',[0,h/2,0],[Math.PI/2,0,0]);
 b.addGeometry(new T.TorusGeometry(.027,.0055,8,16,Math.PI),hex,[r-.002,0,0],[0,0,-Math.PI/2]);
 const root=b.build('crew-mug'),tea=new T.Mesh(new T.CircleGeometry(r-.005,20),new T.MeshStandardMaterial({color:TEA,roughness:.25}));
 tea.rotation.x=-Math.PI/2;tea.position.y=h/2-.008;root.add(tea);return {root,tea};
}
/** Black with silver edges, as they are on site. */
function flightCase(b:ModelBuilder,x0:number,x1:number,top:number,z0:number,z1:number){
 const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,S='#b4bcc3';
 b.box([w-.02,top-.02,d-.02],[x,top/2+.005,z],'#20262e',.012);
 for(const y of [.02,top*.62,top-.011])b.box([w,.022,d],[x,y,z],S,.006);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box([.03,top-.01,.03],[x+sx*(w/2-.013),top/2,z+sz*(d/2-.013)],'#c6cdd3',.006);
 for(const sx of [-.27,.27])b.box([.07,.08,.012],[x+sx*w,top*.6,z1+.004],'#dde2e6',.006);
 b.box([.15,.07,.01],[x,top*.36,z1],'#8f989f',.006);
}
/** Tea on grass: one wet patch with an uneven edge and a few drops thrown ahead of it. It starts at nought, where the mouth of the mug is, and runs out along -y. */
function splash(){
 const edge=(x:number,y:number,r:number,n:number)=>{const s=new T.Shape();for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,k=r*(1+.16*Math.sin(3*a+1)+.1*Math.sin(5*a+2.2)+.06*Math.sin(8*a));if(i)s.lineTo(x+k*Math.cos(a),y+k*Math.sin(a));else s.moveTo(x+k*Math.cos(a),y+k*Math.sin(a));}return s;};
 return new T.ShapeGeometry([edge(0,-.16,.19,44),edge(-.17,-.2,.1,24),edge(.13,-.4,.045,14),edge(-.12,-.45,.035,14),edge(.02,-.5,.05,14),edge(-.33,-.3,.035,14)]);
}
/** A soft round glow, for the bulbs. */
function glow(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!,r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,236,180,1)');r.addColorStop(.18,'rgba(255,206,120,.55)');r.addColorStop(.5,'rgba(255,170,80,.14)');r.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
const joint=(skin:CrewSkin,n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V());
/** From the bone out to the front of the trousers, half way down the leg, as the person was modelled: standing, facing +z of their own root. */
function thighs(skin:CrewSkin){
 skin.root.updateMatrixWorld(true);const a=skin.root.worldToLocal(joint(skin,'thighL')),b=skin.root.worldToLocal(joint(skin,'shinL')),p=V();let out=.07;
 skin.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Kit|_Far/.test(o.name+o.parent?.name))return;const g=o.geometry,si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),bones=o.skeleton.bones;
  for(let i=0;i<si.count;i+=3){let w=0;for(let k=0;k<4;k++)if(/^thigh.*L$/.test(bones[si.getComponent(i,k)].name))w+=sw.getComponent(i,k);if(w<.6)continue;skin.root.worldToLocal(o.localToWorld(o.getVertexPosition(i,p)));const t=(a.y-p.y)/(a.y-b.y);if(t>.4&&t<.75)out=Math.max(out,p.z-(a.z+(b.z-a.z)*t));}});
 return Math.min(.13,out);
}
/** Where a hand lies on each leg once they have sat down: a little over half way to the knee. */
function onLegs(p:Person){
 p.root.updateMatrixWorld(true);const drop=joint(p.skin,'thighL').y-joint(p.skin,'shinL').y,long=joint(p.skin,'thighL').distanceTo(joint(p.skin,'shinL'));if(drop>long*.75)return null;// still standing
 const at=(k:'L'|'R')=>{const a=p.root.worldToLocal(joint(p.skin,'thigh'+k)),b=p.root.worldToLocal(joint(p.skin,'shin'+k)),way=b.clone().sub(a).normalize(),up=V(0,1,0).addScaledVector(way,-way.y).normalize();return a.lerp(b,.62).addScaledVector(up,p.thick+.03);};
 return {L:at('L'),R:at('R')};
}
/** Seconds before somebody turns to what has happened: Terry at once, it is his. */
const QUICK:Partial<Record<CrewSkinId,number>>={terry:.06,medic:.1,lee:.14,jake:.12};
/** The eleven of them on their cases: where they sit, what they look at and what their hands do. */
export class TeaCrew{
 readonly people=new Map<CrewSkinId,Person>();private at=0;private clock=0;
 constructor(scene:T.Object3D,cast:CrewCast,models:ReadonlyMap<CrewSkinId,CrewTemplate|null>){
  SITTERS.forEach((plan,i)=>{const model=models.get(plan.who);if(!model)return;
   const actor=place(),seat=SEAT[plan.row],floor=plan.row==='front'?0:SEAT.front,hipZ=(plan.row==='front'?-.05:-.84)+(BUILD[plan.who]?.on??0),look=BUILD[plan.who],apart=look?.apart??.13;actor.root.position.set(plan.x,0,hipZ);actor.root.rotation.y=plan.yaw;scene.add(actor.root);
   cast.add(plan.who,actor,model,11+i*17);const skin=cast.skin(plan.who)!,joint=(n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V());skin.root.updateMatrixWorld(true);
   const leg=joint('thighL').distanceTo(joint('shinL'))+joint('shinL').distanceTo(joint('footL')),hips=V(0,seat+(look?.sit??.105),0),sole=model.gait.L.stand.at.y,rise=hips.y-floor-sole,ahead=Math.min(.42,Math.sqrt(Math.max(.02,(leg*BENT)**2-rise*rise)));
   const foot=(k:1|-1)=>({at:V(k*apart,floor,ahead),up:0,out:.16});
   const sat:Sat={hips,on:.04,round:0,over:0,neck:0,nod:0,tilt:0,slouch:.12,feet:{L:foot(1),R:foot(-1)}};skin.sat=sat;
   let mug:T.Group|null=null;if(plan.mug!==null){mug=buildCrewMug(plan.mug).root;actor.root.add(mug);}
   this.people.set(plan.who,{plan,lap:null,thick:thighs(skin),skin,root:actor.root,sat,mug,neck:0,nod:0,turn:0,delay:QUICK[plan.who]??.12+(i*.37)%.3});
  });
 }
 /** Where somebody's face is. */
 face(who:CrewSkinId|'jim',out:T.Vector3){if(who==='jim')return out.set(JIM_AT.x,1.45,JIM_AT.z);const p=this.people.get(who);return p?out.set(p.plan.x,SEAT[p.plan.row]+.95,p.root.position.z+.05):out.set(0,1.3,6);}
 private watching(p:Person,look:Look,out:T.Vector3){
  const me=p.plan.who;let after=this.at-p.delay-(look==='mug'?HIT:0);if(look==='mug'&&after<0){look='sam';after=9;}
  if(me==='terry'&&look==='terry')return this.at<.62?out.set(SPILL.x,.05,SPILL.z):this.face('jake',out);// the mug, then him
  if(me==='jake'&&look==='jake')return this.at>1.95&&this.at<2.75||this.at>3.25?out.set(SPILL.x,.05,SPILL.z):this.face('terry',out);
  if(me==='jake'&&this.ending)return out.set(-.9,1.25,4);
  if(look==='chat'||after<0||look===me){
   // Somebody next to them, now and then the camera's way, each at their own time.
   const turn=Math.floor((this.clock+p.delay*9)/2.6)%3,i=SITTERS.indexOf(p.plan);if(look===me||turn===2)return out.set(p.plan.x*.5,1.35,5);return this.face(SITTERS[(i+(turn?1:SITTERS.length-1))%SITTERS.length].who,out);
  }
  if(look==='mug')return after>1.15&&me!=='jake'?this.face('jake',out):after<LAND?out.set(MUG.x+.1,.25,.3):out.set(SPILL.x,.05,SPILL.z);
  return this.face(look,out);
 }
 private ending=false;
 private readonly to=V();private readonly from=V();
 pose(dt:number,beat:Beat,at:number,length:number,clock:number,/** seconds since Jake began to move, below nought until then */knock:number){
  this.at=at;this.clock=clock;this.ending=beat.id==='end';
  for(const p of this.people.values()){
   const {plan,skin,sat,root}=p,me=plan.who,seat=SEAT[plan.row];this.watching(p,beat.look,this.to);
   this.from.set(plan.x,seat+.95,root.position.z);this.to.sub(this.from);
   const round=Math.atan2(this.to.x,this.to.z)-plan.yaw,far=Math.hypot(this.to.x,this.to.z),want=clamp(Math.atan2(Math.sin(round),Math.cos(round)),-1.15,1.15),down=clamp(-Math.atan2(this.to.y,far),-.3,.62);
   // The head goes first and the shoulders come a little way after it.
   const quick=1-Math.exp(-dt*4.2),most=1.7*dt;p.neck+=clamp((want*.78-p.neck)*quick,-most,most);p.nod+=clamp((down-p.nod)*quick,-most,most);p.turn+=(want*.2-p.turn)*(1-Math.exp(-dt*2));
   // A mouthful at their own time. Jake's is the one at the end, and he never gets to the bottom of it.
   const since=me==='jake'?(this.ending?Math.min(this.at,CAUGHT.stop)-CAUGHT.from:-1):beat.id==='open'?this.at-(SIPS[me]??99):beat.id==='sam'?this.at+BEATS[0].alone-(SIPS[me]??99):-1;
   const drink=since<0||since>SIP?0:span(since,0,1)*(1-span(since,SIP-1,SIP)),tip=since<0?0:span(since,.9,1.3)*(1-span(since,1.6,2)),caught=me==='jake'&&this.ending?span(this.at,CAUGHT.stop-.05,CAUGHT.stop+.12):0;
   sat.neck=p.neck*(1-drink*.6);sat.nod=p.nod*(1-drink)-.06*drink;sat.round=p.turn;sat.on=.04+.03*Math.sin(this.clock*.9+plan.x*3)*.4;sat.eyes=caught>0?.3*caught:undefined;const ow=me==='medic'&&beat.id==='knock'?span(this.at,HIT+.12,HIT+.4)*(1-span(this.at,HIT+1.1,HIT+1.7)):0;sat.tilt=.13*ow;sat.nod-=.1*ow;
   p.lap??=onLegs(p);const lap=(k:1|-1):Hand=>({at:p.lap?.[k>0?'L':'R'].clone()??V(k*.15,seat+.2,.22),up:V(-k*.8,-.1,-.3),fingers:V(-k*.2,-.3,1),elbow:null,hold:'flat'});
   const right=lap(-1),left=lap(1);
   if(p.mug){
    // Low, over the lap, so that the rim and the tea show. The sound man's is over the other leg, clear of Jake's ear.
    const head=root.worldToLocal(skin.root.getObjectByName('head')!.getWorldPosition(V())),cheers=me==='sam'&&beat.id==='sam'?span(this.at,1.45,2.05):0;
    right.at.set(me==='sound'?.01:-.15,seat+(me==='lee'?.29:.25),.33).lerp(V(-.17,seat+.54,.36),cheers).lerp(me==='jake'?V(head.x-.035,head.y-.045,head.z+.2):V(head.x-.01,head.y+.035,head.z+.215),drink);right.up.set(0,1,-.62*tip);right.fingers.set(.3,.45*cheers,1).lerp(V(.5,.62,.2).lerp(V(.72,0,.7),tip),drink);right.elbow=V(-.7*cheers,-1,0).lerp(V(-1,.2,.2),drink);right.hold='mug';}
   if(me==='jake'){
    // He throws an arm out with Sam's good news: the back of the hand straight into Terry's tea. Then he has nothing to do with it.
    const J=JAKE,out=knock<0?0:span(knock,0,J.up)*(1-span(knock,HIT+J.stay,HIT+J.stay+.5)),go=knock<0?0:clamp((knock-J.from)/(HIT-J.from),0,1)**1.7+J.on*(1-Math.exp(-Math.max(0,knock-HIT)*7)),here=this.at;
    const n=V(Math.sin(J.way),0,Math.cos(J.way)),hand=V(MUG.x,J.y,MUG.z).addScaledVector(n,-J.gap-J.swing*(1-go));root.worldToLocal(hand);
    left.at.lerp(hand,out);left.up.lerp(V(J.thumb[0],J.thumb[1],J.thumb[2]),out);left.fingers.lerp(V(J.fingers[0],J.fingers[1],J.fingers[2]),out);left.elbow=V(0,-1,0).lerp(V(.5,-.3,-1),out);
    if(beat.id==='jake'){// Two quick waves of it, then an open hand at the mug: like that already.
     const up=span(here,.02,.4)*(1-span(here,1.5,1.95)),w=Math.sin((here-.4)*Math.PI*2/.55)*span(here,.35,.5)*(1-span(here,1.4,1.55)),show=span(here,2.75,3.2)*(1-span(here,length+.1,length+.6));
     left.at.lerp(V(.33+.055*w,seat+.64,.32),up);left.up.lerp(V(-1,.1+.25*w,0),up);left.fingers.lerp(V(.1+.3*w,1,.12),up);
     left.at.lerp(V(.36,seat+.3,.4),show);left.up.lerp(V(-.75,.6,.2),show);left.fingers.lerp(V(.55,-.35,.75),show);}
    if(beat.id==='terry'){const show=1-span(here,.1,.6);left.at.lerp(V(.36,seat+.3,.4),show);left.up.lerp(V(-.75,.6,.2),show);left.fingers.lerp(V(.55,-.35,.75),show);}
   }
   if(me==='terry'&&beat.id==='terry'){const sorry=span(this.at,.05,.5)*(1-span(this.at,length-.1,length+.4));right.at.lerp(V(-.28,seat+.4,.34),sorry);right.up.lerp(V(-.7,.7,0),sorry);right.fingers.lerp(V(-.3,.15,1),sorry);}
   for(const [k,h] of [['L',left],['R',right]] as const){const g=skin.grips[k];g.weight=1;g.curl=1;g.hold=h.hold;g.at.copy(h.at);g.along.copy(h.up).normalize();g.elbow=h.elbow;(g.fingers??=V()).copy(h.fingers).normalize();}
   if(p.mug){const g=skin.grips.R;p.mug.position.copy(g.at).addScaledVector(g.along,.02);p.mug.quaternion.setFromUnitVectors(V(0,1,0),g.along);p.mug.rotateY(2.4);}
  }
 }
}
/** The swing of Jake's left hand: how it is held, how far off the mug's middle it stops, which way it comes from, and its times. Measured against the mug in story-tea.test.ts. */
export const JAKE={way:1.4,y:.52,gap:.1135,swing:.2,on:.12,up:.3,from:.24,stay:.3,thumb:[-.15,.85,.5],fingers:[.15,-.55,.8]};
/** Stands the camera where the shot wants it. */
export function aim(camera:T.PerspectiveCamera,shot:Shot,t:number,still=false){
 const f=framing(shot,camera.aspect,t,still),h=Math.tan(T.MathUtils.degToRad(camera.fov/2)),at=V(...f.at);
 camera.position.copy(at).addScaledVector(V(...f.way).normalize(),Math.max(f.h/2/h,f.w/2/(h*camera.aspect)));camera.position.y=Math.max(.35,camera.position.y);camera.lookAt(at);camera.updateMatrixWorld();
}
type Options={audio:AudioEngine;kit:CrewKitDef;renderer:T.WebGLRenderer;reduced:boolean};
export class StoryTea{
 readonly scene=new T.Scene();readonly camera=new T.PerspectiveCamera(30,1,.1,220);
 private crew!:TeaCrew;private readonly cast:CrewCast;private readonly sound:JobSound;private readonly borrowed=new Set<Owned>();private jim!:SiteJim;private van:VehicleRig|null=null;
 private readonly spare=buildCrewMug(0xf4f2ea);private readonly spill:T.Mesh;private readonly drops:T.InstancedMesh;private readonly air:ReturnType<typeof teaInTheAir>=[];private dog:GuardDog|null=null;private readonly seen=V();private readonly shadows:boolean;private readonly sky:{texture:T.Texture;dispose():void};
 private index=0;private at=0;private clock=0;private length=0;private asked=false;private clanged=0;private shotAt=0;private dead=false;private left=false;
 finished=false;/** 0 clear to 1 black. */fade=1;
 private constructor(private readonly o:Options){
  this.cast=new CrewCast(o.audio);this.sound=new JobSound(o.audio);this.shadows=o.renderer.shadowMap.enabled;o.renderer.shadowMap.enabled=true;o.renderer.shadowMap.type=T.PCFShadowMap;
  const s=this.scene;s.fog=new T.Fog(0xf0a572,24,92);this.sky=yardSkyTarget(o.renderer);s.environment=this.sky.texture;s.environmentIntensity=.36;s.add(sunsetSky());
  // Low and warm from their right, and soft light from the sky in front so that every face can still be read. The third lamp is the edge the sun puts on hair and shoulders.
  const sun=new T.DirectionalLight(0xffc27a,3.1);sun.position.set(-10,5.2,9.5);sun.target.position.set(.6,.6,0);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-6,right:6,top:4,bottom:-5,near:2,far:32});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.02;
  const edge=new T.DirectionalLight(0xff8a45,1.5);edge.position.set(-7,3,-9);s.add(sun,sun.target,new T.HemisphereLight(0xffdcc4,0x6d6a4c,1.3),edge);
  const grass=new T.Mesh(new T.PlaneGeometry(150,120),new T.MeshStandardMaterial({map:grassTexture(41,34,27),roughness:1}));grass.rotation.x=-Math.PI/2;grass.receiveShadow=true;s.add(grass,sunsetTrees());
  const b=new ModelBuilder();for(const [a,c] of [[CASES.left,-.9],[-.88,.9],[.92,CASES.right]]){flightCase(b,a,c,SEAT.front,CASES.join,CASES.front);flightCase(b,a,c,SEAT.back,CASES.back,CASES.join-.02);}
  // The urn, on a case of its own.
  flightCase(b,-3.75,-3.05,.62,-.75,-.15);b.cylinder(.15,.4,[-3.4,.82,-.45],'#d2d8db',[0,0,0],24);b.cylinder(.158,.03,[-3.4,1.03,-.45],'#9aa4a9',[0,0,0],24);b.cylinder(.03,.05,[-3.4,1.07,-.45],'#20262b');b.box([.05,.03,.09],[-3.4,.72,-.28],'#20262b',.008);
  for(const [x,c] of [[-3.62,'#c8452f'],[-3.18,'#2f6a55']] as const)b.cylinder(.041,.09,[x,.665,-.26],c,[0,0,0],20);
  // A string of bulbs over them.
  for(const x of [-WIRE.x,WIRE.x])b.cylinder(.03,3.3,[x,1.65,WIRE.z],'#59636d');s.add(b.build('tea-cases'));
  const wire:T.Vector3[]=[],bulbs=new T.InstancedMesh(new T.SphereGeometry(.05,12,8),new T.MeshBasicMaterial({color:0xffe9b0,fog:false}),17),m=new T.Matrix4();for(let i=0;i<17;i++){const k=i/16,p=V(WIRE.x*(2*k-1),3.28-.7*Math.sin(Math.PI*k),WIRE.z);wire.push(p);bulbs.setMatrixAt(i,m.makeTranslation(p.x,p.y-.07,p.z));}
  const halo=new T.Points(new T.BufferGeometry().setFromPoints(wire.map(p=>V(p.x,p.y-.07,p.z+.06))),new T.PointsMaterial({map:glow(),size:.62,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));s.add(halo,bulbs,new T.Line(new T.BufferGeometry().setFromPoints(wire),new T.LineBasicMaterial({color:0x2a2d33})));
  this.spill=new T.Mesh(splash(),new T.MeshStandardMaterial({color:0x4a2206,roughness:.85,transparent:true,opacity:.74,depthWrite:false}));this.spill.rotation.set(-Math.PI/2,0,MUG.way);this.spill.position.set(SPILL.x,.0035,SPILL.z);this.spill.visible=false;this.drops=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshStandardMaterial({color:TEA,roughness:.45}),STREAM+DROPS);this.drops.frustumCulled=false;this.drops.visible=false;s.add(this.spill,this.spare.root,this.drops);
 }
 /** Null when somebody it cannot do without is missing. */
 static async create(o:Options,alive:()=>boolean):Promise<StoryTea|null>{
  const [dog,...models]=await Promise.all([loadGuardDog(),...SITTERS.map(s=>loadCrewSkin(s.who))]);if(!alive()||NEEDED.some(who=>!models[SITTERS.findIndex(s=>s.who===who)]))return null;
  const tea=new StoryTea(o);
  tea.crew=new TeaCrew(tea.scene,tea.cast,new Map(SITTERS.map((s,i)=>[s.who,models[i]])));
  tea.jim=new SiteJim(tea.scene,{...JIM_AT,y:0,kit:o.kit,reducedMotion:false,voice:()=>o.audio.getVoicePlaybackState()});let held=false;
  tea.jim.errand=rig=>{if(!held){held=true;rig.setTea('in hand');}rig.faceTo(tea.index===BEATS.length-1?-1.05:JIM_AT.yaw-(tea.index>1&&tea.index<5?.14:0));return true;};
  if(dog)try{const d=new GuardDog(dog,3);d.place(DOG_AT.x,DOG_AT.z,DOG_AT.yaw);d.settle(true);tea.scene.add(d.root);tea.dog=d;}catch(e){console.warn('No dog at the tea',e);}
  const def=vehicleDef('luton');if(def){const rig=new VehicleRig(def,{primary:'#263b6c',stripe:'#f9d36b'},true);tea.van=rig;rig.root.scale.setScalar(.5);rig.root.position.set(-8.5,-GROUND_Y*.5,-9);rig.root.rotation.y=1.9;rig.setDoorOpenness(0,true);tea.scene.add(rig.root);await rig.loadFleetModel().catch(()=>{});}
  if(!alive()){tea.dispose();return null;}
  for(let i=0;i<40;i++)tea.pose(.05);tea.clock=0;await o.renderer.compileAsync(tea.scene,tea.camera).catch(()=>{});if(!alive()){tea.dispose();return null;}
  return tea;
 }
 private get knock(){return this.beat.id==='knock'?this.at:this.index>2?99:-1;}
 get beat():Beat{return BEATS[this.index];}
 get state(){return {beat:this.beat.id,at:this.at,people:this.crew.people.size,dog:!!this.dog,finished:this.finished};}
 resize(w:number,h:number){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 private start(i:number){this.index=i;this.at=0;this.asked=false;const b=BEATS[i];this.length=b.alone;if(b.shot!==BEATS[i-1]?.shot)this.shotAt=0;}
 private speak(b:Beat){
  this.asked=true;const a=this.o.audio,{mode,voiceEnabled}=a.getVoiceState(),said=mode==='off'?null:b.by==='jim'?a.requestVoice([b.line!],{force:true}):voiceEnabled?a.playCrewLine(b.line!):/* written only */a.requestVoice([b.line!],{ending:true});
  if(said)this.length=b.lead+said.seconds+b.tail;
 }
 /** Moves it all on. The job draws `scene` with `camera` after it. */
 update(dt:number){
  if(this.finished||this.dead)return;if(!this.length)this.start(0);this.at+=dt;this.clock+=dt;this.shotAt+=dt;const b=this.beat;
  if(b.line&&!this.asked&&this.at>=b.lead)this.speak(b);
  const talking=!!b.line&&this.asked&&this.at<this.length+2.5&&(this.o.audio.getVoicePlaybackState().playing||!!this.o.audio.getCrewPlaybackState());
  if(this.at>=this.length&&!talking){if(this.index===BEATS.length-1)this.finished=true;else this.start(this.index+1);}
  const last=this.index===BEATS.length-1;this.fade=this.index===0?1-span(this.at,0,.45):last?span(this.at,this.length-.8,this.length-.05):0;
  this.pose(dt);this.frame();
 }
 private pose(dt:number){
  const beat=this.beat,knock=this.knock;if(knock>HIT+.1){this.cast.feel('terry','spilt');this.cast.feel('medic',knock>HIT+.15&&knock<HIT+1.3?'wince':null);}this.crew.pose(dt,beat,this.at,this.length,this.clock,knock);
  this.cast.update(dt,this.camera,this.o.renderer.domElement.height);this.jim?.update(dt,this.clock,this.camera);this.watchdog(dt,beat,knock);this.van?.update(dt);
  const m=terrysMug(knock),mug=this.spare.root;mug.position.set(m.x,m.y,m.z);mug.rotation.set(m.tip,MUG.way,0,'YXZ');mug.rotateY(m.turn);this.spare.tea.visible=knock<POURED;
  this.spill.visible=m.puddle>0;this.spill.scale.setScalar(m.puddle+.01);
  const air=knock>HIT&&knock<HIT+1;this.drops.visible=air;if(air){const a=teaInTheAir(knock,this.air),o=this.bead;a.forEach((d,i)=>{
   // In the stream each bead is drawn out to the next, so that it pours as one.
   const n=i<STREAM-1?a[i+1]:null;o.position.set(d.x,d.y,d.z);o.quaternion.identity();o.scale.setScalar(d.r);if(n&&n.r&&d.r){const w=V(n.x-d.x,n.y-d.y,n.z-d.z),l=w.length();if(l>1e-4&&l<.045){o.quaternion.setFromUnitVectors(V(0,1,0),w.divideScalar(l));o.scale.y=d.r+l*1.6;}}o.updateMatrix();this.drops.setMatrixAt(i,o.matrix);});this.drops.instanceMatrix.needsUpdate=true;}
  if(beat.id==='knock'){if(this.clanged===0&&this.at>=HIT+LAND){this.clanged=1;this.clang(.75,1.9);}else if(this.clanged===1&&this.at>=HIT+LAND+.19){this.clanged=2;this.clang(.4,2.15);}}
 }
 private readonly bead=new T.Object3D();
 /** The dog hears it, looks, then finds the tea. It is pleased with everybody at the end, and never gets up for a drink. */
 private watchdog(dt:number,beat:Beat,knock:number){
  const d=this.dog;if(!d)return;const p=this.seen;d.watch=p;
  if(beat.id==='knock')knock<HIT+LAND+.06?this.crew.face('sam',p):p.set(SPILL.x-.1,knock<HIT+1.5?.5:.05,SPILL.z+.1);
  else if(beat.id==='jake'&&this.at<2)p.set(SPILL.x,.05,SPILL.z+.1);else if(beat.id==='jake'||beat.id==='end')this.crew.face('jake',p);else if(beat.id==='terry')this.crew.face('terry',p);else if(beat.id==='sam')this.crew.face('sam',p);else d.watch=null;
  d.glad=beat.id==='end'?1:beat.id==='jim'?.7:this.index<2?.35:0;d.update(dt);
 }
 private clang(volume:number,rate:number){this.sound.hit('kit.steeldeck_'+this.clanged,volume,{rate,dedupeMs:0,maxDuration:.5});}
 private frame(){aim(this.camera,this.beat.shot,this.shotAt,this.o.reduced);}
 /** The renderer as the job had it. */
 leave(){if(this.left)return;this.left=true;this.o.renderer.shadowMap.enabled=this.shadows;}
 dispose(){
  if(this.dead)return;this.leave();this.dead=true;this.finished=true;this.sound.dispose();this.cast.dispose();this.jim?.dispose(this.borrowed);this.dog?.dispose();this.dog=null;if(this.van){rememberBorrowedResources(this.van.root,this.borrowed);this.van.root.removeFromParent();this.van.dispose();}
  this.sky.dispose();disposeSceneResources(this.scene,new Set<Owned>([EQUIPMENT_MATERIAL]));this.borrowed.add(EQUIPMENT_MATERIAL);releaseBorrowedResources(this.borrowed);
 }
}
