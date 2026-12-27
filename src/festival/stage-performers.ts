/** The festival's four existing stage performers, built from the game's shared
 * people shapes. Joints are solved from fixed bone lengths and both feet stay
 * where they were planted, so every gesture happens on the spot. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {actorGeometries,type ActorGeometryName} from '../living-festival/actor-geometry';
import {LOUNGE,MAIN} from './festival-layout';

type Act='front'|'guitar'|'bass'|'lounge';
type Look={skin:number;hair:number;top:number;sleeve:number;trousers:number;boots:number;shirt?:number;hat?:number;style:'curls'|'long'|'crop'};
export type StagePerformer={act:Act;name:string;at:readonly [number,number,number];look:Look;instrument?:'band-guitar'|'band-bass'};
/** Same people, same stages. Each stands just behind their own microphone,
 * where the old figures stood inside the stand. */
export const STAGE_PERFORMERS:readonly StagePerformer[]=[
 {act:'front',name:'Main stage singer',at:[MAIN.x-.245,MAIN.deck+.16,MAIN.z+3.85],look:{skin:0x915c3e,hair:0x1d1715,top:0xf2b632,sleeve:0xf2b632,trousers:0x1b1d27,boots:0xf1ede2,shirt:0xf6f1e4,style:'curls'}},
 {act:'guitar',name:'Guitarist',at:[MAIN.x-3.42,MAIN.deck+.16,MAIN.z+2.2],instrument:'band-guitar',look:{skin:0xe1ac85,hair:0x5a3323,top:0xa3283c,sleeve:0xe1ac85,trousers:0x2c3c58,boots:0x3a2a22,hat:0x17171b,style:'long'}},
 {act:'bass',name:'Bass player',at:[MAIN.x+2.98,MAIN.deck+.16,MAIN.z+2.2],instrument:'band-bass',look:{skin:0xab7958,hair:0xe9d9a6,top:0x17a398,sleeve:0x17a398,trousers:0x47306b,boots:0x15161b,style:'crop'}},
 {act:'lounge',name:'Lounge singer',at:[LOUNGE.x+.22,LOUNGE.deck,LOUNGE.z+1.95],look:{skin:0xcf9877,hair:0x2b1f1a,top:0xefe4cc,sleeve:0xefe4cc,trousers:0xefe4cc,boots:0x6b3f26,shirt:0x24406b,hat:0xefe4cc,style:'crop'}},
];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0),SOLE=.005;
/** Shared figure's own joint heights and bones, in metres. */
export const BONES={thigh:.38,shin:.33,upperArm:.245,forearm:.235} as const;
const HIP=.845,SHOULDER=V(.191,1.30,0),NECK=1.39;
/** Middle joint of two fixed bones, bending towards `out`. */
function joint(a:T.Vector3,b:T.Vector3,first:number,second:number,out:T.Vector3){
 const line=b.clone().sub(a),reach=line.length(),d=Math.min(reach,(first+second)*.9995);line.divideScalar(reach);b.copy(a).addScaledVector(line,d);
 const along=(first*first-second*second+d*d)/(2*d),side=out.clone().addScaledVector(line,-out.dot(line)).normalize();
 return a.clone().addScaledVector(line,along).addScaledVector(side,Math.sqrt(Math.max(0,first*first-along*along)));
}
const PARTS=['torso','hips','upperArm','forearm','thigh','shin','boot','head','hair','wrist'] as const satisfies readonly ActorGeometryName[];
type Part=typeof PARTS[number]|'face'|'ball'|'bar';
export type PerformerJoints={hips:T.Vector3[];knees:T.Vector3[];ankles:T.Vector3[];shoulders:T.Vector3[];elbows:T.Vector3[];hands:T.Vector3[]};
export function createStagePerformers(people:readonly StagePerformer[]=STAGE_PERFORMERS){
 const all=actorGeometries(),paint=(from:T.BufferGeometry,colour:number)=>{const g=from.index?from.toNonIndexed():from,c=new T.Color(colour),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g;};
 const face=mergeGeometries([paint(all.eyeWhites,0xf3f1e8),paint(all.eyes,0x231d1a),paint(all.brows,0x2a1d17),paint(all.mouth,0x8a4038)])!;
 const geometry:Record<Part,T.BufferGeometry>={...Object.fromEntries(PARTS.map(k=>[k,all[k]])) as Record<typeof PARTS[number],T.BufferGeometry>,face,ball:new T.SphereGeometry(1,10,7),bar:new T.CylinderGeometry(1,1,1,12)};
 for(const [k,g] of Object.entries(all))if(!(PARTS as readonly string[]).includes(k))g.dispose();
 const cloth=new T.MeshStandardMaterial({color:0xffffff,roughness:.72}),features=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.6});
 const group=new T.Group();group.name='Stage performers';
 const queue=new Map<Part,{m:T.Matrix4;c:number}[]>((Object.keys(geometry) as Part[]).map(k=>[k,[]])),joints:PerformerJoints[]=[];
 const held=people.map(()=>undefined as T.Group|undefined),q=new T.Quaternion();
 const draw=(part:Part,parent:T.Matrix4,pos:T.Vector3,colour:number,scale:T.Vector3=V(1,1,1),turn?:T.Quaternion)=>{queue.get(part)!.push({m:new T.Matrix4().compose(pos,turn??q.identity(),scale).premultiply(parent),c:colour});};
 const bone=(part:Part,parent:T.Matrix4,a:T.Vector3,b:T.Vector3,colour:number,width=1)=>{const d=b.clone().sub(a),l=d.length();draw(part,parent,a.clone().add(b).multiplyScalar(.5),colour,V(width,l,width),new T.Quaternion().setFromUnitVectors(UP,d.divideScalar(l)));};
 function perform(p:StagePerformer,index:number,t:number,still:boolean){
  const L=p.look,root=new T.Matrix4().makeTranslation(p.at[0],p.at[1]-SOLE,p.at[2]),k=still?0:1,beat=t*3.7+index*1.3,slow=t*.9+index*2.1,player=!!p.instrument;
  // Weight moves over planted feet: hips dip on the beat and drift side to side.
  const dip=.035+k*.018*(1-Math.cos(beat*2))/2,sway=k*(player?.030:.022)*Math.sin(beat),hip=V(sway,HIP-dip,player?-.02:-.005);
  const lean=new T.Euler((player?.09:.045)+k*.030*Math.sin(beat*2),k*.10*Math.sin(slow),-sway*1.3-(player?.03:0)),body=new T.Matrix4().makeTranslation(hip.x,hip.y,hip.z).multiply(new T.Matrix4().makeRotationFromEuler(lean)).multiply(new T.Matrix4().makeTranslation(0,-HIP,0)),upper=root.clone().multiply(body);
  const out:PerformerJoints={hips:[],knees:[],ankles:[],shoulders:[],elbows:[],hands:[]};joints[index]=out;const world=(v:T.Vector3)=>v.clone().applyMatrix4(root);
  draw('torso',upper,V(),L.top);draw('hips',upper,V(),L.trousers);
  if(L.shirt)p.act==='front'?draw('ball',upper,V(0,1.262,.093),L.shirt,V(.052,.088,.036)):draw('ball',upper,V(0,1.185,.107),L.shirt,V(.030,.150,.023));
  draw('bar',upper,V(0,.918,0),0x15151a,V(.157,.030,.111));
  // Head nods from the neck, never from the hips.
  const nod=new T.Euler((player?.20:-.03)+k*.09*Math.sin(beat*2+.6),(p.act==='guitar'?.24:p.act==='bass'?-.20:0)+k*.16*Math.sin(slow*1.3),k*.05*Math.sin(beat)),head=upper.clone().multiply(new T.Matrix4().makeTranslation(0,NECK,0)).multiply(new T.Matrix4().makeRotationFromEuler(nod)).multiply(new T.Matrix4().makeTranslation(0,-NECK,0));
  draw('head',head,V(),L.skin);draw('face',head,V(),0xffffff);draw('hair',head,V(),L.hair);
  if(!player)draw('ball',head,V(0,1.513,.0985),0x4a1a1c,V(.017,still?.005:.007+.010*(.5+.5*Math.sin(beat*2)),.007));
  if(L.style==='curls')for(const [x,y,z,r] of [[0,1.665,-.03,.098],[-.095,1.625,-.02,.074],[.095,1.625,-.02,.074],[-.115,1.535,-.035,.068],[.115,1.535,-.035,.068],[0,1.55,-.105,.095],[-.075,1.455,-.075,.062],[.075,1.455,-.075,.062]])draw('ball',head,V(x,y,z),L.hair,V(r,r,r));
  if(L.style==='long'){draw('ball',head,V(0,1.46,-.082),L.hair,V(.098,.175,.046));for(const x of [-1,1])draw('ball',head,V(x*.088,1.47,-.022),L.hair,V(.024,.125,.040));}
  if(L.hat!==undefined){draw('bar',head,V(0,1.652,-.004),L.hat,V(.178,.012,.190));draw('bar',head,V(0,1.705,-.008),L.hat,V(.106,.100,.116));draw('bar',head,V(0,1.670,-.008),player?0x9a7a3a:0x24406b,V(.1085,.024,.1185));}
  // Instrument hangs from the shoulders and moves with the chest.
  const hold=new T.Matrix4().compose(V(-.075,1.015,.180),new T.Quaternion().setFromEuler(new T.Euler(0,-.10,-1.10)),V(1,1,1)),on=(x:number,y:number,z:number)=>V(x,y-.20,z).applyMatrix4(hold);
  if(player){const strap=0x1a1a1e,tail=on(-.10,.03,-.02),neck=on(.07,.39,-.02),shoulder=V(.115,1.358,.020),back=V(.02,1.20,-.128);for(const [a,b] of [[neck,V(.128,1.310,.098)],[V(.128,1.310,.098),shoulder],[shoulder,V(.10,1.315,-.098)],[V(.10,1.315,-.098),back],[back,V(-.165,.985,-.060)],[V(-.165,.985,-.060),tail]] as const)bone('bar',upper,a,b,strap,.011);
   const guitar=held[index];if(guitar){guitar.matrix.copy(upper).multiply(hold).multiply(new T.Matrix4().makeTranslation(0,-.20,0));guitar.matrixWorldNeedsUpdate=true;}}
  // Hands are aimed first; elbows follow from the bones.
  const bodyBack=body.clone().invert(),fixed=(x:number,y:number,z:number)=>V(x,y,z).applyMatrix4(bodyBack);
  for(const side of [-1,1] as const){
   const shoulder=V(side*SHOULDER.x,SHOULDER.y,0);let hand:T.Vector3,out3=V(side*.8,-.6,-.35);
   if(p.act==='guitar'||p.act==='bass'){
    if(side===1)hand=on(.012,(p.act==='bass'?.60:.56)+k*.055*Math.sin(slow*1.7),-.012);
    else{hand=on(.02+k*.055*Math.sin(beat*2),.19,.058);out3=V(-1,-.15,-.55);}
   }else{
    const stand=p.act==='front'?1:-1;
    if(side===stand)hand=fixed(side*(p.act==='front'?.290:.261),1.075,.235);
    else if(p.act==='front'){// Sweeps from an open palm at chest height up to the crowd and back.
     const rise=still?.12:.5+.5*Math.sin(slow*1.15);hand=V(side*(.36+.02*rise),1.10+.56*rise+k*.02*Math.sin(beat*2),.24-.06*rise);out3=V(side,-.35+.25*rise,-.45);
    }else{const open=still?.2:.5+.5*Math.sin(slow);hand=V(side*(.13+.24*open),1.09+.06*open+k*.012*Math.sin(beat*2),.235+.03*open);}
   }
   const elbow=joint(shoulder,hand,BONES.upperArm,BONES.forearm,out3);
   bone('upperArm',upper,shoulder,elbow,L.top);bone('forearm',upper,elbow,hand.clone().lerp(elbow,player?0:.17),L.sleeve);/* a sleeve stops at the wrist, so only the hand wraps a mic stand */draw('ball',upper,shoulder,L.top,V(.060,.058,.060));draw('ball',upper,elbow,L.top,V(.0455,.0455,.0455));
   draw('wrist',upper,hand,L.skin,V(1,1,1),new T.Quaternion().setFromUnitVectors(UP,hand.clone().sub(elbow).normalize()));
   out.shoulders.push(shoulder.clone().applyMatrix4(upper));out.elbows.push(elbow.clone().applyMatrix4(upper));out.hands.push(hand.clone().applyMatrix4(upper));
   // Legs work in the floor's frame, so the boots cannot slide or lift.
   const wide=player?.165:.135,ankle=V(side*wide,.135,side*(player?.075:-.045)),top=V(side*.083,.845,0).applyMatrix4(body),knee=joint(top,ankle,BONES.thigh,BONES.shin,V(side*.22,0,1));
   bone('thigh',root,top,knee,L.trousers);bone('shin',root,knee,ankle,L.trousers);draw('ball',root,knee,L.trousers,V(.0635,.0635,.0635));
   draw('boot',root,V(ankle.x,0,ankle.z),L.boots,V(1,1,1),new T.Quaternion().setFromAxisAngle(UP,side*.24));out.hips.push(world(top));out.knees.push(world(knee));out.ankles.push(world(ankle));
  }
 }
 const lay=(t:number,still:boolean)=>{for(const list of queue.values())list.length=0;people.forEach((p,i)=>perform(p,i,t,still));};
 lay(0,true);const tint=new T.Color(),meshes=[...queue].map(([part,list])=>{const m=new T.InstancedMesh(geometry[part],part==='face'?features:cloth,list.length);m.name='performer-'+part;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;list.forEach((v,i)=>m.setColorAt(i,tint.set(v.c)));group.add(m);return {part,m};});
 const pose=(t:number,still=false)=>{lay(t,still);for(const {part,m} of meshes){queue.get(part)!.forEach((v,i)=>m.setMatrixAt(i,v.m));m.instanceMatrix.needsUpdate=true;}};
 pose(0,true);
 return {group,joints,pose,
  /** Hand over the stage's own instrument art once that kit has loaded. */
  equip(make:(id:string)=>T.Group|undefined){people.forEach((p,i)=>{if(!p.instrument||held[i])return;const g=make(p.instrument);if(!g)return;g.name=p.name+' instrument';g.matrixAutoUpdate=false;held[i]=g;group.add(g);});},
  owned:[...Object.values(geometry),cloth,features,...meshes.map(v=>v.m)] as {dispose():void}[]};
}
