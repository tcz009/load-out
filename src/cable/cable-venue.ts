import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {addFestivalTreeline,dressSurface} from '../barrier/working-site-visuals';
import {Stock,V,canvasTexture} from '../changeover/changeover-venue';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {audienceMesh,type AudiencePosition} from '../render/event-scenery';
import {weldStatic} from '../render/scene-performance';
import {blueprintKitAsset} from '../truss/kit-bench';
import {ENDS,LEAF,PATH,RING,ROAD,SITE,type Art,type EndId} from './cable-plan';
/** The field between front of house and the stage, an hour before the gates.
 * Approved kit art only, and everything solid is drawn from the plan's own list. */
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),fest=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={
 foh:fest('festival-foh-tower'),delay:fest('festival-delay-tower'),mats:fest('event-mat-pallet'),genset:fest('power-generator-trailer'),bin:kit('site-wheelie-bin'),ped:kit('review-ped-barrier'),gate:kit('site-mesh-gate'),stack:fest('pallet-euro'),front:kit('mojo-front-barrier'),
 case:kit('cable-flight-case'),cover:fest('power-cable-cover-closed'),truss:fest('festival-truss-4m'),line:fest('festival-line-array'),sub:fest('festival-subwoofer'),screen:fest('festival-led-outdoor'),top:fest('festival-big-top'),van:fest('festival-burger-van'),bar:fest('festival-bar-marquee'),
} as const;
export type CableArtId=keyof typeof URLS;export type CableArt=Record<CableArtId,T.Group>;export type CableStock=Stock<CableArtId>;
/** One missing model stops the job, and nothing is faked. */
export async function loadCableArt():Promise<CableArt>{const ids=Object.keys(URLS) as CableArtId[],list=await Promise.all(ids.map(id=>loadPlantArt(URLS[id])));return Object.fromEntries(ids.map((id,i)=>[id,list[i]])) as CableArt;}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** How wide each model is as supplied, so a run of barriers can be fitted end to end. */
const WIDE:Partial<Record<Art,number>>={ped:2.28,gate:2.74,front:1.16};
export class CableVenue{
 readonly root=new T.Group();readonly crowd:ReturnType<typeof audienceMesh>;readonly sun=new T.DirectionalLight(0xfff1d8,2.5);readonly hemi=new T.HemisphereLight(0xe8f1ff,0x6b6258,2.1);readonly sky:T.Mesh;readonly grass:T.Mesh;readonly path:T.Mesh;readonly leaves:T.InstancedMesh;private textures:T.Texture[]=[];private gates:{o:T.Group;yaw:number;way:number;out:boolean}[]=[];private open=0;private pushed=0;private rings:Record<EndId,T.Mesh>;private made:{dispose():void}[]=[];
 constructor(scene:T.Scene,stock:CableStock){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.fog=new T.Fog(0xcfe4f2,42,105);scene.background=new T.Color(0xcfe4f2);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:36});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const dome=new T.SphereGeometry(92,24,12),c=new T.Color(),p=dome.attributes.position,k=new Float32Array(p.count*3),top=new T.Color(0x3f86c9),low=new T.Color(0xcfe4f2);for(let i=0;i<p.count;i++)c.copy(low).lerp(top,clamp(p.getY(i)/50,0,1)**.65).toArray(k,i*3);dome.setAttribute('color',new T.BufferAttribute(k,3));
  this.sky=new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.sky.renderOrder=-5;this.root.add(this.sky);
  const still=new T.Group(),put=(...a:Parameters<CableStock['put']>)=>{const g=stock.put(...a);still.add(g);return g;},box=(s:[number,number,number],q:[number,number,number],col:string,o={})=>addBox(still,s,q,col,o);
  const flat=(w:number,d:number,x:number,y:number,z:number,kind:'grass'|'track',rx:number,ry:number)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0xffffff}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;dressSurface(m,kind,rx,ry);this.root.add(m);return m;};
  this.grass=flat(150,130,0,0,16,'grass',34,30);this.path=flat(90,ROAD.z1-ROAD.z0,2,ROAD.y,(ROAD.z0+ROAD.z1)/2,'track',34,2);
  // ---- everything solid, from the plan
  for(const s of SITE){const wide=WIDE[s.art],sx=wide?s.hx*2/wide:1;if(s.art==='gate'){const i=Number(s.id.slice(-1)),d=i?1:-1,hinge=new T.Group(),g=stock.put('gate',-d*s.hx,0,0);g.scale.x=sx;/* Each leaf swings in from its own outside post. */hinge.position.set(s.x,0,s.z+d*s.hx);hinge.rotation.y=s.yaw;hinge.add(g);this.root.add(hinge);this.gates.push({o:hinge,yaw:s.yaw,way:d,out:s.id.startsWith('gate-out')});continue;}/* The pallet of ramps moves, so it is drawn with the kit. */if(s.art==='stack')continue;
   const g=put(s.art,s.x,0,s.z,s.yaw);g.scale.x=sx;}
  // ---- the stage, with the show already rigged
  const z=36.4;box([15.4,1.35,8],[-.8,.675,z+4],'#15181c',{rough:.95});box([15.4,.06,.08],[-.8,1.36,z+.02],'#dfe6ea');
  for(const x of [-8.2,6.6])for(let i=0;i<2;i++){const g=put('truss',x,0,z+.8);g.rotation.z=Math.PI/2;g.position.y=1.9+i*3.8;g.position.x=x+(x<0?.45:.45);}for(let i=0;i<4;i++)put('truss',-6.5+i*3.8,7.5,z+.8);
  for(let ix=0;ix<9;ix++)for(let iy=0;iy<4;iy++)put('screen',-4.8+ix,1.7+iy*.98,z+5.6,Math.PI);
  for(const s of [-1,1])for(let i=0;i<6;i++){const g=put('line',-.8+s*8.9,6.6-i*.47-i*i*.012,z+.2-i*i*.02,Math.PI);g.rotation.x=-i*.05;}for(const s of [-1,1])for(let i=0;i<4;i++)put('sub',-.8+s*(4.2+(i%2)*1.28),(i>>1)*.82,z-.7,Math.PI);
  // ---- outside the fence: the public's side
  put('top',-24,0,8,0,1.15,1.1,1.15);put('van',15.5,0,29.5,-Math.PI/2);put('bar',18.5,0,11,-Math.PI/2);put('bar',-18,0,30,Math.PI/2);
  const trees=new T.Group();trees.position.set(0,0,15);trees.scale.set(1.15,1.4,1.25);this.root.add(trees);this.leaves=addFestivalTreeline(trees as unknown as T.Scene)[1];
  const board=canvasTexture(512,160,q=>{q.fillStyle='#142038';q.fillRect(0,0,512,160);q.fillStyle='#ffce49';q.font='800 82px system-ui';q.textAlign='center';q.fillText('ENTRANCE',256,108);});this.textures.push(board);
  for(const e of [PATH.z0-.5,PATH.z1+.5])box([.09,3.3,.09],[9.75,1.65,e],'#aab3ba',{metal:.7,rough:.35});const sign=new T.Mesh(new T.PlaneGeometry(3.4,.95),new T.MeshStandardMaterial({map:board,roughness:.7,side:T.FrontSide}));/* From inside the field you see the back of it, so that has the game's own name on. */const inside=canvasTexture(512,160,q=>{q.fillStyle='#142038';q.fillRect(0,0,512,160);q.fillStyle='#f4f1e6';q.font='800 62px system-ui';q.textAlign='center';q.fillText('LOAD OUT',256,102,290);q.strokeStyle='#ffce49';q.lineWidth=13;for(const s of [-1,1])for(const x of [184,216]){q.beginPath();q.moveTo(256+s*x-10,46);q.lineTo(256+s*x+14,80);q.lineTo(256+s*x-10,114);q.stroke();}});this.textures.push(inside);const back=new T.Mesh(sign.geometry,new T.MeshStandardMaterial({map:inside,roughness:.7}));back.rotation.y=Math.PI;sign.add(back);sign.position.set(9.75,3,(PATH.z0+PATH.z1)/2);sign.rotation.y=Math.PI/2;this.root.add(sign);
  this.root.add(still);weldStatic([still],this.root);
  // ---- the public, waiting for the gates
  /* They stand either side of a clear way up to the gate; the ones who walk in come up that. */const people:AudiencePosition[]=[],rows=[17.3,18.1,18.9,19.7,22.95,23.75];for(let row=0;row<11;row++)for(let i=0;i<rows.length;i++){const a=Math.sin(row*127.1+i*311.7)*43758.5,q=a-Math.floor(a);if(q>.93||i>1&&i<4&&row<2)continue;people.push({position:V(10.6+row*.95+(q-.5)*.4,0,rows[i]+(q*7%1-.5)*.3),seated:false,yaw:-Math.PI/2+(q-.5)*.6});}
  this.crowd=audienceMesh(people,914,'field');this.crowd.reveal(1);this.crowd.group.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.receiveShadow=false;}});this.root.add(this.crowd.group);
  // ---- where the run can start, painted on the grass, and the taped line for the ramps
  const paint=new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.85,depthWrite:false,toneMapped:false}),ring=new T.RingGeometry(RING-.07,RING,48).rotateX(-Math.PI/2);this.made.push(paint,ring);
  const ringed=(e:EndId)=>{const m=new T.Mesh(ring,paint);m.position.set(ENDS[e].x,.016,ENDS[e].z);m.renderOrder=3;this.root.add(m);const l=canvasTexture(256,96,q=>{q.fillStyle='#ffce49';q.font='800 74px system-ui';q.textAlign='center';q.fillText(ENDS[e].short.toUpperCase(),128,74);}),name=new T.Mesh(new T.PlaneGeometry(1.1,.41).rotateX(-Math.PI/2).rotateY(Math.PI),new T.MeshBasicMaterial({map:l,transparent:true,depthWrite:false,toneMapped:false}));name.position.y=.004;name.renderOrder=3;m.add(name);this.textures.push(l);return m;};this.rings={foh:ringed('foh'),stage:ringed('stage')};
 }
 mark(show:readonly EndId[]){for(const e of Object.keys(this.rings) as EndId[])this.rings[e].visible=show.includes(e);}
 /** The way out, at the far end behind the picture. 0 shut, 1 open. */
 gate(dt:number,open:boolean){const was=this.open;this.open+=clamp((open?1:0)-this.open,-dt*.7,dt*.7);if(this.open===was)return;const u=this.open*this.open*(3-2*this.open);for(const g of this.gates)if(g.out)g.o.rotation.y=g.yaw+g.way*u*LEAF.turn;}
 /** The one leaf that is walked open for the public. The other stays shut. */
 leaf(u:number){if(u===this.pushed)return;this.pushed=u;this.gates[1].o.rotation.y=LEAF.yaw+LEAF.turn*u;}
 get opened(){return this.pushed;}
 step(eye:T.Vector3,follow:{x:number;z:number}){this.sky.position.set(eye.x,0,eye.z);this.sun.target.position.set(follow.x,0,follow.z);this.sun.position.set(follow.x+7,13,follow.z-8);}
 dispose(){this.sun.shadow.dispose();for(const o of this.crowd.owned)o.dispose();for(const o of this.made)o.dispose();for(const t of this.textures)t.dispose();disposePlantTree(this.root);}
}
