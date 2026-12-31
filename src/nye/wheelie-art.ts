import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bar,box,castor,lightHead,settle} from './riverside-art';
import {BENCH,HOLD,DESK,DOOR,EDGE,FURNITURE,GAP,OPEN,PITCH,POD,RIM,SILL,UNIT,WALK,YELLOW,doorX,isOpen,levelAt,podAt,ringAt} from './wheelie-plan';
import {POD_COUNT} from './nye-state';
import type {ColourWave} from '../render/colour-wave';
/** Original artwork for the Big Wheelie platform: the light units, the pods, the
 * rails and everything round them. No brands, no real place. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI;
const paint=(color:number,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const canvas=(w:number,h:number,draw:(x:CanvasRenderingContext2D)=>void)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
/** Where the light comes out of one standing in its pod. */
export const LAMP={x:0,y:1.09,z:-.15} as const;
/** A tagged spare case. */
export function spareCase(tag:string):T.Object3D{
 const g=new T.Group(),dark=paint(0x243044,.35,.45),trim=paint(0xb0bec8,.62,.33);box(g,dark,.5,.42,.36,0,.23,0,.01);for(const y of [.04,.43])for(const z of [-.175,.175])box(g,trim,.52,.035,.03,0,y,z);for(const x of [-.245,.245])for(const z of [-.175,.175])box(g,trim,.03,.42,.03,x,.23,z);settle(g);
 const m=new T.MeshBasicMaterial({map:canvas(128,64,x=>{x.fillStyle='#efc638';x.fillRect(0,0,128,64);x.fillStyle='#17253b';x.font='900 40px system-ui';x.textAlign='center';x.fillText(tag,64,46);})});
 for(const [ry,z] of [[0,.186],[PI,-.186]]){const p=new T.Mesh(new T.PlaneGeometry(.36,.18),m);p.rotation.y=ry;p.position.set(0,.25,z);g.add(p);}const top=new T.Mesh(new T.PlaneGeometry(.36,.18),m);top.rotation.set(-PI/2,0,PI);top.position.y=.452;g.add(top);return g;
}
// ---- the wheel --------------------------------------------------------------------
/** Our own pod: a long glass loaf, end on to the platform. Its doorway is the whole near end, narrower than the
 * middle, and it is measured from the doorstep in: x across, z from the doorstep to the far end. */
const TALL=2.12,SHAPE:readonly (readonly [number,number,number])[]=[[0,DOOR/2+.05,1.1],[.16,1.05,1.2],[.42,1.26,1.3],[.8,POD.half,1.36],[4.95,POD.half,1.36],[5.4,1.3,1.3],[5.75,1,1.14],[POD.long,.6,.85]];
const section=(z:number)=>{let i=0;while(i<SHAPE.length-2&&z>SHAPE[i+1][0])i++;const a=SHAPE[i],b=SHAPE[i+1],u=(z-a[0])/(b[0]-a[0]);return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u] as const;};
/** A point on the shell: `a` goes round from the right, up over the roof. */
const onShell=(z:number,a:number,k=1)=>{const [w,h]=section(z),c=Math.cos(a),n=Math.sin(a);return V(Math.sign(c)*Math.abs(c)**.55*w*k,1.02+Math.sign(n)*Math.abs(n)**.55*(n<0?1.19:h)*k,z);};
/** Glass or painted skirt: the part of the shell between two heights, and the far end with it. */
function loaf(from:number,to:number,k=1,end=true):T.BufferGeometry{
 const p:number[]=[],zs=SHAPE.map(q=>q[0]),n=48,put=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{const y=(a.y+b.y+c.y)/3;if(y>=from&&y<to)p.push(...a.toArray(),...b.toArray(),...c.toArray());};
 for(let i=0;i<zs.length-1;i++)for(let j=0;j<n;j++){const a=j/n*2*PI,b=(j+1)/n*2*PI,q=[onShell(zs[i],a,k),onShell(zs[i],b,k),onShell(zs[i+1],a,k),onShell(zs[i+1],b,k)];put(q[0],q[1],q[2]);put(q[1],q[3],q[2]);}
 if(end)for(let j=0;j<n;j++)p.push(...onShell(POD.long,j/n*2*PI,k).toArray(),...onShell(POD.long,(j+1)/n*2*PI,k).toArray(),0,1.02,POD.long);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.computeVertexNormals();return g;
}
export class Pods{
 readonly group=new T.Group();private readonly parts:T.InstancedMesh[]=[];private readonly doors:T.InstancedMesh;private readonly steps:T.InstancedMesh;private readonly glow:T.InstancedMesh;private readonly o=new T.Object3D();private readonly c=new T.Color();readonly numbers:T.Mesh[]=[];
 constructor(plates:{plate(label:string,size:number):T.Mesh},labels:readonly string[]){
  const cream=paint(0xf0ead9,.2,.42),teal=paint(0x1f6f78,.25,.45),white=paint(0xf1f3f5,.05,.55),floor=paint(0xaeb6be,.15,.7),lip=paint(0xf2c51d,.1,.55),glass=new T.MeshStandardMaterial({color:0xa7cfe6,metalness:.1,roughness:.08,transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false});
  const many=(g:T.BufferGeometry,m:T.Material,n=POD_COUNT)=>{const i=new T.InstancedMesh(g,m,n);i.frustumCulled=false;i.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(i);return i;};
  this.parts.push(many(loaf(.24,9),glass));const frame=new T.Group();teal.side=T.DoubleSide;frame.add(new T.Mesh(loaf(-9,.24,1,false),teal));white.side=T.DoubleSide;frame.add(new T.Mesh(loaf(.02,.24,.975,false),white));
  // Hoops round the glass, a thick one round the way in, and two long rails.
  const tube=(pts:T.Vector3[],w:number,m:T.Material,closed:boolean,n=44)=>frame.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed),n,w,7,closed),m));
  for(const [z,w] of [[.02,.055],[1.7,.028],[3.3,.028],[4.9,.028]] as const)tube(Array.from({length:28},(_,k)=>onShell(z,k/28*2*PI)),w,cream,true);
  for(const a of [.62,PI-.62])tube(SHAPE.map(q=>onShell(q[0],a)),.024,cream,false,24);
  // The floor, a yellow line where it starts, a grab rail down each side, and the arm up to the wheel.
  const deck=new T.Shape();SHAPE.forEach(([z],i)=>{const x=Math.min(section(z)[0]*.86,section(z)[0]-.08);i?deck.lineTo(x,-z):deck.moveTo(x,-z);});[...SHAPE].reverse().forEach(([z])=>deck.lineTo(-Math.min(section(z)[0]*.86,section(z)[0]-.08),-z));
  const slab=new T.Mesh(new T.ExtrudeGeometry(deck,{depth:.08,bevelEnabled:false}).rotateX(-PI/2),floor);slab.position.y=-.076;frame.add(slab);box(frame,lip,DOOR-.04,.01,.09,0,.006,.07);
  for(const s of [-1,1]){const x=s*(POD.half-.11);bar(frame,cream,V(x,1.02,1),V(x,1.02,4.8),.02);for(const z of [1,2.9,4.8])bar(frame,cream,V(x,1.02,z),V(x+s*.06,.95,z),.014);}
  // The bench down the middle.
  {const b=BENCH,w=b.x1-b.x0,l=b.z1-b.z0,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;box(frame,white,w,.09,l,x,b.high-.045,z,.03);for(const n of [-1,1])box(frame,cream,w*.7,b.high-.09,.09,x,(b.high-.09)/2,z+n*(l/2-.16),.02);}
  box(frame,teal,.5,.12,3.4,0,2.41,2.9,.04);for(const z of [1.7,4.3])bar(frame,cream,V(0,2.4,z),V(0,3.2,POD.long+.5),.07);
  settle(frame);for(const m of frame.children as T.Mesh[]){const i=many(m.geometry,m.material as T.Material);i.receiveShadow=true;this.parts.push(i);}
  this.doors=many(new T.BoxGeometry(DOOR/2-.01,TALL-.1,.03),new T.MeshStandardMaterial({color:0x9fd0ea,metalness:.2,roughness:.1,transparent:true,opacity:.36,depthWrite:false}),POD_COUNT*2);
  // The doorstep: only out while the way in is open. It rides over the drop with its pod.
  const plate=new T.Group();box(plate,paint(0xb9c2c8,.7,.35),DOOR-.06,.022,GAP+.16,0,.006,-(GAP+.02)/2);for(let i=0;i<5;i++)box(plate,lip,DOOR-.1,.004,.022,0,.019,-.05-i*.1);settle(plate);const g=plate.children as T.Mesh[],flat=mergeGeometries(g.map(m=>{const q=m.geometry.clone();for(const k of Object.keys(q.attributes))if(k!=='position'&&k!=='normal')q.deleteAttribute(k);const n=q.getAttribute('position').count,c=(m.material as T.MeshStandardMaterial).color,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);q.setAttribute('color',new T.BufferAttribute(a,3));return q.index?q.toNonIndexed():q;}));
  this.steps=many(flat,new T.MeshStandardMaterial({vertexColors:true,metalness:.4,roughness:.45}));this.steps.receiveShadow=true;
  this.glow=many(loaf(.24,9,.97),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));for(let i=0;i<POD_COUNT;i++)this.glow.setColorAt(i,this.c.set(0));
  labels.forEach(l=>{const p=plates.plate(l,.42);p.rotation.y=PI;this.group.add(p);this.numbers.push(p);});
 }
 /** Hang every pod where the wheel has it. `label` is the number on it, `lit` how bright it glows. */
 set(turn:number,label:(pod:number)=>number,lit:(pod:number)=>number,colour:(pod:number,c:T.Color)=>void){
  const {o}=this;let any=0;
  for(let i=0;i<POD_COUNT;i++){const p=podAt(i,turn),u=doorX(i,turn),open=isOpen(u)?Math.min(1,Math.min(Math.abs(u-OPEN.from),Math.abs(u-OPEN.to))/.5):0;o.rotation.set(0,0,0);o.scale.setScalar(1);o.position.set(p.x,p.y,p.z);o.updateMatrix();for(const m of this.parts)m.setMatrixAt(i,o.matrix);this.glow.setMatrixAt(i,o.matrix);
   for(const s of [-1,1]){/* The doors fold back flat against the hoop. */o.position.set(p.x+s*(DOOR/4+open*(DOOR/4+.14)),p.y+TALL/2+.03,p.z-.075);o.scale.set(1-.72*open,1,1+4*open);o.updateMatrix();this.doors.setMatrixAt(i*2+(s+1)/2,o.matrix);}
   o.position.set(p.x,p.y,p.z);o.scale.set(1,1,Math.max(.001,open));o.updateMatrix();this.steps.setMatrixAt(i,o.matrix);
   const n=this.numbers[label(i)-1];n.position.set(p.x,p.y+TALL+.36,p.z-.1);n.visible=Math.abs(p.x)<24&&p.y<9;
   const v=lit(i);any=Math.max(any,v);colour(i,this.c);this.glow.setColorAt(i,this.c.multiplyScalar(v));}
  for(const m of [...this.parts,this.doors,this.steps,this.glow])m.instanceMatrix.needsUpdate=true;this.glow.instanceColor!.needsUpdate=true;this.glow.visible=any>.01;(this.glow.material as T.MeshBasicMaterial).opacity=.5;
 }
}
/** How far above a pod's floor the rim is that it hangs from. */
const HANG=3.1;
/** The rim behind the pods, one length of it to a pod, so it creeps along with them; and the spokes up to the hub. */
export function bigRim(wave:ColourWave):{group:T.Group;spin(turn:number):void}{
 const group=new T.Group(),z=POD.long+.6,steel=wave.light(new T.MeshStandardMaterial({color:0xcfd4ea,metalness:.3,roughness:.5,emissive:0x5a2fd0,emissiveIntensity:.16}),{foot:0,top:2*RIM,left:-RIM,right:RIM,gain:1.1}) as T.MeshStandardMaterial,part=new T.Group(),half=PITCH/2+.02,o=new T.Object3D();
 for(const [y,d] of [[3.1,0],[3.1,1.1],[4.5,.55]])bar(part,steel,V(-half,y,z+d),V(half,y,z+d),.12);
 for(let k=0;k<2;k++){const a=-half+k*half,b=a+half;for(const d of [0,1.1]){bar(part,steel,V(a,3.1,z+d),V((a+b)/2,4.5,z+.55),.045);bar(part,steel,V((a+b)/2,4.5,z+.55),V(b,3.1,z+d),.045);}bar(part,steel,V(a,3.1,z),V(b,3.1,z+1.1),.045);}
 settle(part);const rims=(part.children as T.Mesh[]).map(m=>new T.InstancedMesh(m.geometry,m.material as T.Material,POD_COUNT)),bulbs=new T.InstancedMesh(new T.SphereGeometry(.11,8,6),new T.MeshBasicMaterial({color:0xc9a2ff,toneMapped:false}),POD_COUNT*3);
 const at=new Float32Array(POD_COUNT*12),lines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(at,3)),wave.light(new T.LineBasicMaterial({color:0x4a4470,transparent:true,opacity:.45}),{foot:0,top:2*RIM,left:-RIM,right:RIM,gain:.8}) as T.LineBasicMaterial);for(const m of [...rims,bulbs,lines]){m.frustumCulled=false;group.add(m);}
 return {group,spin(turn){
  for(let i=0;i<POD_COUNT;i++){/* From half way to the pod before to half way to the pod after, so each length meets the next all the way round. */const u=doorX(i,turn),a=ringAt(u-PITCH/2),b=ringAt(u+PITCH/2),dx=b.x-a.x,dy=b.y-a.y,tilt=Math.atan2(dy,dx);o.position.set((a.x+b.x)/2+Math.sin(tilt)*HANG,(a.y+b.y)/2+HANG-Math.cos(tilt)*HANG,SILL);o.rotation.set(0,0,tilt);o.scale.set(Math.hypot(dx,dy)/PITCH,1,1);o.updateMatrix();for(const m of rims)m.setMatrixAt(i,o.matrix);const base=o.matrix.clone();
   for(let k=0;k<3;k++){const q=V((k-1)*PITCH/3,3.1,z-.15).applyMatrix4(base);o.position.copy(q);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();bulbs.setMatrixAt(i*3+k,o.matrix);}
   for(let k=0;k<2;k++){const q=V((k-.5)*PITCH/2,4.5,z+.55).applyMatrix4(base),n=i*12+k*6;at.set([q.x,q.y,q.z,0,RIM+HANG,SILL+z+(k?1.5:-.6)],n);}}
  for(const m of [...rims,bulbs])m.instanceMatrix.needsUpdate=true;lines.geometry.getAttribute('position').needsUpdate=true;}};
}
/** A flight case: black, with silver edges. */
export function flightCase(g:T.Object3D,w:number,h:number,d:number,x:number,z:number,black=paint(0x20262e,.2,.6),steel=paint(0xc3ccd2,.85,.24)){
 box(g,black,w-.1,h,d,x,h/2+.1,z,.02);for(const y of [.14,h+.06])for(const s of [-1,1])box(g,steel,w-.06,.05,.04,x,y,z+s*d/2);for(const sx of [-1,1])for(const s of [-1,1])box(g,steel,.05,h,.05,x+sx*(w/2-.05),h/2+.1,z+s*(d/2-.01));
}
// ---- the platform --------------------------------------------------------------------
/** The edge is straight where the doors open and falls away a little at both ends. */
const bend=(x:number)=>-1.1*Math.max(0,(Math.abs(x)-8.6)/8.4)**2;
const curved=(g:T.BufferGeometry)=>{const p=g.getAttribute('position') as T.BufferAttribute;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+bend(p.getX(i)));p.needsUpdate=true;g.computeVertexNormals();return g;};
const strip=(from:number,to:number,m:T.Material,y:number)=>{const o=new T.Mesh(curved(new T.PlaneGeometry(34,to-from,40,1).rotateX(-PI/2)),m);o.position.set(0,y,EDGE-(from+to)/2);o.receiveShadow=true;return o;};
export function platform(wave:ColourWave):T.Group{
 const g=new T.Group(),steel=paint(0xc3ccd2,.85,.24),white=paint(0xe6eaee,.25,.45),dark=paint(0x262c36,.3,.6),wood=new T.MeshStandardMaterial({roughness:.7,map:canvas(128,128,x=>{for(let i=0;i<8;i++){x.fillStyle=['#8a5a34','#7c4f2c','#94633b','#84562f'][i%4];x.fillRect(i*16,0,15,128);x.fillStyle='#4d301b';x.fillRect(i*16+15,0,1,128);}})});
 const slabs=canvas(256,256,x=>{x.fillStyle='#a58f78';x.fillRect(0,0,256,256);for(let r=0;r<4;r++)for(let i=0;i<5;i++){const n=(r*7+i*13)%5;x.fillStyle=['#ab957d','#a18a72','#b09a83','#a6907a','#9c866f'][n];x.fillRect(((i*64+(r%2)*32)%320)-32+1,r*64+1,62,62);}});slabs.wrapS=slabs.wrapT=T.RepeatWrapping;
 const shape=new T.Shape([new T.Vector2(-17,-WALK.top),new T.Vector2(17,-WALK.top),...Array.from({length:41},(_,i)=>new T.Vector2(17-i*.85,-EDGE-bend(17-i*.85)))]);
 const floor=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-PI/2),wave.light(new T.MeshStandardMaterial({map:slabs,roughness:.72,metalness:.05}),{foot:0,top:2*RIM,left:-RIM,right:RIM,gain:.07}) as T.MeshStandardMaterial);{const uv=floor.geometry.getAttribute('uv') as T.BufferAttribute;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2.4,uv.getY(i)/2.4);}floor.receiveShadow=true;g.add(floor);
 for(const x of [-31,31]){const s=new T.Mesh(new T.PlaneGeometry(28,22).rotateX(-PI/2),paint(0x3a3f45,.05,.9));s.position.set(x,-.014,-3);g.add(s);}
 // The wide ribbed yellow strip, the steel lip and the dark drop.
 const ribs=canvas(64,64,x=>{x.fillStyle='#f2c51d';x.fillRect(0,0,64,64);for(let i=0;i<4;i++){x.fillStyle='#b8900c';x.fillRect(0,i*16+11,64,4);x.fillStyle='#ffe168';x.fillRect(0,i*16+2,64,3);}});ribs.wrapS=ribs.wrapT=T.RepeatWrapping;ribs.repeat.set(34,3);
 g.add(strip(.04,YELLOW,new T.MeshStandardMaterial({map:ribs,roughness:.6}),.006),strip(-.02,.04,steel,.008));dark.side=T.DoubleSide;const wall=new T.Mesh(curved(new T.PlaneGeometry(34,2.4,40,1)),dark);wall.position.set(0,-1.2,EDGE);g.add(wall);
 const rails=new T.Group();
 // Kiosk, lamps, belts and cases, from the same list the crew walk round.
 const lampGlow=new T.MeshBasicMaterial({color:0xffe2a8}),blue=paint(0x2458c8,.05,.7);
 for(const f of FURNITURE){const w=f.x1-f.x0,d=f.z1-f.z0,x=(f.x0+f.x1)/2,z=(f.z0+f.z1)/2;
  if(f.kind==='kiosk'){const k=new T.Mesh(new T.BoxGeometry(w,2.3,d),wood);k.position.set(x,1.15,z);k.castShadow=k.receiveShadow=true;g.add(k);box(rails,white,w+.7,.12,d+.8,x,2.42,z);const win=new T.Mesh(new T.PlaneGeometry(2.6,.95),new T.MeshBasicMaterial({color:0xffdf9f}));win.rotation.y=-PI/2;win.position.set(f.x0-.01,1.45,z);g.add(win);for(const dz of [-.65,.65])box(rails,white,.03,.95,.05,f.x0-.02,1.45,z+dz);}
  if(f.kind==='lamp'){const y0=levelAt(z);bar(rails,dark,V(x,y0,z),V(x,y0+3.5,z),.055);const base=new T.Mesh(new T.CylinderGeometry(.09,.16,.6,14),dark);base.position.set(x,y0+.3,z);rails.add(base);for(const s of [-1,1])bar(rails,dark,V(x,y0+3.3,z),V(x+s*.4,y0+3.5,z),.03);for(const [dx,y] of [[-.42,3.68],[.42,3.68],[0,3.86]]){const b=new T.Mesh(new T.SphereGeometry(.17,18,12),lampGlow);b.position.set(x+dx,y0+y,z);g.add(b);}}
  if(f.kind==='belt'&&w>d){const m=Math.max(2,Math.round(w/1.7)),at=(k:number)=>f.x0+.1+(w-.2)*k/m;for(let k=0;k<=m;k++){bar(rails,steel,V(at(k),0,z),V(at(k),.98,z),.026);const b=new T.Mesh(new T.CylinderGeometry(.16,.17,.03,20),dark);b.position.set(at(k),.016,z);rails.add(b);if(k<m)box(rails,blue,at(k+1)-at(k),.055,.008,(at(k)+at(k+1))/2,.92,z);}}
  else if(f.kind==='belt'){const m=Math.max(2,Math.round(d/2)),at=(k:number)=>f.z0+.1+(d-.2)*k/m;for(let k=0;k<=m;k++){bar(rails,steel,V(x,0,at(k)),V(x,.98,at(k)),.026);const b=new T.Mesh(new T.CylinderGeometry(.16,.17,.03,20),dark);b.position.set(x,.016,at(k));rails.add(b);if(k<m)box(rails,blue,.008,.055,at(k+1)-at(k),x,.92,(at(k)+at(k+1))/2);}}
  if(f.kind==='cases')for(let k=0;k<4;k++)flightCase(rails,w,k%2?.7:.95,1.04,x,f.z0+.58+k*1.14);
 }
 // A low kerb along the edge where no doors open.
 for(const n of [-1,1])for(let i=0;i<9;i++){const x=n*(9.1+i*.87),a=bend(x-.43),b=bend(x+.43),k=box(rails,white,.89,.11,.12,x,.055,EDGE-.09+(a+b)/2,.02);k.rotation.y=-Math.atan2(b-a,.86);}
 // A glass roof over the back of the platform, on white posts, with a line of white lamps along its front.
 {const y=5.46,z0=-6.6,z1=-1.7,pane=new T.Mesh(new T.PlaneGeometry(33,z1-z0).rotateX(-PI/2+.05),new T.MeshStandardMaterial({color:0xa7cfe6,metalness:.1,roughness:.08,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false}));pane.position.set(0,y+.1,(z0+z1)/2);g.add(pane);
  for(let x=-16.5;x<=16.5;x+=3.3)box(rails,white,.07,.12,z1-z0,x,y,(z0+z1)/2);for(const z of [z0,z1])box(rails,white,33.1,.14,.1,0,y,z);for(const x of [-16.5,16.5])for(const z of [z0+.1,z1-.1])box(rails,white,.13,y,.13,x,y/2,z);
  const n=33,lamps=new T.InstancedMesh(new T.SphereGeometry(.075,10,8),new T.MeshBasicMaterial({color:0xfff6e6}),n),m=new T.Matrix4();for(let i=0;i<n;i++)lamps.setMatrixAt(i,m.makeTranslation(-16+i,y-.13,z1));g.add(lamps);}
 // White lattice arches at each end of the platform, little lights on them.
 for(const x of [-15.2,15.2]){for(const z of [-8,4.4]){for(const [dx,dz] of [[-.3,0],[.3,0]])bar(rails,white,V(x+dx,0,z+dz),V(x+dx,5.6,z+dz),.05);for(let k=0;k<7;k++)bar(rails,white,V(x+(k%2?-.3:.3),k*.8,z),V(x+(k%2?.3:-.3),(k+1)*.8,z),.026);}for(const dx of [-.3,.3])bar(rails,white,V(x+dx,5.6,-8),V(x+dx,5.6,4.4),.05);for(let k=0;k<16;k++)bar(rails,white,V(x+(k%2?-.3:.3),5.6,-8+k*.775),V(x+(k%2?.3:-.3),5.6,-8+(k+1)*.775),.024);}
 settle(rails);g.add(rails);
 const wire:number[]=[],bulbs:T.Vector3[]=[];for(const [a,b] of [[V(-15,5.5,-6.2),V(-9.7,3.95,-6.2)],[V(-9.7,3.95,-6.2),V(0,4.9,-6.2)],[V(0,4.9,-6.2),V(9.7,3.95,-6.2)],[V(9.7,3.95,-6.2),V(15,5.5,-6.2)]]){let last=a;for(let k=1;k<=14;k++){const u=k/14,q=a.clone().lerp(b,u);q.y-=Math.sin(u*PI)*.55;wire.push(...last.toArray(),...q.toArray());bulbs.push(q.clone().setY(q.y-.06));last=q;}}
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wire,3));g.add(new T.LineSegments(wg,new T.LineBasicMaterial({color:0x11151c})));const bm=new T.InstancedMesh(new T.SphereGeometry(.055,8,6),new T.MeshBasicMaterial({color:0xffd58a}),bulbs.length),o=new T.Object3D();bulbs.forEach((b,i)=>{o.position.copy(b);o.updateMatrix();bm.setMatrixAt(i,o.matrix);});g.add(bm);
 return g;
}
/** Lit windows, always the same for the same number. */
const city=(seed:number)=>canvas(1024,256,x=>{x.clearRect(0,0,1024,256);let at=0,n=seed;const rnd=()=>(n=(n*16807)%2147483647)/2147483647;while(at<1024){const w=36+rnd()*62,h=70+rnd()*165;x.fillStyle=['#121a2b','#0f1626','#182034'][Math.floor(rnd()*3)];x.fillRect(at,256-h,w,h);for(let r=256-h+9;r<250;r+=11)for(let c=at+6;c<at+w-7;c+=9)if(rnd()<.42){x.fillStyle=['#ffd48a','#ffc36b','#cfe1ff','#e9b873'][Math.floor(rnd()*4)];x.globalAlpha=.35+rnd()*.6;x.fillRect(c,r,4,5);x.globalAlpha=1;}at+=w+(rnd()<.3?10:0);}});
export function cityWall(seed:number,w:number,h:number,at:T.Vector3,ry:number):T.Mesh{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:city(seed),transparent:true,fog:false}));m.position.copy(at);m.rotation.y=ry;return m;}
/** Lit windows in the dark on both sides of the water, and the water itself. */
export function surroundings(wave:ColourWave):T.Group{
 const g=new T.Group(),wall=(seed:number,w:number,h:number,x:number,z:number,ry:number,y=0)=>g.add(cityWall(seed,w,h,V(x,h/2+y,z),ry));
 wall(17,130,30,0,-93,0);wall(41,124,20,-43,-36,PI/2);wall(59,124,20,43,-36,-PI/2);wall(83,190,20,0,88,PI,-2.2);
 const water=new T.Mesh(new T.PlaneGeometry(220,90).rotateX(-PI/2),wave.light(new T.MeshStandardMaterial({color:0x0c1a33,roughness:.28,metalness:.55}),{foot:0,top:2*RIM,left:-RIM,right:RIM,gain:.05}) as T.MeshStandardMaterial);water.position.set(0,-2.3,50);g.add(water);
 const streak=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),wave.light(new T.MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false,blending:T.AdditiveBlending}),{foot:0,top:2*RIM,left:-RIM,right:RIM,gain:.8}) as T.MeshBasicMaterial,70),o=new T.Object3D(),c=new T.Color();for(let i=0;i<70;i++){o.position.set(Math.sin(i*12.9)*46,-2.28,40+((i*37)%46));o.scale.set(.2+(i%5)*.14,1,3+(i%4)*2);o.updateMatrix();streak.setMatrixAt(i,o.matrix);streak.setColorAt(i,c.setHex([0x2a2348,0x35305a,0xffc777,0x26345c][i%4]));}g.add(streak);return g;
}
/** Tape on the ground where it goes, and an arrow the way there. */
export function guides(){
 const tape=new T.Group(),m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide,toneMapped:false}),parts:T.BufferGeometry[]=[],strip=(w:number,d:number,x:number,z:number)=>parts.push(new T.PlaneGeometry(w,d).rotateX(-PI/2).translate(x,.035,z));
 {const x=UNIT.w/2+.09,z=UNIT.l/2+.1;for(const s of [-1,1]){strip(.07,z*2,s*x,0);strip(x*2+.07,.07,0,s*z);}}tape.add(new T.Mesh(mergeGeometries(parts),m));parts.forEach(p=>p.dispose());
 // In a pod whoever pushes cannot see the floor: light standing up from the four corners, and a bar across the far end over the top of the lamp.
 const posts=new T.Group();{const x=UNIT.w/2+.09,z=UNIT.l/2+.1,up:T.BufferGeometry[]=[];for(const s of [-1,1])for(const t of [-1,1])up.push(new T.BoxGeometry(.035,t>0?1.98:1,.035).translate(s*x,t>0?.99:.5,t*z));up.push(new T.BoxGeometry(x*2+.035,.035,.035).translate(0,1.98,z));posts.add(new T.Mesh(mergeGeometries(up),m));up.forEach(g=>g.dispose());posts.visible=false;tape.add(posts);}
 const feet=new T.Mesh(new T.RingGeometry(.3,.4,32).rotateX(-PI/2).translate(0,.035,0),m),s=new T.Shape([new T.Vector2(-.22,-.27),new T.Vector2(0,.42),new T.Vector2(.22,-.27),new T.Vector2(0,-.13)]),arrow=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
 for(const o of [tape,feet,arrow]){o.visible=false;o.renderOrder=4;}return {tape,feet,arrow,posts,paint:m};
}
/** A little lamp on the front of the hard hat, for night work. */
export function headTorch():T.Object3D{const g=new T.Group();box(g,paint(0x20262d,.2,.6),.07,.045,.04,0,1.665,.135);const m=new T.Mesh(new T.CircleGeometry(.018,12),new T.MeshStandardMaterial({color:0xfff6dc,emissive:0xfff0c8,emissiveIntensity:1.6}));m.position.set(0,1.665,.157);g.add(m);return g;}
