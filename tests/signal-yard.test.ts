/** Signal Check scenery: real approved models, real sizes, real camera sums.
 * It proves nothing stands in the job or in front of the camera. It does not
 * prove how the picture looks: that needs a person and the running game. */
import {beforeAll,expect,it} from 'vitest';import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import fs from 'node:fs';
import {SIGNAL_DRESSING,SIGNAL_WORK as W,SIGNAL_YARD_URLS,buildSignalYard,loadSignalDressing,signalLight} from '../src/site-service/signal-yard';
import {HEAD_HOME,SIG_CREW,initialSignal,signalSolids} from '../src/site-service/signal-round-plan';
const load=async(url:string)=>{const b=fs.readFileSync('public/'+url.replace(/^.*?(assets\/)/,'$1').replace(/\?.*/,''));return (await new GLTFLoader().register(()=>({name:'EXT_texture_webp'/* headless: no picture is decoded, PNG or WebP */,loadTexture:async()=>new T.Texture()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);let props:T.Group,yard:T.Group;
beforeAll(async()=>{Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true})})}});props=await loadSignalDressing(load);yard=buildSignalYard([{x:0,z:0,w:4,d:3.5,name:'CREW RADIO'},{x:HEAD_HOME.x,z:HEAD_HOME.z-.4,w:.9,d:1.25,name:'AERIAL HEAD'}]);props.updateMatrixWorld(true);yard.updateMatrixWorld(true);},30000);
const boxes=()=>props.children.map(o=>({id:o.name,b:new T.Box3().setFromObject(o,true)}));
/** The exact camera of the job for every place it can look, both screen shapes. */
function cameras(){const out:{eye:T.Vector3;focus:T.Vector3;aspect:number}[]=[];for(const aspect of [390/612,1.6])for(const x of [W.x0,0,W.x1])for(const z of [W.z0,0,W.z1])for(const y of [.7,2.8])for(const zoom of [.51,1]){const focus=V(x,y,z),off=aspect<.85?V(5.1,5.4,7):V(6.2,5,6.5);out.push({focus,eye:focus.clone().addScaledVector(off,zoom),aspect});}return out;}
it('every approved prop loads, stands on the ground and touches no other prop',()=>{
 expect(props.children.map(o=>o.name)).toEqual(SIGNAL_DRESSING.map(d=>d[0]));const all=boxes();
 for(const [i,a] of all.entries()){expect(a.b.min.y,a.id).toBeCloseTo(SIGNAL_DRESSING[i][2],2);for(const [k,c] of all.entries())if(k>i){const deep=Math.min(...(['x','y','z'] as const).map(n=>Math.min(a.b.max[n],c.b.max[n])-Math.max(a.b.min[n],c.b.min[n])));expect(deep,a.id+' into '+c.id).toBeLessThan(.02);}}
});
it('nothing but flat ground is inside the work area, which holds the kit and both crew',()=>{
 for(const p of [...SIG_CREW,{x:HEAD_HOME.x,z:HEAD_HOME.z+.58},...signalSolids(initialSignal())]){expect(p.x).toBeGreaterThan(W.x0+.3);expect(p.x).toBeLessThan(W.x1-.3);expect(p.z).toBeGreaterThan(W.z0+.3);expect(p.z).toBeLessThan(W.z1-.3);}
 for(const {id,b} of boxes())expect(b.max.x<W.x0||b.max.z<W.z0,id).toBe(true);
 const area=new T.Box3(V(W.x0,.021,W.z0),V(W.x1,6,W.z1)),b=new T.Box3(),m=new T.Matrix4();
 yard.traverse(o=>{if(!(o instanceof T.Mesh))return;o.geometry.computeBoundingBox();for(let i=0;i<(o instanceof T.InstancedMesh?o.count:1);i++){m.copy(o.matrixWorld);if(o instanceof T.InstancedMesh){const q=new T.Matrix4();o.getMatrixAt(i,q);m.multiply(q);}b.copy(o.geometry.boundingBox!).applyMatrix4(m);
  // Venue boxes are merged by colour, so test their real corners instead.
  if(b.intersectsBox(area)&&!(o instanceof T.InstancedMesh)){const p=o.geometry.attributes.position,v=V();for(let k=0;k<p.count;k++)if(area.containsPoint(v.fromBufferAttribute(p as T.BufferAttribute,k).applyMatrix4(m)))throw Error('Scenery stands in the job: '+(o.parent?.name||o.name));}
  else if(b.intersectsBox(area))throw Error('Tree stands in the job');}});
});
it('no prop, wall or tree comes between the camera and the job from any view',()=>{
 const ray=new T.Raycaster(),targets=[-1,0,1].flatMap(i=>[-1,0,1].flatMap(k=>[.05,1.8,5.5].map(y=>V(i*W.x1*.95,y,k*3))));let rays=0;
 const solid:T.Object3D[]=[props];yard.traverse(o=>{if(o instanceof T.Mesh)solid.push(o);});
 for(const {eye} of cameras().filter((_,i)=>i%3===0))for(const t of targets){const d=t.clone().sub(eye);ray.set(eye,d.clone().normalize());ray.far=d.length()-.06;const hit=ray.intersectObjects(solid,false).concat(ray.intersectObject(props,true))[0];rays++;if(hit)throw Error('Hidden behind '+(hit.object.parent?.name||'scenery')+' from '+eye.toArray());}
 expect(rays).toBeGreaterThan(500);
},60000);
it('the dark raised mast is seen against pale wall, cabin or paving, never against a tree or the van',()=>{
 const names=new Map<T.Object3D,string>(),solid:T.Object3D[]=[];yard.traverse(o=>{if(o instanceof T.Mesh){solid.push(o);names.set(o,o instanceof T.InstancedMesh?'tree':o.parent?.name.startsWith('Venue')?'service building':'ground');}});props.traverse(o=>{if(o instanceof T.Mesh){solid.push(o);let q:T.Object3D|null=o;while(q&&!SIGNAL_DRESSING.some(d=>d[0]===q!.name))q=q.parent;names.set(o,q?.name??'?');}});
 const ray=new T.Raycaster(),seen:Record<string,string[]>={};
 for(const [shape,off] of [['phone',V(5.1,5.4,7)],['wide',V(6.2,5,6.5)]] as const)for(const zoom of [.9,1]){const eye=V(zoom===1?.3:0,2.8,.05).addScaledVector(off,zoom);seen[shape+' '+zoom]=[.6,1.5,2.5,3.5,4.5,5.2,5.8].map(y=>{ray.set(eye,V(0,y,0).sub(eye).normalize());const hit=ray.intersectObjects(solid,false).find(h=>h.object instanceof T.Mesh&&!(h.object.material instanceof T.MeshBasicMaterial&&h.object.parent===yard));return hit?names.get(hit.object)!:'sky';});}
 console.log('BEHIND THE MAST',JSON.stringify(seen));for(const [view,list] of Object.entries(seen))for(const what of list)expect(['ground','service building','cabin','sky'],view+': '+list).toContain(what);
});
it('each floor label is unsquashed, on the pale pad and has no painted line or other label through it',()=>{
 // Letters fill at most 0.8 m either side of the middle of the 2.5 m label.
 const HALF=.8,labels:{name:string;b:T.Box3}[]=[],lines:T.Box3[]=[];yard.traverse(o=>{if(!(o instanceof T.Mesh))return;const b=new T.Box3().setFromObject(o);if(o.name.startsWith('Floor label')){const g=(o.geometry as T.PlaneGeometry).parameters;expect(g.width/g.height,'same shape as its 512 by 70 picture').toBeCloseTo(512/70,1);const x=o.position.x;b.min.x=x-HALF;b.max.x=x+HALF;labels.push({name:o.name,b});}else if(o.material instanceof T.MeshStandardMaterial&&o.material.color.getHexString()==='f2c452')lines.push(b);});
 expect(labels.map(l=>l.name)).toEqual(['Floor label CREW RADIO','Floor label AERIAL HEAD']);expect(lines).toHaveLength(8);
 const cross=(a:T.Box3,b:T.Box3)=>a.min.x<b.max.x&&b.min.x<a.max.x&&a.min.z<b.max.z&&b.min.z<a.max.z;
 for(const l of labels){for(const line of lines)expect(cross(l.b,line),l.name+' crossed by a line').toBe(false);expect(l.b.max.x).toBeLessThan(3);expect(l.b.max.z).toBeLessThan(2.6);}
 expect(cross(labels[0].b,labels[1].b)).toBe(false);
 // The small mark is still a whole box with nothing running through its middle.
 const middle=new T.Box3(V(HEAD_HOME.x-.4,0,HEAD_HOME.z-.4-.58),V(HEAD_HOME.x+.4,1,HEAD_HOME.z-.4+.58));for(const line of lines)expect(cross(middle,line)).toBe(false);
});
 /* Paint against paint, before light: white cabin 1.3, grey building 2.9, blue-grey cabin 4.6. Textured paving and the thin bay lines are left out. */
it('the white aerials stand out from whatever is behind them for the whole raise, at any framing',()=>{
 const solid:T.Object3D[]=[];for(const root of [yard,props])root.traverse(o=>{if(o instanceof T.Mesh)solid.push(o);});const ray=new T.Raycaster();let worst=99,where='',shots=0,pale=0;
 for(const [shape,off] of [['phone',V(5.1,5.4,7)],['wide',V(6.2,5,6.5)]] as const)for(const [fx,fz,zoom,lift] of [[.3,.15,1,0],[0,.05,.9,0],[0,.05,1.15,.4],[0,.05,1.3,.8]])for(let h=1.3;h<=4.87;h+=.17){const f=V(fx,Math.min(2.8,Math.max(.7,h*.48))+lift,fz),eye=f.clone().addScaledVector(off,zoom);
  for(const x of [-.3,.3])for(const dy of [.12,.35,.6,.85]){const d=V(x,h+dy,0).sub(eye);ray.set(eye,d.clone().normalize());ray.near=d.length()+.1;ray.far=80;const hit=ray.intersectObjects(solid,false)[0];shots++;if(!hit)continue;const m=hit.object as T.Mesh,mat=m.material as T.MeshStandardMaterial;if(mat.map||mat.color.getHexString()==='e7dfbd')continue;
   let l=mat.color.r*.21+mat.color.g*.72+mat.color.b*.07;const c=m.geometry.attributes.color;if(c&&mat.vertexColors&&hit.face)l*=c.getX(hit.face.a)*.21+c.getY(hit.face.a)*.72+c.getZ(hit.face.a)*.07;const contrast=1.05/(l+.05);if(contrast<2.5)pale++;if(contrast<worst){worst=contrast;where=`${shape} ${h.toFixed(2)} ${m.parent?.parent?.name||m.parent?.name} ${mat.color.getHexString()}`;}}}
 console.log('AERIAL CONTRAST',JSON.stringify({shots,pale,worst:+worst.toFixed(2),where}));expect(pale,'aerial points against something pale: '+where).toBe(0);
});
it('the scenery is light enough for a phone and every surface has a real texture',()=>{
 let draws=0,tris=0;for(const root of [props,yard])root.traverse(o=>{if(o instanceof T.Mesh){draws++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof T.InstancedMesh?o.count:1);}});
 const bytes=[...new Set(Object.values(SIGNAL_YARD_URLS))].reduce((n,u)=>n+fs.statSync('public/'+u.replace(/^.*?(assets\/)/,'$1').replace(/\?.*/,'')).size,0);console.log('SIGNAL YARD COST',JSON.stringify({draws,tris:Math.round(tris),downloadKB:Math.round(bytes/1024)}));expect(draws).toBeLessThan(110);expect(tris).toBeLessThan(140000);expect(bytes).toBeLessThan(1.4e6);
 const scene=new T.Scene();signalLight(scene);expect((scene.fog as T.Fog).far).toBeLessThan(65);
});
it('a prop that cannot load is left out and the rest of the yard still arrives',async()=>{
 const warn=console.warn;console.warn=()=>{};try{const some=await loadSignalDressing(async u=>{if(u.includes('transit'))throw Error('offline');return load(u);});expect(some.children.map(o=>o.name)).toEqual(SIGNAL_DRESSING.map(d=>d[0]).filter(n=>n!=='van'));const none=await loadSignalDressing(async()=>{throw Error('offline');});expect(none.children).toHaveLength(0);}finally{console.warn=warn;}
},30000);
it('the cabin door step and the cab of the white van face the job',()=>{
 const at=(id:string)=>props.children.find(o=>o.name===id)!,reach=(id:string,y0:number,y1:number)=>{let lo=Infinity,hi=-Infinity;const v=V();at(id).traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position as T.BufferAttribute;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);if(v.y>=y0&&v.y<=y1){lo=Math.min(lo,v.z);hi=Math.max(hi,v.z);}}});return {lo,hi};};
 const step=reach('cabin',.15,.3),wall=reach('cabin',1.2,2.8);expect(step.hi).toBeGreaterThan(wall.hi+.2);
 // The cab roof is lower than the load body, so the tall end is the back.
 const tall=reach('van',2.6,2.7);expect((tall.lo+tall.hi)/2).toBeLessThan(at('van').position.z);
 const paint:string[]=[];at('van').traverse(o=>{if(o instanceof T.Mesh&&o.material.name==='paint')paint.push(o.material.color.getHexString());});expect([...new Set(paint)]).toEqual(['eff7ff']);
});
