import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import type {AudioEngine} from '../src/game/audio';
import {SoundJob} from '../src/soundcheck/soundcheck-job';
import {DAY_COUNT,fresh,stepsOf} from '../src/soundcheck/soundcheck-plan';
import {SoundStage,V,type SoundArt,type SoundModels} from '../src/soundcheck/soundcheck-stage';
/** Rule for every job: a hand is within 20 mm of the thing it holds. Measured on what is drawn: from the middle of the closed
 * hand, and from its skin, to the nearest triangle of the lamp, its yoke, its clamp or its plug. Never to where the job sends the hand. */
const NEAR=.02,DT=1/30;
const glb=async(url:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+url.replace(/^(\.?\/)+/,''),import.meta.url))),'');
const quiet={getCrewPlaybackState:()=>null,getVoiceState:()=>({busy:false,active:false,currentEvent:null}),requestVoice:()=>null,stopVoice(){},playYard:async()=>true} as unknown as AudioEngine;
type Part='body'|'yoke'|'clamp'|'plug'|'colour';
/** Every drawn triangle of one part of one lamp, in the world. */
function drawn(stage:SoundStage,lamp:number,part:Part){
 const out:T.Triangle[]=[],rig=stage.lights.rig(lamp),root=part==='body'?rig.tilt.children[0]:part==='yoke'?rig.pan.children[0]:stage.scene.getObjectByName((part==='plug'?'mains-':part==='clamp'?'clamp-':'colour-')+lamp);if(!root)return out;root.updateWorldMatrix(true,true);
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=o.geometry as T.BufferGeometry,n=g.index?g.index.count:g.attributes.position.count,at=(i:number)=>V().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld);for(let i=0;i<n;i+=3)out.push(new T.Triangle(at(i),at(i+1),at(i+2)));});return out;
}
const Q=V(),away=(p:T.Vector3,tris:readonly T.Triangle[])=>{let d=9;for(const t of tris){t.closestPointToPoint(p,Q);d=Math.min(d,Q.distanceTo(p));}return d;};
/** In the middle of something round is as near as can be: only for the plug, which a hand closes round. */
const within=(p:T.Vector3,tris:readonly T.Triangle[])=>{const r=new T.Ray(p,V(.31,.83,.46).normalize());let n=0;for(const t of tris)if(r.intersectTriangle(t.a,t.b,t.c,false,Q))n++;return n%2===1;};
/** The skin of one hand, fingers and all, where it is drawn. */
function skinOf(stage:SoundStage,side:'L'|'R'){
 const out:T.Vector3[]=[];stage.bodies.sound.actor.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||!o.visible)return;const hand=o.skeleton.bones.map(b=>new RegExp('^(hand|index|middle|ring|little|pinky|thumb)\\d?'+side+'$').test(b.name)),i=o.geometry.attributes.skinIndex,w=o.geometry.attributes.skinWeight;if(!i)return;
  for(let v=0;v<i.count;v+=3){let s=0;for(let k=0;k<4;k++)if(hand[i.getComponent(v,k)])s+=w.getComponent(v,k);if(s>.8)out.push(o.getVertexPosition(v,V()).applyMatrix4(o.matrixWorld));}});return out;
}
describe('hands on a light, and the leads',()=>{
 const rows:{tag:string;side:'L'|'R';part:Part;middle:number;skin:number;turn:number;/** how far the deepest bit of the hand has sunk into the body, in millimetres */deep:number}[]=[];/** seconds the right hand is between the yoke and the clamp, holding neither */let between=0;/** the tightest bend in any lead, as a radius in metres, and the lowest it goes */const bends:{r:number;low:number;tag:string}[]=[];
 beforeAll(async()=>{
  const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:64,height:64,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});vi.stubGlobal('document',{createElement:blank,createElementNS:blank});
  vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(url=>glb(url));const {loadSoundcheck}=await import('../src/soundcheck/soundcheck-stage'),l=await loadSoundcheck();
  for(let n=0;n<DAY_COUNT;n++)for(const [i,s] of stepsOf(n).entries()){if(s.do!=='light'||!s.fault)continue;
   const stage=new SoundStage(l.art as SoundArt,l.people as SoundModels,quiet,false),job=new SoundJob({...fresh(n),step:i},stage),cam=new T.PerspectiveCamera(50,.46,.1,100);stage.step(DT,{x:0,z:0});stage.scene.traverse(o=>{const run=o.userData.run as T.Vector3[]|undefined;if(!run)return;const c=new T.CatmullRomCurve3(run,false,'centripetal').getSpacedPoints(300);for(let k=4;k<c.length-4;k++){const u=c[k].clone().sub(c[k-4]),w=c[k+4].clone().sub(c[k]),r=(u.length()+w.length())/2/Math.max(1e-6,u.angleTo(w));bends.push({r,low:c[k].y,tag:n+' at '+c[k].toArray().map(x=>x.toFixed(2)).join()});}});let on=0,f=0,gone=0;
   for(let t=0;t<90&&job.p.step===i&&!job.p.mended;t+=DT){const knob=job.crew(DT);if(knob===null&&!job.aim)job.hold=false;const was=job.aim?.clamp??0;job.advance(DT,knob);stage.step(DT,{x:0,z:0});if(job.stage!=='fix'||!stage.ready){on=0;continue;}stage.draw(DT,cam,844,false);
    // Let the hands arrive first; after that every sixth picture is measured.
    on+=DT;const going=!!job.aim&&job.hold&&!stage.onClamp;gone=going?gone+DT:0;between=Math.max(between,gone);if(going)continue;const clamping=!!job.aim&&job.aim.clamp>was&&job.aim.clamp>0;if(on<.4||f++%6)continue;
    const want:[side:'L'|'R',part:Part][]=job.aim?[['L','body'],['R',clamping?'clamp':'yoke']]:s.fault==='dead'?[['L','body'],['R','plug']]:[['L','body'],['R','colour']],tag=n+'.'+i+' '+s.fault+(clamping?' clamping':job.aim?' swinging':'');
    if(job.aim&&!clamping&&job.aim.clamp>0)continue;const turn=stage.scene.getObjectByName('clamp-'+job.lamp)?.rotation.x??0;
    for(const [side,part] of want){const tris=drawn(stage,job.lamp!,part),skin=skinOf(stage,side);const back=stage.lights.rig(job.lamp!).tilt,deep=part==='body'&&s.fault!=='colour'?Math.max(0,...skin.map(p=>back.worldToLocal(p.clone())).filter(p=>p.z>-.23&&p.z<.16).map(p=>(.097-Math.hypot(p.x,p.y))*1150)):0;rows.push({tag,side,part,turn,deep,middle:part==='plug'&&within(stage.bodies.sound.skin.fist(side,V()),tris)?0:away(stage.bodies.sound.skin.fist(side,V()),tris),skin:Math.min(...skin.map(p=>away(p,tris)))});}}
   stage.dispose();}
 },600000);
 afterAll(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
 it('are within 20 mm of the drawn part, on every kind of job',()=>{
  const worst=new Map<string,{middle:number;skin:number;n:number}>();for(const r of rows){const k=r.tag+' '+r.side+' '+r.part,w=worst.get(k)??{middle:0,skin:0,n:0};w.middle=Math.max(w.middle,r.middle);w.skin=Math.max(w.skin,r.skin);w.n++;worst.set(k,w);}
  const say=[...worst].map(([k,w])=>k+': middle '+(w.middle*1000).toFixed(0)+' mm, skin '+(w.skin*1000).toFixed(0)+' mm, '+w.n+' looks');process.stderr.write(say.join('\n')+'\n');
  for(const k of ['swinging','clamping','dead','colour'])expect(say.some(s=>s.includes(k)),k).toBe(true);expect([...worst].filter(([,w])=>w.middle>NEAR||w.skin>.005).map(([k,w])=>k+' '+(w.middle*1000).toFixed(0)+' / '+(w.skin*1000).toFixed(0)+' mm')).toEqual([]);
 });
 it('lies round the back end of the lamp, not in it',()=>{const d=Math.max(...rows.map(r=>r.deep));process.stderr.write('deepest in the lamp: '+d.toFixed(0)+' mm\n');expect(d).toBeLessThan(36);});
 it('goes from the yoke to the clamp without hanging about, and the clamp waits for it',()=>{expect(between).toBeGreaterThan(0);expect(between).toBeLessThan(.5);});
 it('turns the clamp as the bar fills',()=>{const t=rows.filter(r=>r.part==='clamp').map(r=>r.turn);expect(Math.max(...t)-Math.min(...t)).toBeGreaterThan(.5);});
 it('lets no lead bend sharper than a real one, or go under the boards',()=>{bends.sort((a,b)=>a.r-b.r);process.stderr.write('tightest lead: '+bends.slice(0,3).map(b=>(b.r*100).toFixed(1)+' cm '+b.tag).join('; ')+'\n');expect(bends.length).toBeGreaterThan(1000);expect(bends[0].r,bends[0].tag).toBeGreaterThan(.07);expect(Math.min(...bends.map(b=>b.low))).toBeGreaterThan(.008);});
});
