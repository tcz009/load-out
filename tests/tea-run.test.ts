import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {ROSA_SPOT,TEA,TEA_BACK,TEA_FROM,TEA_TO,TEA_WALK,openVan,teaMotion} from '../src/barrier/tea-run';
import {FESTIVAL_VENDORS} from '../src/barrier/working-site-visuals';
import {siteDriveAllowed} from '../src/barrier/working-site-plan';
import {crewLineAt} from '../src/game/crew-chat';
import {STEPS} from '../src/render/crew-steps';

const near=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
/** Every frame of the whole run: over to the van, a wait for the hello, and back for two mouthfuls. */
const frames=[...Array(Math.ceil((TEA_WALK+2)*60))].map((_,i)=>teaMotion(i/60,-1)).concat([...Array(Math.ceil((TEA_BACK+24)*60))].map((_,i)=>teaMotion(TEA_WALK,i/60)));

// The menu board is painted on a canvas.
beforeAll(()=>{vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})});});

describe('Tea run',()=>{
 it('keeps Terry out of the driving lanes, the van and the staff cabin',()=>{
  const [,vx,vz]=FESTIVAL_VENDORS[0],[,cx,cz]=FESTIVAL_VENDORS[5];
  for(const m of frames){expect(siteDriveAllowed({x:m.x,z:m.z})).toBe(false);
   expect(Math.abs(m.x-vx)>3.41+.25||m.z-vz>=1.45+.2).toBe(true);expect(Math.abs(m.x-cx)>1.5+.25||Math.abs(m.z-cz)>1.37+.25).toBe(true);}
 });
 it('walks at a walking pace, turns no faster than anybody else, and nothing jumps',()=>{
  for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];
   expect(Math.hypot(b.x-a.x,b.z-a.z)*60).toBeLessThan(1.45);expect(near(a.yaw,b.yaw)*60).toBeLessThan(STEPS.turn*1.8);
   expect(a.hand.distanceTo(b.hand)).toBeLessThan(.06);if(a.cupShown&&b.cupShown)expect(a.cup.distanceTo(b.cup)).toBeLessThan(.06);expect(Math.abs(a.reach-b.reach)).toBeLessThan(.06);expect(Math.abs(a.rosa.reach-b.rosa.reach)).toBeLessThan(.06);}
 });
 it('faces the van to be served, and lets go only once the other has not got it',()=>{
  const at=teaMotion(TEA_WALK,TEA.take);expect(Math.cos(at.yaw)).toBeLessThan(-.99);expect([at.x,at.z]).toEqual([TEA_TO.x,TEA_TO.z]);
  expect(Math.abs(at.x-ROSA_SPOT.x)).toBeLessThan(.3);
  // Near enough for an arm: neither of them has to fold in half.
  expect(Math.hypot(at.hand.x-at.x,at.hand.z-at.z)).toBeLessThan(.7);expect(Math.hypot(at.cup.x-ROSA_SPOT.x,at.cup.z-ROSA_SPOT.z)).toBeLessThan(.55);expect(at.cup.distanceTo(at.hand)).toBeLessThan(.001);expect(at.rosa.reach).toBe(0);
  const set=teaMotion(TEA_WALK,TEA.down+.05);expect(set.cup.y).toBeCloseTo(1.312,2);expect(set.reach).toBeLessThan(.05);
 });
 it('keeps the hand and the cup over the counter, never through it',()=>{
  const edge=FESTIVAL_VENDORS[0][2]+1.45,top=1.262;
  for(const m of frames){if(m.reach>.6&&m.hand.z<edge+.04)expect(m.hand.y).toBeGreaterThan(top+.04);if(m.cupShown&&m.cup.z>FESTIVAL_VENDORS[0][2]+.8&&m.cup.z<edge+.04)expect(m.cup.y-.05).toBeGreaterThan(top-.002);}
 });
 it('goes back where it came from with the tea and drinks some',()=>{
  const last=teaMotion(TEA_WALK,TEA_BACK+30);expect(Math.hypot(last.x-TEA_FROM.x,last.z-TEA_FROM.z)).toBeLessThan(.01);expect(frames.some(m=>m.sip>.99)).toBe(true);
  for(const m of frames)if(m.walking)expect(m.sip).toBe(0);
 });
 it('uses the line that is about tea',()=>{expect(crewLineAt('main-stage','tea')).toBe('rosa-hello');});
 it('opens a hatch you can see through, in the real van',()=>{
  // The loader calls an unnamed mesh by its number, so the body and the two black panels must keep their places in the file.
  const b=readFileSync(new URL('../public/assets/festival-kit/models/festival-burger-van.glb',import.meta.url)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as {meshes:{name?:string;primitives:{attributes:{POSITION:number}}[]}[];accessors:{min:number[];max:number[]}[]};
  const size=(n:number)=>{const a=j.accessors[j.meshes[n].primitives[0].attributes.POSITION];return a.max.map((v,i)=>v-a.min[i]);};
  expect(j.meshes.every(m=>!m.name)).toBe(true);expect(size(4).map(v=>+v.toFixed(1)).sort()).toEqual([2.2,2.2,4.8]);for(const n of [5,6])expect(Math.min(...size(n))).toBeLessThan(.06);
  const van=new T.Group();for(const n of ['mesh_4','mesh_5','mesh_6']){const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:'#a02020'}));m.name=n;van.add(m);}
  expect(openVan(van)).toBe(true);van.updateMatrixWorld(true);const ray=new T.Raycaster(new T.Vector3(4,1.9,-.95),new T.Vector3(-1,0,0)),seen=ray.intersectObject(van.getObjectByName('open-van')!,true)[0];
  expect(seen.point.x).toBeLessThan(-.7);expect(van.getObjectByName('mesh_4')!.visible).toBe(false);
 });
});
