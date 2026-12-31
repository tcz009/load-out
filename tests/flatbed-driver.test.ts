import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CAB_UP,FLATBED_DRIVER,FlatbedDriver,type Driving} from '../src/forklift/flatbed-driver';
import {FORKLIFT_FLEET_MODEL} from '../src/render/fleet-glb';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {CREW_SKINS,WRIST,readCrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {game,tick} from './flatbed-play';
/** Somebody sits in every machine of the Flatbed Challenge, at its real wheel and levers. */
const FILE:Record<string,string>={F25:'counterbalance',E18:'compact-electric',H30:'heavy-duty',RT:'rough-terrain'},V=()=>new T.Vector3(),still:Driving={steer:0,speed:0,throttle:0,lift:0,tilt:0,shift:0};
const glb=async(code:string)=>{const b=readFileSync(`public/assets/models/forklifts/${FILE[code]}.glb`),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');return g.scene.getObjectByName(code)!;};
const model=async()=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[FLATBED_DRIVER])),''));
const POSES:[string,Partial<Driving>][]=[['straight',{}],['left',{steer:-1,speed:1,throttle:1}],['right',{steer:1,speed:1,throttle:1}],['up',{lift:1}],['down',{lift:-1}],['back',{tilt:1}],['forward',{tilt:-1}],['shift right',{shift:1}],['shift left',{shift:-1}],['reverse',{speed:-1,throttle:-1}],['reverse left',{steer:-1,speed:-1,throttle:-1}],['reverse right',{steer:1,speed:-1,throttle:-1}],['reverse, lift',{speed:-1,throttle:-1,lift:1}]];
describe('the driver in the Flatbed Challenge',()=>{
 it('the wheel in their hand goes round the way the machine turns',async()=>{
  const body=await glb('F25'),d=FlatbedDriver.seat(body,await model())!;
  for(const right of [1,-1]){const g=game(0);g.autoAssist=false;const was=g.fork.heading;for(let i=0;i<60;i++)tick(g,{throttle:1,steer:-right});for(let i=0;i<60;i++)d.sync({...still,steer:-g.fork.steer,speed:g.fork.speed},1/60);
   const turned=g.fork.heading-was;expect(Math.abs(turned)).toBeGreaterThan(.1);expect(Math.sign(d.snapshot().wheel),right>0?'to the right':'to the left').toBe(Math.sign(turned));}
  d.dispose();
 },60000);
 it('knows the cab of every machine a shift uses',()=>{for(const l of FORKLIFT_LEVELS)expect(CAB_UP,l.id).toHaveProperty(FORKLIFT_FLEET_MODEL[l.forkliftId]!);});
 for(const code of Object.keys(CAB_UP))it(code+': one hand on the knob, the other on the lever in use, head under the roof, looking back in reverse',async()=>{
  const body=await glb(code),up=CAB_UP[code]!,d=FlatbedDriver.seat(body,await model())!;expect(d,'seated').not.toBeNull();const bad:string[]=[],p=V(),facing:Record<string,number>={},wheel:Record<string,number>={};
  // Sat on the machine's own seat cushion, under its own roof, both read off the model.
  const roof=2.188+up;
  for(const [name,pose] of POSES){
   for(let i=0;i<200;i++)d.sync({...still,...pose},1/60);body.updateMatrixWorld(true);const s=d.snapshot(),at=(o:T.Vector3)=>o.setY(o.y+up),knob=at(d.controls.wheelKnob().at),lever=at(d.controls.leverGrip(s.selected??'lift'));
   const off=[d.skin.fist('L',V()).distanceTo(knob),d.skin.fist('R',V()).distanceTo(lever)];off.forEach((x,i)=>{if(x>.03)bad.push(`${name}: hand ${i} ${(x*1000).toFixed(0)} mm off`);});
   for(const w of [d.skin.wrist('L'),d.skin.wrist('R')])if(w>WRIST+.05)bad.push(`${name}: wrist ${w.toFixed(2)}`);
   let top=0;d.skin.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;for(let i=0,n=o.geometry.getAttribute('position').count;i<n;i++){o.getVertexPosition(i,p);top=Math.max(top,o.localToWorld(p).y);}});if(top>roof)bad.push(`${name}: head ${top.toFixed(3)} through the roof at ${roof.toFixed(3)}`);
   const f=new T.Vector3(0,0,1).applyQuaternion(d.skin.root.getObjectByName('head')!.getWorldQuaternion(new T.Quaternion()));facing[name]=Math.atan2(f.x,f.z);wheel[name]=s.wheel;
   if(pose.lift)expect(s.active,name).toBe('lift');if(pose.tilt)expect(s.active,name).toBe('tilt');if(pose.shift)expect(s.active,name).toBe('shift');
  }
  expect(bad).toEqual([]);
  // Seen from above the wheel goes round to the right for a right turn, and the driver looks that way.
  expect(wheel.right).toBeLessThan(-.4);expect(wheel.left).toBeGreaterThan(.4);expect(facing.right).toBeLessThan(facing.left!-.2);
  expect(Math.abs(facing.reverse!-facing.straight!),'looks back').toBeGreaterThan(1.3);
  // Windows are see-through, so that the driver is seen.
  body.traverse(o=>{if(o instanceof T.Mesh&&/glass/i.test((o.material as T.Material).name))expect((o.material as T.Material).opacity).toBeLessThan(.4);});
  // Nothing of the driver but the arms from the seat, and all of them again from outside.
  d.inside(true);expect(d.snapshot().bodyVisible).toBe(false);d.inside(false);expect(d.snapshot().bodyVisible).toBe(true);d.dispose();
 },60000);
});
