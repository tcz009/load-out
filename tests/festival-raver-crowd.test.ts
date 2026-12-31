import {describe,it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {audienceMesh,type AudiencePosition} from '../src/render/event-scenery';
import {FestivalVisuals} from '../src/festival/festival-visuals';
import {PIT_Z} from '../src/festival/festival-layout';
const meshes=(g:T.Object3D)=>g.children as T.InstancedMesh[];
const digest=(g:T.Object3D)=>{const h=createHash('sha256');for(const m of meshes(g)){h.update(m.geometry.type+m.instanceMatrix.count);for(const a of [m.geometry.attributes.position.array,m.instanceMatrix.array,m.instanceColor!.array])h.update(Buffer.from(new Float32Array(a).buffer));}return h.digest('hex');};
const sample=():AudiencePosition[]=>Array.from({length:120},(_,i)=>({position:new T.Vector3((i%12)*.66,i%9?0:.2,Math.floor(i/12)*.69),seated:i%10===0,yaw:i%3?Math.PI:undefined}));
/** The festival's own crowd, built by the festival's own code. */
function festival(){const o=Object.create(FestivalVisuals.prototype);Object.assign(o,{people:[],crowd:new T.Group(),group:new T.Group(),disposables:[],stagePeople:[],borrowed:new Set()});o.createCrowds();return o as {people:{x:number;y:number;z:number;seated:boolean}[];audience:ReturnType<typeof audienceMesh>;disposables:unknown[]};}
describe('festival rave crowd',()=>{
 it('leaves every other audience exactly as it was',()=>{expect(digest(audienceMesh(sample(),77).group)).toBe('8d4a51c24aa4f32399f36323ca7ec78f7a64435ca1d9341f8842df9f4c92d217');});
 it('leaves the approved riverside crowd as it was, small ones and all',()=>{expect(digest(audienceMesh(sample(),77,'default',[.88,.24]).group)).toBe('5f65939e13cb824032bf714b8d62d746c4f485356622757e01b9925c4d4a4be7');expect(readFileSync('src/nye/riverside-scene.ts','utf8')).toContain("audienceMesh(people,31,'default',[.88,.24])");});
 it('dresses the real crowd in bounded draws, the same way every time',()=>{const a=festival(),b=festival();a.audience.reveal(1);const all=meshes(a.audience.group);
  expect(digest(a.audience.group)).toBe(digest(b.audience.group));expect(all.length).toBeLessThanOrEqual(12);expect(new Set(all.map(m=>m.material)).size).toBe(2);
  const triangles=all.reduce((n,m)=>n+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);expect(triangles/a.people.length).toBeLessThan(800);
  const colours=new Set<string>();const c=new T.Color(),top=all.find(m=>m.name==='raver-torso')!;for(let i=0;i<top.count;i++){top.getColorAt(i,c);colours.add(c.getHexString());}expect(colours.size).toBeGreaterThanOrEqual(10);
  for(const name of ['bucket','cap','shades','bag','band','glow','cone'])expect(all.find(m=>m.name==='raver-'+name)!.count).toBeGreaterThan(a.people.length*.08);});
 it('keeps everybody on their own spot and out of the pit',()=>{const f=festival(),m4=new T.Matrix4(),v=new T.Vector3();const count=meshes(f.audience.group).map(()=>0);let far=0,front=Infinity,low=Infinity;
  for(let n=1;n<=f.people.length;n++){f.audience.reveal(n/f.people.length+1e-9);const p=f.people[n-1];meshes(f.audience.group).forEach((m,k)=>{for(let i=count[k];i<m.count;i++){m.getMatrixAt(i,m4);const pos=m.geometry.attributes.position;for(let j=0;j<pos.count;j++){v.fromBufferAttribute(pos,j).applyMatrix4(m4);far=Math.max(far,Math.hypot(v.x-p.x,v.z-p.z));low=Math.min(low,v.y-p.y);if(!p.seated)front=Math.min(front,v.z);}}count[k]=m.count;});}
  expect(far).toBeLessThan(.503);expect(low).toBeGreaterThan(-.005);expect(front).toBeGreaterThan(PIT_Z+.60);});
 it('reveals whole people in order, from nobody to everybody',()=>{const all=sample(),full=audienceMesh(all,9,'field');expect(meshes(full.group).every(m=>m.count===0)).toBe(true);
  for(const n of [1,37,60,120]){full.reveal(n/120+1e-9);const part=audienceMesh(all.slice(0,n),9,'field');part.reveal(1);expect(meshes(full.group).map(m=>m.count)).toEqual(meshes(part.group).map(m=>m.count));expect(meshes(full.group).find(m=>m.name==='raver-shoe')!.count).toBe(n*2);}
  full.reveal(4);expect(meshes(full.group).every(m=>m.count===m.instanceMatrix.count)).toBe(true);full.reveal(-1);expect(meshes(full.group).every(m=>m.count===0)).toBe(true);});
 it('hands every shape, material and batch over for disposal once',()=>{const f=festival(),spy=vi.fn(),own=f.audience.owned as unknown as T.EventDispatcher<{dispose:object}>[];expect(new Set(own).size).toBe(own.length);for(const o of own){expect(f.disposables).toContain(o);o.addEventListener('dispose',spy);}
  const need=new Set<unknown>(meshes(f.audience.group).flatMap(m=>[m,m.geometry,m.material]));expect(new Set<unknown>(own)).toEqual(need);for(const o of f.audience.owned)o.dispose();expect(spy).toHaveBeenCalledTimes(own.length);});
 it('copes with an empty field',()=>{const none=audienceMesh([],1,'field');none.reveal(1);expect(meshes(none.group).every(m=>m.count===0)).toBe(true);});
});
