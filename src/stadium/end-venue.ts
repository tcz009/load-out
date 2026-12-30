import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {Stock} from '../changeover/changeover-venue';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {weldStatic} from '../render/scene-performance';
import {blueprintKitAsset} from '../truss/kit-bench';
import {BIN,CARGO,LANE_A,LANE_B,LANE_W,LORRY,ROW_Z,SITE,SPOTS,SPOT_Z,STILLAGES,TUNNEL,WEST,slotX,spotX} from './end-plan';
import {bowlPoint,buildStadiumBowl} from './stadium-bowl';
/** The end of a made-up stadium: fixed seats round matting that covers the
 * grass, the way out at one side, and the lorry. Everything solid down on the
 * floor is drawn from the plan's own list. */
const fest=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={seat:fest('seating-grandstand-tip-up-seat'),stillage:fest('seating-grandstand-seat-stillage'),deck:fest('festival-deck-2x1'),tube:fest('festival-ledger-2m'),bin:blueprintKitAsset('models/site-wheelie-bin.glb'),ped:blueprintKitAsset('models/review-ped-barrier.glb')} as const;
export type EndArtId=keyof typeof URLS;export type EndArt=Record<EndArtId,T.Group>;export type EndStock=Stock<EndArtId>;
export type Loaded={art:EndArt;lorry:FleetGlb};
/** One missing model stops the job, and nothing is faked. */
export async function loadEndArt():Promise<Loaded>{const ids=Object.keys(URLS) as EndArtId[],[lorry,...list]=await Promise.all([loadFleetGlb('FB26'),...ids.map(id=>loadPlantArt(URLS[id]))] as const);return {lorry,art:Object.fromEntries(ids.map((id,i)=>[id,list[i]])) as EndArt};}
/** The bowl's own shape, stretched until the floor fits inside it, its long way down the pitch. */
const BOWL={x:-4.2,z:-60.2,across:1.9,up:1.55} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const mats=()=>{
 // Grey locked tiles, 1.22 m, with the raised tread and a fastener at the corners: four by four in one picture.
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!,n=128;for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=150+((i*7+j*5)%4)*4;x.fillStyle='rgb('+v+','+(v+4)+','+(v+7)+')';x.fillRect(i*n,j*n,n,n);x.fillStyle='rgba(255,255,255,.10)';for(let a=0;a<6;a++)for(let b=0;b<6;b++)x.fillRect(i*n+14+a*18+(b%2)*4,j*n+16+b*18,9,4);x.fillStyle='rgba(24,30,38,.55)';x.fillRect(i*n,j*n,n,2.5);x.fillRect(i*n,j*n,2.5,n);x.fillStyle='rgba(30,36,44,.6)';x.beginPath();x.arc(i*n+9,j*n+9,3.4,0,7);x.fill();}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
};
export class EndVenue{
 /** the one that gets wheeled off at the end */bin!:T.Object3D;readonly root=new T.Group();readonly sun=new T.DirectionalLight(0xfff0d8,2.5);private hemi=new T.HemisphereLight(0xe6f0ff,0x7d7a74,2.1);private sky:T.Mesh;private rolled=0;private readonly still=new T.Group();
 constructor(scene:T.Scene,stock:EndStock,readonly lorry:FleetGlb){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.fog=new T.Fog(0xcbdcec,60,190);scene.background=new T.Color(0xcbdcec);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:50});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const dome=new T.SphereGeometry(165,20,10),c=new T.Color(),p=dome.attributes.position,k=new Float32Array(p.count*3),top=new T.Color(0x4a8ccc),low=new T.Color(0xcbdcec);for(let i=0;i<p.count;i++)c.copy(low).lerp(top,clamp((p.getY(i)-14)/90,0,1)**.7).toArray(k,i*3);dome.setAttribute('color',new T.BufferAttribute(k,3));
  this.sky=new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.sky.renderOrder=-5;this.root.add(this.sky);
  // The matting, wall to wall over the grass.
  const map=mats(),floor=new T.Mesh(new T.PlaneGeometry(150,190),new T.MeshStandardMaterial({map,roughness:.92}));map.repeat.set(150/4.88,190/4.88);floor.rotation.x=-Math.PI/2;floor.position.set(BOWL.x,0,BOWL.z);floor.receiveShadow=true;this.root.add(floor);
  this.bowl();this.tape();this.wayOut();
  for(const s of SITE)if(s.art==='bin'){const g=stock.put('bin',s.x,0,s.z,Math.PI/2);if(s.x===BIN.x&&s.z===BIN.z){this.bin=g;this.root.add(g);}else this.still.add(g);}
  // Crew barriers between the stand and the people going round it, out of every way.
  for(const b of SITE)if(b.art==='ped')this.still.add(stock.put('ped',b.x,0,b.z,Math.PI/2));
  this.root.add(this.still);weldStatic([this.still],this.root);
  lorry.setShadows(true,true);lorry.root.rotation.y=Math.PI/2;this.root.add(lorry.root);this.move(0);
 }
 /** The fixed seats. Low in front of the wall behind the stand, with the big side and far end up to the roof. */
 private bowl(){
  const g=new T.Group();g.position.set(BOWL.x,0,BOWL.z);g.rotation.y=Math.PI/2;g.scale.set(BOWL.across,BOWL.up,BOWL.across);
  const at=(i:number)=>{const q=bowlPoint((i+.5)/144,27);return {x:BOWL.x+q.z*BOWL.across,z:BOWL.z-q.x*BOWL.across};},way=(i:number)=>{const q=at(i);return q.x>30&&q.z>TUNNEL.z0-1.4&&q.z<-9.5;};
  buildStadiumBowl(g,{grounds:false,open:way,far:i=>!way(i),high:i=>{const q=at(i);return !way(i)&&q.z<4&&Math.abs(q.z-(-20))>13;},wall:i=>!way(i)&&at(i).z<4});g.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.receiveShadow=false;}});this.root.add(g);
  const wall=SITE.find(s=>s.art==='wall')!,m=new T.Mesh(new T.BoxGeometry(wall.hx*2,wall.y1!,wall.hz*2),new T.MeshStandardMaterial({color:0x2c4a6b,roughness:.8}));m.position.set(wall.x,wall.y1!/2,wall.z);m.castShadow=m.receiveShadow=true;this.still.add(m);
 }
 /** GUESS: tape on the matting. A box for each place in the rows and each filling place, and arrows for the one-way round. */
 private tape(){
  const q:number[]=[],bar=(x0:number,z0:number,x1:number,z1:number)=>q.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0),frame=(x:number,z:number,hx:number,hz:number,t=.07)=>{bar(x-hx,z-hz,x+hx,z-hz+t);bar(x-hx,z+hz-t,x+hx,z+hz);bar(x-hx,z-hz,x-hx+t,z+hz);bar(x+hx-t,z-hz,x+hx,z+hz);};
  STILLAGES.forEach((_,i)=>frame(slotX(i),ROW_Z,CARGO.hx+.16,CARGO.hz+.16));for(let k=0;k<SPOTS;k++)frame(spotX(k),SPOT_Z,CARGO.hx+.16,CARGO.hz+.16);
  const edge=(x0:number,x1:number,z:number)=>{for(let x=x0;x<x1;x+=3)bar(x,z-.04,Math.min(x1,x+1.8),z+.04);};edge(slotX(0)-3,LORRY.x+6,LANE_A-1.9);edge(slotX(0)-3,LORRY.x+6,LANE_A+1.9);edge(WEST,TUNNEL.mouth,(LANE_B+LANE_W)/2);
  const arrow=(x:number,z:number,d:number)=>{bar(Math.min(x,x-d*.9),z-.07,Math.max(x,x-d*.9),z+.07);q.push(...d>0?[x+.55,0,z,x,0,z-.34,x,0,z+.34]:[x-.55,0,z,x,0,z+.34,x,0,z-.34]);};for(let x=-8;x<42;x+=9){arrow(x,LANE_B,1);arrow(x,LANE_W,-1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q,3));const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xf2d34b,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.position.y=.008;m.renderOrder=1;this.root.add(m);
 }
 /** Out under the seats: one mouth for the forklifts, one for the lorry, each with a dark strip curtain. */
 private wayOut(){
  const wall=new T.MeshStandardMaterial({color:0x8d99a3,roughness:.9}),box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,m:T.Material=wall)=>{const o=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0),m);o.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);this.still.add(o);return o;},H=4.9,{mouth:M,z0,z1}=TUNNEL,L0=-16.9,L1=-12.2;
  box(M,M+14,0,H+3,z0-1.2,z0);box(M,M+14,0,H+3,z1,L0);box(M,M+14,0,H+3,L1,L1+1.2);box(M,M+14,H,H+3,z0,L1);
  const sign=new T.MeshStandardMaterial({color:0x24486e,roughness:.7});box(M-.06,M,H+.4,H+2.2,z0+1,L1-1,sign);
  const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d')!;x.fillStyle='#0b0f14';x.fillRect(0,0,256,64);for(let i=0;i<32;i++){x.fillStyle=i%2?'#141a21':'#0d1218';x.fillRect(i*8,0,7,64);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;
  for(const [a,b] of [[z0,z1],[L0,L1]]){const m=t.clone();m.repeat.set((b-a)/5,1);const p=new T.Mesh(new T.PlaneGeometry(b-a,H),new T.MeshBasicMaterial({map:m,side:T.DoubleSide}));p.rotation.y=-Math.PI/2;p.position.set(M+4.6,H/2,(a+b)/2);this.root.add(p);}t.dispose();
 }
 /** How far the lorry has gone, 0 to 1. */
 move(away:number){const d=away*46;this.lorry.root.position.set(LORRY.x+4.201+d,0,LORRY.z);this.lorry.root.visible=away<1;if(d!==this.rolled){this.rolled=d;this.lorry.rollWheels(d);}}
 step(eye:T.Vector3,follow:{x:number;z:number}){this.sky.position.set(eye.x,0,eye.z);this.sun.target.position.set(follow.x,0,follow.z);this.sun.position.set(follow.x-9,17,follow.z-11);}
 dispose(){this.sun.shadow.dispose();disposePlantTree(this.root);this.root.removeFromParent();}
}
