import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {handsOf,takeHold,type Hold} from '../hoists/truss-cast';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import type {Actor} from '../site-service/crew-verbs';
import {headTorch} from './wheelie-art';
import {BAR,DESK_SPOT,EDGE,PITCH} from './wheelie-plan';
import type {WheelieShift} from './wheelie-shift';
/** The people of Big Wheelie as the approved 3D crew, one of each: the player, three on the lights, one
 * inside the pods, one at the doorway, one watching the edge, security. Jim is not here: he comes at the end. */
export const WHO=['terry','colin','rigger','jake','maya','rosa','sam','lee'] as const satisfies readonly CrewSkinId[];
/** How far above the head joint each one wears a head torch: over the brim of a hat, or up on the forehead. */
const LAMP:Record<typeof WHO[number],number>={terry:.25,colin:.33,rigger:.27,jake:.32,maya:.3,rosa:.27,sam:.3,lee:.29};
export type WheelieModels=readonly CrewTemplate[];
/** Nobody near the camera is a stand-in, so without them all the job does not open. */
export async function loadWheelieCrew():Promise<WheelieModels>{const all=await Promise.all(WHO.map(loadCrewSkin));if(all.some(m=>!m))throw Error('Crew models could not be loaded');return all as CrewTemplate[];}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DOWN=V(0,-1,0);
/** Where a palm goes on a light, seen from the pod end: found on the light itself. */
type Palm={at:T.Vector3;palm:T.Vector3};
function palmOn(unit:T.Object3D,x:number,y:number):Palm{
 unit.updateMatrixWorld(true);const hit=new T.Raycaster(V(x,y,2),V(0,0,-1)).intersectObject(unit,true).find(h=>h.object instanceof T.Mesh);if(!hit)throw Error('Nothing to push on the light at '+x+','+y);
 const n=hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);if(n.z<0)n.negate();return {at:hit.point.clone(),palm:n.negate()};
}
export class WheelieCast{
 readonly crew:CrewCast;private readonly skins=new Map<Actor,CrewSkin>();private readonly fronts:Palm[];private turn:number;
 constructor(private readonly shift:WheelieShift,models:WheelieModels,audio:AudioEngine,unit:T.Object3D,world:T.Object3D){
  this.crew=new CrewCast(audio);this.fronts=[palmOn(unit,.3,.47),palmOn(unit,-.2,.47)];this.turn=shift.turn;
  shift.all.forEach((a,i)=>{world.add(a.root);this.crew.add(WHO[i],a,models[i],i+1);const skin=this.crew.skin(WHO[i])!;this.skins.set(a,skin);this.torch(skin,LAMP[WHO[i]]);});
 }
 skin(a:Actor){return this.skins.get(a)!;}
 /** Night work: a lamp on a strap, round the hat or the head, following whatever is really there. */
 private torch(skin:CrewSkin,y:number){
  const root=skin.actor.root;root.updateMatrixWorld(true);const head=skin.root.getObjectByName('head')!,at=head.getWorldPosition(V()).add(V(0,y,0)),N=16,far:number[]=[];
  for(let i=0;i<N;i++){const f=V(Math.sin(i/N*2*Math.PI),0,Math.cos(i/N*2*Math.PI)).applyQuaternion(root.quaternion),h=new T.Raycaster(at.clone().addScaledVector(f,.8),f.clone().negate(),0,.8).intersectObject(skin.root,true)[0];far.push(h?.8-h.distance:.13);}
  const at2=(i:number)=>far[(i+N)%N],reach=far.map((d,i)=>Math.max(d,(at2(i-1)+at2(i+1))/2)+.006),all=new T.Group(),lamp=headTorch();
  const ring=new T.CatmullRomCurve3(reach.map((d,i)=>V(Math.sin(i/N*2*Math.PI)*d,0,Math.cos(i/N*2*Math.PI)*d)),true).getPoints(48),spots:number[]=[],faces:number[]=[];
  ring.forEach((q,i)=>{spots.push(q.x,-.011,q.z,q.x,.011,q.z);if(i<48){const a=i*2;faces.push(a,a+2,a+1,a+1,a+2,a+3);}});
  const strap=new T.BufferGeometry();strap.setAttribute('position',new T.Float32BufferAttribute(spots,3));strap.setIndex(faces);strap.computeVertexNormals();all.add(new T.Mesh(strap,new T.MeshStandardMaterial({color:0x20262d,roughness:.8,side:T.DoubleSide})));
  lamp.children.forEach(c=>c.position.add(V(0,-1.665,-.135)));lamp.position.z=reach[0]+.012;all.add(lamp);
  root.add(all);all.position.copy(root.worldToLocal(at));root.updateMatrixWorld(true);head.attach(all);
 }
 /** What each hand holds, right hand first, in the world. */
 private grips(a:Actor):[Hold,Hold]|null{
  const s=this.shift,t=s.touching(a);if(!t||a.posture.reach<.5)return null;const yaw=a.root.rotation.y,left=V(Math.cos(yaw),0,-Math.sin(yaw)),ahead=V(Math.sin(yaw),0,Math.cos(yaw));
  const sides=(hs:[Hold,Hold]):[Hold,Hold]=>hs[0].at.dot(left)>hs[1].at.dot(left)?[hs[1],hs[0]]:hs;
  if(t.on==='bar'){const k=s.kit[t.id];k.updateMatrixWorld(true);return sides([-.19,.19].map(x=>({pose:'Grip_Handle' as const,at:k.localToWorld(V(x,BAR.height-.02,-BAR.back)),thumb:k.localToWorld(V(0,BAR.height-.02,-BAR.back)).sub(k.localToWorld(V(x,BAR.height-.02,-BAR.back)))})) as [Hold,Hold]);}
  if(t.on==='front'){const k=s.kit[t.id];k.updateMatrixWorld(true);return sides(this.fronts.map(p=>({pose:'Flat' as const,at:k.localToWorld(p.at.clone()),palm:p.palm.clone().transformDirection(k.matrixWorld)})) as [Hold,Hold]);}
  if(t.on==='case'){const c=s.spares[t.id];c.updateMatrixWorld(true);return sides([-1,1].map(x=>({pose:'Flat' as const,at:c.localToWorld(V(x*.262,.2,0)),palm:V(-x,0,0).transformDirection(c.matrixWorld)})) as [Hold,Hold]);}
  if(t.on==='plug'){const c=s.spares[t.id];return sides([-.12,.12].map(x=>({pose:'Flat' as const,at:c.position.clone().add(V(x,.452,-.05)),palm:DOWN.clone(),from:ahead.clone().negate()})) as [Hold,Hold]);}
  if(t.on==='desk')return sides([-.14,.14].map(z=>({pose:'Flat' as const,at:V(DESK_SPOT.x+.5,.95,DESK_SPOT.z+z),palm:DOWN.clone(),from:ahead.clone().negate()})) as [Hold,Hold]);
  return null;
 }
 /** Once a frame, after everybody has been moved and posed, and stood where they are drawn. */
 update(dt:number,camera:T.PerspectiveCamera,dots:number){
  const s=this.shift,creep=-(s.turn-this.turn)*PITCH;this.turn=s.turn;
  for(const [a,skin] of this.skins){
   if(a.root.position.z>EDGE&&Math.abs(creep)<1)skin.carried(creep,0,(_,z)=>z<EDGE);
   takeHold(skin,this.grips(a),dt);this.hail(a,skin,dt);
  }
  this.crew.update(dt,camera,dots);
 }
 /** An open hand, up for stop or drawing them on: the arm does the rest. */
 private hail(a:Actor,skin:CrewSkin,dt:number){
  const t=this.shift.touching(a),on=t?.on==='stop'||t?.on==='come',g=skin.grips.L;if(!on){return;}
  const p=a.hands[1].position;g.at.copy(p);g.fingers=V(0,1,t.on==='stop'?0:.25).normalize();g.along.set(-1,0,0);if(t.on==='come'){g.along.set(-.35,0,-1).normalize();}g.curl=.05;g.elbow=null;g.weight=Math.min(1,g.weight+dt*12);
 }
 /** For checking: how far each hand is from what it holds, right one first. */
 hands(a:Actor){return handsOf(this.skin(a));}
 dispose(){this.crew.dispose();this.skins.clear();}
}
