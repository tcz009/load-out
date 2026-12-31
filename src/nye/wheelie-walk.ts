import * as T from 'three';
import {bar,box,settle} from './riverside-art';
import {FURNITURE,PATH,WALK,levelAt} from './wheelie-plan';
/** The way up from the lorries: a wide path under bare trees, and the visitors' own walkway up to the back of the platform. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI;
const paint=(color:number,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const canvas=(w:number,h:number,draw:(x:CanvasRenderingContext2D)=>void)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;};
/** A flat sheet with its pattern in metres, so nothing is stretched on the slope. */
function sheet(x0:number,x1:number,z0:number,z1:number,y:(z:number)=>number,m:T.Material,tile=2.4,steps=1):T.Mesh{
 const p:number[]=[],uv:number[]=[],n:number[]=[];for(let i=0;i<=steps;i++){const z=z0+(z1-z0)*i/steps;for(const x of [x0,x1]){p.push(x,y(z),z);uv.push(x/tile,z/tile);}if(i){const k=i*2;n.push(k-2,k,k-1,k-1,k,k+1);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(n);g.computeVertexNormals();const o=new T.Mesh(g,m);o.receiveShadow=true;return o;
}
/** A bare winter tree: a trunk and three goes of branches, always the same for the same number. */
function tree(seed:number):T.BufferGeometry[]{
 const out:T.BufferGeometry[]=[];let n=seed*7919+17;const rnd=()=>(n=(n*16807)%2147483647)/2147483647;
 const limb=(a:T.Vector3,way:T.Vector3,long:number,thick:number,left:number)=>{const b=a.clone().addScaledVector(way,long),g=new T.CylinderGeometry(thick*.62,thick,long,left>1?7:4,1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),way)).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);out.push(g);if(!left)return;
  const many=left===3?4:3,turn=rnd()*6.3;for(let i=0;i<many;i++){const t=turn+i/many*2*PI+rnd()*.5,lean=.45+rnd()*.4,side=V(Math.cos(t),0,Math.sin(t));limb(a.clone().lerp(b,left===3?.72+i*.09:.62+.38*rnd()),way.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side,Math.sin(lean)).setY(Math.max(.18,way.y*Math.cos(lean))).normalize(),long*(.52+rnd()*.16),thick*.5,left-1);}};
 limb(V(),V((rnd()-.5)*.06,1,(rnd()-.5)*.06).normalize(),2.9+rnd()*.5,.15,3);return out;
}
export function walkway():T.Group{
 const g=new T.Group(),low=-WALK.drop,steel=paint(0xc3ccd2,.85,.24),dark=paint(0x262c36,.3,.6),glass=new T.MeshStandardMaterial({color:0xa7cfe6,metalness:.1,roughness:.08,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false});
 // Everything lower down: the yard, and a wide wet path between two kerbs.
 const yard=sheet(-45,45,-94,WALK.top,()=>low-.012,paint(0x2c3138,.05,.92),8);g.add(yard);
 const wet=canvas(256,256,x=>{x.fillStyle='#6d727a';x.fillRect(0,0,256,256);for(let r=0;r<6;r++)for(let i=0;i<6;i++){const n=(r*7+i*13)%5;x.fillStyle=['#747a83','#6a7078','#7b828b','#707680','#666c74'][n];x.fillRect((i*48+(r%2)*24)%288-24,r*43,46,41);}});
 g.add(sheet(-PATH.side+.9,PATH.side-.9,-60,WALK.foot,()=>low,new T.MeshStandardMaterial({map:wet,roughness:.42,metalness:.12}),2.4));
 const rails=new T.Group();for(const n of [-1,1])box(rails,paint(0x8b9199,.05,.85),.16,.1,WALK.foot+60,n*(PATH.side-.82),low+.05,(WALK.foot-60)/2);
 // The slope: grey boards with a grip strip across every so often, on a solid block, and a pale line where it starts and ends.
 const grip=canvas(64,256,x=>{x.fillStyle='#8e949c';x.fillRect(0,0,64,256);for(let i=0;i<8;i++){x.fillStyle='#7d838b';x.fillRect(0,i*32,64,2);}x.fillStyle='#5c626a';for(let i=0;i<2;i++)x.fillRect(0,i*128+60,64,9);});
 g.add(sheet(-WALK.half,WALK.half,WALK.foot,WALK.top,levelAt,new T.MeshStandardMaterial({map:grip,roughness:.7,metalness:.1}),2.4,12));
 for(const z of [WALK.foot+.12,WALK.top-.12])g.add(sheet(-WALK.half+.05,WALK.half-.05,z-.06,z+.06,q=>levelAt(q)+.006,paint(0xe9ecef,.05,.7)));
 dark.side=T.DoubleSide;for(const n of [-1,1]){const s=new T.Shape([new T.Vector2(-WALK.foot,low),new T.Vector2(-WALK.top,low),new T.Vector2(-WALK.top,0)]),m=new T.Mesh(new T.ShapeGeometry(s).rotateY(PI/2),dark);m.position.x=n*(WALK.half+.06);g.add(m);}
 for(const n of [-1,1]){const w=17-WALK.half,m=new T.Mesh(new T.PlaneGeometry(w,WALK.drop),dark);m.position.set(n*(WALK.half+w/2),low/2,WALK.top);g.add(m);}
 // Handrails and glass, all the way up and along the back of the platform.
 const panes:T.BufferGeometry[]=[];
 const fence=(a:T.Vector3,b:T.Vector3)=>{const m=Math.max(1,Math.round(a.distanceTo(b)/1.9)),up=(q:T.Vector3,y:number)=>q.clone().setY(q.y+y),at=(k:number)=>a.clone().lerp(b,k/m);for(let k=0;k<=m;k++){const q=at(k);bar(rails,steel,q,up(q,1.06),.024);if(k<m){const r=at(k+1),p=[up(q,.12),up(r,.12),up(r,.9),up(q,.9)],h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute([p[0],p[1],p[2],p[0],p[2],p[3]].flatMap(v=>v.toArray()),3));h.computeVertexNormals();panes.push(h);}}bar(rails,steel,up(a,1.06),up(b,1.06),.03);bar(rails,steel,up(a,.08),up(b,.08),.014);};
 for(const f of FURNITURE){if(f.kind!=='rail')continue;const x=(f.x0+f.x1)/2,z=(f.z0+f.z1)/2;if(f.x1-f.x0<.5)fence(V(x,low,f.z0),V(x,0,f.z1));else fence(V(f.x0,0,z),V(f.x1,0,z));}
 const all=new Float32Array(panes.reduce((n,h)=>n+h.getAttribute('position').array.length,0));let at=0;for(const h of panes){const a=h.getAttribute('position').array;all.set(a,at);at+=a.length;h.dispose();}
 const pane=new T.BufferGeometry();pane.setAttribute('position',new T.BufferAttribute(all,3));pane.computeVertexNormals();g.add(new T.Mesh(pane,glass));
 // The trees down both sides, one drawing between them all.
 const bark=paint(0x4a3f38,.02,.95),wood=new T.Group();FURNITURE.filter(f=>f.kind==='tree').forEach((f,i)=>{for(const q of tree(i+1)){const m=new T.Mesh(q,bark);m.position.set((f.x0+f.x1)/2,levelAt(f.z0),(f.z0+f.z1)/2);wood.add(m);}});settle(wood);g.add(wood);
 settle(rails);g.add(rails);return g;
}
