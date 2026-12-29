import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {BALL,GUARD_DOG,GuardDog} from '../src/render/guard-dog';
import {DOG_POST,GateDog,type DogWorld} from '../src/site-service/gate-dog';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const file=readFileSync(new URL('../public/'+GUARD_DOG,import.meta.url)),DT=1/60;let make:()=>Promise<T.Object3D>;
beforeAll(()=>{make=async()=>(await new GLTFLoader().parseAsync(jimV3WithoutPictures(file),'')).scene;});
const bone=(d:GuardDog,n:string)=>{d.root.updateMatrixWorld(true);let b:T.Object3D|undefined;d.root.traverse(o=>{if(o.name.replace('.','')===n)b=o;});return b!.getWorldPosition(new T.Vector3());};
/** The lowest drawn point of the whole dog. */
const lowest=(d:GuardDog)=>{d.root.updateMatrixWorld(true);let low=9;const v=new T.Vector3();d.root.traverse(o=>{if(o instanceof T.SkinnedMesh){o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i+=3)low=Math.min(low,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y);}});return low;};
/** The ball of a paw. */
const ballOf=(d:GuardDog,n:string)=>{d.root.updateMatrixWorld(true);let b:T.Object3D|undefined;d.root.traverse(o=>{if(o.name.replace('.','')===n)b=o;});return b!.localToWorld((n.startsWith('hand')?BALL.front:BALL.back).clone());};
const TIPS=['handL','handR','footL','footR'];
/** Walks it about and gives the worst slide of a paw that is down, how far any paw is off its place, and the lowest point. */
const go=(d:GuardDog,seconds:number,top:number,round:number)=>{let slide=0,off=0,low=9,lifted=0;const was=TIPS.map(()=>null as T.Vector3|null);
 for(let i=0;i<seconds/DT;i++){const get=Math.min(1,i*DT/.5),speed=top*get,spin=round*get;d.root.rotation.y+=spin*DT;d.root.position.x+=Math.sin(d.root.rotation.y)*speed*DT;d.root.position.z+=Math.cos(d.root.rotation.y)*speed*DT;d.update(DT);
  d.paws.forEach((p,k)=>{const q=ballOf(d,TIPS[k]);if(p.lift===0)off=Math.max(off,Math.abs(Math.hypot(q.x-p.at.x,q.z-p.at.z)-(k<2?.095:.076)));lifted=Math.max(lifted,p.lift);const o=was[k];if(o&&p.lift===0)slide=Math.max(slide,Math.hypot(q.x-o.x,q.z-o.z));was[k]=p.lift===0?q.clone():null;});if(i%10===0)low=Math.min(low,lowest(d));}
 return {slide,off,low,lifted};};
describe('the guard dog',()=>{
 it('is light enough for a phone and can blink',()=>{const j=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());expect(file.length).toBeLessThan(1_200_000);expect(j.accessors[j.meshes[0].primitives[0].indices].count/3).toBeLessThan(14_000);expect(j.meshes[0].extras.targetNames).toContain('blink');});
 it.each([['a slow walk',.6,0],['a walk',1.1,0],['a trot',2.2,0],['a walk round a corner',.9,1],['turning on the spot',0,1.4]])('plants its paws on %s and keeps out of the ground',async(_n,speed,spin)=>{
  const r=go(new GuardDog(await make()),4,speed,spin);expect(r.slide).toBeLessThan(.012);expect(r.off).toBeLessThan(.03);expect(r.low).toBeGreaterThan(-.02);expect(r.lifted).toBeGreaterThan(.04);});
 it('sits and gets up with nothing through the ground, and stands square again',async()=>{
  const d=new GuardDog(await make()),up=bone(d,'hips').y;let low=9;d.sit=true;for(let i=0;i<240;i++){d.update(DT);if(i%8===0)low=Math.min(low,lowest(d));}expect(d.sitting).toBe(1);expect(bone(d,'hips').y).toBeLessThan(up*.55);expect(bone(d,'head').y).toBeGreaterThan(.5);
  d.glad=1;for(let i=0;i<120;i++){d.update(DT);if(i%8===0)low=Math.min(low,lowest(d));}d.sit=false;for(let i=0;i<240;i++){d.update(DT);if(i%8===0)low=Math.min(low,lowest(d));}expect(low).toBeGreaterThan(-.02);expect(Math.abs(bone(d,'hips').y-up)).toBeLessThan(.02);});
 it('looks at what it is told to, never past what a neck can do',async()=>{const d=new GuardDog(await make()),turn=()=>{d.root.updateMatrixWorld(true);let h:T.Object3D|undefined;d.root.traverse(o=>{if(o.name==='head')h=o;});const f=new T.Vector3(0,0,1).applyQuaternion(h!.getWorldQuaternion(new T.Quaternion()));return Math.atan2(f.x,f.z);};
  d.watch=new T.Vector3(3,1,3);for(let i=0;i<120;i++)d.update(DT);expect(turn()).toBeCloseTo(Math.PI/4,1);d.watch=new T.Vector3(3,1,-1.5);for(let i=0;i<120;i++)d.update(DT);expect(turn()).toBeLessThan(1.35);});
});
describe('the dog on the gate',()=>{
 const world=(o:Partial<DogWorld>={}):DogWorld=>({cars:[],guard:{x:-2.8,z:.75},people:[],atGate:false,home:null,solids:[],...o}),run=(g:GateDog,s:number,w:DogWorld)=>{for(let i=0;i<s/DT;i++)g.update(DT,w);};
 it('sits, gets up for a car at the gate, sits again, and comes over at the end',async()=>{
  const g=new GateDog(new T.Group(),await make());run(g,2,world());expect(g.dog.sitting).toBe(1);run(g,2,world({atGate:true,cars:[{x:0,z:3.2}]}));expect(g.dog.sitting).toBe(0);expect(g.walk.x).toBe(DOG_POST.x);run(g,2,world());expect(g.dog.sitting).toBe(1);
  run(g,14,world({home:{x:-4.9,z:7.4},guard:{x:-4.1,z:6.6},solids:[{id:'cage',x:-6,z:4,halfX:.8,halfZ:.7}]}));expect(Math.hypot(g.walk.x+4.9,g.walk.z-7.4)).toBeLessThan(.1);expect(g.dog.sitting).toBe(1);});
});
