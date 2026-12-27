/** Isolated direct-nested PED stock artwork candidate. Game geometry only.
 * Source: approved review-ped-barrier.glb, exact original scale/metres.
 * All stock identities supplied by game. No new inventory count or real handling claims. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const PED_SOURCE_SHA256='1e69542fed1160a39c24f74d93560495b3f789fad6429593da2a52ab5c90861b';
export const PANEL_PITCH=.075, SAME_PARITY_OFFSET=.05, GROUND_Y=.0036590066738426685, INVERT_Y=1.3123383256606758;
export const FRAME_BOTTOM=.203861,FRAME_TOP=1.104821,FRAME_TUBE_R=.031;
export const MAX_VERIFIED_PACK_COUNT=14;
const integerCount=n=>{if(!Number.isInteger(n)||n<0||n>MAX_VERIFIED_PACK_COUNT)throw new RangeError('Direct-nested candidate count must be 0–14; split using actual game stock assignments, not invented stock');return n;};
const idsCheck=ids=>{if(!Array.isArray(ids))throw new TypeError('Pass existing game stock ids');integerCount(ids.length);if(ids.some(x=>typeof x!=='string'||!x.length)||new Set(ids).size!==ids.length)throw new Error('Existing stock ids must be nonempty and unique');return [...ids];};
/** Alternate actual geometry by rotating 180° around X; no non-uniform
 * scale. Offset same-parity feet in the X direction in a periodic four-pair
 * pattern. Every pack stays centred separately, no cumulative drift. */
export function layoutPedBundle(count){
 integerCount(count);if(!count)return [];
 const raw=Array.from({length:count},(_,i)=>(Math.floor(i/2)%4)*SAME_PARITY_OFFSET);
 const centre=(Math.min(...raw)+Math.max(...raw))/2;
 return raw.map((x,i)=>({index:i,orientation:i%2?'inverted':'upright',position:[x-centre,i%2?INVERT_Y:-GROUND_Y,(i-(count-1)/2)*PANEL_PITCH],rotation:[i%2?Math.PI:0,0,0],scale:[1,1,1]}));
}
export function pedPanelMatrix(p){return new T.Matrix4().compose(new T.Vector3(...p.position),new T.Quaternion().setFromEuler(new T.Euler(...p.rotation,'XYZ')),new T.Vector3(1,1,1));}
/** One render material, one source mesh bundle; use cached template only.
 * The original approved scene/geometries/material are never altered. */
export function flattenPedSource(canonical){
 canonical.updateWorldMatrix(true,true);
 const inv=canonical.matrixWorld.clone().invert(),geos=[];let mat=null,tri=0;
 canonical.traverse(o=>{
  if(!o.isMesh)return;
  if(Array.isArray(o.material))throw new Error('Unexpected multi-material original PED asset');
  if(mat===null)mat=o.material;else if(mat.uuid!==o.material.uuid)throw new Error('Unexpected second source material');
  const g=o.geometry.clone();if(!g.index){g.dispose();throw new Error('Expected original indexed mesh')}
  g.applyMatrix4(inv.clone().multiply(o.matrixWorld));geos.push(g);tri+=g.index.count/3;
 });
 if(tri!==2784||!mat||!geos.length)throw new Error('Source PED drift: expected 2784 triangles from approved model');
 const g=mergeGeometries(geos);geos.forEach(x=>x.dispose());if(!g)throw new Error('Could not merge original geometry without changing attributes');g.computeBoundingBox();const b=g.boundingBox;
 if(Math.abs((b.max.x-b.min.x)-2.286)>.002||Math.abs(b.min.y-GROUND_Y)>.001)throw new Error('Source PED dimensions drift');
 return {geometry:g,material:mat.clone(),originalTriangles:tri};
}
function roundedRect(path,halfZ,minY,maxY,r,reverse=false){
 const x0=-halfZ,x1=halfZ,y0=minY,y1=maxY;
 if(!reverse){
  path.moveTo(x0+r,y0);path.lineTo(x1-r,y0);path.absarc(x1-r,y0+r,r,-Math.PI/2,0,false);path.lineTo(x1,y1-r);path.absarc(x1-r,y1-r,r,0,Math.PI/2,false);path.lineTo(x0+r,y1);path.absarc(x0+r,y1-r,r,Math.PI/2,Math.PI,false);path.lineTo(x0,y0+r);path.absarc(x0+r,y0+r,r,Math.PI,1.5*Math.PI,false);
 }else{
  path.moveTo(x0+r,y0);path.absarc(x0+r,y0+r,r,-Math.PI/2,-Math.PI,true);path.lineTo(x0,y1-r);path.absarc(x0+r,y1-r,r,Math.PI,Math.PI/2,true);path.lineTo(x1-r,y1);path.absarc(x1-r,y1-r,r,Math.PI/2,0,true);path.lineTo(x1,y0+r);path.absarc(x1-r,y0+r,r,0,-Math.PI/2,true);path.lineTo(x0+r,y0);
 }
 path.closePath();
}
/** A removable wrap of orange webbing and small metal ratchet assembly
 * follows the outer face of the actual lower/upper tubular frames. */
export function makePedStrap(count){
 integerCount(count);
 const group=new T.Group();group.name='Bundle_Strap';group.visible=count>=2;group.userData={removable:true,prototype:'PED stock strap',stockCount:count};
 if(count<2)return group;
 const h=(count-1)*PANEL_PITCH/2+FRAME_TUBE_R,thick=.003,clear=.0018,x=.075,width=.042;
 const outer=new T.Shape(),hole=new T.Path();
 roundedRect(outer,h+clear+thick,FRAME_BOTTOM-clear-thick,FRAME_TOP+clear+thick,FRAME_TUBE_R+clear+thick,false);
 roundedRect(hole,h+clear,FRAME_BOTTOM-clear,FRAME_TOP+clear,FRAME_TUBE_R+clear,true);outer.holes.push(hole);
 const geo=new T.ExtrudeGeometry(outer,{depth:width,bevelEnabled:false,curveSegments:12,steps:1});
 geo.rotateY(Math.PI/2);geo.translate(x-width/2,0,0);geo.computeVertexNormals();
 const orange=new T.MeshStandardMaterial({color:0xf78a19,metalness:0,roughness:.8,name:'Orange woven transport strap'});
 const band=new T.Mesh(geo,orange);band.name='Webbing_Closed';band.castShadow=true;band.receiveShadow=true;group.add(band);
 // Ratchet side plates / dark winding bar, above strap on accessible outer face.
 const zinc=new T.MeshStandardMaterial({color:0x7e8588,metalness:.8,roughness:.34,name:'Zinc ratchet hardware'});
 const black=new T.MeshStandardMaterial({color:0x22292e,metalness:.35,roughness:.67,name:'Ratchet grip'});
 const add=(w,h,d,px,py,pz,m,n)=>{const o=new T.Mesh(new RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*.15),m);o.name=n;o.position.set(px,py,pz);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;};
 const y=.69,z=h+clear+thick;
 add(.058,.074,.009,x,y,z+.0048,zinc,'Ratchet_Base');
 for(const dx of [-.024,.024])add(.008,.079,.014,x+dx,y,z+.013,zinc,'Ratchet_SidePlate');
 add(.048,.017,.02,x,y+.019,z+.017,black,'Ratchet_WindingGrip');
 add(.034,.03,.006,x,y-.039,z+.005,orange,'Webbing_FoldedTail');
 const release=new T.Object3D();release.name='Anchor_StrapRelease';release.position.set(x,y+.019,z+.032);release.userData={role:'hand',stockAction:'release counted strap before handling individual stock'};group.add(release);
 return group;
}
function disposeStrap(o){const mats=new Set();o.traverse(n=>{if(n.isMesh){n.geometry.dispose();mats.add(n.material);}});mats.forEach(m=>m.dispose());}
export function directPedBounds(count){
 const p=layoutPedBundle(count);if(!p.length)return {min:[0,0,0],max:[0,0,0]};
 // Exact original source envelope measured, strap stays within top-foot bounds.
 const xmin=Math.min(...p.map(a=>a.position[0]))-1.143,xmax=Math.max(...p.map(a=>a.position[0]))+1.143;
 return {min:[xmin,0,-(count-1)*PANEL_PITCH/2-.23338],max:[xmax,count>1?1.308679:1.104821,(count-1)*PANEL_PITCH/2+.23338]};
}
/** Candidate direct-bundle attachment relative to the canonical F25 ForkSocket.
 * These counts have actual native fork-support validation; other dynamically
 * rendered counts must not be assumed to have passed the F25 fit test.
 * Pose is game-art only, not a real forklift instruction. */
export function directPedForkAttachment(count){
 integerCount(count);
 if(![2,4,5,7,9,14].includes(count))throw Error('No verified direct F25 attachment for this count');
 return {socket:'ForkSocket',offset:[0,-.20235691849514844,count===14?-.027:-.012],requiresStrapped:true,source:'F25 canonical mesh'};
}
/** Game-facing adapter: an actual copy of the individual model merged once,
 * then instanced. No original GLB source or gameplay counter mutation. Every
 * visual panel is mapped to a supplied existing stock identity. Count changes
 * require unstrapping; new stock requires creating/rebinding game pack. */
export function createNestedPedBundle(canonical,existingStockIds,{strapped=true,uniformScale=1}={}){
 const ids=idsCheck(existingStockIds);if(!(uniformScale>0&&Number.isFinite(uniformScale)))throw new Error('Positive uniform scene scale only');
 const source=flattenPedSource(canonical),root=new T.Group();root.name='PED_DirectNestedBundle';root.scale.setScalar(uniformScale);
 for(const [name,at] of [['Anchor_ForkFrameMid',[0,FRAME_BOTTOM,0]],['Anchor_PackGround',[0,0,0]]]){const a=new T.Object3D();a.name=name;a.position.set(...at);root.add(a);}
 const cap=Math.max(1,ids.length),mesh=new T.InstancedMesh(source.geometry,source.material,cap);mesh.name='Counted_Ped_Panels';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 let stock=[...ids],locked=Boolean(strapped&&ids.length>=2),strap=null;
 function redraw(){
  const layout=layoutPedBundle(stock.length);mesh.count=stock.length;for(const [i,p] of layout.entries())mesh.setMatrixAt(i,pedPanelMatrix(p));mesh.instanceMatrix.needsUpdate=true;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.userData.stockIds=[...stock];mesh.visible=Boolean(stock.length);
  if(strap){root.remove(strap);disposeStrap(strap);}strap=makePedStrap(stock.length);strap.visible=locked&&stock.length>=2;root.add(strap);
  root.userData={stockIds:[...stock],strapped:locked,artSource:'review-ped-barrier',boundsMetres:directPedBounds(stock.length)};
 }
 redraw();
 return {root,mesh,get count(){return stock.length},get bounds(){return directPedBounds(stock.length)},get stockIds(){return [...stock]},get strapped(){return locked},setStrapped(v){if(v&&stock.length<2)throw Error('No multi-panel bundle to strap');locked=Boolean(v);strap.visible=locked;root.userData.strapped=locked;},setStock(next){const n=idsCheck(next);if(n.length>cap)throw new RangeError('Rebind a different game pack if count exceeds its initial capacity');if(locked&&JSON.stringify(n)!==JSON.stringify(stock))throw Error('Release bundle strap before individual stock changes');stock=n;redraw();},dispose(){root.remove(mesh);source.geometry.dispose();source.material.dispose();if(strap)disposeStrap(strap);root.clear();}};
}
/** Map existing stock ids onto explicit game-specified run counts; no stock
 * minted, deleted, or inferred from photos. */
export function distributeExistingPedStock(existingIds,runCounts){
 if(!Array.isArray(existingIds)||new Set(existingIds).size!==existingIds.length||existingIds.some(s=>typeof s!=='string'||!s))throw Error('unique game stock ids required');
 if(!Array.isArray(runCounts)||runCounts.some(n=>!Number.isInteger(n)||n<1||n>MAX_VERIFIED_PACK_COUNT)||runCounts.reduce((a,b)=>a+b,0)!==existingIds.length)throw Error('Pack counts must sum to existing stock');
 let from=0;return runCounts.map(n=>{const batch=existingIds.slice(from,from+n);from+=n;return batch;});
}
