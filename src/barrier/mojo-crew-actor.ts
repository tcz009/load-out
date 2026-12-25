import * as T from 'three';
import {actorGeometries,actorLimbPose,type ActorGeometryName} from '../living-festival/actor-geometry';
/** A reusable articulated pair, based on the already-shipped festival people. */
export function makeMojoCrew(role:'crew'|'steward'|'performer'='crew',count:1|2=2){
 const geometries=actorGeometries(),materials=new Set<T.Material>();const axes=new T.Vector3(0,1,0);
 const actors=Array.from({length:count},(_,i)=>{
  const root=new T.Group(),torso=new T.Group();root.add(torso);const skin=i?0x915c3e:0xc68e65,shirt=role==='performer'?0x473568:role==='steward'?0xe5df38:i?0xeabf38:0xef842b;
  function mesh(name:ActorGeometryName,col:number,where:T.Group){const mat=new T.MeshStandardMaterial({color:col,roughness:.77});materials.add(mat);const m=new T.Mesh(geometries[name],mat);m.castShadow=true;where.add(m);return m;}
  for(const [name,col] of [['head',skin],['eyeWhites',0xd3d3ca],['eyes',0x272724],['brows',0x33241e],['mouth',0x814d42],['hardhat',role==='steward'?0x243349:i?0xe2c13b:0xf4f3eb],['torso',shirt],['hips',0x283949],['bands',0xd1dcd5],['vestDetail',0x394951],['radio',0x232932]] as [ActorGeometryName,number][])if(role!=='performer'||!['hardhat','bands','vestDetail','radio'].includes(name))mesh(name,col,torso);
  const limbs=[-1,1].map(side=>({side:side as -1|1,upper:mesh('upperArm',0x3f4a53,root),fore:mesh('forearm',0x3f4a53,root),thigh:mesh('thigh',0x283949,root),shin:mesh('shin',0x283949,root),boot:mesh('boot',0x222733,root),hand:mesh('wrist',skin,root)}));
  const span=(m:T.Mesh,a:T.Vector3,b:T.Vector3)=>{const delta=b.clone().sub(a);m.position.copy(a).addScaledVector(delta,.5);m.scale.set(1,delta.length(),1);m.quaternion.setFromUnitVectors(axes,delta.normalize());};
  function pose(phase:number,walking:boolean,crouch:number,reach:number,gripHeight=.76){
   const low=.22*crouch,bob=walking?Math.abs(Math.sin(phase))*.025:0;torso.position.y=bob-low;torso.rotation.x=.12*crouch;torso.position.z=-.08*crouch;
   for(const l of limbs){const q=actorLimbPose(l.side,phase,walking),v=(p:readonly number[])=>new T.Vector3(p[0],p[1]+bob,p[2]);const shoulder=v(q.shoulder).add(new T.Vector3(0,-low,.055*crouch)),hip=v(q.hip).add(new T.Vector3(0,-low,-.08*crouch));const foot=new T.Vector3(...q.foot),ankle=v(q.ankle),knee=v(q.knee).add(new T.Vector3(0,-low*.42,.19*crouch));const hand=v(q.hand).lerp(new T.Vector3(l.side*.15,gripHeight,.40),reach),elbow=v(q.elbow).lerp(shoulder.clone().lerp(hand,.55).add(new T.Vector3(l.side*.055,-.08,-.035)),reach);
    span(l.upper,shoulder,elbow);span(l.fore,elbow,hand);span(l.thigh,hip,knee);span(l.shin,knee,ankle);l.boot.position.copy(foot);l.hand.position.copy(hand);
   }
  }
  pose(0,false,0,0);return {root,pose,hands:limbs.map(l=>l.hand)};
 });
 return {actors,dispose(){for(const a of actors)a.root.removeFromParent();for(const g of Object.values(geometries))g.dispose();for(const m of materials)m.dispose();}};
}
