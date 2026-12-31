import * as T from 'three';
import {buildBarrierVenue,logisticsBarrierVenue} from '../barrier/barrier-venues';
import {logisticsArt} from '../barrier/logistics-art';
import {trainingKitArt} from '../barrier/training-kit-art';
import {dressSurface} from '../barrier/working-site-visuals';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {addBox} from '../forklift/forklift-rigs';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {woodland} from '../render/event-scenery';
import {melt} from '../toilets/toilet-art';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {CLUTTER,CROSSING,DROPS,FENCES,GATE,LEAVES,RAILS,RESTOCK_COLD,RESTOCK_STORAGE,SECOND_BAR,SITE,STOP_LINE,TRACK,VAN} from './restock-plan';
import {RESTOCK_MODEL_URLS} from './restock-assets';
/** The ground, the fence, the gateway, the crossing, the second bar and the
 * coffee van. All of it approved kit, each kind melted down to a couple of
 * meshes and drawn in one go. Drawing only: what is solid is in restock-plan.ts. */
const Q=Math.PI/2,SOLID_PANEL=2.16,MESH_PANEL=3;
type Place=readonly [x:number,z:number,yaw:number];
const URLS={gate:KIT_MODEL_URLS['site-mesh-gate'],rail:KIT_MODEL_URLS['review-ped-barrier'],bin:KIT_MODEL_URLS['site-wheelie-bin'],empties:RESTOCK_MODEL_URLS.empties,pagoda:FESTIVAL_MODEL_URLS['festival-pagoda'],counter:FESTIVAL_MODEL_URLS['festival-bar-counter'],van:FESTIVAL_MODEL_URLS['festival-coffee-van']} as const;
export type SiteArt=Record<keyof typeof URLS|'panel',T.Group>;
export async function loadSiteArt():Promise<SiteArt>{
 const all=await Promise.all(Object.entries(URLS).map(async([k,url])=>{const s=await loadPlantArt(url),g=melt(s);disposePlantTree(s);return [k,g] as const;}));return {...Object.fromEntries(all),panel:melt(logisticsArt('heras-solid-panel'))} as SiteArt;
}
/** One kind of kit, in all its places, drawn at once. */
function rows(model:T.Object3D,places:readonly Place[]):T.Group{
 const g=new T.Group(),m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1);model.updateMatrixWorld(true);
 model.traverse(o=>{if(!(o instanceof T.Mesh))return;const i=new T.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material,places.length);places.forEach(([x,z,yaw],n)=>i.setMatrixAt(n,m.compose(new T.Vector3(x,0,z),q.setFromAxisAngle(up,yaw),one)));i.castShadow=i.receiveShadow=true;i.computeBoundingSphere();g.add(i);});
 return g;
}
/** Panels end to end along a run, spread to fit it exactly. */
const along=(b:{x:number;z:number;hx:number;hz:number},wide:number):Place[]=>{const east=b.hx>b.hz,half=east?b.hx:b.hz,n=Math.max(1,Math.round(half*2/wide));return Array.from({length:n},(_,i)=>{const d=-half+(i+.5)*half*2/n;return east?[b.x+d,b.z,0]:[b.x,b.z+d,Q];});};
export class RestockSite{
 readonly root=new T.Group();readonly van:T.Group;
 constructor(art:SiteArt){
  this.ground();this.markings();
  const byRoad=FENCES.filter(f=>f.x===GATE.x),round=FENCES.filter(f=>f.x!==GATE.x),mesh=trainingKitArt('heras',MESH_PANEL);
  this.root.add(rows(art.panel,byRoad.flatMap(f=>along(f,SOLID_PANEL))),rows(mesh,round.flatMap(f=>along(f,MESH_PANEL))),rows(art.gate,LEAVES.map(l=>[l.x,l.z,0])),rows(art.rail,RAILS.map(r=>[r.x,r.z,0])),
   rows(art.bin,CLUTTER.filter(c=>c.kind==='bin').map(c=>[c.x,c.z,Math.PI])),rows(art.empties,CLUTTER.filter(c=>c.kind==='empties').map(c=>[c.x,c.z,.12])),rows(art.pagoda,[[SECOND_BAR.x,SECOND_BAR.z,0]]),rows(art.counter,[-1,0,1].map(i=>[SECOND_BAR.x+i*2.5,SECOND_BAR.z-SECOND_BAR.hz+.75,Math.PI])));
  this.van=new T.Group();art.van.rotation.y=Q;this.van.add(art.van);this.van.position.set(VAN.from,0,VAN.z);this.root.add(this.van);
  this.surroundings();
 }
 private flat(w:number,d:number,x:number,z:number,top:number,kind:'grass'|'track',tile:number,tint:string){const m=addBox(this.root,[w,.012,d],[x,top-.006,z],tint);dressSurface(m,kind,w/tile,d/tile);(m.material as T.MeshStandardMaterial).color.set(tint);m.castShadow=false;m.receiveShadow=true;return m;}
 private ground(){
  this.flat(130,120,-13,0,-.03,'grass',5,'#95ac7c');this.flat(19.6,65,4.6,-7.5,.002,'track',5,'#b7bab3');this.flat(4.8,95,0,-4,.01,'track',5,'#697783');this.flat(9,12,0,9,.014,'track',5,'#969e9d');
  const {from,to,z,half}=TRACK;this.flat(from-to,half*2,(from+to)/2,z,.018,'track',5,'#8f9797');
  // Hard standing at each bar, right up to the track.
  this.flat(15,6.4,-19.3,z-half-3,.016,'track',4,'#b3b1a4');this.flat(15,7.6,-20.6,z+half+3.7,.016,'track',4,'#b3b1a4');
 }
 private bar(w:number,d:number,x:number,z:number,color:string){const m=addBox(this.root,[w,.01,d],[x,.022,z],color);m.castShadow=false;return m;}
 private mark(x:number,z:number,w:number,d:number,color:string){for(const [a,b,c,e] of [[0,-d/2,w,.07],[0,d/2,w,.07],[-w/2,0,.07,d],[w/2,0,.07,d]])this.bar(c,e,x+a,z+b,color);}
 private label(text:string,x:number,z:number,w:number,yaw=0,color='#fff2c1'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;c.font='800 65px system-ui';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,64,494);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*.25).rotateX(-Q),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.rotation.y=yaw;m.position.set(x,.034,z);this.root.add(m);
 }
 private markings(){
  for(const x of [-2.1,2.1])for(let z=-44;z<34;z+=3)if(Math.abs(z-TRACK.z)>4||x>0)this.bar(.08,1.5,x,z,'#e7dfbd');
  this.bar(3.6,.14,0,STOP_LINE,'#f4f6f2');this.label('5 MPH',0,4.5,2);this.label('COLD DELIVERY',0,-4,3);this.label('COLD STORE',RESTOCK_COLD.x-.4,RESTOCK_COLD.z+2.2,2.6);
  this.mark(0,14,2.6,3,'#b9dcf5');this.label('FORKLIFT BAY',0,15.8,3.3);
  for(const d of Object.values(DROPS)){
   this.mark(d.x,d.z,2.3,2.3,'#ffd454');
   // Read from the seat as you nose in.
   this.label(d.name,d.x,d.z-Math.cos(d.h)*1.75,2.4,d.h===0?Math.PI:0);
   const row=RESTOCK_STORAGE.filter((_,k)=>Math.abs(RESTOCK_STORAGE[k][1]-d.z)<.1).map(s=>s[0]);this.mark((Math.min(...row)+Math.max(...row))/2,d.z,Math.max(...row)-Math.min(...row)+1.35,1.3,'#96d8b2');
  }
  // The crossing: stripes to walk on, and a line either side to stop at.
  const {x,half,line}=CROSSING;for(let z=TRACK.z-1.9;z<=TRACK.z+1.95;z+=.76)this.bar(half*2,.4,x,z,'#f4f6f2');
  for(const s of [-1,1])this.bar(.16,3.7,x+s*line,TRACK.z,'#f4f6f2');for(const s of [-1,1])this.label('LOOK',x+s*(line+1.1),TRACK.z,1.9,s*Q,'#f4f6f2');
 }
 private surroundings(){
  // Existing shared event architecture and foliage, all of it outside the ground anybody drives or walks on.
  const base=logisticsBarrierVenue('arena-dolly');
  for(const [x,z,yaw] of [[5.8,-5,-Q],[-20,SITE.north+3.4,0]] as const){const g=buildBarrierVenue({...base,id:'restock-service-'+x,profile:'service',name:'Backstage service yard',accent:'#497489'},'logistics');g.rotation.y=yaw;g.position.set(x,0,z);this.root.add(g);}
  const trees=woodland(56,78,91,[13,0,-37],true);trees.group.position.set(-13,0,-5);this.root.add(trees.group);
 }
}
/** The arrow on the ground and the tape round the bay, the same as on the other jobs. */
export class WayMarks{
 private readonly arrow:T.Mesh;private readonly tape=new T.Group();private readonly paint=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide});
 constructor(scene:T.Object3D){
  for(const s of [-1,1]){for(const [w,d,x,z] of [[.09,2.4,s*1.2,0],[2.49,.09,0,s*1.2]]){const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Q),this.paint);o.position.set(x,.04,z);this.tape.add(o);}}
  const s=new T.Shape([new T.Vector2(-.2,-.25),new T.Vector2(0,.4),new T.Vector2(.2,-.25),new T.Vector2(0,-.12)]);this.arrow=new T.Mesh(new T.ShapeGeometry(s).rotateX(Q),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}));this.arrow.scale.setScalar(1.7);scene.add(this.arrow,this.tape);
 }
 draw(way:{x:number;z:number;yaw:number}|null,bay:{x:number;z:number;ok:boolean}|null,time:number,still:boolean){
  this.arrow.visible=!!way;if(way){this.arrow.position.set(way.x,.05,way.z);this.arrow.rotation.y=way.yaw;}
  this.tape.visible=!!bay;if(bay){this.tape.position.set(bay.x,0,bay.z);this.paint.color.setHex(bay.ok?0x5df09a:0xffcf59);this.paint.opacity=still?.95:.75+.25*Math.sin(time*5);}
 }
}
