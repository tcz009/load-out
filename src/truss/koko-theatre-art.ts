/**
 * Original game interpretation of the restored Camden Palace auditorium.
 * Visual references: Historic England 1272425 (interior), KOKO's November 2025
 * hire brochure pp 6,9,11,13,16,18. Geometry and clearances are illustrative,
 * never a real venue survey, construction or rigging plan.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KOKO_STAGE } from './room-blueprint';

type V=readonly [number,number,number];
const R=0x7e202e, DARK=0x41151e, VELVET=0x9e273a, GOLD=0xba8e4a, LIGHTGOLD=0xddb872, MARBLE=0xb38b71, IRON=0x2c2223, STAGE=0x40352b, BLACK=0x22242a;
const vec=(p:V)=>new THREE.Vector3(...p);
const mirror=(p:V,side:number):V=>[side===1?p[0]:13-p[0],p[1],p[2]];

class Decor {
 private readonly parts=new Map<number,THREE.BufferGeometry[]>();
 constructor(private readonly name:string){}
 geo(ge:THREE.BufferGeometry,color:number,at:V=[0,0,0],scale:V=[1,1,1],rotation?:THREE.Quaternion){
  ge.scale(...scale);if(rotation)ge.applyQuaternion(rotation);ge.translate(...at);
  if(ge.index){const old=ge;ge=ge.toNonIndexed();old.dispose();}
  if(!ge.getAttribute('normal'))ge.computeVertexNormals();
  if(!ge.getAttribute('uv'))ge.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(ge.getAttribute('position').count*2),2));
  const list=this.parts.get(color)??[];list.push(ge);this.parts.set(color,list);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){this.geo(new THREE.BoxGeometry(w,h,d),color,[x,y,z]);}
 sphere(x:number,y:number,z:number,w:number,h:number,d:number,color:number){this.geo(new THREE.SphereGeometry(1,10,6),color,[x,y,z],[w,h,d]);}
 cyl(x:number,y:number,z:number,r1:number,r2:number,height:number,color:number){this.geo(new THREE.CylinderGeometry(r1,r2,height,14),color,[x,y,z]);}
 pipe(points:V[],radius:number,color:number,segments?:number){
  if(points.length<2)return;
  const path=new THREE.CatmullRomCurve3(points.map(vec),false,'centripetal');
  this.geo(new THREE.TubeGeometry(path,segments??Math.max(6,points.length*2),radius,6,false),color);
 }
 rod(a:V,b:V,r:number,color:number){
  const delta=vec(b).sub(vec(a)),center=vec(a).addScaledVector(delta,.5);
  this.geo(new THREE.CylinderGeometry(r,r,delta.length(),8),color,[center.x,center.y,center.z],[1,1,1],new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));
 }
 // Flat shape in world XZ with a small extruded thickness; all decor remains scenery.
 slab(points:readonly (readonly [number,number])[],y:number,thickness:number,color:number){
  const shape=new THREE.Shape();shape.moveTo(points[0][0],-points[0][1]);
  for(const p of points.slice(1))shape.lineTo(p[0],-p[1]);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
  g.rotateX(-Math.PI/2);this.geo(g,color,[0,y-thickness,0]);
 }
 // Red fan with a shaped tympanum; a rectangle beneath remains open for the stage.
 pediment(cx:number,base:number,z:number,half:number,rise:number,color:number){
  const shape=new THREE.Shape();shape.moveTo(-half,0);shape.lineTo(half,0);
  for(let i=30;i>=0;i--){const t=i/30;shape.lineTo((t*2-1)*half,Math.sin(t*Math.PI)*rise);}
  shape.closePath();this.geo(new THREE.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false}),color,[cx,base,z]);
 }
 finish():THREE.Group{
  const g=new THREE.Group();g.name=this.name;
  for(const [color,parts] of this.parts){
   const geo=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!geo)continue;
   const metal=color===GOLD||color===LIGHTGOLD;
   const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:metal?.54:.84,metalness:metal?.30:.02,side:THREE.DoubleSide}));
   mesh.receiveShadow=true;mesh.castShadow=false;g.add(mesh);
  }
  return g;
 }
}

/** Tall moulded red post with layered gilded capital and abstract leaf decoration. */
function column(b:Decor,x:number,z:number,base:number,top:number,r=.25){
 const span=top-base;
 b.box(x,base+.105,z,r*2.6,.21,r*2.6,MARBLE);
 b.box(x,base+.255,z,r*2.35,.10,r*2.35,GOLD);
 b.cyl(x,base+.355,z,r*1.13,r*.98,.10,GOLD);
 b.cyl(x,base+span*.5,z,r*.87,r,span-.75,R);
 for(let i=0;i<10;i++){
  const t=i*Math.PI*2/10;
  b.rod([x+Math.cos(t)*r*.91,base+.48,z+Math.sin(t)*r*.91],[x+Math.cos(t)*r*.86,top-.42,z+Math.sin(t)*r*.86],.019,VELVET);
 }
 b.cyl(x,top-.35,z,r*1.25,r*.91,.21,GOLD);
 for(let i=0;i<8;i++){
  const t=i*Math.PI/4;b.sphere(x+Math.cos(t)*r*.88,top-.265,z+Math.sin(t)*r*.88,r*.29,.19,r*.29,LIGHTGOLD);
 }
 b.box(x,top-.092,z,r*2.75,.185,r*2.75,GOLD);
}

function goldArch(b:Decor,x:number,z:number,baseY:number,width:number,rise:number,side:number){
 // Arched bay on the lateral wall, red velvet recess and a lined canopy.
 const X=(a:number)=>side===1?a:13-a;
 const pts:V[]=[];
 pts.push([X(x),baseY,z-width/2]);
 for(let i=0;i<=16;i++){const t=i/16;pts.push([X(x),baseY+1.15+Math.sin(Math.PI*t)*rise,z-width/2+t*width]);}
 pts.push([X(x),baseY,z+width/2]);
 b.pipe(pts,.045,GOLD,32);
 const ribs:V[][]=[];
 for(let i=0;i<9;i++){
  const f=i/8,zz=z-width/2+f*width,y=baseY+1.15+Math.sin(f*Math.PI)*rise;
  ribs.push([[X(x+.06),baseY+1.18,zz],[X(x+.04),y,zz],[X(x-.10),baseY+2.0,z]]);
 }
 ribs.forEach(pts=>b.pipe(pts,.025,LIGHTGOLD,8));
}
function lateralBay(b:Decor,side:number,z:number,level:number){
 const X=(a:number)=>side===1?a:13-a,mir=(p:V)=>mirror(p,side);
 const width=2.65,half=width/2,front=1.15;
 // Fixed arcade backing and the visibly bowed cantilever edge.
 b.box(X(.16),level+.77,z,.13,1.70,width-.08,DARK);
 b.box(X(.24),level+.60,z,.075,1.12,width-.30,VELVET);
 goldArch(b,.34,z,level+.03,width-.20,.68,side);
 const curve:V[]=Array.from({length:13},(_,i)=>{
  const t=i/12;return mir([front+.47*Math.sin(Math.PI*t),level,z-half+t*width]);
 });
 const poly:[[number,number],...[number,number][]]=[[X(.05),z-half],...curve.map(p=>[p[0],p[2]] as [number,number]),[X(.05),z+half]];
 b.slab(poly,level,.34,R);
 // Swept fascia and thin mouldings follow the curved front, not a straight wall.
 for(const [offset,r,col] of [[-.18,.13,R],[-.05,.045,GOLD],[-.31,.035,LIGHTGOLD],[.48,.035,IRON]] as const)
   b.pipe(curve.map(p=>[p[0],p[1]+offset,p[2]]),r,col,24);
 for(let i=0;i<curve.length;i++){
  const p=curve[i];b.rod([p[0],level+.03,p[2]],[p[0],level+.47,p[2]],.019,IRON);
 }
 // Rococo swags and gilded medallion following the curved apron.
 const swag:V[]=Array.from({length:11},(_,i)=>{
  const t=i/10,x=front+.47*Math.sin(Math.PI*t)+.12;return mir([x,level-.12-.11*Math.sin(Math.PI*t),z-half+.12+t*(width-.24)]);
 });
 b.pipe(swag,.032,GOLD,18);
 b.sphere(X(front+.58),level-.19,z,.08,.12,.11,LIGHTGOLD);
 // Decorative velvet drapes near both piers, open centre and clear audience sightlines.
 for(const end of [-1,1])for(let j=0;j<4;j++)b.box(X(.38+j*.012),level+.63,z+end*(half-.12-j*.045),.075,1.20,.055,VELVET);
}

function side(b:Decor,side:number){
 const X=(a:number)=>side===1?a:13-a;
 // Three repeating arched bay positions on both sides, two visually separate tiers.
 // Exact historical box allocations, VIP partitions and stair detail are not surveyed.
 for(const z of [10.3,13.4,16.5])for(const y of [2.85,6.0])lateralBay(b,side,z,y);
 for(const z of [8.75,11.85,14.95,18.15])column(b,X(.47),z,.05,9.70,.24);
 // Lower mezzanine strip, top cornice, gilt brackets and vertical trim.
 for(const y of [2.45,5.6,9.70,10.4]){
  b.box(X(.18),y,15.15,.23,.16,13.0,GOLD);
  b.box(X(.28),y+.11,15.15,.17,.06,13.0,LIGHTGOLD);
 }
 for(let z=9;z<22.5;z+=.52)b.box(X(.25),10.23,z,.22,.20,.14,MARBLE);
 // Rear dress-circle wing bends inward rather than blocking the plan.
 const curve:V[]=Array.from({length:12},(_,i)=>{const t=i/11;return [X(1.05+1.35*t*t),6.0,18.15+t*4.0];});
 b.slab([[X(.02),18.15],...curve.map(p=>[p[0],p[2]] as [number,number]),[X(.02),22.15]],6.0,.36,R);
 b.pipe(curve.map(p=>[p[0],5.78,p[2]]),.12,R,24);
 b.pipe(curve.map(p=>[p[0],5.99,p[2]]),.04,GOLD,24);
 b.pipe(curve.map(p=>[p[0],6.48,p[2]]),.035,IRON,24);
 curve.forEach(p=>b.rod([p[0],6.02,p[2]],[p[0],6.48,p[2]],.018,IRON));
}

function stage(b:Decor){
 const s=KOKO_STAGE,w=s.right-s.left,d=s.far-s.near,c=(s.right+s.left)/2;
 b.box(c,.47,(s.near+s.far)/2,w,.94,d,BLACK);
 b.box(c,.97,(s.near+s.far)/2,w,.06,d,STAGE);
 b.box(c,.87,s.far+.01,w,.19,.05,IRON);
 // Distinct side stairs, illustrative fixed scenery, not operating instructions.
 for(const x of [1.3,11.7])for(let i=0;i<3;i++)b.box(x,.16+i*.16,8.10-i*.28,.68,.32+i*.32,.28,BLACK);
 // Proscenium columns, segmental pediment, sunburst rays and gold theatrical mask.
 for(const x of [1.19,11.81]){
  column(b,x,8.28,.02,8.55,.35);
  b.box(x,5.28,8.09,1.38,6.18,.20,R);
 }
 b.box(c,8.40,8.28,10.60,.62,.30,R);
 for(const y of [8.11,8.69])b.box(c,y,8.46,10.76,.10,.18,GOLD);
 b.pediment(c,8.72,8.41,4.90,1.86,R);
 const arch:V[]=Array.from({length:29},(_,i)=>{const t=i/28;return [c+(2*t-1)*4.90,8.72+Math.sin(t*Math.PI)*1.86,8.61];});
 b.pipe(arch,.085,GOLD,56);b.pipe(arch.map(p=>[p[0]*.995+.0325,p[1]-.12,p[2]-.018]),.038,LIGHTGOLD,56);
 for(let i=1;i<=17;i++){
  const angle=Math.PI*i/18,x=c+4.34*Math.cos(angle),y=8.73+1.61*Math.sin(angle);
  b.rod([c+.25*Math.cos(angle),8.95+.19*Math.sin(angle),8.66],[x,y,8.66],.035,GOLD);
 }
 // Original abstract gilded theatre mask, not copied artwork.
 b.sphere(c,9.12,8.70,.23,.34,.12,LIGHTGOLD);
 for(const x of [c-.083,c+.083])b.sphere(x,9.20,8.813,.045,.028,.018,IRON);
 b.sphere(c,9.11,8.83,.046,.074,.035,GOLD);b.sphere(c,8.99,8.813,.064,.027,.018,IRON);
 b.sphere(c,10.50,8.67,.27,.21,.10,GOLD);
 // Velvet upper swag and side drapes. Actual screen and guest kit stay unobstructed.
 for(const z of [1.0,8.01]){
  for(const x of [2.05,10.95])for(let i=0;i<9;i++)b.box(x+(i-4)*.055,3.5,z+.04*Math.sin(i*1.3),.075,5.0,.14,i%2?DARK:VELVET);
 }
 for(let k=0;k<4;k++){
  const mid=c+(k-1.5)*2.1,points:V[]=Array.from({length:11},(_,i)=>[mid-1.08+i*.216,7.5-.40*Math.sin(i*Math.PI/10),8.06]);
  b.pipe(points,.11,VELVET,20);b.pipe(points.map(p=>[p[0],p[1]-.09,p[2]+.09]),.026,GOLD,20);
 }
 // Permanent venue rig as architectural dressing; guest audio kit is editable.
 for(const x of [1.98,11.02]){
  for(let i=0;i<6;i++){
   const y=7.1-i*.47,z=8.0+i*i*.012;
   b.box(x,y,z,.77,.43,.56,BLACK);b.box(x,y,z+.29,.70,.37,.035,IRON);
   b.box(x,y-.14,z+.32,.65,.025,.02,0x545454);
  }
  b.rod([x,7.35,8.00],[x,8.10,8.00],.033,IRON);
 }
}

function roofAndRear(b:Decor){
 const c=6.5,cy=11.05,cz=15.3;
 // Full rounded second dress circle at the rear, visible only in show camera.
 for(const level of [2.85,6.0]){
  const curve:V[]=Array.from({length:29},(_,i)=>{const t=i/28;return [1.25+t*10.5,level,22.1-1.15*Math.sin(Math.PI*t)];});
  b.slab([[.02,24],...curve.map(p=>[p[0],p[2]] as [number,number]),[12.98,24]],level,.36,R);
  b.pipe(curve.map(p=>[p[0],level-.19,p[2]]),.15,R,56);
  b.pipe(curve.map(p=>[p[0],level-.02,p[2]]),.045,GOLD,56);
  b.pipe(curve.map(p=>[p[0],level+.49,p[2]]),.035,IRON,56);
  curve.forEach(p=>b.rod([p[0],level+.03,p[2]],[p[0],level+.49,p[2]],.019,IRON));
 }
 b.box(6.5,6,24.08,13,12,.16,DARK);b.box(13.08,6,12,.16,12,24,DARK);
 // Oval shallow dome and layered cove ring. Underside visible from virtual audience.
 b.geo(new THREE.SphereGeometry(1,48,12,0,Math.PI*2,0,Math.PI/2),R,[c,cy,cz],[5.75,.94,7.35]);
 for(const [rx,rz,y,color] of [[5.75,7.35,cy,GOLD],[5.90,7.45,cy-.08,MARBLE],[5.99,7.53,cy-.20,GOLD]] as const){
  const ring:V[]=Array.from({length:65},(_,i)=>{const a=Math.PI*2*i/64;return [c+Math.sin(a)*rx,y,cz+Math.cos(a)*rz];});
  b.pipe(ring,.075,color,96);
 }
 for(let i=0;i<24;i++){
  const a=Math.PI*2*i/24,pts:V[]=Array.from({length:10},(_,j)=>{
   const t=(j+1)/10;return [c+Math.sin(a)*5.70*t,cy+.88*Math.sqrt(1-t*t),cz+Math.cos(a)*7.30*t];});
  b.pipe(pts,.023,GOLD,18);
 }
 for(const x of [.25,12.75])b.box(x,11.28,15.2,.45,.75,17.1,DARK);
 b.box(c,11.25,23.63,12.5,.50,.75,DARK);
 b.box(c,11.25,7.75,12.5,.50,.75,DARK);
 b.rod([c,10.57,cz],[c,11.94,cz],.035,BLACK);
}

function bigMirrorBall():THREE.Group{
 const g=new THREE.Group();g.name='koko-house-mirror-ball';g.position.set(6.5,9.83,15.30);
 const core=new THREE.Mesh(new THREE.SphereGeometry(.697,22,14),new THREE.MeshStandardMaterial({color:0x3b3433,roughness:.42}));g.add(core);
 const verts:number[]=[],colors:number[]=[];
 const rgb=[new THREE.Color(0xb6b2af),new THREE.Color(0xe0d7cc),new THREE.Color(0xb5c3ce),new THREE.Color(0x8e796e)];
 function point(a:number,t:number){return [.71*Math.sin(a)*Math.cos(t),.71*Math.cos(a),.71*Math.sin(a)*Math.sin(t)];}
 for(let j=0;j<18;j++){
  const a0=j*Math.PI/18+.006,a1=(j+1)*Math.PI/18-.006,n=Math.max(6,Math.round(40*Math.sin((a0+a1)*.5)));
  for(let i=0;i<n;i++){
   const t0=i*Math.PI*2/n+.006,t1=(i+1)*Math.PI*2/n-.006;
   const p=[point(a0,t0),point(a0,t1),point(a1,t1),point(a1,t0)],col=rgb[(i*13+j*7)%4];
   for(const k of [0,1,2,0,2,3]){verts.push(...p[k]);colors.push(col.r,col.g,col.b);}
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 g.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.67,roughness:.21,side:THREE.DoubleSide})));
 return g;
}

/** One persistent set of original shell meshes, with hidden cutaway sections for edit. */
export function buildKokoAuditorium():THREE.Group{
 const root=new THREE.Group();root.name='koko-auditorium';
 const cut=new Decor('koko-cutaway-architecture');stage(cut);side(cut,1);root.add(cut.finish());
 const full=new Decor('koko-full-architecture');side(full,-1);roofAndRear(full);
 const envelope=new THREE.Group();envelope.name='koko-show-envelope';envelope.add(full.finish(),bigMirrorBall());envelope.visible=false;root.add(envelope);
 return root;
}
