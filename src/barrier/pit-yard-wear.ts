import * as T from 'three';
import {LAYDOWN,PARK,STORE,TRUCK} from './pit-team-plan';
/** One quiet layer of real use over the yard: slab joints, tyre tracks along the
 * routes plant really drives, and stains where machines stand. Drawn once, in
 * the browser, as a single transparent sheet; no downloads. */
const X0=-18.4,Z0=-18.6,W=28,D=34.4,PX=44;
export function wornYard(){
 const c=document.createElement('canvas');c.width=W*PX;c.height=Math.round(D*PX);const g=c.getContext('2d')!;let seed=9041;
 const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},at=(x:number,z:number):[number,number]=>[(x-X0)*PX,(z-Z0)*PX];
 g.lineCap=g.lineJoin='round';
 // Cast slabs, each weathered a little differently, with sealed joints.
 for(let x=X0;x<X0+W;x+=4.6)for(let z=Z0;z<Z0+D;z+=4.6){const [a,b]=at(x,z);g.fillStyle='rgba(12,15,19,'+(r()*.13).toFixed(3)+')';g.fillRect(a,b,4.6*PX,4.6*PX);g.strokeStyle='rgba(10,12,15,.24)';g.lineWidth=1.5;g.strokeRect(a,b,4.6*PX,4.6*PX);}
 // Speckle and old damp patches.
 for(let i=0;i<2600;i++){g.fillStyle='rgba(8,10,13,'+(.05+r()*.13).toFixed(3)+')';g.beginPath();g.arc(r()*c.width,r()*c.height,.6+r()*2,0,7);g.fill();}
 const stain=(x:number,z:number,s:number,a:number)=>{const [p,q]=at(x,z),v=g.createRadialGradient(p,q,0,p,q,s*PX);v.addColorStop(0,'rgba(9,10,12,'+a+')');v.addColorStop(.55,'rgba(9,10,12,'+a*.55+')');v.addColorStop(1,'rgba(9,10,12,0)');g.fillStyle=v;g.fillRect(p-s*PX,q-s*PX,2*s*PX,2*s*PX);};
 for(let i=0;i<46;i++)stain(X0+r()*W,Z0+r()*D,.35+r()*1.25,.1+r()*.12);
 for(let i=0;i<7;i++)stain(PARK.x+.2+r()*1.4,PARK.z-.5+r(),.14+r()*.24,.34);
 for(let i=0;i<6;i++)stain(TRUCK.x-.6+r()*1.2,TRUCK.z-1.6+r()*1.6,.16+r()*.3,.32);
 // Pairs of tyre tracks following the working routes.
 const track=(pts:[number,number][],gap:number,alpha:number,width:number)=>{for(const s of [-1,1]){g.strokeStyle='rgba(11,12,14,'+alpha+')';g.lineWidth=width*PX;g.beginPath();pts.forEach(([x,z],i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,[p,q]=at(x-(b[1]-a[1])/l*gap*s,z+(b[0]-a[0])/l*gap*s);if(i)g.lineTo(p,q);else g.moveTo(p,q);});g.stroke();}};
 const curve=(p:[number,number][],n=14)=>{const v=new T.CatmullRomCurve3(p.map(([x,z])=>new T.Vector3(x,0,z)));return v.getPoints(p.length*n).map(q=>[q.x,q.z] as [number,number]);};
 for(const [dx,a] of [[0,.2],[.14,.13],[-.17,.1]] as const)track([[TRUCK.x+dx,Z0],[TRUCK.x+dx,Z0+D]],.98,a,.24);
 track(curve([[PARK.x+.5,PARK.z],[-3.5,PARK.z],[-6.4,-7],[-6.8,-1],[-6,5],[-5.8,9],[-8,11.3],[-11,9],[-11,3]]),.52,.17,.17);
 track(curve([[STORE.x-1.4,STORE.z],[-4,STORE.z],[-7,-11],[-7.6,-5],[-7.8,2],[-9.4,LAYDOWN.z],[LAYDOWN.x-1.7,LAYDOWN.z]]),.52,.15,.17);
 track(curve([[-14.2,LAYDOWN.z],[-11,LAYDOWN.z+.1],[LAYDOWN.x-1.8,LAYDOWN.z]]),.52,.18,.17);
 track(curve([[-10.6,-12.4],[-8.4,-10.6],[-6.6,-7.4],[-3.6,-8.4],[PARK.x,PARK.z]]),.5,.11,.17);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const m=new T.Mesh(new T.PlaneGeometry(W,D),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 m.rotation.x=-Math.PI/2;m.position.set(X0+W/2,.003,Z0+D/2);m.renderOrder=-1;m.name='yard-wear';return m;
}
