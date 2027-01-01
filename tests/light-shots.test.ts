import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {HALL,SHIFTS,lampAt,type ShiftPlan} from '../src/hoists/truss-plan';
import {aimAt,landing} from '../src/plant/lamp-focus';
import {TRY_ID,planOf,tryBar} from '../src/hoists/own-bar';
import {createDesign} from '../src/truss/studio';
import {aimPoints,aimShot,crossSide,halfSeen,apart,mateAt,pipeNear,resultPoints,resultShot} from '../src/hoists/light-shots';
import {ROPES} from '../src/hoists/rigger-down';
import type {Shot} from '../src/render/fit-shot';
const own=planOf(createDesign({id:TRY_ID,...tryBar()})),plans:[string,ShiftPlan][]=[['two',SHIFTS[1]],['three',SHIFTS[2]],['own',own]],sizes=[390/844,844/390,768/1024];
const ropeEnd=(id:1|2|3)=>{const r=ROPES[id];return {x:r.x+r.side*1.05,z:r.z+.9};};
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
  for(const [name,p] of [['one',SHIFTS[0]],...plans] as [string,ShiftPlan][]){const who=name==='own'?ropeEnd(2):ropeEnd(p.id),hung=p.lamps.map((l,i)=>({x:l.x,aim:aimAt(lampAt(p,i))}));for(const a of sizes){const s=resultShot(p,hung,p.trim,who,a);console.log(name,a.toFixed(2),s.eye.toArray().map(n=>n.toFixed(1)).join());expect(s.eye.x).toBeGreaterThan(HALL.x0);expect(s.eye.x).toBeLessThan(HALL.x1);expect(s.eye.z).toBeLessThan(HALL.z1);
   expect(Math.hypot(s.eye.x-who.x,s.eye.z-who.z),'near the rigger').toBeLessThan(14);expect(Math.abs(Math.atan2(s.eye.x-who.x,s.eye.z-who.z)-(who.x<0?-.42:.42)),name+a+' face or profile').toBeLessThan(1.2);
   for(const h of hung.map((h,i)=>landing(lampAt(p,i,h.x,p.trim),h.aim))){const n=seen(s,a,new T.Vector3(h.x,0,h.z)),b=seen(s,a,new T.Vector3(who.x,1,who.z)),w=Math.abs(seen(s,a,new T.Vector3(who.x+.4,1,who.z)).x-b.x),head=seen(s,a,new T.Vector3(who.x,1.9,who.z)).y;
    expect(s.eye.y/Math.hypot(h.x-s.eye.x,h.z-s.eye.z),name+a+' seen from above').toBeGreaterThan(.18);expect(Math.abs(n.x-b.x)>w||n.y>head,name+a+' behind the rigger').toBe(true);}
   expect(apart(s.eye,who,mateAt(p)),name+a+' the mate right behind the rigger').toBeGreaterThan(.7);expect(pipeNear(p,s,a),name+a+' the red pipe right across it').toBeGreaterThan(6.5);expect(halfSeen(s,a,mateAt(p)),name+a+' mate behind the card or cut off').toBe(false);if(a<.8){const top=seen(s,a,new T.Vector3(who.x,1.9,who.z)),foot=seen(s,a,new T.Vector3(who.x,0,who.z));expect(foot.y,name+' feet above the card').toBeGreaterThan(-.33);expect(top.y-foot.y,name+' tall enough to know').toBeGreaterThan(.2);}
   for(const q of resultPoints(p,hung,p.trim,who,a<.8)){const n=seen(s,a,q);expect(Math.abs(n.x),name+a).toBeLessThan(.96);if(a<.8)expect(n.y).toBeGreaterThan(-.33);else expect(n.x).toBeLessThan(.06);}}}
 });
});
