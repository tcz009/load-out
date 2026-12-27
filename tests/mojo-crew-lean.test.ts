import {describe,expect,it} from 'vitest';import * as T from 'three';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),LEANS=[0,.05,.1,.18,.25,.28],CROUCHES=[0,.1,.25,.5,1,1.8,2.5];
/** The torso group is head, eye whites, eyes, brows, mouth, hat, torso, hips. Each side then has upper arm, forearm, thigh, shin, boot, hand. */
function parts(lean:number|undefined,crouch:number,walking=false){
 const crew=makeMojoCrew('crew',1),a=crew.actors[0],hand=[V(-.12,.5,.5),V(.12,.5,.5)];a.pose(1.1,walking,crouch,1,.8,{hands:hand,lean});a.root.updateMatrixWorld(true);
 const body=a.root.children[0],limb=(side:number,k:number)=>a.root.children[1+side*6+k] as T.Mesh,ends=(m:T.Mesh)=>[m.localToWorld(V(0,-.5,0)),m.localToWorld(V(0,.5,0))];
 return {crew,a,hand,on:(x:number,y:number)=>body.localToWorld(V(x,y,0)),arm:(i:number)=>ends(limb(i,0)),thigh:(i:number)=>ends(limb(i,2)),shin:(i:number)=>ends(limb(i,3)),boot:(i:number)=>limb(i,4).position.clone()};
}
const each=(f:(lean:number,crouch:number)=>void)=>{for(const l of LEANS)for(const c of CROUCHES)f(l,c);};
describe('site crew bend like people',()=>{
 it('keeps the body on the legs at every lean and crouch the jobs use',()=>each((lean,crouch)=>{for(const walking of [false,true]){const p=parts(lean,crouch,walking);for(const i of [0,1])expect(p.thigh(i)[0].distanceTo(p.on(i?.083:-.083,.845)),`lean ${lean} crouch ${crouch}`).toBeLessThan(1e-6);p.crew.dispose();}}));
 it('keeps the legs their own length instead of stretching them',()=>each((lean,crouch)=>{const p=parts(lean,crouch);for(const i of [0,1]){const [h,k]=p.thigh(i),[k2,a]=p.shin(i);expect(k.distanceTo(k2)).toBeLessThan(1e-6);expect(h.distanceTo(k)).toBeLessThan(.44);expect(k.distanceTo(a)).toBeLessThan(.40);expect(k.z).toBeGreaterThan(-.001);expect(k.y).toBeGreaterThan(.1);}p.crew.dispose();}));
 it('keeps arms on shoulders, hands on the kit and boots where they were',()=>each((lean,crouch)=>{const p=parts(lean,crouch),old=parts(undefined,crouch);for(const i of [0,1]){expect(p.arm(i)[0].distanceTo(p.on(i?.191:-.191,1.30))).toBeLessThan(1e-6);expect(p.a.shoulders[i].distanceTo(p.arm(i)[0])).toBeLessThan(1e-6);expect(p.a.hands[i].position.distanceTo(p.hand[i])).toBeLessThan(1e-6);expect(p.boot(i).distanceTo(old.boot(i))).toBeLessThan(1e-9);}p.crew.dispose();old.crew.dispose();}));
 it('moves smoothly: no jump between nearby bends',()=>{let last:T.Vector3|null=null;for(let u=0;u<=1.0001;u+=.02){const p=parts(.25*u,2.5*u),head=p.on(0,1.6);if(last)expect(head.distanceTo(last)).toBeLessThan(.06);last=head;p.crew.dispose();}});
});
