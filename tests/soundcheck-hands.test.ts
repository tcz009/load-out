import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import type {AudioEngine} from '../src/game/audio';
import {handsOf} from '../src/hoists/truss-cast';
import {SoundJob} from '../src/soundcheck/soundcheck-job';
import {DAY_COUNT,fresh,stepsOf} from '../src/soundcheck/soundcheck-plan';
import {SoundStage,V,type SoundArt,type SoundModels} from '../src/soundcheck/soundcheck-stage';
/** Rule for every job: a hand is within 20 mm of the thing it holds. Measured on what is drawn: from the middle of the closed
 * hand, and from its skin, to the nearest triangle of the lamp, its yoke, its clamp or its plug. Never to where the job sends the hand. */
const NEAR=.02,DT=1/30;
const glb=async(url:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+url.replace(/^(\.?\/)+/,''),import.meta.url))),'');
const quiet={getCrewPlaybackState:()=>null,getVoiceState:()=>({busy:false,active:false,currentEvent:null}),requestVoice:()=>null,stopVoice(){},playYard:async()=>true} as unknown as AudioEngine;
type Part='handle'|'clamp'|'plug'|'colour';
/** Every drawn triangle of one part of one lamp, in the world. */
function drawn(stage:SoundStage,lamp:number,part:Part){
 const out:T.Triangle[]=[],root=stage.scene.getObjectByName((part==='plug'?'mains-':part+'-')+lamp);if(!root)return out;root.updateWorldMatrix(true,true);
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=o.geometry as T.BufferGeometry,n=g.index?g.index.count:g.attributes.position.count,at=(i:number)=>V().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld);for(let i=0;i<n;i+=3)out.push(new T.Triangle(at(i),at(i+1),at(i+2)));});return out;
}
const Q=V(),away=(p:T.Vector3,tris:readonly T.Triangle[])=>{let d=9;for(const t of tris){t.closestPointToPoint(p,Q);d=Math.min(d,Q.distanceTo(p));}return d;};
/** In the middle of something round is as near as can be. */
const within=(p:T.Vector3,tris:readonly T.Triangle[])=>{const r=new T.Ray(p,V(.31,.83,.46).normalize());let n=0;for(const t of tris)if(r.intersectTriangle(t.a,t.b,t.c,false,Q))n++;return n%2===1;};
/** Every solid the lamp is drawn from, each a set of flat faces looking out. They are all boxes, rods and drums; the thin lead is left out. */
function solids(stage:SoundStage,lamp:number){
 const rig=stage.lights.rig(lamp),out:{near:T.Sphere;faces:T.Plane[];of:string}[]=[];rig.pan.updateWorldMatrix(true,true);
 rig.pan.traverse(o=>{if(!(o instanceof T.Mesh)||o.geometry instanceof T.TubeGeometry)return;const g=o.geometry as T.BufferGeometry,n=g.index?g.index.count:g.attributes.position.count,at=Array.from({length:n},(_,i)=>V().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld)),up=new Map<string,string>(),key=(v:T.Vector3)=>v.toArray().map(x=>x.toFixed(4)).join(),top=(k:string):string=>{let t=k;while(up.get(t)!==undefined&&up.get(t)!==t)t=up.get(t)!;return t;};
  for(let i=0;i<n;i+=3){const a=top(key(at[i]));for(const v of [at[i+1],at[i+2]])up.set(top(key(v)),a);}
  const bits=new Map<string,T.Vector3[][]>();for(let i=0;i<n;i+=3){const k=top(key(at[i])),t=[at[i],at[i+1],at[i+2]];(bits.get(k)??bits.set(k,[]).get(k)!).push(t);}
  for(const tris of bits.values()){const pts=tris.flat(),mid=pts.reduce((m,p)=>m.add(p),V()).divideScalar(pts.length),faces:T.Plane[]=[];for(const [a,b,c] of tris){const f=new T.Plane().setFromCoplanarPoints(a,b,c);if(!(f.normal.length()>.9))continue;if(f.distanceToPoint(mid)>0)f.negate();faces.push(f);}let of='lamp';for(let q:T.Object3D|null=o;q;q=q.parent)if(/^(handle|clamp|mains|colour)-/.test(q.name))of=q.name.split('-')[0];out.push({near:new T.Sphere().setFromPoints(pts),faces,of});}});return out;
}
/** How deep a point is in the nearest skin of a solid; nothing if it is outside. */
const sunk=(p:T.Vector3,s:{near:T.Sphere;faces:T.Plane[]})=>{if(!s.near.containsPoint(p))return 0;let d=9;for(const f of s.faces){const v=-f.distanceToPoint(p);if(v<=0)return 0;d=Math.min(d,v);}return d;};
/** The skin of one hand, fingers and all, where it is drawn, and whether it is the soft fold at the root of a finger. */
function skinOf(stage:SoundStage,side:'L'|'R'){
 const out:{p:T.Vector3;soft:boolean;bone:string}[]=[];stage.bodies.sound.actor.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||!o.visible||/_Far/.test(o.name))return;const names=o.skeleton.bones.map(b=>new RegExp('^(hand|index|middle|ring|pinky|thumb)\\d?'+side+'$').test(b.name)?b.name:''),i=o.geometry.attributes.skinIndex,w=o.geometry.attributes.skinWeight;if(!i)return;
  for(let v=0;v<i.count;v++){let sum=0,most=0,bone='',far=0;for(let k=0;k<4;k++){const n=names[i.getComponent(v,k)],q=w.getComponent(v,k);if(!n)continue;sum+=q;if(q>most){most=q;bone=n;}if(/[23][LR]$/.test(n))far+=q;}if(sum>.8)out.push({p:o.getVertexPosition(v,V()).applyMatrix4(o.matrixWorld),/* the palm and the first part of each finger give; past that nothing does */soft:far<.5,bone});}});return out;
}
describe('hands on a light, and the leads',()=>{
 const rows:{tag:string;side:'L'|'R';part:Part;middle:number;skin:number;turn:number;bend:number}[]=[];/** how near the two hands are to each other, and the face to the plug */const room:{tag:string;hands:number;face:number}[]=[];/** the deepest any skin goes into any part, for each hold */const deep=new Map<string,{hard:number;soft:number;at:string;fold:string}>();/** the tightest bend in any lead, as a radius in metres, and the lowest it goes */const bends:{r:number;low:number;tag:string}[]=[];
 beforeAll(async()=>{
  const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:64,height:64,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});vi.stubGlobal('document',{createElement:blank,createElementNS:blank});
  vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(url=>glb(url));const {loadSoundcheck}=await import('../src/soundcheck/soundcheck-stage'),l=await loadSoundcheck();
  for(let n=0;n<DAY_COUNT;n++)for(const [i,s] of stepsOf(n).entries()){if(s.do!=='light'||!s.fault)continue;
   const stage=new SoundStage(l.art as SoundArt,l.people as SoundModels,quiet,false),job=new SoundJob({...fresh(n),step:i},stage),cam=new T.PerspectiveCamera(50,.46,.1,100);stage.step(DT,{x:0,z:0});stage.scene.traverse(o=>{const run=o.userData.run as T.Vector3[]|undefined;if(!run)return;const c=new T.CatmullRomCurve3(run,false,'centripetal').getSpacedPoints(300);for(let k=4;k<c.length-4;k++){const u=c[k].clone().sub(c[k-4]),w=c[k+4].clone().sub(c[k]),r=(u.length()+w.length())/2/Math.max(1e-6,u.angleTo(w));bends.push({r,low:c[k].y,tag:n+' at '+c[k].toArray().map(x=>x.toFixed(2)).join()});}});let on=0,f=0;
   for(let t=0;t<90&&job.p.step===i&&!job.p.mended;t+=DT){const knob=job.crew(DT);if(knob===null&&!job.aim)job.hold=false;const was=job.aim?.clamp??0;job.advance(DT,knob);stage.step(DT,{x:0,z:0});if(job.stage!=='fix'||!stage.ready){on=0;continue;}stage.draw(DT,cam,844,false);
    // Let the hands arrive first; after that every sixth picture is measured.
    on+=DT;const going=!!job.aim&&job.hold&&!stage.onClamp;if(going)continue;const clamping=!!job.aim&&job.aim.clamp>was&&job.aim.clamp>0;if(on<.4||f++%6)continue;
    const want:[side:'L'|'R',part:Part][]=job.aim?[['L','handle'],['R','clamp']]:s.fault==='dead'?[['L','handle'],['R','plug']]:[['L','colour'],['R','colour']],tag=n+'.'+i+' '+s.fault+(clamping?' clamping':job.aim?' swinging':'');
    if(job.aim&&!clamping&&job.aim.clamp>0)continue;const turn=stage.scene.getObjectByName('clamp-'+job.lamp)?.rotation.x??0,all=solids(stage,job.lamp!);
    {const [r,q]=(['R','L'] as const).map(s=>skinOf(stage,s).filter((_,k)=>k%2===0));let near=9;for(const a of r)for(const b of q)near=Math.min(near,a.p.distanceTo(b.p));/* the face, and the back end of a plug with its lead */const face=stage.bodies.sound.skin.root.getObjectByName('head')!.getWorldPosition(V()).add(V(0,.1,0));let plug=9;stage.scene.getObjectByName('mains-'+job.lamp)!.traverse(o=>{if(o instanceof T.Mesh){const at=o.geometry.attributes.position;for(let k=0;k<at.count;k+=3)plug=Math.min(plug,V().fromBufferAttribute(at,k).applyMatrix4(o.matrixWorld).distanceTo(face));}});room.push({tag,hands:near,face:plug});}
    for(const [side,part] of want){const tris=drawn(stage,job.lamp!,part),skin=skinOf(stage,side),mid=stage.bodies.sound.skin.fist(side,V());rows.push({tag,side,part,turn,bend:handsOf(stage.bodies.sound.skin).bend[side==='R'?0:1]*180/Math.PI,middle:within(mid,tris)?0:away(mid,tris),skin:Math.min(...skin.filter((_,k)=>k%3===0).map(q=>away(q.p,tris)))});
     const d=deep.get(tag+' '+side)??{hard:0,soft:0,at:'',fold:''};for(const q of skin)for(const b of all){const v=sunk(q.p,b);if(q.soft){if(v>d.soft){d.soft=v;d.fold=q.bone+' in the '+b.of;}}else if(v>d.hard){d.hard=v;d.at=q.bone+' in the '+b.of;}}deep.set(tag+' '+side,d);}}
   stage.dispose();}
 },600000);
 afterAll(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
 it('are within 20 mm of the drawn part, on every kind of job',()=>{
  const worst=new Map<string,{middle:number;skin:number;n:number}>();for(const r of rows){const k=r.tag+' '+r.side+' '+r.part,w=worst.get(k)??{middle:0,skin:0,n:0};w.middle=Math.max(w.middle,r.middle);w.skin=Math.max(w.skin,r.skin);w.n++;worst.set(k,w);}
  const say=[...worst].map(([k,w])=>k+': middle '+(w.middle*1000).toFixed(0)+' mm, skin '+(w.skin*1000).toFixed(0)+' mm, '+w.n+' looks');process.stderr.write(say.join('\n')+'\n');
  for(const k of ['swinging','clamping','dead','colour'])expect(say.some(s=>s.includes(k)),k).toBe(true);expect([...worst].filter(([,w])=>w.middle>NEAR||w.skin>.005).map(([k,w])=>k+' '+(w.middle*1000).toFixed(0)+' / '+(w.skin*1000).toFixed(0)+' mm')).toEqual([]);
 });
 it('puts no finger or thumb more than 5 mm into anything, 8 mm in the soft fold at its root',()=>{const mm=(n:number)=>(n*1000).toFixed(1),all=[...deep].map(([k,d])=>k+': fingers '+mm(d.hard)+' mm '+d.at+', soft fold '+mm(d.soft)+' mm '+d.fold);process.stderr.write(all.join('\n')+'\n');expect(deep.size).toBeGreaterThan(9);expect([...deep].filter(([,d])=>d.hard>.005||d.soft>.008).map(([k])=>k)).toEqual([]);});
 it('bends no wrist more than 56 degrees',()=>{const most=new Map<string,number>();for(const r of rows)most.set(r.tag+' '+r.side,Math.max(most.get(r.tag+' '+r.side)??0,r.bend));process.stderr.write('wrists: '+[...most].map(([k,v])=>k+' '+v.toFixed(0)).join(', ')+'\n');expect(Math.max(...most.values())).toBeLessThan(56);});
 it('keeps the two hands off each other, and the plug and its lead out of the face',()=>{const least=new Map<string,[number,number]>();for(const r of room){const l=least.get(r.tag)??[9,9];least.set(r.tag,[Math.min(l[0],r.hands),Math.min(l[1],r.face)]);}process.stderr.write([...least].map(([k,v])=>k+': hands '+(v[0]*1000).toFixed(0)+' mm apart, face '+(v[1]*100).toFixed(0)+' cm').join('\n')+'\n');expect([...least].filter(([,v])=>v[0]<.008||v[1]<.22).map(([k])=>k)).toEqual([]);});
 it('turns the clamp as the bar fills',()=>{const t=rows.filter(r=>r.part==='clamp').map(r=>r.turn);expect(Math.max(...t)-Math.min(...t)).toBeGreaterThan(.5);});
 it('lets no lead bend sharper than a real one, or go under the boards',()=>{bends.sort((a,b)=>a.r-b.r);process.stderr.write('tightest lead: '+bends.slice(0,3).map(b=>(b.r*100).toFixed(1)+' cm '+b.tag).join('; ')+'\n');expect(bends.length).toBeGreaterThan(1000);expect(bends[0].r,bends[0].tag).toBeGreaterThan(.07);expect(Math.min(...bends.map(b=>b.low))).toBeGreaterThan(.008);});
});

/** What a hand can go into near it, each part of the picture on its own. A plain shape is known by its faces; a model that may be hollow by whether a point is really inside it. */
function near(stage:SoundStage,around:T.Box3){
 const out:{id:string;deep:(p:T.Vector3)=>number}[]=[];stage.scene.updateMatrixWorld(true);
 stage.scene.traverseVisible(o=>{if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh||/^(Tube|Torus|Plane|Circle|Ring)/.test(o.geometry.type))return;const m=o.material as T.Material;if(m.transparent&&m.depthWrite===false)return;const g=o.geometry as T.BufferGeometry;if(!g.boundingBox)g.computeBoundingBox();if(/* the sky */g.boundingBox!.getSize(V()).length()>60)return;if(!g.boundingBox!.clone().applyMatrix4(o.matrixWorld).intersectsBox(around))return;
  const names:string[]=[];for(let q:T.Object3D|null=o;q;q=q.parent)if(q.name)names.push(q.name);const gp=(g as unknown as {parameters?:Record<string,number>}).parameters??{},id=g.type.replace('Geometry','')+' '+['radiusTop','radius','width','height','depth'].map(k=>gp[k]).filter(n=>typeof n==='number').map(n=>n.toFixed(3)).join('/')+' '+names.slice(0,2).join(' of ')+(g.type==='BufferGeometry'?' '+new T.Box3().copy(g.boundingBox!).applyMatrix4(o.matrixWorld).getCenter(V()).toArray().map(x=>x.toFixed(1))+' size '+new T.Box3().copy(g.boundingBox!).applyMatrix4(o.matrixWorld).getSize(V()).toArray().map(x=>x.toFixed(2)):'');
  const n=g.index?g.index.count:g.attributes.position.count,at=(i:number)=>V().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld),tris:T.Triangle[]=[],tb=new T.Box3(),wide=around.clone().expandByScalar(.02);
  if(g.type!=='BufferGeometry'){const pts=Array.from({length:n},(_,i)=>at(i)),mid=pts.reduce((a,b)=>a.add(b),V()).divideScalar(n),faces:T.Plane[]=[];for(let i=0;i<n;i+=3){const f=new T.Plane().setFromCoplanarPoints(pts[i],pts[i+1],pts[i+2]);if(!(f.normal.length()>.9))continue;if(f.distanceToPoint(mid)>0)f.negate();faces.push(f);}const s={near:new T.Sphere().setFromPoints(pts),faces};out.push({id,deep:q=>sunk(q,s)});return;}
  // Hollow or not: count what a line crosses, three ways, and go by most of them.
  const ways=[V(.31,.9,.29),V(-.83,.4,.38),V(.2,-.45,-.87)].map(w=>w.normalize()),all:T.Triangle[]=[];for(let i=0;i<n;i+=3){const t=new T.Triangle(at(i),at(i+1),at(i+2));all.push(t);tb.setFromPoints([t.a,t.b,t.c]);if(tb.intersectsBox(wide))tris.push(t);}
  if(!tris.length)return;const lines=ways.map(w=>{/* only what lies along that way from the hand */const mid=around.getCenter(V()),r=around.getSize(V()).length()/2+.02;return all.filter(t=>{const c=t.a.clone().add(t.b).add(t.c).divideScalar(3),k=Math.max(c.distanceTo(t.a),c.distanceTo(t.b),c.distanceTo(t.c)),v=c.sub(mid),d=v.dot(w);return d>-r-k&&v.addScaledVector(w,-d).length()<r+k;});});
  const whole=g.boundingBox!.clone().applyMatrix4(o.matrixWorld),size=whole.getSize(V()),most=Math.min(size.x,size.y,size.z)/2;out.push({id,deep:q=>{if(!whole.containsPoint(q))return 0;const d=away(q,tris);if(d<.005||d>most)return 0;let yes=0;ways.forEach((w,k)=>{const ray=new T.Ray(q,w);let c=0;for(const t of lines[k])if(ray.intersectTriangle(t.a,t.b,t.c,false,V()))c++;if(c%2)yes++;});return yes>1?d:0;}});});return out;
}
describe('hands at the desk, on the plugs, on the mic and on a coil',()=>{
 const deep=new Map<string,{hard:number;soft:number;at:string;fold:string;bend:number;looks:number;gap:number;short:string}>(),under=new Map<string,number>(),/* every picture, not only the ones measured */bends=new Map<string,{b:number;at:string}>();let parts=0,done=0;
 beforeAll(async()=>{
  const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:64,height:64,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});vi.stubGlobal('document',{createElement:blank,createElementNS:blank});
  vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(url=>glb(url));const {loadSoundcheck}=await import('../src/soundcheck/soundcheck-stage'),l=await loadSoundcheck();
  for(let n=0;n<DAY_COUNT;n++){const stage=new SoundStage(l.art as SoundArt,l.people as SoundModels,quiet,false),job=new SoundJob(fresh(n),stage),cam=new T.PerspectiveCamera(50,.46,.1,100),seen=new Map<string,number>();let was='',on=0;
   for(let t=0;t<480&&!job.p.done;t+=DT){const knob=job.crew(DT);if(knob===null&&!job.aim)job.hold=false;job.advance(DT,knob);stage.playing=job.players;stage.at+=DT;stage.step(DT,{x:0,z:0});const w=stage.work,k=!w?stage.carrying?'carrying':'':w.kind==='fix'?w.task.fault+' '+w.task.ch:w.kind==='knob'?'knob '+w.ch:w.kind==='fader'?'fader':'';if(k!==was||w&&!stage.ready){was=k;on=0;}if(!k)continue;on+=DT;const c=seen.get(k)??0;if(c>=15||on<.02)continue;stage.draw(DT,cam,800,false);if(on>.4){const h=handsOf(stage.bodies.sound.skin);(['R','L'] as const).forEach((side,i)=>{const b=h.bend[i]*180/Math.PI,key=k+' '+side;if(b>(bends.get(key)?.b??0))bends.set(key,{b,at:'day '+n+' at '+(w?.kind==='fix'?w.task.value:w?.kind==='knob'||w?.kind==='fader'?w.turn:0).toFixed(2)});});}if(on<.5||Math.floor(on*3)===Math.floor((on-DT)*3))continue;seen.set(k,c+1);
    const sk=stage.bodies.sound.skin,h=handsOf(sk);(['R','L'] as const).forEach((side,i)=>{const skin=skinOf(stage,side),what=near(stage,new T.Box3().setFromPoints(skin.map(q=>q.p)));parts+=what.length;const key=k+' '+side,d=deep.get(key)??{hard:0,soft:0,at:'',fold:'',bend:0,looks:0,gap:0,short:''};d.looks++;d.bend=Math.max(d.bend,h.bend[i]*180/Math.PI);if(h.gap[i]>d.gap){d.gap=h.gap[i];const f=sk.fist(side,V()),sh=sk.root.getObjectByName('upperarm'+side)?.getWorldPosition(V())??V();d.short=[sk.actor.root.localToWorld(sk.grips[side].at.clone()).sub(f),f,sh].map(q=>q.toArray().map(x=>x.toFixed(3)).join()).join(' | ');}
     for(const b of what)for(const q of skin){const v=b.deep(q.p);if(q.soft){if(v>d.soft){d.soft=v;d.fold=q.bone+' in '+b.id;}}else if(v>d.hard){d.hard=v;d.at=q.bone+' in '+b.id;}}deep.set(key,d);
     if(sk.grips[side].hold==='flat'){let gap=9;for(const b of near(stage,new T.Box3().setFromPoints(skin.map(q=>q.p.clone().add(V(0,-.02,0)))))){for(const q of skin)for(const g of [.004,.008,.012,.02,.03,.05])if(g<gap&&b.deep(q.p.clone().add(V(0,-g,0)))>0)gap=g;}/* and the palm itself, not only the ends of the fingers */const top=sk.actor.root.localToWorld(sk.grips[side].at.clone()).y,palm=Math.min(...skin.filter(q=>/^(hand|index1|middle1|ring1)/.test(q.bone)).map(q=>q.p.y))-top;under.set(key,Math.max(under.get(key)??0,gap,palm));}});}
   if(job.p.done)done++;stage.dispose();}
 },900000);
 afterAll(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
 it('looks at every one of them',()=>{expect(done).toBe(DAY_COUNT);expect(deep.size).toBeGreaterThan(24);expect(parts).toBeGreaterThan(600);});
 it('puts no finger or thumb more than 5 mm into anything, 8 mm in the soft fold at its root',()=>{const mm=(n:number)=>(n*1000).toFixed(1);process.stderr.write([...deep].sort().map(([k,d])=>'S '+k+': fingers '+mm(d.hard)+' mm '+d.at+', soft fold '+mm(d.soft)+' mm '+d.fold+', wrist '+d.bend.toFixed(0)+', off its mark '+mm(d.gap)+' by '+d.short+' looks '+d.looks).join('\n')+'\n');expect([...deep].filter(([,d])=>d.hard>.005||d.soft>.008).map(([k])=>k)).toEqual([]);});
 it('bends no wrist more than 56 degrees at any of them',()=>{process.stderr.write('bent: '+[...bends].filter(([,d])=>d.b>48).map(([k,d])=>k+' '+d.b.toFixed(0)+' '+d.at).join(', ')+'\n');expect([...bends].filter(([,d])=>d.b>56).map(([k,d])=>k+' '+d.b.toFixed(0)+' '+d.at)).toEqual([]);});
 it('has every hand on what it holds, within 20 mm',()=>{expect([...deep].filter(([,d])=>d.gap>.02).map(([k,d])=>k+' '+(d.gap*1000).toFixed(0))).toEqual([]);});
 it('rests a flat hand on something, not in the air',()=>{process.stderr.write('flat: '+[...under].map(([k,v])=>k+' '+(v*1000).toFixed(0)).join(', ')+'\n');expect([...under].filter(([,v])=>v>.012).map(([k])=>k)).toEqual([]);});
});
