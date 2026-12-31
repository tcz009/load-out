import * as T from 'three';
import {gaitSwing} from './mojo-motion';
import {actorGeometries,actorLimbPose,type ActorGeometryName} from '../living-festival/actor-geometry';
/** Joint heights and bone lengths of the shared person, in metres. */
const HIP=.845,SHOULDER=1.30,THIGH=.38,SHIN=.33,MAX_BEND=.95;
/** Knee of a leg with fixed bones, bending forwards. */
function kneeOf(hip:T.Vector3,ankle:T.Vector3){
 const y=ankle.y-hip.y,z=ankle.z-hip.z,d=T.MathUtils.clamp(Math.hypot(y,z),.06,THIGH+SHIN),along=(THIGH*THIGH-SHIN*SHIN+d*d)/(2*d),out=Math.sqrt(Math.max(0,THIGH*THIGH-along*along)),l=Math.hypot(y,z)||1,uy=y/l,uz=z/l;
 return new T.Vector3((hip.x+ankle.x)/2,hip.y+uy*along+uz*out,hip.z+uz*along-uy*out);
}
/** Where the middle of each fist (left, right, as `hands`) goes round one bar, in the actor's own frame. `over`: knuckles up; otherwise fingers underneath, to carry it. */
export type Rail={at:readonly T.Vector3[];over:boolean;/** when the two hands hold different things: which way each thumb points */thumbs?:readonly T.Vector3[]};
/** A reusable articulated pair, based on the already-shipped festival people. */
export function makeMojoCrew(role:'crew'|'steward'|'performer'|'effects'|'steelshield'='crew',count:1|2=2){
 const geometries=actorGeometries(),materials=new Set<T.Material>();const axes=new T.Vector3(0,1,0);
 const actors=Array.from({length:count},(_,i)=>{
  const root=new T.Group(),torso=new T.Group();root.name='crew-figure';root.add(torso);const shield=role==='steelshield',skin=i?0x915c3e:0xc68e65,shirt=role==='performer'?0x473568:role==='steward'?0xe5df38:role==='effects'?0x2d333c:role==='steelshield'?0xdfe33a:i?0xeabf38:0xef842b;
  function mesh(name:ActorGeometryName,col:number,where:T.Group){const mat=new T.MeshStandardMaterial({color:col,roughness:.77});materials.add(mat);const m=new T.Mesh(geometries[name],mat);m.name=name;m.castShadow=true;where.add(m);return m;}
  for(const [name,col] of [['head',skin],['eyeWhites',0xd3d3ca],['eyes',0x272724],['brows',0x33241e],['mouth',0x814d42],['hardhat',role==='steward'?0x243349:i?0xe2c13b:0xf4f3eb],['torso',shirt],['hips',0x283949],['bands',0xd1dcd5],['vestDetail',0x394951],['radio',0x232932]] as [ActorGeometryName,number][])if(!(shield&&name==='hardhat')&&(role!=='performer'||!['hardhat','bands','vestDetail','radio'].includes(name)))mesh(name,col,torso);
  if(role==='performer'||shield)mesh('hair',i?0x261c19:0x67573c,torso);
  const limbs=[-1,1].map(side=>({side:side as -1|1,upper:mesh('upperArm',shield?0x1c2747:0x3f4a53,root),fore:mesh('forearm',shield?skin:0x3f4a53,root),thigh:mesh('thigh',0x283949,root),shin:mesh('shin',shield?skin:0x283949,root),boot:mesh('boot',0x222733,root),hand:mesh('wrist',skin,root)}));
  const span=(m:T.Mesh,a:T.Vector3,b:T.Vector3)=>{const delta=b.clone().sub(a);m.position.copy(a).addScaledVector(delta,.5);m.scale.set(1,delta.length(),1);m.quaternion.setFromUnitVectors(axes,delta.normalize());};
  const shoulders=[new T.Vector3(),new T.Vector3()];
  /** What the last pose asked of the body, for a finished 3D person worn over this figure (render/crew-skin.ts). */
  const posture={walking:false,strides:false,reach:0,low:0,bend:0,clap:0,one:false,rail:null as Rail|null},plain=[...torso.children,...root.children.filter(o=>o!==torso)];let worn:T.Object3D|null=null;
  const wear=(skin:T.Object3D|null)=>{worn?.removeFromParent();worn=skin;if(skin)root.add(skin);for(const o of plain)o.visible=!skin;};
  /** `gait` is a ground stride in the actor's own frame, so feet can be planted
   * in any travel direction; `hands` puts each wrist (left, right) on a point. */
  function pose(phase:number,walking:boolean,crouch:number,reach:number,gripHeight=.76,extra?:{gait?:{x:number;z:number};hands?:readonly T.Vector3[];/** radians a 3D person leans back against what they carry */back?:number;/** 0 to 1: a 3D person claps, palms to each other and a smile */clap?:number;/** only the right hand is busy, round something narrow; a 3D person's other arm hangs and swings */one?:boolean;/** feet planted; how far the shoulders come forward. Giving it, even 0, bends the body at real hips and knees */lean?:number;/** a bar both hands close round; `hands` stays where a plain figure's wrists go */rail?:Rail;/** sat down: hips stay where they are, boots on a floor this high in the actor's own frame and this far out in front */seat?:{floor:number;out:number}}){
   const lean=T.MathUtils.clamp(extra?.lean??0,0,.28),low=.22*crouch,bob=walking?Math.abs(Math.sin(phase))*.025:0;torso.position.y=bob-low;torso.rotation.x=.12*crouch;torso.position.z=-.08*crouch+lean;
   // Jobs that give a lean bend at the hip joint, so the trousers stay on the legs however low the crew go.
   const joined=extra?.lean!==undefined,hipY=HIP-low+bob,hipZ=-.08*crouch+lean*.25,bend=Math.min(MAX_BEND,Math.asin(Math.min(1,(.135*crouch+lean*.75)/(SHOULDER-HIP))));
   if(joined){torso.rotation.x=bend;torso.position.set(0,hipY-HIP*Math.cos(bend),hipZ-HIP*Math.sin(bend));}
   Object.assign(posture,{walking,strides:!extra?.gait,reach,low,bend:torso.rotation.x-(extra?.back??0),clap:extra?.clap??0,one:extra?.one??false,rail:extra?.rail??null});
  
   for(const l of limbs){const q=actorLimbPose(l.side,phase,walking),v=(p:readonly number[])=>new T.Vector3(p[0],p[1]+bob,p[2]);const shoulder=joined?new T.Vector3(q.shoulder[0],hipY+(SHOULDER-HIP)*Math.cos(bend),hipZ+(SHOULDER-HIP)*Math.sin(bend)):v(q.shoulder).add(new T.Vector3(0,-low,.055*crouch+lean)),hip=v(q.hip).add(new T.Vector3(0,-low,-.08*crouch+lean*.25));const foot=new T.Vector3(...q.foot),ankle=v(q.ankle),knee=v(q.knee).add(new T.Vector3(0,-low*.42,.19*crouch));
    if(extra?.gait&&walking){const s=l.side*gaitSwing(phase),gx=extra.gait.x*s,gz=extra.gait.z*s,up=q.foot[1];foot.x=q.foot[0]+gx;foot.z=gz;ankle.x=foot.x;ankle.z=gz;knee.x=l.side*.097+gx*.48;knee.z=gz*.48+up*.9+.015+.19*crouch;}
    if(extra?.seat){foot.set(l.side*.12,extra.seat.floor,extra.seat.out);ankle.set(foot.x,foot.y+.10,foot.z);knee.copy(kneeOf(hip,ankle));}
    if(joined&&crouch>0)knee.lerp(kneeOf(hip,ankle),Math.min(1,crouch*4));
    const hand=v(q.hand).lerp(extra?.hands?.[l.side<0?0:1]??new T.Vector3(l.side*.15,gripHeight,.40),reach),elbow=v(q.elbow).lerp(shoulder.clone().lerp(hand,.55).add(new T.Vector3(l.side*.055,-.08,-.035)),reach);
    span(l.upper,shoulder,elbow);span(l.fore,elbow,hand);span(l.thigh,hip,knee);span(l.shin,knee,ankle);l.boot.position.copy(foot);l.hand.position.copy(hand);shoulders[l.side<0?0:1].copy(shoulder);
   }
  }
  pose(0,false,0,0);return {root,pose,wear,posture:posture as Readonly<typeof posture>,hands:limbs.map(l=>l.hand),/** Upper arms, shoulder at the lower end and elbow at the upper. */uppers:limbs.map(l=>l.upper),boots:limbs.map(l=>l.boot),/** Left and right shoulder joints in the actor's own frame, for measuring real reach. */shoulders:shoulders as readonly T.Vector3[]};
 });
 return {actors,dispose(){for(const a of actors)a.root.removeFromParent();for(const g of Object.values(geometries))g.dispose();for(const m of materials)m.dispose();}};
}
