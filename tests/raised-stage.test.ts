import {readFileSync} from 'node:fs';
import {describe,it,expect,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {RAISED_STAGE_BATCHES,RAISED_STAGE_STOCK,RAISED_STAGE_SAVE,newRaisedStage,readRaisedStage,raisedStageStep,CREW_GROUND,CREW_WAY,alongWay} from '../src/truss/raised-stage-plan';
import {KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../src/festival/festival-kit';
/** How high a tread of the side access is, straight down at x. */
async function treads(){
 vi.stubGlobal('self',globalThis);const part=RAISED_STAGE_BATCHES.flatMap(b=>b.stock).find(p=>p.id==='festival-access-stairs')!,art=(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/assets/festival-kit/models/festival-access-stairs.glb')),'')).scene,w=new T.Group(),inner=new T.Group();
 inner.add(art);inner.rotation.set(...part.rotation!);w.add(inner);w.updateMatrixWorld(true);const b=new T.Box3().setFromObject(w),c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());inner.position.sub(new T.Vector3(c.x,b.min.y,c.z));w.scale.set(part.size![0]/d.x,part.size![1]/d.y,part.size![2]/d.z);w.position.set(...part.position);w.updateMatrixWorld(true);vi.unstubAllGlobals();
 return (x:number,z:number)=>new T.Raycaster(new T.Vector3(x,6,z),new T.Vector3(0,-1,0)).intersectObject(w,true)[0]?.point.y??0;
}
describe('Raised stage game checkpoints',()=>{
 it('has distinct native stock, foundations and braces before silver-edge platform, and motors before show',()=>{
  expect(RAISED_STAGE_BATCHES.map(b=>b.id)).toEqual(['foundations','frame','deck','truss','rig','dress','handover']);
  const ids=RAISED_STAGE_BATCHES.flatMap(b=>b.stock.map(p=>p.id));
  expect(ids).toContain('festival-diagonal');expect(ids).toContain('festival-deck-2x2');expect(ids).toContain('rig-chain-motor-heavy');expect(ids).toContain('festival-roof-scrim');
  for(const id of ids)expect(KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS]||FESTIVAL_MODEL_URLS[id as keyof typeof FESTIVAL_MODEL_URLS],id).toContain('.glb');
  expect(ids.length).toBe(RAISED_STAGE_STOCK);expect(RAISED_STAGE_STOCK).toBeGreaterThan(50);
 });
 it('rejects wrong stock, saves each checkpoint, completes once and rejects malformed saves',()=>{
  let state=newRaisedStage();const bad=raisedStageStep(state,'deck');expect(bad.state.step).toBe(0);expect(bad.state.mistakes).toBe(1);state=bad.state;
  for(const batch of RAISED_STAGE_BATCHES){const res=raisedStageStep(state,batch.id);expect(res.issue).toBe('');state=res.state;expect(readRaisedStage({getItem:k=>k===RAISED_STAGE_SAVE?JSON.stringify(state):null})).toEqual(state);}
  expect(state.completed).toBe(true);expect(raisedStageStep(state,'handover').state).toEqual(state);
  expect(readRaisedStage({getItem:()=>JSON.stringify({step:999,mistakes:0,completed:true})})).toEqual(newRaisedStage());
 });
 it('walks the two of them round and up the side access, never through the stage, each other or the one who stays',()=>{
  const far=(a:readonly number[],b:readonly number[])=>Math.hypot(a[0]-b[0],a[2]-b[2]);
  CREW_WAY.forEach((way,i)=>{expect(alongWay(way,0).at).toEqual(CREW_GROUND[i]);expect(alongWay(way,Infinity)).toMatchObject({at:way[way.length-1],there:true});});
  let last=CREW_WAY.map(w=>alongWay(w,0).at);
  for(let m=0;m<45;m+=.05){const now=CREW_WAY.map(w=>alongWay(w,m).at);
   now.forEach((p,i)=>{expect(Math.hypot(...p.map((n,k)=>n-last[i][k]))).toBeLessThan(.08);
    if(p[1]<2.03)expect(Math.abs(p[0])<3.94&&Math.abs(p[2])<3.35,`${i} at ${m.toFixed(2)} in the stage`).toBe(false);
    if(p[1]===0)expect(far(p,CREW_GROUND[2]),`${i} at ${m.toFixed(2)}`).toBeGreaterThan(.8);
    // Up and down only on the steps, between their rails.
    if(p[1]>0&&p[1]<2.03){expect(p[0]).toBeGreaterThan(3.92);expect(p[0]).toBeLessThan(7.21);expect(Math.abs(p[2]+.9)).toBeLessThan(.3);}});
   expect(far(now[0],now[1]),`apart at ${m.toFixed(2)}`).toBeGreaterThan(.8);last=now;}
 });
 it('has steps that go up to the deck, with their feet on the treads',async()=>{
  const at=await treads();expect(at(4.15,-.9)).toBeGreaterThan(1.8);expect(at(4.15,-.9)).toBeLessThan(2.035);expect(at(7,-.9)).toBeLessThan(.3);
  for(let m=0;m<45;m+=.05){const [x,y,z]=alongWay(CREW_WAY[0],m).at;if(x>4.1&&x<7.1&&y>0)expect(Math.abs(y-at(x,z)),`${x.toFixed(2)} m out`).toBeLessThan(.2);}
 });
});
