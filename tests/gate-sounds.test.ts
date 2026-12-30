import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,beforeEach,afterEach,describe,expect,it,vi} from 'vitest';
import type {JobAudio} from '../src/game/job-sound';
import {YARD_SOUNDS} from '../src/game/audio';
import {GUARD_DOG} from '../src/render/guard-dog';
import {BARK_GAP,BARK_TWICE,BARKS,GATE_SOUNDS,GateSounds,PANT,WHINES,WINGS,loudness,type DogHeard} from '../src/site-service/gate-sounds';
import {DOG_POST,GateDog,type DogWorld} from '../src/site-service/gate-dog';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const DT=1/30,EAR={x:0,y:0,z:0},AT={x:3,y:.6,z:0},isBark=(id:string)=>id===BARK_TWICE||(BARKS as readonly string[]).includes(id),isWhine=(id:string)=>(WHINES as readonly string[]).includes(id);
function rig(seed=3){
 let k=seed,now=0;const random=()=>{k=(k*16807+11)%2147483647;return k/2147483647;},shots:{id:string;volume:number;rate:number;at:number;signal?:AbortSignal}[]=[],loops:{id:string;volume:number;active:boolean}[]=[],state={speaking:false};
 const audio={get speaking(){return state.speaking;},playYard:async(id:string,o:{volume?:number;rate?:number;signal?:AbortSignal}={})=>{shots.push({id,volume:o.volume??1,rate:o.rate??1,at:now,signal:o.signal});return true;},
  startYardLoop:(id:string,o:{volume?:number}={})=>{const l={id,volume:o.volume??1,active:true};loops.push(l);return {id,ready:Promise.resolve(true),get active(){return l.active;},setRate(){},setVolume(v:number){l.volume=v;},stop(){l.active=false;}};}} as unknown as JobAudio;
 const g=new GateSounds(audio,random);let told=0;
 return {g,shots,loops,state,told:()=>told,barks:()=>shots.filter(s=>isBark(s.id)),live:()=>loops.filter(l=>l.active),
  run(seconds:number,dog:Partial<DogHeard>|null={},ear=EAR){for(let t=0;t<seconds-1e-9;t+=DT){now+=DT;vi.advanceTimersByTime(DT*1000);g.update(DT,ear,dog&&{at:AT,car:false,stranger:false,waiting:false,puffed:0,...dog},[],()=>{told++;});}}};
}
beforeEach(()=>{vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance']});});
afterEach(()=>{vi.useRealTimers();});
describe('the sounds at the gate',()=>{
 it('are all in the library, small, and only the panting goes round',()=>{for(const id of GATE_SOUNDS){const row=YARD_SOUNDS.find(s=>s.id===id)!;expect(row,id).toBeDefined();expect(row.loop,id).toBe(id===PANT);expect(readFileSync(new URL('../public/audio/packs/yard/'+row.file,import.meta.url)).length,id).toBeLessThan(260_000);}});
 it('the panting joins up with no click',()=>{const f=readFileSync(new URL('../public/audio/packs/yard/animal/dog_pant.wav',import.meta.url)),at=f.indexOf('data')+8,n=Math.floor((f.length-at)/2),s=(i:number)=>f.readInt16LE(at+i*2),steps:number[]=[];for(let i=1;i<n;i++)steps.push(Math.abs(s(i)-s(i-1)));steps.sort((a,b)=>a-b);expect(Math.abs(s(0)-s(n-1))).toBeLessThan(steps[Math.floor(steps.length*.99)]);});
 it('barks once or twice when a car comes in, and not again while it stands there',()=>{for(let seed=1;seed<25;seed++){const r=rig(seed);r.run(5);expect(r.shots).toEqual([]);r.run(120,{car:true});const b=r.barks();expect(b.length).toBeGreaterThan(0);expect(b.length).toBeLessThanOrEqual(2);expect(b[0].at).toBeLessThan(5.2);if(b[1]){expect(b[1].at-b[0].at).toBeLessThan(1.2);expect(b[1].id).not.toBe(b[0].id);}expect(r.told()).toBe(b.length);}});
 it('barks at a stranger',()=>{const r=rig();r.run(2);r.run(2,{stranger:true});expect(r.barks().length).toBeGreaterThan(0);});
 it('is never a barking machine, however many turn up',()=>{for(let seed=1;seed<8;seed++){const r=rig(seed);for(let i=0;i<150;i++){r.run(2,{car:true});r.run(2,{stranger:true});}const goes=r.barks().filter((b,i,a)=>!i||b.at-a[i-1].at>2);expect(goes.length).toBeGreaterThan(5);for(let i=1;i<goes.length;i++)expect(goes[i].at-goes[i-1].at).toBeGreaterThan(BARK_GAP[0]-1.5);}});
 it('whines now and then while it waits, and at no other time',()=>{const r=rig();r.run(300);expect(r.shots).toEqual([]);r.run(600,{waiting:true});const w=r.shots.filter(s=>isWhine(s.id));expect(w.length).toBe(r.shots.length);expect(w.length).toBeGreaterThan(5);expect(w.length).toBeLessThan(16);expect(new Set(w.map(s=>s.id)).size).toBe(2);});
 it('makes one noise at a time: no panting through a bark',()=>{const r=rig();r.run(2,{puffed:9});expect(r.live()).toHaveLength(1);r.run(.2,{puffed:9,car:true});expect(r.barks()).toHaveLength(1);expect(r.live()).toEqual([]);r.run(4,{puffed:9,car:true});expect(r.live()).toHaveLength(1);});
 it('pants while it is puffed, dying away, then stops',()=>{const r=rig();r.run(1,{puffed:6});expect(r.live().map(l=>l.id)).toEqual([PANT]);const full=r.live()[0].volume;r.run(.2,{puffed:.5});expect(r.live()[0].volume).toBeLessThan(full/2);r.run(.2);expect(r.live()).toEqual([]);});
 it('gives way to anybody talking: nothing starts, and what is sounding stops',()=>{
  const r=rig();r.run(1,{puffed:9});r.run(.1,{puffed:9,car:true});const bark=r.barks()[0];expect(bark.signal?.aborted).toBe(false);const n=r.shots.length;r.state.speaking=true;r.run(20,{puffed:9,car:true,waiting:true});r.run(20,{stranger:true});r.g.update(DT,EAR,null,[AT,AT]);
  expect(bark.signal?.aborted).toBe(true);expect(r.live()).toEqual([]);expect(r.shots).toHaveLength(n);
  const late=rig();late.state.speaking=true;late.run(1,{car:true});late.state.speaking=false;late.run(.2,{car:true});expect(late.barks().length).toBe(1);});
 it('is quieter further off, and gone in the end',()=>{let last=2;for(const x of [2,12,25,40,59]){const v=loudness(EAR,{x,y:0,z:0});expect(v).toBeLessThan(last);last=v;}expect(loudness(EAR,{x:2,y:0,z:0})).toBe(1);expect(loudness(EAR,{x:61,y:0,z:0})).toBe(0);
  const near=rig(),off=rig();near.run(1,{car:true});off.run(1,{car:true},{x:33,y:0,z:0});expect(off.barks()[0].volume).toBeLessThan(near.barks()[0].volume*.4);});
 it('a flock is a handful of claps, no two alike, not a wall of them',()=>{const r=rig();r.g.update(DT,EAR,null,Array.from({length:12},()=>AT));expect(r.shots.length).toBe(5);expect(new Set(r.shots.map(s=>s.id))).toEqual(new Set(WINGS));expect(new Set(r.shots.map(s=>s.rate)).size).toBe(5);for(let i=1;i<5;i++)expect(r.shots[i].volume).toBeLessThan(r.shots[i-1].volume);});
 it('is silent for good once the job is closed',()=>{const r=rig();r.run(1,{puffed:9});r.g.dispose();expect(r.live()).toEqual([]);const n=r.shots.length;r.run(60,{car:true,waiting:true,puffed:9});expect(r.shots).toHaveLength(n);expect(r.live()).toEqual([]);});
});
describe('what the dog gives away',()=>{
 let make:()=>Promise<T.Object3D>;beforeAll(()=>{const file=readFileSync(new URL('../public/'+GUARD_DOG,import.meta.url));make=async()=>(await new GLTFLoader().parseAsync(jimV3WithoutPictures(file),'')).scene;});
 const world=(o:Partial<DogWorld>={}):DogWorld=>({cars:[],guard:{x:-2.8,z:.75},people:[],atGate:false,home:null,solids:[],...o}),run=(g:GateDog,s:number,w:DogWorld)=>{for(let i=0;i<s*60;i++)g.update(1/60,w);};
 it('a car coming in and a visitor close by, but not a parked car or the crew',async()=>{const g=new GateDog(new T.Group(),await make()),by={x:DOG_POST.x+2,z:DOG_POST.z+1};
  run(g,.1,world({cars:[by],people:[by]}));expect(g.heard).toMatchObject({car:false,stranger:false,waiting:true,puffed:0});run(g,.1,world({cars:[by],coming:[by],atGate:true}));expect(g.heard).toMatchObject({car:true,waiting:false});run(g,.1,world({coming:[{x:0,z:30}],strangers:[by]}));expect(g.heard).toMatchObject({car:false,stranger:true});});
 it('puffs only once it has walked and sat down, and gets its breath back',async()=>{const g=new GateDog(new T.Group(),await make()),w=world({home:{x:-4.9,z:7.4},guard:{x:-4.1,z:6.6}});run(g,3,w);expect(g.dog.sitting).toBe(0);expect(g.heard.puffed).toBe(0);let most=0;for(let i=0;i<60*14;i++){g.update(1/60,w);most=Math.max(most,g.heard.puffed);}expect(most).toBeGreaterThan(8);run(g,16,w);expect(g.heard.puffed).toBe(0);expect(g.dog.pant).toBe(0);});
 it('the head goes with a bark and comes back',async()=>{const g=new GateDog(new T.Group(),await make()),head=()=>{g.dog.root.updateMatrixWorld(true);const o=g.dog.root.getObjectByName('head')!;return new T.Vector3(0,0,1).applyQuaternion(o.getWorldQuaternion(new T.Quaternion())).y;};run(g,3,world());const was=head();g.dog.bark();let up=0;for(let i=0;i<30;i++){g.update(1/60,world());up=Math.max(up,head()-was);}expect(up).toBeGreaterThan(.12);expect(Math.abs(head()-was)).toBeLessThan(.06);expect(g.dog.barking).toBe(0);});
});
