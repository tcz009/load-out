import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bar,box,castor,lightHead,settle} from './riverside-art';
import {BAR,DESK,DOOR,FURNITURE,LANES,RAIL,RIM,UNIT,YELLOW,bayX,edgeZ,podAt,podZ} from './wheelie-plan';
import {POD_COUNT} from './nye-state';
/** Original artwork for the Big Wheelie platform: the light units, the pods, the
 * rails and everything round them. No brands, no real place. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI;
const paint=(color:number,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const canvas=(w:number,h:number,draw:(x:CanvasRenderingContext2D)=>void)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
/** One big round light on a low flat wheeled base, its finned box beside it and a push bar behind. */
export const LAMP={x:-.17,y:.53,tilt:.62,scale:1.35} as const;
export function lightUnit():T.Object3D{
 const root=new T.Group(),body=new T.Group(),black=paint(0x171a1f,.45,.5),shell=paint(0x24292f,.4,.34),grey=paint(0x8b949b,.45,.45),steel=paint(0xb4bec5,.75,.3),{w,l}=UNIT;
 box(body,black,w,.075,l,0,.15,0,.02);for(const x of [-w/2+.07,w/2-.07])for(const z of [-l/2+.07,l/2-.07])castor(body,x,z,.052);
 // Finned box.
 box(body,grey,.23,.36,.42,.3,.37,.02,.015);for(let i=0;i<9;i++)box(body,steel,.25,.3,.012,.3,.38,-.15+i*.043);box(body,black,.2,.05,.36,.3,.575,.02,.01);
 // Push bar, back at hand height.
 const {back,height,half}=BAR;for(const x of [-half-.03,half+.03]){bar(body,steel,V(x,.17,-l/2+.05),V(x,height-.05,-back),.017);}bar(body,steel,V(-half-.03,height-.02,-back),V(half+.03,height-.02,-back),.019);bar(body,steel,V(-half-.03,.55,-.355),V(half+.03,.55,-.355),.012);
 bar(body,black,V(.2,.3,.16),V(LAMP.x+.1,.24,.18),.016);
 settle(body);root.add(body);
 const lens=new T.MeshBasicMaterial({color:0xc9d6e2}),{head,yoke}=lightHead(shell,black,lens),k=LAMP.scale;
 head.position.set(LAMP.x,LAMP.y,.04);head.rotation.x=LAMP.tilt;head.scale.setScalar(k);yoke.position.set(LAMP.x,LAMP.y,.04);yoke.scale.setScalar(k);for(const g of [head,yoke])g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.material!==lens;});root.add(head,yoke);return root;
}
/** A tagged spare case. */
export function spareCase(tag:string):T.Object3D{
 const g=new T.Group(),dark=paint(0x243044,.35,.45),trim=paint(0xb0bec8,.62,.33);box(g,dark,.5,.42,.36,0,.23,0,.01);for(const y of [.04,.43])for(const z of [-.175,.175])box(g,trim,.52,.035,.03,0,y,z);for(const x of [-.245,.245])for(const z of [-.175,.175])box(g,trim,.03,.42,.03,x,.23,z);settle(g);
 const m=new T.MeshBasicMaterial({map:canvas(128,64,x=>{x.fillStyle='#efc638';x.fillRect(0,0,128,64);x.fillStyle='#17253b';x.font='900 40px system-ui';x.textAlign='center';x.fillText(tag,64,46);})});
 for(const [ry,z] of [[0,.186],[PI,-.186]]){const p=new T.Mesh(new T.PlaneGeometry(.36,.18),m);p.rotation.y=ry;p.position.set(0,.25,z);g.add(p);}const top=new T.Mesh(new T.PlaneGeometry(.36,.18),m);top.rotation.set(-PI/2,0,PI);top.position.y=.452;g.add(top);return g;
}
// ---- the wheel --------------------------------------------------------------------
const A=2.42,B=1.5,C=1.5,MID=1.18,TALL=2.02;
/** The egg: a rounded box of glass with its doorway cut out of the platform side. */
function eggShell(inside=1):T.BufferGeometry{
 const g=new T.SphereGeometry(1,56,40),p=g.getAttribute('position') as T.BufferAttribute,power=(n:number,e:number)=>Math.sign(n)*Math.abs(n)**e;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,power(x,.8)*A*inside,power(y,.68)*B*inside+MID,power(z,.68)*C*inside);}
 const flat=g.toNonIndexed(),q=flat.getAttribute('position'),keep:number[]=[];for(let i=0;i<q.count;i+=3){let out=true;for(let k=0;k<3;k++){const x=q.getX(i+k),y=q.getY(i+k),z=q.getZ(i+k);if(!(z<0&&Math.abs(x)<DOOR/2&&y>-.06&&y<TALL))out=false;}if(!out)for(let k=0;k<3;k++)keep.push(q.getX(i+k),q.getY(i+k),q.getZ(i+k));}
 const cut=new T.BufferGeometry();cut.setAttribute('position',new T.Float32BufferAttribute(keep,3));cut.computeVertexNormals();g.dispose();flat.dispose();return cut;
}
const edge=(x:number,y:number)=>{const a=Math.min(1,Math.abs(x/A)**(1/.8)),b=Math.min(1,Math.abs((y-MID)/B)**(1/.68));return C*Math.max(0,1-a*a-b*b)**.34;};
export class Pods{
 readonly group=new T.Group();private readonly parts:T.InstancedMesh[]=[];private readonly doors:T.InstancedMesh;private readonly glow:T.InstancedMesh;private readonly o=new T.Object3D();private readonly c=new T.Color();readonly numbers:T.Mesh[]=[];
 constructor(plates:{plate(label:string,size:number):T.Mesh},labels:readonly string[]){
  const white=paint(0xe9edf0,.3,.4),floor=paint(0x68717a,.2,.7),glass=new T.MeshStandardMaterial({color:0xa7cfe6,metalness:.1,roughness:.08,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false});
  const many=(g:T.BufferGeometry,m:T.Material,n=POD_COUNT)=>{const i=new T.InstancedMesh(g,m,n);i.frustumCulled=false;i.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(i);return i;};
  this.parts.push(many(eggShell(),glass));
  // White ribs round the glass, the door frame, floor and bench.
  const frame=new T.Group();const rib=(pts:T.Vector3[],r=.035,closed=true)=>{const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed),40,r,6,closed),white);frame.add(m);};
  for(const x of [-1.55,-.86,.86,1.55]){const top=1-Math.min(1,Math.abs(x/A)**(1/.8))**2,pts:T.Vector3[]=[];for(let k=0;k<20;k++){const a=k/20*2*PI,y=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.68,z=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.68;pts.push(V(x,MID+y*B*top**.34,z*C*top**.34));}rib(pts);}
  const belt:T.Vector3[]=[];for(let k=0;k<30;k++){const a=k/30*2*PI;belt.push(V(Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.8*A*1.0,-.18,Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.68*C*.84));}rib(belt,.09);
  for(const s of [-1,1])bar(frame,white,V(s*(DOOR/2+.03),-.03,-edge(DOOR/2,0)-.02),V(s*(DOOR/2+.03),TALL+.03,-edge(DOOR/2,TALL)-.02),.04);bar(frame,white,V(-DOOR/2-.03,TALL+.03,-edge(0,TALL)+.02),V(DOOR/2+.03,TALL+.03,-edge(0,TALL)+.02),.045);
  const deck=new T.Shape();for(let k=0;k<=40;k++){const a=k/40*2*PI,x=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.8*A*.84,z=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.68*C*.83;k?deck.lineTo(x,z):deck.moveTo(x,z);}
  const slab=new T.Mesh(new T.ExtrudeGeometry(deck,{depth:.1,bevelEnabled:false}).rotateX(PI/2),floor);slab.position.y=.005;frame.add(slab);box(frame,floor,1.5,.02,.34,0,.0,-1.32);
  bar(frame,white,V(0,MID+.6,C*.9),V(0,MID+1.2,C+1.0),.09);bar(frame,white,V(-1.2,MID,C*.9),V(-1.2,MID+.5,C+1.0),.07);bar(frame,white,V(1.2,MID,C*.9),V(1.2,MID+.5,C+1.0),.07);
  settle(frame);for(const m of frame.children as T.Mesh[]){const i=many(m.geometry,m.material as T.Material);i.receiveShadow=true;this.parts.push(i);}
  this.doors=many(new T.BoxGeometry(DOOR/2-.01,TALL-.03,.04),new T.MeshStandardMaterial({color:0x9fd0ea,metalness:.2,roughness:.1,transparent:true,opacity:.42,depthWrite:false}),POD_COUNT*2);
  this.glow=many(eggShell(.97),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));for(let i=0;i<POD_COUNT;i++)this.glow.setColorAt(i,this.c.set(0));
  labels.forEach(l=>{const p=plates.plate(l,.44);p.rotation.y=PI;this.group.add(p);this.numbers.push(p);});
 }
 /** Hang every pod where the wheel has it. `lit` is how bright each one glows, `open` the four at the platform. */
 set(turn:number,open:number,lit:(pod:number)=>number,colour:(pod:number,c:T.Color)=>void){
  const {o}=this;let any=0;
  for(let i=0;i<POD_COUNT;i++){const p=podAt(i,turn);o.rotation.set(0,0,0);o.scale.setScalar(1);o.position.set(p.x,p.y,p.z);o.updateMatrix();for(const m of this.parts)m.setMatrixAt(i,o.matrix);this.glow.setMatrixAt(i,o.matrix);
   const at=p.s>-.4&&p.s<LANES-.6?open:0,z=p.z-edge(0,1.1)-.03;for(const s of [-1,1]){o.position.set(p.x+s*(DOOR/4+at*DOOR*.47),p.y+TALL/2,z+(at>.02?-.03:0));o.updateMatrix();this.doors.setMatrixAt(i*2+(s+1)/2,o.matrix);}
   const n=this.numbers[i];n.position.set(p.x,p.y+TALL+.32,p.z-edge(0,TALL+.32)-.12);n.visible=Math.abs(p.x)<24;
   const v=lit(i);any=Math.max(any,v);colour(i,this.c);this.glow.setColorAt(i,this.c.multiplyScalar(v));}
  for(const m of [...this.parts,this.doors,this.glow])m.instanceMatrix.needsUpdate=true;this.glow.instanceColor!.needsUpdate=true;this.glow.visible=any>.01;(this.glow.material as T.MeshBasicMaterial).opacity=.55;
 }
}
/** The rim behind the pods, lit purple, and the spokes up to the hub. */
export function bigRim():{group:T.Group;spin(turn:number):void}{
 const group=new T.Group(),wheel=new T.Group(),steel=new T.MeshStandardMaterial({color:0xcfd4ea,metalness:.3,roughness:.5,emissive:0x5a2fd0,emissiveIntensity:.55}),rise=RIM*(1-Math.cos(1.5*5.4/RIM)),z=podZ(0)+2.7;
 group.position.set(0,1.2-rise+RIM+1.1,z);const lines=new T.Group();for(const [r,dz] of [[RIM,-.35],[RIM,.7],[RIM+1.5,.2]])lines.add(new T.Mesh(new T.TorusGeometry(r,.13,7,144).translate(0,0,dz),steel));
 for(let i=0;i<96;i++){const a=i/96*2*PI,b=(i+1)/96*2*PI,at=(r:number,t:number,dz:number)=>V(Math.sin(t)*r,-Math.cos(t)*r,dz);bar(lines,steel,at(RIM,a,-.35),at(RIM+1.5,b,.2),.045);bar(lines,steel,at(RIM,a,.7),at(RIM+1.5,b,.2),.045);bar(lines,steel,at(RIM,a,-.35),at(RIM,b,.7),.045);}
 settle(lines);lines.traverse(o=>{o.castShadow=o.receiveShadow=false;});wheel.add(lines);
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(.12,8,6),new T.MeshBasicMaterial({color:0xc9a2ff,toneMapped:false}),128),o=new T.Object3D();for(let i=0;i<128;i++){const a=i/128*2*PI;o.position.set(Math.sin(a)*(RIM+.02),-Math.cos(a)*(RIM+.02),-.5);o.updateMatrix();bulbs.setMatrixAt(i,o.matrix);}bulbs.frustumCulled=false;wheel.add(bulbs);
 const s:number[]=[];for(let i=0;i<64;i++){const a=i/64*2*PI;s.push(0,0,i%2?1.6:-1.2,Math.sin(a)*RIM,-Math.cos(a)*RIM,.1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s,3));wheel.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x9f8fe0,transparent:true,opacity:.5})));group.add(wheel);
 return {group,spin(turn){wheel.rotation.z=-turn/POD_COUNT*2*PI;}};
}
// ---- the platform --------------------------------------------------------------------
const strip=(from:number,to:number,m:T.Material,y:number)=>{const n=48,p:number[]=[],uv:number[]=[],ix:number[]=[];for(let i=0;i<=n;i++){const x=-17+34*i/n,e=edgeZ(x);p.push(x,y,e-from,x,y,e-to);uv.push(x/2,0,x/2,1);if(i<n){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const o=new T.Mesh(g,m);o.receiveShadow=true;return o;};
export function platform():T.Group{
 const g=new T.Group(),steel=paint(0xc3ccd2,.85,.24),white=paint(0xe6eaee,.25,.45),dark=paint(0x262c36,.3,.6),wood=new T.MeshStandardMaterial({roughness:.7,map:canvas(128,128,x=>{for(let i=0;i<8;i++){x.fillStyle=['#8a5a34','#7c4f2c','#94633b','#84562f'][i%4];x.fillRect(i*16,0,15,128);x.fillStyle='#4d301b';x.fillRect(i*16+15,0,1,128);}})});
 const slabs=canvas(256,256,x=>{x.fillStyle='#a58f78';x.fillRect(0,0,256,256);for(let r=0;r<4;r++)for(let i=0;i<5;i++){const n=(r*7+i*13)%5;x.fillStyle=['#ab957d','#a18a72','#b09a83','#a6907a','#9c866f'][n];x.fillRect(((i*64+(r%2)*32)%320)-32+1,r*64+1,62,62);}});slabs.wrapS=slabs.wrapT=T.RepeatWrapping;
 const n=48,shape=new T.Shape([new T.Vector2(-17,13.6),new T.Vector2(17,13.6)]);for(let i=n;i>=0;i--){const x=-17+34*i/n;shape.lineTo(x,-edgeZ(x));}
 const floor=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-PI/2),new T.MeshStandardMaterial({map:slabs,roughness:.72,metalness:.05}));{const uv=floor.geometry.getAttribute('uv') as T.BufferAttribute;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2.4,uv.getY(i)/2.4);}floor.receiveShadow=true;g.add(floor);
 const yard=new T.Mesh(new T.PlaneGeometry(90,60).rotateX(-PI/2),paint(0x31363d,.05,.9));yard.position.set(0,-.012,-43.5);yard.receiveShadow=true;g.add(yard);for(const x of [-31,31]){const s=new T.Mesh(new T.PlaneGeometry(28,22).rotateX(-PI/2),paint(0x3a3f45,.05,.9));s.position.set(x,-.014,-3);g.add(s);}
 // The yellow line, the lip and the dark drop.
 g.add(strip(.02,YELLOW,new T.MeshStandardMaterial({color:0xf2c51d,roughness:.55}),.006),strip(-.06,.02,steel,.008));const wall=strip(0,0,dark,0),p=wall.geometry.getAttribute('position') as T.BufferAttribute;for(let i=1;i<p.count;i+=2)p.setY(i,-2.4);wall.position.z=.05;(wall.material as T.Material).side=T.DoubleSide;g.add(wall);
 // Queue rails: two rails, a post every so often, round ends.
 const rails=new T.Group();for(let i=0;i<5;i++){const x=(i-2)*2.2;for(const y of [.55,1.02])bar(rails,steel,V(x,y,RAIL.from+.05),V(x,y,RAIL.to-.05),.027);for(let k=0;k<=8;k++){const z=RAIL.from+.05+(RAIL.to-RAIL.from-.1)*k/8;bar(rails,steel,V(x,0,z),V(x,1.02,z),.024);}for(const z of [RAIL.from+.05,RAIL.to-.05]){const e=new T.Mesh(new T.SphereGeometry(.05,12,8),steel);e.position.set(x,1.02,z);rails.add(e);}}
 // Kiosk, lamps, belts and cases, from the same list the crew walk round.
 const lampGlow=new T.MeshBasicMaterial({color:0xffe2a8}),blue=paint(0x2458c8,.05,.7),flight=paint(0x20262e,.2,.6);
 for(const f of FURNITURE){const w=f.x1-f.x0,d=f.z1-f.z0,x=(f.x0+f.x1)/2,z=(f.z0+f.z1)/2;
  if(f.kind==='kiosk'){const k=new T.Mesh(new T.BoxGeometry(w,2.3,d),wood);k.position.set(x,1.15,z);k.castShadow=k.receiveShadow=true;g.add(k);box(rails,white,w+.7,.12,d+.8,x,2.42,z);const win=new T.Mesh(new T.PlaneGeometry(2.6,.95),new T.MeshBasicMaterial({color:0xffdf9f}));win.rotation.y=-PI/2;win.position.set(f.x0-.01,1.45,z);g.add(win);for(const dz of [-.65,.65])box(rails,white,.03,.95,.05,f.x0-.02,1.45,z+dz);}
  if(f.kind==='lamp'){bar(rails,dark,V(x,0,z),V(x,3.5,z),.055);const base=new T.Mesh(new T.CylinderGeometry(.09,.16,.6,14),dark);base.position.set(x,.3,z);rails.add(base);for(const s of [-1,1])bar(rails,dark,V(x,3.3,z),V(x+s*.4,3.5,z),.03);for(const [dx,y] of [[-.42,3.68],[.42,3.68],[0,3.86]]){const b=new T.Mesh(new T.SphereGeometry(.17,18,12),lampGlow);b.position.set(x+dx,y,z);g.add(b);}}
  if(f.kind==='belt'){const m=Math.max(2,Math.round(d/2)),at=(k:number)=>f.z0+.1+(d-.2)*k/m;for(let k=0;k<=m;k++){bar(rails,steel,V(x,0,at(k)),V(x,.98,at(k)),.026);const b=new T.Mesh(new T.CylinderGeometry(.16,.17,.03,20),dark);b.position.set(x,.016,at(k));rails.add(b);if(k<m)box(rails,blue,.008,.055,at(k+1)-at(k),x,.92,(at(k)+at(k+1))/2);}}
  if(f.kind==='cases')for(let k=0;k<4;k++){const h=k%2?.7:.95,cz=f.z0+.58+k*1.14;box(rails,flight,w-.1,h,1.04,x,h/2+.1,cz,.02);for(const y of [.14,h+.06])for(const s of [-1,1]){box(rails,steel,w-.06,.05,.04,x,y,cz+s*.52);}for(const sx of [-1,1])for(const s of [-1,1])box(rails,steel,.05,h,.05,x+sx*(w/2-.05),h/2+.1,cz+s*.51);}
 }
 // White lattice arches at each end of the platform, little lights on them.
 for(const x of [-15.2,15.2]){for(const z of [-8,4.4]){for(const [dx,dz] of [[-.3,0],[.3,0]])bar(rails,white,V(x+dx,0,z+dz),V(x+dx,5.6,z+dz),.05);for(let k=0;k<7;k++)bar(rails,white,V(x+(k%2?-.3:.3),k*.8,z),V(x+(k%2?.3:-.3),(k+1)*.8,z),.026);}for(const dx of [-.3,.3])bar(rails,white,V(x+dx,5.6,-8),V(x+dx,5.6,4.4),.05);for(let k=0;k<16;k++)bar(rails,white,V(x+(k%2?-.3:.3),5.6,-8+k*.775),V(x+(k%2?.3:-.3),5.6,-8+(k+1)*.775),.024);}
 settle(rails);g.add(rails);
 const wire:number[]=[],bulbs:T.Vector3[]=[];for(const [a,b] of [[V(-15,5.5,-5),V(-6.4,3.95,-5)],[V(-6.4,3.95,-5),V(6.4,3.95,-5)],[V(6.4,3.95,-5),V(15,5.5,-5)]]){let last=a;for(let k=1;k<=14;k++){const u=k/14,q=a.clone().lerp(b,u);q.y-=Math.sin(u*PI)*.55;wire.push(...last.toArray(),...q.toArray());bulbs.push(q.clone().setY(q.y-.06));last=q;}}
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wire,3));g.add(new T.LineSegments(wg,new T.LineBasicMaterial({color:0x11151c})));const bm=new T.InstancedMesh(new T.SphereGeometry(.055,8,6),new T.MeshBasicMaterial({color:0xffd58a}),bulbs.length),o=new T.Object3D();bulbs.forEach((b,i)=>{o.position.copy(b);o.updateMatrix();bm.setMatrixAt(i,o.matrix);});g.add(bm);
 return g;
}
/** Lit windows in the dark on both sides of the water, and the water itself. */
export function surroundings():T.Group{
 const g=new T.Group(),city=(seed:number)=>canvas(1024,256,x=>{x.clearRect(0,0,1024,256);let at=0,n=seed;const rnd=()=>(n=(n*16807)%2147483647)/2147483647;while(at<1024){const w=36+rnd()*62,h=70+rnd()*165;x.fillStyle=['#121a2b','#0f1626','#182034'][Math.floor(rnd()*3)];x.fillRect(at,256-h,w,h);for(let r=256-h+9;r<250;r+=11)for(let c=at+6;c<at+w-7;c+=9)if(rnd()<.42){x.fillStyle=['#ffd48a','#ffc36b','#cfe1ff','#e9b873'][Math.floor(rnd()*4)];x.globalAlpha=.35+rnd()*.6;x.fillRect(c,r,4,5);x.globalAlpha=1;}at+=w+(rnd()<.3?10:0);}});
 const wall=(seed:number,w:number,h:number,x:number,z:number,ry:number,y=0)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:city(seed),transparent:true,fog:false}));m.position.set(x,h/2+y,z);m.rotation.y=ry;g.add(m);};
 wall(17,110,22,0,-56,0);wall(41,80,20,-48,-18,PI/2);wall(59,80,20,48,-18,-PI/2);wall(83,190,20,0,88,PI,-2.2);
 const water=new T.Mesh(new T.PlaneGeometry(220,90).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x0c1a33,roughness:.28,metalness:.55}));water.position.set(0,-2.3,50);g.add(water);
 const streak=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false,blending:T.AdditiveBlending}),70),o=new T.Object3D(),c=new T.Color();for(let i=0;i<70;i++){o.position.set(Math.sin(i*12.9)*46,-2.28,16+((i*37)%70));o.scale.set(.3+(i%5)*.25,1,2+(i%4)*1.6);o.updateMatrix();streak.setMatrixAt(i,o.matrix);streak.setColorAt(i,c.setHex([0x7a48ff,0xb06bff,0xffc777,0x4b7cff][i%4]));}g.add(streak);return g;
}
/** Tape on the ground where it goes, and an arrow the way there. */
export function guides(){
 const tape=new T.Group(),m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide,toneMapped:false}),parts:T.BufferGeometry[]=[],strip=(w:number,d:number,x:number,z:number)=>parts.push(new T.PlaneGeometry(w,d).rotateX(-PI/2).translate(x,.035,z));
 for(const s of [-1,1]){strip(.07,.92,s*.56,0);strip(1.19,.07,0,s*.46);}tape.add(new T.Mesh(mergeGeometries(parts),m));parts.forEach(p=>p.dispose());
 const feet=new T.Mesh(new T.RingGeometry(.3,.4,32).rotateX(-PI/2).translate(0,.035,0),m),s=new T.Shape([new T.Vector2(-.22,-.27),new T.Vector2(0,.42),new T.Vector2(.22,-.27),new T.Vector2(0,-.13)]),arrow=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
 for(const o of [tape,feet,arrow]){o.visible=false;o.renderOrder=4;}return {tape,feet,arrow,paint:m};
}
/** A little lamp on the front of the hard hat, for night work. */
export function headTorch():T.Object3D{const g=new T.Group();box(g,paint(0x20262d,.2,.6),.07,.045,.04,0,1.665,.135);const m=new T.Mesh(new T.CircleGeometry(.018,12),new T.MeshStandardMaterial({color:0xfff6dc,emissive:0xfff0c8,emissiveIntensity:1.6}));m.position.set(0,1.665,.157);g.add(m);return g;}
