import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {human,pose} from '../src/barrier/barrier-shift';
import {ProperCrew,lensOf} from '../src/render/proper-crew';
import {CREW_SKINS,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
const glb=async(id:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[id])),''));
beforeAll(()=>{vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>null,width:0,height:0,style:{}})});});
afterAll(()=>vi.unstubAllGlobals());
const seen=(root:T.Object3D)=>{let n=0;root.traverseVisible(o=>{if(o instanceof T.Mesh)n++;});return n;};

describe('the finished crew in the older jobs',()=>{
 it('takes the place of the plain figure and goes where it goes',async()=>{
  const scene=new T.Scene(),plain=human('#fff','#fff',true);scene.add(plain.root);const crew=new ProperCrew([['jake',plain]],undefined,glb);await crew.ready;expect(crew.count).toBe(1);
  const a=crew.actor('jake')!,feet:T.Vector3[][]=[];
  for(let i=0;i<60;i++){plain.root.position.set(1+i*.025,.55,-2);plain.root.rotation.y=Math.PI/2;pose(plain,0,i>30);crew.update(1/60);feet.push(a.boots.map(b=>b.getWorldPosition(new T.Vector3())));}
  expect(seen(plain.root),'the plain figure is out of sight').toBe(0);expect(seen(a.root)).toBeGreaterThan(0);expect(a.root.position.distanceTo(plain.root.position)).toBeLessThan(1e-9);expect(a.root.scale.x).toBe(1);
  expect(a.posture.walking).toBe(true);expect(a.posture.reach,'hands come up to what they push').toBeGreaterThan(.95);
  // Going at 1.5 m/s, the foot on the ground stays where it is.
  let slip=0;for(let i=20;i<59;i++){const f=feet[i],g=feet[i+1],low=f[0].y<f[1].y?0:1;slip=Math.max(slip,Math.abs(g[low].x-f[low].x));}expect(slip).toBeLessThan(.02);
  plain.root.visible=false;crew.update(1/60);expect(a.root.visible).toBe(false);plain.root.visible=true;
  crew.aside();expect(seen(plain.root)).toBeGreaterThan(0);expect(a.root.parent).toBeNull();crew.update(1/60);expect(seen(plain.root)).toBe(0);
  crew.dispose();expect(seen(plain.root)).toBeGreaterThan(0);expect(scene.children).toEqual([plain.root]);
 },30000);
 it('bends down to what lies low and holds it at its own height',async()=>{
  const scene=new T.Scene(),plain=human('#fff','#fff',true);scene.add(plain.root);const crew=new ProperCrew([['colin',plain]],undefined,glb);await crew.ready;const a=crew.actor('colin')!,palms=()=>{a.root.updateWorldMatrix(true,true);return a.hands.map(h=>h.getWorldPosition(new T.Vector3()).y);};
  const go=(grip:number,crouch:number,carrying=true)=>{for(let i=0;i<90;i++){pose(plain,0,carrying);crew.hold(plain,grip,crouch);crew.update(1/60);}};
  go(.73,0);for(const y of palms())expect(Math.abs(y-.73)).toBeLessThan(.06);expect(a.posture.low).toBeLessThan(.01);go(.3,1);for(const y of palms())expect(Math.abs(y-.3)).toBeLessThan(.12);expect(a.posture.low).toBeGreaterThan(.2);
  go(.98,1,false);expect(a.posture.low,'stands up again with empty hands').toBeLessThan(.01);crew.dispose();
 },30000);
 it('leaves the plain figure when a model cannot be had',async()=>{
  const scene=new T.Scene(),plain=human('#fff','#fff',true);scene.add(plain.root);const crew=new ProperCrew([['lee',plain]],undefined,async()=>null);await crew.ready;crew.update(1/60);expect(crew.count).toBe(0);expect(seen(plain.root)).toBeGreaterThan(0);crew.dispose();
 });
 it('sees an upright view as big as it is, for choosing the lighter figure',()=>{
  const flat=new T.OrthographicCamera(-4,4,6,-6,.1,80);flat.position.set(9,9,9);flat.lookAt(0,0,0);const lens=lensOf(flat,new T.PerspectiveCamera()),away=lens.position.length();
  expect(2*Math.tan(T.MathUtils.degToRad(lens.fov)/2)*away/12).toBeCloseTo(1,1);
 });
 it('has nobody twice in one job',()=>{
  for(const f of ['power/power-crew','barrier/artic-unload-shift','barrier/logistics-shift','truss/raised-stage-job','stadium-exterior/exterior-scene']){
   for(const m of readFileSync('src/'+f+'.ts','utf8').matchAll(/new ProperCrew\((\[\[.*?\]\])/g)){const who=[...m[1].matchAll(/'(\w+)'/g)].map(x=>x[1]);expect(who.length).toBeGreaterThan(0);expect(new Set(who).size,f).toBe(who.length);}
  }
 });
});
