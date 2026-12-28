import {beforeAll,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {listAssets} from '../src/assets';
import {BACK,WRIST,WorkGlove,gloveShapes,type GlovePose,type GloveShapes} from '../src/plant/work-gloves';

/** The gloved hands every close-up shares: they have to hold what they are said to hold. */
const FILE='public/assets/festival-kit/models/work-gloves.glb',V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
let art:T.Group,shapes:GloveShapes;
beforeAll(async()=>{const b=readFileSync(FILE);art=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;shapes=gloveShapes(art);});
const corners=(g:T.BufferGeometry)=>{const p=g.getAttribute('position');return Array.from({length:p.count},(_,i)=>V(p.getX(i),p.getY(i),p.getZ(i)));};
describe('work gloves',()=>{
 it('is one small registered file in plain colours',()=>{
  const a=listAssets().find(o=>o.id==='model.equipment.work-gloves')!;expect(a.path).toBe('assets/festival-kit/models/work-gloves.glb');expect(readFileSync(FILE).byteLength).toBeLessThan(150_000);
  art.traverse(o=>{if(o instanceof T.Mesh)expect((o.material as T.MeshStandardMaterial).map).toBeNull();});
 });
 it.each([['Grip_Pin',.014],['Grip_Handle',.023]] as const)('%s closes round its bar without going through it',(pose,r)=>{
  const near=corners(shapes[pose]).filter(p=>Math.abs(p.x)<.04&&Math.hypot(p.y,p.z)<r+.03);expect(Math.min(...near.map(p=>Math.hypot(p.y,p.z)))).toBeGreaterThan(r-.003);
  // Fingers, thumb and palm between them go nearly all the way round.
  expect(new Set(near.map(p=>Math.floor((Math.atan2(p.z,p.y)/Math.PI+1)*6))).size).toBeGreaterThanOrEqual(11);
 });
 it('lays the flat hand on its surface',()=>{const z=corners(shapes.Flat).filter(p=>p.y>-.07).map(p=>p.z);/* the ball of the thumb presses in a little */expect(Math.max(...z)).toBeLessThan(.009);expect(Math.max(...z)).toBeGreaterThan(-.004);});
 it.each(Object.keys(BACK) as GlovePose[])('%s has its wrist where the sleeve goes on',pose=>{const b=new T.Box3().setFromPoints(corners(shapes[pose]).filter(p=>p.y<WRIST)),c=b.getCenter(V(0,0,0));expect(Math.hypot(c.x,c.z-BACK[pose])).toBeLessThan(.003);});
 it.each([[false],[true]])('goes on its hold with the thumb the right way and the arm towards the elbow (left %s)',left=>{
  const glove=new WorkGlove(shapes,new T.MeshStandardMaterial(),left),at=V(1,.5,.3),elbow=V(1.2,.9,.8),cuff=glove.hold({pose:'Grip_Pin',at,thumb:V(0,0,-1)},elbow).clone();glove.root.updateMatrixWorld(true);
  const hand=glove.root.children[0] as T.Mesh,o=V(0,0,0).applyMatrix4(hand.matrixWorld),thumb=V(1,0,0).applyMatrix4(hand.matrixWorld).sub(o),palm=V(0,0,1).applyMatrix4(hand.matrixWorld).sub(o);
  expect(o.distanceTo(at)).toBeLessThan(1e-6);expect(thumb.distanceTo(V(0,0,-1))).toBeLessThan(1e-6);expect(cuff.distanceTo(elbow)).toBeLessThan(at.distanceTo(elbow)-.15);
  // Reached in from the right with the thumb ahead, a left palm faces down and a right one up.
  expect(Math.sign(palm.y)).toBe(left?-1:1);
 });
});
