/**
 * The old theatre, inside: the game's own made-up old theatre. A stepped,
 * teal-tiled stage frame, honey brick and plaster, two tiers of straight
 * balconies with cut-off corners, a starred ceiling and a gold lamb on a shell.
 * No real building is copied. Everything here is scenery: the stage, the room
 * size and every place where kit can stand are set in room-blueprint.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THEATRE_STAGE } from './room-blueprint';
import { theatreSkin, type TheatreSkin } from './room-environment-art';

type V=readonly [number,number,number];
type Paint='speaker'|'tile'|'brick'|'plaster'|'boards'|'plum'|'velvet'|'gold'|'cream'|'teal'|'dark'|'lamp';
/** Texture size in metres; the colour alone is used where there is no canvas. */
const PAINT:Record<Paint,{color:number;rough:number;metal?:number;skin?:TheatreSkin;size?:number;glow?:number}>={
 tile:{color:0x146a63,rough:.3,skin:'glazed',size:1.2},brick:{color:0xc98d48,rough:.86,skin:'honeybrick',size:1.6},
 plaster:{color:0xcf9f5c,rough:.9,skin:'plaster',size:2.6},boards:{color:0x6d4c31,rough:.62,skin:'wood',size:2.5},
 plum:{color:0x571e39,rough:.6},velvet:{color:0x7a2347,rough:.95},gold:{color:0xe2a83c,rough:.36,metal:.35},cream:{color:0xe9d8b4,rough:.8},
 teal:{color:0x1b6a66,rough:.55},dark:{color:0x2a1d1c,rough:.7},speaker:{color:0x15161a,rough:.75},lamp:{color:0xffc56e,rough:.5,glow:.62},
};
const vec=(p:V)=>new THREE.Vector3(...p);
/** Lamps of the ceiling ring hang no lower than this, above every truss and motor. */
export const CEILING_CLEAR_M=10.85;

class Decor {
 private readonly parts=new Map<Paint,THREE.BufferGeometry[]>();
 constructor(private readonly name:string){}
 geo(ge:THREE.BufferGeometry,paint:Paint,m?:THREE.Matrix4){
  if(m)ge.applyMatrix4(m);
  if(ge.index){const old=ge;ge=ge.toNonIndexed();old.dispose();}
  // A mirrored part turns inside out: swap two corners of each triangle.
  if(m&&m.determinant()<0)for(const key of ['position','normal']){
   const a=ge.getAttribute(key);if(!a)continue;
   for(let i=0;i<a.count;i+=3){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);a.setXYZ(i,a.getX(i+1),a.getY(i+1),a.getZ(i+1));a.setXYZ(i+1,x,y,z);}
  }
  if(!ge.getAttribute('normal'))ge.computeVertexNormals();
  const p=ge.getAttribute('position'),n=ge.getAttribute('normal'),uv=new Float32Array(p.count*2),s=PAINT[paint].size??1;
  for(let i=0;i<p.count;i++){
   const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
   uv[i*2]=(nx>ny&&nx>nz?p.getZ(i):p.getX(i))/s;uv[i*2+1]=(ny>=nx&&ny>=nz?p.getZ(i):p.getY(i))/s;
  }
  ge.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const list=this.parts.get(paint)??[];list.push(ge);this.parts.set(paint,list);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,paint:Paint){this.geo(new THREE.BoxGeometry(w,h,d),paint,new THREE.Matrix4().makeTranslation(x,y,z));}
 ball(x:number,y:number,z:number,rx:number,ry:number,rz:number,paint:Paint,seg=10){this.geo(new THREE.SphereGeometry(1,seg,Math.ceil(seg*.6)),paint,new THREE.Matrix4().makeTranslation(x,y,z).scale(new THREE.Vector3(rx,ry,rz)));}
 rod(a:V,b:V,r:number,paint:Paint,sides=6){
  const d=vec(b).sub(vec(a)),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  this.geo(new THREE.CylinderGeometry(r,r,d.length(),sides),paint,new THREE.Matrix4().compose(vec(a).addScaledVector(d,.5),q,new THREE.Vector3(1,1,1)));
 }
 /** A solid from an outline; `m` lays it into the room. */
 solid(outline:readonly (readonly [number,number])[],depth:number,paint:Paint,m:THREE.Matrix4){
  const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2(p[0],p[1])));
  this.geo(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),paint,m);
 }
 finish():THREE.Group{
  const g=new THREE.Group();g.name=this.name;
  for(const [paint,parts] of this.parts){
   const geo=mergeGeometries(parts.map(p=>p),false);parts.forEach(p=>p.dispose());if(!geo)continue;
   const s=PAINT[paint],map=s.skin?theatreSkin(s.skin):null;
   const mat=new THREE.MeshStandardMaterial({color:map?0xffffff:s.color,map,roughness:s.rough,metalness:s.metal??0});
   if(s.glow){mat.emissive.set(s.color);mat.emissiveIntensity=s.glow;}
   const mesh=new THREE.Mesh(geo,mat);mesh.name='lambden-'+paint;mesh.receiveShadow=true;g.add(mesh);
  }
  return g;
 }
}
/** Places art drawn flat (x right, y up, z towards the viewer) on a wall of the hall. */
const facing=(x:number,y:number,z:number,turn:number,s=1)=>new THREE.Matrix4().makeRotationY(turn).setPosition(x,y,z).scale(new THREE.Vector3(s,s,s));

/** The house badge: a scallop shell of rounded ribs. */
function shell(b:Decor,m:THREE.Matrix4,r:number,ribs=9,paint:Paint='gold'){
 for(let i=0;i<ribs;i++){
  const a=Math.PI*(i+.5)/ribs,len=r*(.84+.16*Math.sin(a)),w=len*Math.tan(Math.PI/ribs/2)*.95,t=r*.13;
  const pts:V[]=[[0,.1*r,0],[w,len*.8,0],[w*.62,len*.95,0],[0,len,0],[-w*.62,len*.95,0],[-w,len*.8,0],[0,len*.78,t],[0,.18*r,t*.6]];
  const tri=[0,1,7,1,6,7,1,2,6,2,3,6,3,4,6,4,5,6,5,7,6,5,0,7],ge=new THREE.BufferGeometry();
  ge.setAttribute('position',new THREE.Float32BufferAttribute(tri.flatMap(k=>[...pts[k]]),3));ge.computeVertexNormals();
  b.geo(ge,paint,m.clone().multiply(new THREE.Matrix4().makeRotationZ(a-Math.PI/2)));
 }
 b.geo(new THREE.SphereGeometry(r*.13,8,5),paint,m.clone().multiply(new THREE.Matrix4().makeTranslation(0,r*.08,r*.06)));
}
/** A standing lamb with a curly coat, about one unit long, side on. `flat` presses it into a relief. */
function lamb(b:Decor,m:THREE.Matrix4,paint:Paint,flat=1,curls=true){
 const blob=(x:number,y:number,z:number,rx:number,ry:number,rz:number,seg=8)=>b.geo(new THREE.SphereGeometry(1,seg,Math.ceil(seg*.65)),paint,m.clone().multiply(new THREE.Matrix4().makeTranslation(x,y,z*flat).scale(new THREE.Vector3(rx,ry,rz*flat))));
 blob(-.04,.56,0,.36,.22,.2,12);blob(.24,.72,0,.14,.2,.13);blob(.4,.93,0,.15,.1,.1);blob(.51,.89,0,.075,.06,.065);blob(.34,1.02,0,.09,.06,.08);
 for(const z of [-.13,.13])blob(.29,.95,z,.05,.035,.09,6);
 for(const [x,z] of [[.2,.1],[.13,-.1],[-.24,.1],[-.3,-.1]] as const){blob(x,.3,z,.055,.2,.055,6);blob(x+.015,.07,z,.045,.07,.045,6);}
 blob(-.42,.5,0,.05,.13,.05,6);
 if(curls)for(let i=0;i<26;i++){const a=i*2.4,h=-.75+1.6*((i+.5)/26),q=Math.sqrt(Math.max(0,1-h*h));blob(-.04+.33*q*Math.cos(a),.57+.2*h,.185*q*Math.sin(a),.085,.075,.075,6);}
}

const LEVELS=[2.85,6] as const,BAYS=[10.3,13.4,16.5] as const;
/** Balcony in plan: straight front, corners cut off. x is measured from the wall. */
const BAY:readonly (readonly [number,number])[]=[[.04,-1.32],[1.12,-1.32],[1.45,-.72],[1.45,.72],[1.12,1.32],[.04,1.32]];
function lampOnWall(b:Decor,x:number,y:number,z:number,out:number){
 b.box(x+out*.03,y-.06,z,.06,.34,.13,'gold');b.rod([x+out*.04,y-.1,z],[x+out*.19,y-.06,z],.022,'gold');b.ball(x+out*.2,y-.03,z,.06,.03,.06,'gold',8);b.ball(x+out*.2,y+.1,z,.11,.12,.11,'lamp',12);
}
/** Front of a balcony between two plan points: moulded plinth, panel and gold rail. */
function parapet(b:Decor,a:V,c:V,badge?:'shell'|'lamb'){
 const d=vec(c).sub(vec(a)),len=d.length(),turn=Math.atan2(-d.z,d.x),mid=vec(a).addScaledVector(d,.5),y=a[1];
 const at=(dx:number,dy:number,dz:number)=>facing(mid.x,y,mid.z,turn).multiply(new THREE.Matrix4().makeTranslation(dx,dy,dz));
 const slab=(w:number,h:number,t:number,dy:number,dz:number,p:Paint,dx=0)=>b.geo(new THREE.BoxGeometry(w,h,t),p,at(dx,dy,dz));
 slab(len+.05,.1,.12,-.33,-.03,'cream');slab(len+.02,.05,.09,-.26,-.03,'gold');slab(len,.5,.08,0,-.05,'plum');slab(len-.14,.36,.03,0,-.005,'teal');
 slab(len+.02,.05,.1,.27,-.03,'gold');slab(len+.06,.07,.15,.33,-.04,'cream');
 for(const s of [-1,1])slab(.03,.36,.045,0,0,'gold',s*(len/2-.085));
 for(const h of [-.17,.17])slab(len-.16,.022,.045,h,0,'gold');
 if(badge==='shell')shell(b,at(0,-.13,.02),.27,7);
 if(badge==='lamb'){b.geo(new THREE.CylinderGeometry(.165,.165,.03,20),'gold',at(0,0,.012).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)));b.geo(new THREE.CylinderGeometry(.14,.14,.03,20),'teal',at(0,0,.018).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)));lamb(b,at(-.01,-.1,.034).scale(new THREE.Vector3(.2,.2,.2)),'cream',.35,false);}
}
function sideWall(b:Decor,side:1|-1){
 const X=(a:number)=>side===1?a:13-a,out=side;
 // Glazed dado, brick piers and plaster between them.
 b.box(X(.045),1.02,15.1,.09,2.04,17.4,'tile');b.box(X(.07),2.09,15.1,.14,.1,17.4,'cream');b.box(X(.08),2.16,15.1,.12,.04,17.4,'gold');b.box(X(.07),.12,15.1,.14,.24,17.4,'dark');
 if(side===-1)b.box(X(-.08),6,12,.16,12,24,'plaster');
 for(const z of [8.75,11.85,14.95,18.15,21.6]){
  b.box(X(.07),6.4,z,.14,8.4,.62,'brick');for(const y of [2.35,5.35,8.75])b.box(X(.09),y,z,.2,.18,.74,'cream');
  // Slim iron posts, boxed in cream, carry the tiers.
  if(z<19){for(const [y0,y1] of [[.24,2.5],[3.02,5.66]] as const){const x=X(.98),h=y1-y0;b.box(x,y0+h/2,z,.13,h,.13,'cream');b.box(x,y0+.09,z,.22,.18,.22,'cream');b.box(x,y1-.2,z,.2,.05,.2,'gold');b.box(x,y1-.07,z,.24,.14,.24,'cream');}
   lampOnWall(b,X(.14),4.45,z,out);lampOnWall(b,X(.14),7.75,z,out);}
 }
 for(const y of [9.2,9.42]){b.box(X(.1),y,15.6,.2,y<9.3?.1:.16,16.4,y<9.3?'gold':'cream');}
 for(let z=8.9;z<23.6;z+=.5)b.box(X(.12),9.27,z,.18,.12,.2,'cream');
 for(const [tier,level] of LEVELS.entries())for(const [i,z] of BAYS.entries()){
  // Doorway in the back of each box, with a lamp-lit plum curtain.
  b.box(X(.05),level+.98,z,.08,1.9,1.3,'plum');for(const s of [-1,1]){b.box(X(.09),level+.98,z+s*.7,.1,1.96,.12,'cream');for(let k=0;k<4;k++)b.box(X(.11+.018*(k%2)),level+.95,z+s*(.6-k*.075),.05,1.8,.07,'velvet');}
  b.box(X(.1),level+2.0,z,.14,.14,1.66,'cream');shell(b,facing(X(.09),level+2.08,z,side*Math.PI/2),.4,7);
  // Floor of the box and its cut-corner front.
  const plan=BAY.map(p=>[X(p[0]),-(z+p[1])] as const),floor=new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,level-.34,0);
  b.solid(side===1?plan:[...plan].reverse(),.1,'cream',floor);
  const y=level,run=BAY.slice(1,5).map(p=>[X(p[0]),y,z+p[1]] as V),line=side===1?[...run].reverse():run;
  for(let k=0;k<3;k++)parapet(b,line[k],line[k+1],k===1?((i+tier)%2?'lamb':'shell'):undefined);
 }
 // Upper side gallery, straight, turning in towards the back.
 const wing:V[]=[[X(1.05),6,18.15],[X(1.28),6,19.9],[X(2.3),6,22.1]],o=side===1?[...wing].reverse():wing;
 b.solid((side===1?(p:V[])=>p:(p:V[])=>[...p].reverse())([[X(.02),6,18.15],...wing,[X(.02),6,22.1]]).map(p=>[p[0],-p[2]] as const),.1,'cream',new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,5.66,0));
 parapet(b,o[0],o[1],'shell');parapet(b,o[1],o[2],'lamb');
}
function stage(b:Decor){
 const s=THEATRE_STAGE,w=s.right-s.left,d=s.far-s.near,c=(s.right+s.left)/2,mz=(s.near+s.far)/2;
 b.box(c,.47,mz,w,.94,d,'dark');b.box(c,.97,mz,w,.06,d,'boards');
 b.box(c,.93,s.far+.02,w+.1,.13,.09,'cream');b.box(c,.83,s.far+.015,w,.04,.06,'gold');
 for(let i=0;i<10;i++){const x=s.left+w*(i+.5)/10;b.box(x,.44,s.far+.012,w/10-.14,.6,.03,'plum');if(i%2===0)shell(b,facing(x,.32,s.far+.03,0),.24,7);}
 for(const x of [1.3,11.7])for(let i=0;i<3;i++){const h=.32+i*.32;b.box(x,h/2,8.1-i*.28,.68,h,.28,'dark');b.box(x,h+.01,8.1-i*.28,.7,.03,.3,'boards');}
 // Stepped frame: tiled piers, square steps in the corners, gold edge on every step.
 const z=8.28;
 for(const k of [-1,1]){
  const X=(a:number)=>c+k*a;
  b.box(X(5.62),4.37,z-.1,1.34,8.74,.36,'tile');b.box(X(5.02),4.32,z+.1,.12,8.4,.2,'gold');b.box(X(5.24),4.32,z+.12,.2,8.4,.16,'cream');b.box(X(6.2),4.36,z+.1,.12,8.7,.12,'gold');
  b.box(X(5.62),.3,z+.1,1.36,.6,.36,'cream');b.box(X(5.62),6.9,z+.1,1.3,.12,.16,'gold');shell(b,facing(X(5.72),7.05,z+.1,0),.36,7);
  for(const [x,y,sx,sy] of [[4.78,7.88,.42,.5],[4.98,7.5,.2,.5]] as const){b.box(X(x),y,z-.02,sx,sy,.26,'tile');b.box(X(x),y-sy/2,z+.1,sx+.05,.06,.12,'gold');b.box(X(x-sx/2),y,z+.1,.05,sy,.12,'gold');}
  lampOnWall(b,X(5.72),4.6,z+.09,0);
  // Curtain drawn back to the side and tied with a gold cord.
  for(const zz of [1,8.01]){
   for(let i=0;i<9;i++){
    const f=(i-4)*.052,wave=zz+.05*Math.sin(i*1.9),fold=[[X(4.44)+f,8.04],[X(4.45)+f,5.6],[X(4.52)+f*.8,4.1],[X(4.66)+f*.42,3.1],[X(4.6)+f*.62,2.3],[X(4.56)+f*.85,1.01]] as const;
    for(let k=0;k<5;k++)b.rod([fold[k+1][0],fold[k+1][1],wave],[fold[k][0],fold[k][1],wave],.05,i%2?'plum':'velvet',6);
   }
   b.box(X(4.66),3.1,zz,.34,.09,.24,'gold');b.ball(X(4.66),2.93,zz+.12,.05,.1,.05,'gold',8);
  }
 }
 // The house speakers: six a side on two steels off the cornice, in front of the curtain and
 // inside z 8.9, where the kit floor starts. Dressing only; a player's own speakers are kit.
 for(const k of [-1,1]){
  const x=c+k*4.54;
  for(const r of [-.27,.27])b.rod([x+r,7.06,8.5],[x+r,8.75,8.5],.022,'speaker');
  b.box(x,7.09,8.5,.7,.07,.12,'speaker');
  for(let i=0;i<6;i++){const y=6.83-i*.45,zz=8.5+i*i*.004;
   b.box(x,y,zz,.74,.41,.38,'speaker');b.box(x,y,zz+.195,.66,.33,.03,'dark');b.box(x,y,zz+.212,.66,.03,.02,'speaker');}
 }
 // Lintel, three steps to the badge.
 b.box(c,8.44,z-.02,10.1,.66,.32,'tile');b.box(c,8.12,z+.13,10.05,.07,.14,'gold');b.box(c,8.2,z+.12,10.05,.07,.1,'cream');b.box(c,8.8,z+.06,12.6,.14,.42,'cream');b.box(c,8.9,z+.06,12.6,.05,.36,'gold');
 b.box(c,9.1,z-.02,7.2,.36,.3,'tile');b.box(c,9.3,z+.04,7.36,.07,.36,'gold');b.box(c,9.46,z-.02,4.6,.28,.28,'tile');b.box(c,9.62,z+.04,4.74,.06,.34,'gold');
 shell(b,facing(c,8.5,z+.24,0),1.12,11);
 b.box(c,9.71,z+.1,1.2,.13,.42,'cream');lamb(b,facing(c-.03,9.77,z+.12,0,.76),'gold');
 for(const k of [-1,1]){b.ball(c+k*3.45,9.45,z+.05,.13,.13,.13,'gold');b.ball(c+k*2.2,9.76,z+.05,.12,.12,.12,'gold');b.ball(c+k*6.1,9.08,z+.06,.16,.16,.16,'gold');
  for(let i=0;i<5;i++){const x=c+k*(1.6+i*.72);b.geo(new THREE.CylinderGeometry(.13,.13,.05,4),'gold',facing(x,8.5,z+.16,0).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)));}}
}
function star(b:Decor,m:THREE.Matrix4,r:number){
 const g=new THREE.CircleGeometry(r,10),p=g.getAttribute('position');for(let i=2;i<p.count;i+=2)p.setXYZ(i,p.getX(i)*.42,p.getY(i)*.42,0);b.geo(g,'lamp',m);
}
function rearAndCeiling(b:Decor){
 // Plaster from the cornice up to the ceiling, and a dark loft over the stage: no sky in the house.
 b.box(6.5,9.86,8,13.1,2.36,.14,'plaster');b.box(6.5,11.93,3.905,13.2,.1,7.87,'dark');
 // Back of the hall: two straight tiers with cut-off corners.
 b.box(6.5,6,24.08,13,12,.16,'plaster');b.box(6.5,1.02,23.95,13,2.04,.1,'tile');b.box(6.5,2.1,23.93,13,.1,.14,'cream');
 for(const level of LEVELS){
  const run:V[]=[[1.25,level,22.1],[4.2,level,21.24],[8.8,level,21.24],[11.75,level,22.1]];
  b.solid([[.02,-24],[12.98,-24],...[...run].reverse().map(p=>[p[0],-p[2]] as const),[.02,-22.1]],.1,'cream',new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,level-.34,0));
  // Seen from the stage, so the fronts face it.
  const r=[...run].reverse();parapet(b,r[0],r[1],'shell');parapet(b,r[1],r[2],'lamb');parapet(b,r[2],r[3],'shell');
 }
 // Canted ceiling: two slopes and a flat, cream ribs, teal panels, gold stars.
 const z0=7.8,z1=24,profile:readonly (readonly [number,number])[]=[[.08,10.98],[3.1,11.86],[9.9,11.86],[12.92,10.98]];
 for(let i=0;i<3;i++){
  const [a,e]=[profile[i],profile[i+1]],dx=e[0]-a[0],dy=e[1]-a[1],len=Math.hypot(dx,dy),tilt=Math.atan2(dy,dx),mid:V=[(a[0]+e[0])/2,(a[1]+e[1])/2,(z0+z1)/2];
  const at=(along:number,z:number,down:number)=>new THREE.Matrix4().makeRotationZ(tilt).setPosition(mid[0],mid[1],0).multiply(new THREE.Matrix4().makeTranslation(along,-down,z));
  b.geo(new THREE.BoxGeometry(len+.04,.06,z1-z0),'teal',at(0,mid[2],-.03));
  for(let k=0;k<=8;k++)b.geo(new THREE.BoxGeometry(len+.03,.1,.17),'cream',at(0,z0+.08+(z1-z0-.16)*k/8,.03));
  for(const q of i===1?[-.5,-.17,.17,.5]:[-.5,.5])b.geo(new THREE.BoxGeometry(.16,.12,z1-z0),'cream',at(q*len,mid[2],.03));
  for(let k=0;k<8;k++)for(let j=0;j<(i===1?6:4);j++)
   star(b,at(((j+.5)/(i===1?6:4)-.5)*len*.92+.1*Math.sin(k*4+j*3),z0+(z1-z0)*(k+.5)/8+.5*Math.sin(k*2.3+j*2.1),.006).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)),.09+.045*((k*3+j)%3));
 }
 for(const x of [.12,12.88]){b.box(x,10.95,15.9,.24,.1,16.2,'gold');b.box(x,10.2,15.9,.05,1.4,16.2,'plaster');}
 b.box(6.5,11.5,7.75,12.8,1,.12,'plum');b.box(6.5,10.98,7.78,12.8,.07,.2,'gold');
 // House light: one ring of round lamps, close under the ceiling and above all kit.
 const cy=11.32,cz=15.3,r=1.5;b.geo(new THREE.TorusGeometry(r,.05,6,40),'gold',new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(6.5,cy,cz));
 b.geo(new THREE.CylinderGeometry(.42,.42,.06,24),'gold',new THREE.Matrix4().makeTranslation(6.5,11.8,cz));
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=6.5+r*Math.cos(a),z=cz+r*Math.sin(a);if(i%3===0)b.rod([6.5+.36*Math.cos(a),11.8,cz+.36*Math.sin(a)],[x,cy,z],.02,'gold');b.ball(x,cy-.07,z,.09,.05,.09,'gold',8);b.ball(x,cy-.25,z,.17,.17,.17,'lamp',12);}
}

/** One set of shell meshes; the near side, back and ceiling stay hidden while editing. */
export function buildLambdenAuditorium():THREE.Group{
 const root=new THREE.Group();root.name='lambden-auditorium';
 const cut=new Decor('lambden-cutaway-architecture');stage(cut);sideWall(cut,1);root.add(cut.finish());
 const full=new Decor('lambden-full-architecture');sideWall(full,-1);rearAndCeiling(full);
 const envelope=new THREE.Group();envelope.name='lambden-show-envelope';envelope.add(full.finish());envelope.visible=false;root.add(envelope);
 return root;
}
