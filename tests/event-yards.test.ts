/** Red Can, Folding Kit and Sort It Out scenery: real approved models, real
 * sizes, each job's own cameras. It proves nothing stands in the job, blocks the
 * view or hides the crew. How it looks still needs a person and the running game. */
import {beforeAll,describe,expect,it} from 'vitest';import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import fs from 'node:fs';
import {FOLDING_YARD,RED_CAN_YARD,SORTING_YARD,YARD_PROP_URLS,loadYardDressing,yardLight,type EventYard} from '../src/site-service/event-yard';
import * as R from '../src/site-service/red-can-plan';import * as F from '../src/site-service/yellow-folding-plan';import * as S from '../src/site-service/sort-cage-round-plan';
import {RedCanShift} from '../src/site-service/red-can-shift';import {YellowFoldingShift} from '../src/site-service/yellow-folding-shift';import {SortCageRoundShift} from '../src/site-service/sort-cage-round-shift';
const file=(url:string)=>'public/'+url.replace(/^.*?(assets\/)/,'$1').replace(/\?.*/,'');
const load=async(url:string)=>{const b=fs.readFileSync(file(url));return (await new GLTFLoader().register(()=>({name:'EXT_texture_webp'/* headless: no picture is decoded, PNG or WebP */,loadTexture:async()=>new T.Texture()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);type P={x:number;z:number};
type Job={yard:EventYard;shift:{prototype:object};work:{x0:number;x1:number;z0:number;z1:number};solids:{x:number;z:number;halfX:number;halfZ:number}[];crew:P[];site:T.Vector3;zoom:number;phone:T.Vector3;wide:T.Vector3;labels:string[];paint:number};
const jobs:Record<string,Job>={
 'Red Can Round':{yard:RED_CAN_YARD,shift:RedCanShift,work:{x0:-4.6,x1:6,z0:-2.5,z1:2.9},solids:R.redSolids(R.initialRedRound()),crew:[R.CREW_HOME,R.RACK_STAND,R.DEPOT_STAND,R.MACHINE_STAND,{x:R.RACK_STAND.x,z:2},{x:R.DEPOT_STAND.x,z:2},{x:R.MACHINE_STAND.x,z:2}],site:V(.1,.65,.2),zoom:.53,phone:V(5.7,10,11),wide:V(7,8,8.5),labels:['CAN STORE','FUEL POINT','GENERATOR SERVICE'],paint:12},
 'Folding Kit':{yard:FOLDING_YARD,shift:YellowFoldingShift,work:{x0:-3.7,x1:3.3,z0:-1.6,z1:3.7},solids:F.foldingSolids(F.initialFoldState()),crew:[F.CREW_HOME,F.TROLLEY_APPROACH,F.TROLLEY_CLEAR,F.DISPLAY_APPROACH,F.DISPLAY_WORK,{x:-.5,z:2.65},{x:1.85,z:2.65}],site:V(-.15,.55,1.05),zoom:.52,phone:V(6.2,9.8,8.7),wide:V(6.5,7.5,7.8),labels:['KIT STORE','DISPLAY'],paint:(2+Object.keys(F.FOOT_DISPLAY).length)*4},
 'Sort It Out':{yard:SORTING_YARD,shift:SortCageRoundShift,work:{x0:-3.3,x1:5.2,z0:-3.3,z1:6.6},solids:S.sortSolids(S.initialSortRound()),crew:[S.CREW_HOME,{x:0,z:S.CAGE_HOME.z+.95},{x:0,z:S.CAGE_DOCK.z+.95},{x:1.35,z:-.45},{x:-1.55,z:1.3},{x:0,z:S.CAGE_DOCK.z-.92}],site:V(1.1,.7,1),zoom:.52,phone:V(7,11,12),wide:V(7,8.5,8.5),labels:['CARDBOARD BAY','COLLECTION','SORT HERE'],paint:12},
};
const views=(j:Job)=>{const out:T.Vector3[]=[];for(const off of [j.phone,j.wide]){out.push(j.site.clone().add(off));for(const c of j.crew)out.push(V(c.x,.9,c.z).addScaledVector(off,j.zoom));}return out;};
describe.each(Object.entries(jobs))('%s yard',(name,j)=>{
 let props:T.Group,yard:T.Group,words:string[]=[];const W=j.work;
 beforeAll(async()=>{words=[];Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:(_,k)=>(...a:unknown[])=>{if(k==='fillText')words.push(String(a[0]));return {addColorStop(){}};},set:()=>true})})}});props=await loadYardDressing(j.yard,load);
  // The job's own yard method, so its real marks and signs are what is tested.
  const job=Object.assign(Object.create(j.shift.prototype) as {scene:T.Scene;makeYard():void},{scene:new T.Scene()});job.makeYard();yard=new T.Group();yard.add(...job.scene.children);props.updateMatrixWorld(true);yard.updateMatrixWorld(true);},30000);
 const solid=()=>{const list:T.Object3D[]=[];for(const r of [yard,props])r.traverse(o=>{if(o instanceof T.Mesh)list.push(o);});return list;};
 const named=(o:T.Object3D|null):string=>{while(o&&!(o.name in YARD_PROP_URLS))o=o.parent;return o?.name??'yard';};
 it('has every approved prop on the ground, none cutting into another',()=>{
  expect(props.children.map(o=>o.name)).toEqual(j.yard.props.map(p=>p[0]));const all=props.children.map(o=>new T.Box3().setFromObject(o,true));
  for(const [i,a] of all.entries()){expect(a.min.y).toBeCloseTo(j.yard.props[i][2],2);for(const [k,b] of all.entries())if(k>i)expect(Math.min(...(['x','y','z'] as const).map(n=>Math.min(a.max[n],b.max[n])-Math.max(a.min[n],b.min[n]))),i+' into '+k).toBeLessThan(.02);}
 });
 it('keeps the whole work area clear',()=>{
  for(const s of j.solids){expect(s.x-s.halfX).toBeGreaterThan(W.x0);expect(s.x+s.halfX).toBeLessThan(W.x1);expect(s.z-s.halfZ).toBeGreaterThan(W.z0);expect(s.z+s.halfZ).toBeLessThan(W.z1);}
  for(const c of j.crew){expect(c.x).toBeGreaterThan(W.x0+.3);expect(c.x).toBeLessThan(W.x1-.3);expect(c.z).toBeGreaterThan(W.z0+.3);expect(c.z).toBeLessThan(W.z1-.3);}
  const area=new T.Box3(V(W.x0,.021,W.z0),V(W.x1,6,W.z1)),v=V(),m=new T.Matrix4(),q=new T.Matrix4();
  for(const o of solid()){const g=o as T.Mesh,p=g.geometry.attributes.position as T.BufferAttribute;for(let n=0;n<(g instanceof T.InstancedMesh?g.count:1);n++){m.copy(g.matrixWorld);if(g instanceof T.InstancedMesh){g.getMatrixAt(n,q);m.multiply(q);}for(let i=0;i<p.count;i++)if(area.containsPoint(v.fromBufferAttribute(p,i).applyMatrix4(m)))throw Error(named(o)+' stands in the job');}}
 });
 it('never puts scenery between the camera and the job',()=>{
  const ray=new T.Raycaster(),list=solid();let n=0;for(const eye of views(j))for(const x of [W.x0,(W.x0+W.x1)/2,W.x1])for(const z of [W.z0,(W.z0+W.z1)/2,W.z1])for(const y of [.05,1,2.2]){const d=V(x,y,z).sub(eye);ray.set(eye,d.clone().normalize());ray.near=0;ray.far=d.length()-.06;const hit=ray.intersectObjects(list,false)[0];n++;if(hit)throw Error(named(hit.object)+' hides the job');}expect(n).toBeGreaterThan(300);
 },30000);
 it('never sets a white helmet against the white van',()=>{
  const ray=new T.Raycaster(),list=solid(),behind:Record<string,number>={};for(const eye of views(j))for(const c of j.crew)for(const y of [1.6,1.75]){const d=V(c.x,y,c.z).sub(eye);ray.set(eye,d.clone().normalize());ray.near=d.length()+.3;ray.far=80;const hit=ray.intersectObjects(list,false)[0],what=hit?named(hit.object):'sky';behind[what]=(behind[what]??0)+1;}
  console.log('BEHIND THE HELMET',name,JSON.stringify(behind));expect(behind.van??0).toBe(0);
 });
 it('keeps the same words on the ground, clear of lines, kit and each other',()=>{
  const labels:{name:string;b:T.Box3}[]=[],lines:T.Box3[]=[];yard.traverse(o=>{if(!(o instanceof T.Mesh))return;const b=new T.Box3().setFromObject(o);if(o.name.startsWith('Floor label')){const n=o.name.slice(12),half=Math.min(1.22,n.length*.066);b.min.x=o.position.x-half;b.max.x=o.position.x+half;labels.push({name:n,b});}else if(o.material instanceof T.MeshStandardMaterial&&o.material.color.getHexString()==='f2c452')lines.push(b);});
  expect(labels.map(l=>l.name)).toEqual(j.labels);for(const l of j.labels)expect(words).toContain(l);expect(lines).toHaveLength(j.paint);
  const cross=(a:T.Box3,b:T.Box3)=>a.min.x<b.max.x&&b.min.x<a.max.x&&a.min.z<b.max.z&&b.min.z<a.max.z;
  if(name==='Folding Kit'){for(const x of [-1.15,-.76]){const abandonedGroundSlot=new T.Box3(V(x-.13,0,1.59),V(x+.13,1,2.21));expect(lines.some(line=>cross(line,abandonedGroundSlot)),'no ghost ground foot storage marks').toBe(false);}}
  for(const [i,l] of labels.entries()){for(const line of lines)expect(cross(l.b,line),l.name+' crossed by a line').toBe(false);for(const o of labels.slice(i+1))expect(cross(l.b,o.b),l.name+' over '+o.name).toBe(false);for(const s of j.solids)expect(cross(l.b,new T.Box3(V(s.x-s.halfX,0,s.z-s.halfZ),V(s.x+s.halfX,1,s.z+s.halfZ))),l.name+' under the kit').toBe(false);}
 });
 it('wears the ground where things really stand and drive',()=>{
  const w=j.yard.wear,sheet=yard.getObjectByName('Yard wear')??yard.children.flatMap(o=>o.children).find(o=>o.name==='Yard wear');expect(sheet).toBeInstanceOf(T.Mesh);
  // The sheet lies on the ground, under every painted line, and covers the work area.
  const b=new T.Box3().setFromObject(sheet!);expect(b.max.y).toBeLessThan(.01);expect(b.min.x).toBeLessThan(W.x0-4);expect(b.max.x).toBeGreaterThan(W.x1+4);expect(b.min.z).toBeLessThan(W.z0-4);expect(b.max.z).toBeGreaterThan(W.z1+4);
  const stands=(x:number,z:number,grow:number)=>[...(w.kit??[]).map(([fw,fd,cx,cz])=>({fw,fd,cx,cz,id:'kit'})),...props.children.filter(o=>o.name!=='van').map(o=>{const q=new T.Box3().setFromObject(o,true);return {fw:q.max.x-q.min.x,fd:q.max.z-q.min.z,cx:(q.min.x+q.max.x)/2,cz:(q.min.z+q.max.z)/2,id:o.name};})].find(k=>Math.abs(x-k.cx)<k.fw/2+grow&&Math.abs(z-k.cz)<k.fd/2+grow)?.id;
  // No tyre track runs through anything solid.
  for(const route of w.tracks??[]){const pts=new T.CatmullRomCurve3(route.map(([x,z])=>V(x,0,z))).getPoints(80);for(const [i,p] of pts.entries()){const q=pts[Math.max(0,i-1)],e=pts[Math.min(80,i+1)],l=Math.hypot(e.x-q.x,e.z-q.z)||1;for(const s of [-1,1]){const x=p.x-(e.z-q.z)/l*.86*s,z=p.z+(e.x-q.x)/l*.86*s;expect(stands(x,z,.1),name+' track at '+x.toFixed(1)+','+z.toFixed(1)).toBeUndefined();}}}
  // Every contact shadow is under something that is there.
  for(const [fw,fd,x,z] of w.kit??[])expect(j.solids.some(s=>Math.abs(s.x-x)<fw/2+.35&&Math.abs(s.z-z)<fd/2+.35),name+' contact at '+x+','+z).toBe(true);
  if(w.drain){const [x0,x1,z]=w.drain;for(let x=x0;x<=x1;x+=.2)expect(stands(x,z,.1),name+' drain under kit').toBeUndefined();}
 });
 it('is light enough for a phone and still opens when a prop is missing',async()=>{
  let draws=0,tris=0;for(const o of solid()){const m=o as T.Mesh;draws++;tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m instanceof T.InstancedMesh?m.count:1);}const bytes=[...new Set(j.yard.props.map(p=>p[0]))].reduce((n,id)=>n+fs.statSync(file(YARD_PROP_URLS[id])).size,0);
  console.log('YARD COST',name,JSON.stringify({draws,tris:Math.round(tris),downloadKB:Math.round(bytes/1024)}));expect(draws).toBeLessThan(110);expect(tris).toBeLessThan(140000);expect(bytes).toBeLessThan(1.4e6);
  const scene=new T.Scene();yardLight(scene,j.yard.light);const sun=scene.children.find(o=>o instanceof T.DirectionalLight) as T.DirectionalLight;for(const x of [W.x0,W.x1])for(const z of [W.z0,W.z1]){sun.shadow.updateMatrices(sun);sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);const p=V(x,0,z).applyMatrix4(sun.shadow.camera.matrixWorldInverse);expect(Math.max(Math.abs(p.x),Math.abs(p.y)),'shadows reach the whole job').toBeLessThan(j.yard.light.reach);}
  const warn=console.warn;console.warn=()=>{};try{const some=await loadYardDressing(j.yard,async u=>{if(u===YARD_PROP_URLS.barrier)throw Error('offline');return load(u);});expect(some.children.map(o=>o.name)).toEqual(j.yard.props.map(p=>p[0]).filter(n=>n!=='barrier'));}finally{console.warn=warn;}
 },30000);
});
it('Folding Kit keeps its own workshop sign, in full view on a phone',()=>{
 const words:string[]=[];Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>(...a:unknown[])=>{if(k==='fillText')words.push(String(a[0]));return {addColorStop(){}};},set:()=>true})})}});
 const job=Object.assign(Object.create(YellowFoldingShift.prototype) as {scene:T.Scene;makeYard():void},{scene:new T.Scene()});job.makeYard();expect(words).toEqual(expect.arrayContaining(['LOAD OUT','CREW DISPLAY WORKSHOP']));
 const sign=job.scene.children.find(o=>o instanceof T.Mesh) as T.Mesh;job.scene.updateMatrixWorld(true);const j=jobs['Folding Kit'],cam=new T.PerspectiveCamera(53,390/612,.06,65);cam.position.copy(j.site).add(j.phone);cam.lookAt(j.site);cam.updateMatrixWorld();
 return loadYardDressing(j.yard,load).then(props=>{props.updateMatrixWorld(true);const ray=new T.Raycaster(),bad:string[]=[];for(const x of [-1.85,0,1.85])for(const y of [-.4,.4]){const p=V(x,y,.01).applyMatrix4(sign.matrixWorld),s=p.clone().project(cam);if(Math.abs(s.x)>1||Math.abs(s.y)>1)bad.push(`off screen ${x},${y}`);const d=p.sub(cam.position);ray.set(cam.position,d.clone().normalize());ray.far=d.length()-.05;const hit=ray.intersectObjects([props,...job.scene.children],true)[0];if(hit)bad.push(`hidden ${x},${y} by ${hit.object.parent?.parent?.name||hit.object.name}`);}expect(bad).toEqual([]);});
});
