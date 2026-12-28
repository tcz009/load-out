import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fenceClipArt} from '../barrier/logistics-art';
import {beginnerHerasInventory} from '../barrier/heras-crew-art';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import type {Actor} from '../site-service/crew-verbs';
import type {Kind,Shift} from './toilet-plan';
/** The inventory's own models, melted down so a phone draws a whole row at once. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const DULL=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.08}),SHINY=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.72});
/** Everything under `root` in one dull, one shiny and one mesh for each picture. */
export function melt(root:T.Object3D):T.Group{
 const g=new T.Group(),dull:T.BufferGeometry[]=[],shiny:T.BufferGeometry[]=[];root.updateMatrixWorld(true);const back=root.matrixWorld.clone().invert();
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,at=back.clone().multiply(o.matrixWorld),src=o.geometry as T.BufferGeometry;
  if(m.map){const p=new T.Mesh(src.clone().applyMatrix4(at),m);g.add(p);return;}
  const geo=new T.BufferGeometry(),n=src.attributes.position.count,own=m.vertexColors?src.attributes.color:null,c=new Float32Array(n*3),q=new T.Color();for(let i=0;i<n;i++){q.copy(m.color);if(own)q.multiply(new T.Color(own.getX(i),own.getY(i),own.getZ(i)));q.toArray(c,i*3);}
  geo.setAttribute('position',src.attributes.position.clone());geo.setAttribute('normal',src.attributes.normal.clone());geo.setAttribute('color',new T.BufferAttribute(c,3));const flat=src.index?(geo.setIndex(src.index.clone()),geo.toNonIndexed()):geo;flat.applyMatrix4(at);(m.metalness>.5?shiny:dull).push(flat);});
 for(const [list,mat] of [[dull,DULL],[shiny,SHINY]] as const)if(list.length){const m=new T.Mesh(mergeGeometries([...list])!,mat());m.castShadow=m.receiveShadow=true;g.add(m);for(const x of list)x.dispose();}
 return g;
}
const load=async(url:string)=>{const s=await loadPlantArt(url),g=melt(s);disposePlantTree(s);return g;};
export type UnitArt={body:T.Group;door:T.Group|null;/** Hinge line of the door, in the unit's own frame. */hinge:T.Vector3};
async function unitArt(id:string):Promise<UnitArt>{
 const s=await loadPlantArt(FESTIVAL_MODEL_URLS[id]),leaf=s.getObjectByName('Door')??null,hinge=V();s.updateMatrixWorld(true);let door:T.Group|null=null;
 if(leaf){leaf.getWorldPosition(hinge);door=melt(leaf);leaf.removeFromParent();}
 return {body:melt(s),door,hinge};
}
const IDS:Record<Kind,string>={wc:'welfare-portable-wc',access:'welfare-access-wc',urinal:'welfare-urinal-pod'};
/** Being made by the photo kit; the file goes beside the rest of the festival kit. */
const kit=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
export type ToiletArt={units:Partial<Record<Kind,UnitArt>>;panel:T.Group;block:T.Group;clip:T.Group;cloth:T.Group;ties:T.Group;basin:T.Group;ibc:T.Group;driver:T.Group};
export async function loadToiletArt(p:Shift):Promise<ToiletArt>{
 const kinds=[...new Set(p.units.map(u=>u.kind))],[units,basin,ibc,driver,green]=await Promise.all([Promise.all(kinds.map(k=>unitArt(IDS[k]))),load(FESTIVAL_MODEL_URLS['welfare-handwash-station']),load(FESTIVAL_MODEL_URLS['welfare-water-ibc']),load(kit('stage-impact-driver')),loadPlantArt(kit('heras-green-cloth'))]);
 const part=(name:string)=>{const g=new T.Group();green.updateMatrixWorld(true);const o=green.getObjectByName(name);if(o){const m=o.clone(true);o.getWorldPosition(m.position);g.add(m);}return g;};
 const cloth=part('Cloth'),ties=part('Ties');cloth.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 return {units:Object.fromEntries(kinds.map((k,i)=>[k,units[i]])),panel:melt(beginnerHerasInventory('heras')),block:melt(beginnerHerasInventory('foot')),clip:melt(fenceClipArt().root),cloth,ties,basin,ibc,driver};
}
/** Same person, another firm's clothes. */
export type Clothes={shirt:number;sleeve:number;trousers:number;hat:number;trim:number};
/** The toilet company's own: teal shirts and grey trousers, nothing like site crew's orange and yellow. */
export const TOILET_CLOTHES:Clothes={shirt:0x1b8a86,sleeve:0x14605f,trousers:0x59636b,hat:0xf0f3f2,trim:0xd9efe9};
export function dress(a:Actor,c:Clothes){
 const [torso,...limbs]=a.root.children,paint=(m:T.Object3D,to:number)=>((m as T.Mesh).material as T.MeshStandardMaterial).color.setHex(to);
 torso.children.forEach((m,i)=>{const to=({5:c.hat,6:c.shirt,7:c.trousers,8:c.trim,9:c.sleeve} as Record<number,number>)[i];if(to!==undefined)paint(m,to);});
 limbs.forEach((m,i)=>{const k=i%6;if(k<2)paint(m,c.sleeve);else if(k<4)paint(m,c.trousers);});
}
/** The driver in the same clothes: the seated operator shares the shapes, not the paint. */
export function dressDriver(root:T.Object3D,c:Clothes){const swap=new Map([[0xe4d03b,c.shirt],[0x34414b,c.sleeve],[0x283949,c.trousers],[0xd5d8d0,c.trim]]),seen=new Set<T.Material>();root.getObjectByName('F25_seated_game_operator')?.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial;if(seen.has(m))return;seen.add(m);const to=swap.get(m.color.getHex());if(to!==undefined)m.color.setHex(to);});}
/** White lines sprayed on the grass: a box for each unit, an arrow for its door side, a letter on the accessible ones. */
export function sprayMarks(p:Shift):T.Group{
 const g=new T.Group(),paint=new T.MeshBasicMaterial({color:0xf4f6ee,transparent:true,opacity:.82,depthWrite:false}),list:T.BufferGeometry[]=[];
 const strip=(at:T.Matrix4,w:number,d:number,x:number,z:number)=>list.push(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,0,z).applyMatrix4(at));
 const half={wc:[.5625,.65],access:[.9025,1.016],urinal:[.825,.825]} as const;
 for(const u of p.units){const at=new T.Matrix4().makeRotationY(u.mark.yaw).setPosition(u.mark.x,.018,u.mark.z),[x,z]=half[u.kind],l=.34;
  for(const a of [-1,1])for(const b of [-1,1]){strip(at,l,.07,a*(x-l/2),b*z);strip(at,.07,l,a*x,b*(z-l/2));}
  if(u.kind!=='urinal'){const s=new T.Shape([new T.Vector2(-.17,-.08),new T.Vector2(0,.14),new T.Vector2(.17,-.08)]);list.push(new T.ShapeGeometry(s).rotateX(Math.PI/2).scale(1,-1,1).translate(0,0,z+.26).applyMatrix4(at));}
  if(u.kind==='access')for(const [w,d,x,z] of [[.07,.62,-.2,.05],[.07,.62,.2,.05],[.4,.07,0,-.26],[.4,.07,0,.05]])strip(at,w,d,x,z);}
 const flat=list.map(q=>{const n=q.index?q.toNonIndexed():q;for(const k of Object.keys(n.attributes))if(k!=='position')n.deleteAttribute(k);return n;});paint.side=T.DoubleSide;const m=new T.Mesh(mergeGeometries(flat)!,paint);m.renderOrder=1;g.add(m);return g;
}
/** The drawing of the job, straight from the plan: rows, door side, accessible units, way in and water. */
export function drawing(p:Shift):string{
 const m=1.4,x0=p.fence.x0-m,z0=p.fence.z0-m,w=p.fence.x1-p.fence.x0+2*m,h=p.fence.z1-p.fence.z0+2*m+2.6,f=(n:number)=>n.toFixed(2),half={wc:[.56,.65],access:[.9,1.02],urinal:[.82,.82]} as const;
 const units=p.units.map(u=>{const [a,b]=half[u.kind],deg=-u.mark.yaw*180/Math.PI,body=u.kind==='urinal'?`<rect x="-.6" y="-.6" width="1.2" height="1.2" transform="rotate(45)" class="u"/>`:`<rect x="${-a}" y="${-b}" width="${2*a}" height="${2*b}" class="${u.kind}"/><path d="M${-a+.1} ${b}v.8a.8 .8 0 0 0 .8 -.8" class="d"/>`;
  return `<g transform="translate(${f(u.mark.x)} ${f(u.mark.z)}) rotate(${f(deg)})">${body}</g>${u.kind==='access'?`<text x="${f(u.mark.x)}" y="${f(u.mark.z+.36)}">A</text>`:''}`;}).join('');
 const fence=p.panels.map(q=>{const c=Math.cos(q.yaw)*1.5,s=-Math.sin(q.yaw)*1.5;return `<path d="M${f(q.x-c)} ${f(q.z-s)}L${f(q.x+c)} ${f(q.z+s)}" class="f"/>`;}).join('');
 return `<svg class="tc-plan" viewBox="${f(x0)} ${f(z0)} ${f(w)} ${f(h)}" role="img" aria-label="Drawing of the compound: ${p.units.length} units, ${p.panels.length} fence panels, one way in">${fence}${units}${p.basins.map(b=>`<rect x="${f(b.x-.8)}" y="${f(b.z-.3)}" width="1.6" height=".6" class="b"/>`).join('')}<text x="${f(p.wayIn.x)}" y="${f(p.wayIn.z+1.1)}" class="w">WAY IN</text></svg>`;
}
