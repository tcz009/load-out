import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BAY,TUNNEL} from './stadium-pyro-plan';
/** The long way round: in at the left of the far stand, along under the seats
 * and out beside the van. Painted light, so it costs three draws and no lamps. */
const PI=Math.PI;
const SIGNS=['CAR PARK  →','HOME TEAM','AWAY TEAM','REFEREE','JIM’S TEA BAR','CAR PARK'] as const;
export function buildTunnel(world:T.Object3D){
 const {left:L,right:R,near:N,far:F,high:H}=TUNNEL,B=BAY.left,g=new T.Group(),parts:T.BufferGeometry[]=[];g.name='stadium-tunnel';
 const paint=(q:T.BufferGeometry,hex:number)=>{const k=new T.Color(hex),n=q.attributes.normal,c=new Float32Array(n.count*3);for(let i=0;i<n.count;i++){const s=n.getY(i)>.5?1.12:n.getY(i)<-.5?.62:Math.abs(n.getX(i))>.5?.86:1;c.set([k.r*s,k.g*s,k.b*s],i*3);}q.setAttribute('color',new T.BufferAttribute(c,3));q.deleteAttribute('uv');parts.push(q);};
 const slab=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,hex:number)=>paint(new T.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),hex);
 // Painted walls: dark below, house colour stripe, pale above.
 const wall=(x0:number,x1:number,z0:number,z1:number,top:number=H)=>{slab(x0,x1,0,1.05,z0,z1,0x3d4a58);slab(x0,x1,1.05,1.2,z0,z1,0x7a4fe0);slab(x0,x1,1.2,top,z0,z1,0x9aa6b0);};
 wall(L-.4,B,F-.3,F);wall(R,B,N,N+.3);wall(L-.5,L-.2,F,-33.6,3.6);
 // Roof over the corridor, and the beam over the way in from the pitch.
 slab(L-.4,B,H,H+.2,F-.3,N+.3,0x59646e);slab(L-.4,R+.2,H,6.85,N,N+.3,0x39434d);
 for(let x=L+1.6;x<B-1;x+=5.2)slab(x,x+.3,H-.28,H,F,N,0x4b5661);
 // Pipes and a cable tray along the top, buffer rail along the bottom.
 for(const [y,r,hex] of [[H-.42,.09,0xb3402f],[H-.68,.07,0x8c97a1]] as const)paint(new T.CylinderGeometry(r,r,B-L,8).rotateZ(PI/2).translate((L+B)/2,y,F+.2),hex);
 slab(R,B,H-.5,H-.42,N-.42,N-.04,0x7e8a94);slab(L,B,.18,.36,F,F+.07,0xe6b93a);slab(R,B,.18,.36,N-.07,N,0xe6b93a);
 const doors=[-8.5,-2.5,3.5,9.5];for(const x of doors){slab(x-.62,x+.62,0,2.2,F,F+.06,0x2a3340);slab(x-.52,x+.52,.04,2.1,F+.05,F+.09,0x5b3fb0);slab(x+.32,x+.42,1,1.12,F+.08,F+.15,0xd9dde2);}
 const solid=mergeGeometries(parts.map(p=>p.index?p.toNonIndexed():p))!,m=new T.Mesh(solid,new T.MeshBasicMaterial({vertexColors:true}));m.name='tunnel-walls';g.add(m);parts.forEach(p=>p.dispose());
 // Strip lights down the middle.
 const strips:T.BufferGeometry[]=[];for(let x=L+2.6;x<B;x+=5.2)strips.push(new T.BoxGeometry(2.6,.07,.24).translate(x+1.6,H-.05,(N+F)/2));const lit=new T.Mesh(mergeGeometries(strips)!,new T.MeshBasicMaterial({color:0xfff3d8}));lit.name='tunnel-lights';g.add(lit);strips.forEach(s=>s.dispose());
 const c=document.createElement('canvas');c.width=1024;c.height=128*SIGNS.length;const x=c.getContext('2d')!;x.textAlign='center';x.textBaseline='middle';SIGNS.forEach((t,i)=>{x.fillStyle=t.startsWith('CAR')?'#ffd05c':'#1b1240';x.fillRect(0,i*128,1024,128);x.fillStyle=t.startsWith('CAR')?'#14202e':'#ffffff';x.font='900 92px system-ui';x.fillText(t,512,i*128+68,980);});
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const faces:T.BufferGeometry[]=[],sign=(i:number,w:number,at:[number,number,number],yaw=0)=>{const p=new T.PlaneGeometry(w,w/8),uv=p.attributes.uv;for(let k=0;k<4;k++)uv.setY(k,1-(i+1-uv.getY(k))/SIGNS.length);faces.push(p.rotateY(yaw).translate(...at));};
 sign(0,4.2,[(L+R)/2,2.5,F+.05]);sign(0,4.4,[(L+R)/2,5.3,N+.35]);doors.forEach((d,i)=>sign(i+1,1.9,[d,2.5,F+.05]));sign(5,3.2,[B-3,H-.55,(N+F)/2],-PI/2);
 const s=new T.Mesh(mergeGeometries(faces)!,new T.MeshBasicMaterial({map}));s.name='tunnel-signs';faces.forEach(f=>f.dispose());g.add(s);world.add(g);
}
