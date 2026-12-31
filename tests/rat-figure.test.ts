import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {MOUTH,NOSE,RatFigure,SITE_RAT} from '../src/render/rat-figure';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const file=readFileSync(process.env.RAT_GLB??new URL('../public/'+SITE_RAT,import.meta.url)),DT=1/60;let make:()=>Promise<T.Object3D>;
beforeAll(()=>{make=async()=>(await new GLTFLoader().parseAsync(jimV3WithoutPictures(file),'')).scene;});
/** The lowest drawn point of some of the rat, given the bones it hangs on; all of it if none are named. */
const lowest=(r:RatFigure,only?:string)=>{r.root.updateMatrixWorld(true);let low=9;const v=new T.Vector3();r.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||o.parent!.name.startsWith('RatFar')||o.name.startsWith('RatFar'))return;o.skeleton.update();const j=o.geometry.attributes.skinIndex;for(let i=0;i<o.geometry.attributes.position.count;i++){if(only&&!o.skeleton.bones[j.getX(i)].name.startsWith(only))continue;low=Math.min(low,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y);}});return low;};
const FEET=['toesL','toesR','fingersL','fingersR'];
/** Moves it about and gives the worst slide of a foot that is down, the lowest points, and the fastest any part of the back turns. */
function go(r:RatFigure,seconds:number,top:number,round:number,ramp=.35){let slide=0,off=0,low=9,tail=9,lifted=0;const was=FEET.map(()=>null as T.Vector3|null);
 for(let i=0;i<seconds/DT;i++){const get=Math.min(1,i*DT/ramp);r.root.rotation.y+=round*get*DT;r.root.position.x+=Math.sin(r.root.rotation.y)*top*get*DT;r.root.position.z+=Math.cos(r.root.rotation.y)*top*get*DT;r.update(DT);r.root.updateMatrixWorld(true);
  r.feet.forEach((f,k)=>{const q=r.where(FEET[k],(r as unknown as {rest:Map<string,T.Vector3>}).rest.get(FEET[k])!),o=was[k];lifted=Math.max(lifted,f.lift);if(f.down){off=Math.max(off,Math.hypot(q.x-f.at.x,q.z-f.at.z));if(o)slide=Math.max(slide,Math.hypot(q.x-o.x,q.z-o.z));}was[k]=f.down?q.clone():null;});
  if(i%5===0){low=Math.min(low,lowest(r));tail=Math.min(tail,lowest(r,'tail'));}}return {slide,off,low,tail,lifted};}
describe('the site rat',()=>{
 it('is light enough for a phone, and has a lighter one for further off',()=>{const j=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString()),tri=(n:string)=>j.meshes.find((m:{name:string})=>m.name===n).primitives.reduce((a:number,p:{indices:number})=>a+j.accessors[p.indices].count/3,0);
  expect(file.length).toBeLessThanOrEqual(400*1024);expect(tri('Rat')).toBeLessThan(6200);expect(tri('RatFar')).toBeLessThan(2000);expect(tri('RatFar')).toBeGreaterThan(500);});
 it.each([['creeping',.12,0],['a quick walk',.3,.5],['the bounding run',1.4,0],['the run round a corner',1.4,2.5],['turning on the spot',0,2.5]])('%s: no foot slides, nothing goes through the ground',async(_n,speed,spin)=>{
  const r=go(new RatFigure(await make()),4,speed,spin);console.log(_n,JSON.stringify(r));expect(r.slide).toBeLessThan(.0015);expect(r.off).toBeLessThan(.004);expect(r.low).toBeGreaterThan(-.004);expect(r.tail).toBeGreaterThan(-.0005);expect(r.lifted).toBeGreaterThan(.005);});
 it('stops square, without sliding in',async()=>{const r=new RatFigure(await make());go(r,1.13,1.4,0);const a=go(r,1.5,0,0);expect(a.slide).toBeLessThan(.0015);const h=r.root.position.z;for(const f of r.feet)expect(Math.abs(f.at.z-h)).toBeLessThan(.09);});
 it('sits up with both hands on the chip and the chip at its mouth, tail on the ground, and gets down again',async()=>{const r=new RatFigure(await make());r.sit=true;r.food=1;const down=go(r,1.5,0,0);expect(r.sitting).toBe(1);console.log('sitting down',JSON.stringify(down));expect(down.tail).toBeGreaterThan(-.0005);expect(down.low).toBeGreaterThan(-.006);
  const chip=r.root.getObjectByName('Chip')!,at=chip.getWorldPosition(new T.Vector3()),q=chip.getWorldQuaternion(new T.Quaternion()),end=new T.Vector3(0,0,.02).applyQuaternion(q).add(at),axis=new T.Vector3(0,0,1).applyQuaternion(q);expect(end.distanceTo(r.where('head',MOUTH))).toBeLessThan(.008);
  for(const n of ['handL','handR','fingersL','fingersR']){const p=r.where(n,(r as unknown as {rest:Map<string,T.Vector3>}).rest.get(n)!).sub(at);p.addScaledVector(axis,-p.dot(axis));console.log(n,p.length().toFixed(4));if(n.startsWith('fingers'))expect(p.length()).toBeLessThan(.013);}
  r.sit=false;r.food=0;const up=go(r,1.5,0,0);expect(up.low).toBeGreaterThan(-.006);expect(r.sitting).toBe(0);});
 it('sniffs with its nose just off the ground, never in it',async()=>{const r=new RatFigure(await make());r.sniff=true;go(r,1.2,0,0);for(let i=0;i<200;i++){r.update(DT);r.root.updateMatrixWorld(true);const y=r.where('head',NOSE).y;expect(y).toBeGreaterThan(.004);expect(y).toBeLessThan(.02);}const w=go(r,2,.08,0);expect(w.low).toBeGreaterThan(-.004);});
 it('keeps its ears and tail alive when it stands still',async()=>{const r=new RatFigure(await make()),seen=new Set<string>();for(let i=0;i<300;i++){r.update(DT);r.root.updateMatrixWorld(true);seen.add(r.where('tail7').toArray().map(v=>Math.round(v*200)).join());}expect(seen.size).toBeGreaterThan(3);});
 it('costs little to pose',async()=>{const r=new RatFigure(await make());for(let i=0;i<200;i++)r.update(DT);const a=performance.now();for(let i=0;i<1000;i++){r.root.position.z+=1.4*DT;r.update(DT);}const ms=(performance.now()-a)/1000;console.log('ms for one rat',ms.toFixed(4));expect(ms).toBeLessThan(.5);});
});
