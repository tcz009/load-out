import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {HALL,SHIFTS,lampAt,type ShiftPlan} from '../src/hoists/truss-plan';
import {aimAt} from '../src/plant/lamp-focus';
import {TRY_ID,planOf,tryBar} from '../src/hoists/own-bar';
import {createDesign} from '../src/truss/studio';
import {aimPoints,aimShot,crossSide,resultPoints,resultShot} from '../src/hoists/light-shots';
import type {Shot} from '../src/render/fit-shot';
const own=planOf(createDesign({id:TRY_ID,...tryBar()})),plans:[string,ShiftPlan][]=[['two',SHIFTS[1]],['three',SHIFTS[2]],['own',own]],sizes=[390/844,844/390,768/1024];
const seen=(s:Shot,aspect:number,p:T.Vector3)=>{const c=new T.PerspectiveCamera(s.fov,aspect,.05,90);c.position.copy(s.eye);c.lookAt(s.target);c.updateMatrixWorld();return p.clone().project(c);};
describe('the picture while a light is pointed, and at the end',()=>{
 it('has the head, the hands, the light and the whole cross in it, clear of the buttons',()=>{
  for(const [name,p] of plans)p.lamps.forEach((l,i)=>{for(const a of sizes){const s=aimShot(p,i,l.x,a);for(const q of aimPoints(p,i,l.x)){const n=seen(s,a,q);expect(Math.abs(n.x),name+i+' '+a).toBeLessThan(.87);expect(n.y).toBeLessThan(.6);expect(n.y).toBeGreaterThan(-.87);}
   expect(s.eye.y,name+i+' '+a+' '+s.eye.toArray()).toBeLessThan(5);expect(s.eye.y).toBeGreaterThan(1);expect(s.eye.distanceTo(s.target)).toBeLessThan(7);}});
 });
 it('keeps the cross on the right hand side of a drag to the right, and nobody between the eye and the light',()=>{
  for(const [name,p] of plans)p.lamps.forEach((l,i)=>{for(const a of sizes){const s=aimShot(p,i,l.x,a),m=l.mark,o=seen(s,a,new T.Vector3(m.x,0,m.z)),r=seen(s,a,new T.Vector3(m.x+.3,0,m.z));expect(r.x).toBeGreaterThan(o.x);
   const mate=new T.Vector3(l.x-crossSide(l)*1.5,0,.5);for(const q of aimPoints(p,i,l.x)){const d=q.clone().sub(s.eye),u=Math.max(0,Math.min(1,((mate.x-s.eye.x)*d.x+(mate.z-s.eye.z)*d.z)/(d.x*d.x+d.z*d.z)));expect(Math.hypot(s.eye.x+d.x*u-mate.x,s.eye.z+d.z*u-mate.z),name+i+' '+a).toBeGreaterThan(.4);}}});
 });
 it('has every light, every pool and the rigger in it at the end, clear of the card and inside the hall',()=>{
  const who={x:-8.05,z:3.4};for(const [name,p] of plans){const hung=p.lamps.map((l,i)=>({x:l.x,aim:aimAt(lampAt(p,i))}));for(const a of sizes){const s=resultShot(p,hung,p.trim,who,a);console.log(name,a.toFixed(2),s.eye.toArray().map(n=>n.toFixed(1)).join());expect(s.eye.x).toBeGreaterThan(HALL.x0);expect(s.eye.x).toBeLessThan(HALL.x1);expect(s.eye.z).toBeLessThan(HALL.z1);
   for(const q of resultPoints(p,hung,p.trim,who)){const n=seen(s,a,q);expect(Math.abs(n.x),name+a).toBeLessThan(.96);if(a<.8)expect(n.y).toBeGreaterThan(-.1);else expect(n.x).toBeLessThan(.06);}}}
 });
});
