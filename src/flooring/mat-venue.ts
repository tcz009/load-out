import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {addFestivalTreeline,dressSurface} from '../barrier/working-site-visuals';
import {Stock} from '../changeover/changeover-venue';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {weldStatic} from '../render/scene-performance';
import {blueprintKitAsset} from '../truss/kit-bench';
import {COLS,HALF_ROAD,LOADS,PITCH,SITE,TILES,TRUCK,YARD} from './mat-plan';
/** A yard at the edge of a soft field, and the way out over it. Approved kit
 * art only, and everything solid is drawn from the plan's own list. */
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),fest=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={mat:fest('event-mat'),pallet:PUBLIC_BASE_URL+'assets/site-service-kit/stock-pallet-pop.glb',ped:kit('review-ped-barrier'),bin:kit('site-wheelie-bin'),top:fest('festival-big-top'),bar:fest('festival-bar-marquee'),genset:fest('power-generator-trailer')} as const;
export type MatArtId=keyof typeof URLS;export type MatArt=Record<MatArtId,T.Group>;export type MatStock=Stock<MatArtId>;
export type Loaded={art:MatArt;truck:FleetGlb;/** the first vehicle over the road */first:FleetGlb;/** who drives it; null leaves the plain figure */colin:CrewTemplate|null};
/** One missing model stops the job, and nothing is faked. */
export async function loadMatArt():Promise<Loaded>{
 const ids=Object.keys(URLS) as MatArtId[],[truck,first,colin,...list]=await Promise.all([loadFleetGlb('FB75'),loadFleetGlb('BX75'),loadCrewSkin('colin'),...ids.map(id=>loadPlantArt(URLS[id]))] as const),art=Object.fromEntries(ids.map((id,i)=>[id,list[i]])) as MatArt;
 // The approved stock pallet, without the stock.
 const only=art.pallet.getObjectByName('Pallet');if(!only)throw Error('The approved pallet model has no Pallet part');const bare=new T.Group();only.updateWorldMatrix(true,true);bare.attach(only);disposePlantTree(art.pallet);art.pallet=bare;return {art,truck,first,colin};
}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export class MatVenue{
 readonly root=new T.Group();readonly sun=new T.DirectionalLight(0xfff1d8,2.6);readonly pallets:T.Group[];private hemi=new T.HemisphereLight(0xe8f1ff,0x6b6258,2.1);private sky:T.Mesh;private line:T.InstancedMesh;
 constructor(scene:T.Scene,stock:MatStock,truck:FleetGlb){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.fog=new T.Fog(0xcfe4f2,42,110);scene.background=new T.Color(0xcfe4f2);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:40});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const dome=new T.SphereGeometry(95,24,12),c=new T.Color(),p=dome.attributes.position,k=new Float32Array(p.count*3),top=new T.Color(0x3f86c9),low=new T.Color(0xcfe4f2);for(let i=0;i<p.count;i++)c.copy(low).lerp(top,clamp(p.getY(i)/50,0,1)**.65).toArray(k,i*3);dome.setAttribute('color',new T.BufferAttribute(k,3));
  this.sky=new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.sky.renderOrder=-5;this.root.add(this.sky);
  const still=new T.Group(),put=(...a:Parameters<MatStock['put']>)=>{const g=stock.put(...a);still.add(g);return g;};
  const flat=(w:number,d:number,x:number,y:number,z:number,kind:'grass'|'track',rx:number,ry:number)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0xffffff}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;dressSurface(m,kind,rx,ry);this.root.add(m);return m;};
  // The mats lie on the grass with their tops flush with the yard.
  flat(170,150,0,-.038,18,'grass',38,34);flat(YARD.x1-YARD.x0+4,YARD.z1-YARD.z0+14,(YARD.x0+YARD.x1)/2,0,(YARD.z0-14+YARD.z1)/2,'track',9,14);
  addBox(still,[YARD.x1-YARD.x0+4,.05,.09],[(YARD.x0+YARD.x1)/2,-.024,YARD.z1+.03],'#8f8a80',{rough:.95});
  for(const s of SITE){if(s.art==='none')continue;const g=put(s.art as 'ped'|'bin',s.x,0,s.z,s.yaw??0);if(s.art==='ped')g.scale.x=s.hx*2/2.28;}
  // Where the road is going, and what is waiting for it.
  put('top',-13,-.038,38,.3,1.1,1.1,1.1);put('bar',9,-.038,30,-2.5);put('bar',16.5,-.038,25,-2.2);put('genset',-8.6,-.038,24,.6);
  const trees=new T.Group();trees.position.set(0,-.05,14);trees.scale.set(1.2,1.4,1.35);this.root.add(trees);addFestivalTreeline(trees as unknown as T.Scene);
  this.root.add(still);weldStatic([still],this.root);
  truck.setShadows(true,true);truck.root.position.set(TRUCK.x,0,TRUCK.z+2.341);this.root.add(truck.root);
  this.pallets=Array.from({length:LOADS},()=>{const g=stock.take('pallet');this.root.add(g);return g;});
  // The line of the road, marked on the grass: a short white dash at every joint down both sides.
  const n=2*(TILES/COLS+1),dash=new T.PlaneGeometry(.07,.42).rotateX(-Math.PI/2);this.line=new T.InstancedMesh(dash,new T.MeshBasicMaterial({color:0xf4f6ee,transparent:true,opacity:.85,depthWrite:false}),n);const m=new T.Matrix4();for(let i=0;i<n;i++)this.line.setMatrixAt(i,m.makeTranslation((i%2?1:-1)*(HALF_ROAD+.16),-.03,(i>>1)*PITCH));this.line.frustumCulled=false;this.line.renderOrder=1;this.root.add(this.line);
 }
 step(eye:T.Vector3,follow:{x:number;z:number}){this.sky.position.set(eye.x,0,eye.z);this.sun.target.position.set(follow.x,0,follow.z);this.sun.position.set(follow.x+8,14,follow.z-8);}
 dispose(){this.sun.shadow.dispose();this.line.dispose();disposePlantTree(this.root);}
}
