import * as T from 'three';
import type {EventYard,YardProp} from './event-yard';

/** Years of use on the shared event yard, as one transparent sheet painted in
 * the browser: poured slabs, worn paint, tyre tracks, drips, a drain and the
 * soft dark contact that makes heavy things sit on the ground. No download. */
export type YardWear=Readonly<{
 /** Area covered, by its centre. */
 x:number;z:number;w:number;d:number;
 /** Kit that never moves: [width, depth, x, z, yaw?]. Props are added for free. */
 kit?:readonly (readonly [number,number,number,number,number?])[];
 /** Routes vehicles take; each is drawn as a pair of tyre tracks. */
 tracks?:readonly (readonly (readonly [number,number])[])[];
 /** Oil and damp: [x, z, radius, strength]. */
 stains?:readonly (readonly [number,number,number,number])[];
 /** Slot drain across the yard: [x from, x to, z]. */
 drain?:readonly [number,number,number];
 /** Worn crew walkway: [x from, x to, z, width]. */
 walkway?:readonly [number,number,number,number];
 /** Hatched keep-clear box in front of a shutter: [width, depth, x, z]. */
 hatch?:readonly [number,number,number,number];
}>;
/** Footprint of each prop on the ground, before it is turned. */
const FOOT:Readonly<Record<YardProp,readonly [number,number]>>={cabin:[2.6,6.1],van:[2.05,6.2],trunk:[.82,.54],fire:[.7,.4],bin:[.5,.62],barrier:[2.2,.14]};
const PX=54;

export function yardWear(yard:EventYard):T.Mesh{
 const {x:cx,z:cz,w,d,kit=[],tracks=[],stains=[],drain,walkway,hatch}=yard.wear,x0=cx-w/2,z0=cz-d/2;
 const c=document.createElement('canvas');c.width=Math.round(w*PX);c.height=Math.round(d*PX);const g=c.getContext('2d')!;
 let seed=yard.trees.seed*7919+11;const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 const X=(x:number)=>(x-x0)*PX,Z=(z:number)=>(z-z0)*PX,ink=(a:number)=>`rgba(17,18,20,${a.toFixed(3)})`;
 g.lineCap=g.lineJoin='round';
 // 1. Old paint first, then rubbed away, so everything after it lies on top.
 const paint=(color:string,width:number,points:readonly (readonly [number,number])[])=>{g.strokeStyle=color;g.lineWidth=width*PX;g.lineCap='butt';g.beginPath();points.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke();g.lineCap='round';};
 if(walkway){const [a,b,z,wide]=walkway;for(const s of [-1,1])paint('rgba(236,232,214,.62)',.1,[[a,z+s*wide/2],[b,z+s*wide/2]]);}
 if(hatch){const [hw,hd,x,z]=hatch;g.save();g.beginPath();g.rect(X(x-hw/2),Z(z-hd/2),hw*PX,hd*PX);g.clip();for(let k=-hd;k<hw+hd;k+=.55)paint('rgba(236,184,62,.62)',.14,[[x-hw/2+k,z+hd/2],[x-hw/2+k+hd,z-hd/2]]);g.restore();g.strokeStyle='rgba(236,184,62,.7)';g.lineWidth=.09*PX;g.strokeRect(X(x-hw/2),Z(z-hd/2),hw*PX,hd*PX);}
 if(walkway||hatch){g.globalCompositeOperation='destination-out';for(let i=0;i<5200;i++){g.fillStyle=`rgba(0,0,0,${(.25+r()*.6).toFixed(2)})`;g.beginPath();g.arc(r()*c.width,r()*c.height,.8+r()*r()*7,0,7);g.fill();}g.globalCompositeOperation='source-over';}
 // 2. Cast slabs that have weathered differently, with a sealed joint between.
 const slab=4.6;for(let x=x0;x<x0+w;x+=slab)for(let z=z0;z<z0+d;z+=slab){g.fillStyle=ink(r()*.1);g.fillRect(X(x),Z(z),slab*PX,slab*PX);g.strokeStyle='rgba(226,226,214,.1)';g.lineWidth=3;g.strokeRect(X(x)+1.5,Z(z)+1.5,slab*PX,slab*PX);g.strokeStyle=ink(.3);g.lineWidth=1.1;g.strokeRect(X(x),Z(z),slab*PX,slab*PX);}
 // Newer slabs and parking bays get a tarred seam and grime along the edge.
 for(const s of yard.ground)if(s.top>0){const box=[X(s.x-s.w/2),Z(s.z-s.d/2),s.w*PX,s.d*PX] as const;for(const [wide,a] of [[.7,.022],[.34,.03],[.022,.34]] as const){g.strokeStyle=ink(a);g.lineWidth=wide*PX;g.strokeRect(...box);}}
 // 3. Grit, damp and hairline cracks.
 for(let i=0;i<2600;i++){g.fillStyle=ink(.05+r()*.13);g.beginPath();g.arc(r()*c.width,r()*c.height,.5+r()*1.7,0,7);g.fill();}
 const stain=(x:number,z:number,s:number,a:number)=>{const p=X(x),q=Z(z),v=g.createRadialGradient(p,q,0,p,q,s*PX);v.addColorStop(0,ink(a));v.addColorStop(.55,ink(a*.55));v.addColorStop(1,ink(0));g.fillStyle=v;g.fillRect(p-s*PX,q-s*PX,2*s*PX,2*s*PX);};
 // A spill is ragged, never one round spot: that reads as a shadow of nothing.
 const spill=(x:number,z:number,s:number,a:number)=>{for(let k=0;k<11;k++){const t=r()*6.28,far=Math.sqrt(r())*s;stain(x+Math.cos(t)*far*1.25,z+Math.sin(t)*far*.75,s*(.16+r()*.34),a*(.3+r()*.4));}};
 for(let i=0;i<34;i++)spill(x0+r()*w,z0+r()*d,.6+r()*1.4,.05+r()*.05);
 for(let i=0;i<9;i++){let x=x0+r()*w,z=z0+r()*d,a=r()*6.28;g.strokeStyle=ink(.24);g.lineWidth=.9;g.beginPath();g.moveTo(X(x),Z(z));for(let k=0;k<9;k++){a+=(r()-.5)*1.1;x+=Math.cos(a)*.24;z+=Math.sin(a)*.24;g.lineTo(X(x),Z(z));}g.stroke();}
 // 4. Where vehicles really drive.
 for(const [n,route] of tracks.entries()){const curve=new T.CatmullRomCurve3(route.map(([x,z])=>new T.Vector3(x,0,z))),at=curve.getPoints(route.length*14);for(const side of [-1,1])for(const [wide,a] of [[.24,.1],[.15,.1]] as const){g.strokeStyle=ink(a*(n?.7:1));g.lineWidth=wide*PX;g.beginPath();at.forEach((p,i)=>{const q=at[Math.max(0,i-1)],e=at[Math.min(at.length-1,i+1)],l=Math.hypot(e.x-q.x,e.z-q.z)||1,x=X(p.x-(e.z-q.z)/l*.86*side),z=Z(p.z+(e.x-q.x)/l*.86*side);if(i)g.lineTo(x,z);else g.moveTo(x,z);});g.stroke();}}
 for(const [x,z,s,a] of stains)spill(x,z,s,a);
 if(drain){const [a,b,z]=drain;for(const [half,k] of [[.34,.05],[.2,.07]] as const){g.fillStyle=ink(k);g.fillRect(X(a),Z(z-half),(b-a)*PX,2*half*PX);}g.fillStyle='rgba(66,69,70,.96)';g.fillRect(X(a),Z(z-.075),(b-a)*PX,.15*PX);g.fillStyle='rgba(34,36,38,.8)';g.fillRect(X(a),Z(z-.05),(b-a)*PX,.1*PX);g.fillStyle='rgba(98,101,100,.75)';for(let x=a+.5;x<b;x+=.5)g.fillRect(X(x)-1,Z(z-.075),2,.15*PX);for(let x=a+.05;x<b;x+=.1)g.fillRect(X(x),Z(z-.05),1.4,.1*PX);}
 // 5. Contact: darkest at the edge of the object, gone within half a metre.
 const contact=(fw:number,fd:number,x:number,z:number,yaw=0,spread=.42,strength=1)=>{g.save();g.translate(X(x),Z(z));g.rotate(-yaw);for(let k=0;k<8;k++){const grow=spread*(1-k/8)*2*PX;g.strokeStyle=g.fillStyle=ink(.052*strength);g.lineWidth=grow;g.beginPath();g.rect(-fw*PX/2,-fd*PX/2,fw*PX,fd*PX);g.fill();if(grow>.5)g.stroke();}g.restore();};
 contact(yard.venue.width??17.2,.3,yard.venue.x,yard.venue.z-7.45,0,.7,1.1);
 for(const [id,x,y,z,yaw] of yard.props)if(y===0)contact(...FOOT[id],x,z,yaw,id==='cabin'||id==='van'?.5:id==='barrier'?.12:.2,id==='barrier'?.6:1.1);
 for(const [fw,fd,x,z,yaw] of kit)contact(fw,fd,x,z,yaw,.32);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 // A lit surface, so old paint falls into shadow with the ground it is on.
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map,roughness:.95,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 m.name='Yard wear';m.rotation.x=-Math.PI/2;m.position.set(cx,.0075,cz);m.renderOrder=-1;m.receiveShadow=true;return m;
}
/** An open sky to reflect: blue overhead, pale at the horizon, warm ground and a
 * bright side to match the sun. Small, and made once per job. */
/** How the sky looks to shiny things: a plain day, unless a job says where its sun is and what colours it has. */
export type YardSky={sun?:T.Vector3;top?:number;low?:number;ground?:number;glow?:number};
export const yardSky=(renderer:T.WebGLRenderer,look:YardSky={}):T.Texture=>yardSkyTarget(renderer,look).texture;
/** The same with its owner, for a scene that closes while its renderer carries on: only disposing of this gives it back. */
export function yardSkyTarget(renderer:T.WebGLRenderer,look:YardSky={}){
 const scene=new T.Scene(),geometry=new T.SphereGeometry(20,24,16),p=geometry.attributes.position,colors=new Float32Array(p.count*3),out=new T.Color(),sun=look.sun??new T.Vector3(-12,14.3,9.6).normalize(),v=new T.Vector3();
 const top=new T.Color(look.top??0x5f93c8),low=new T.Color(look.low??0xdfe9ee),ground=new T.Color(look.ground??0x77746a),glow=new T.Color(look.glow??0xfff0d2);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();if(v.y>=0)out.copy(low).lerp(top,Math.pow(v.y,.55));else out.copy(low).lerp(ground,Math.min(1,-v.y*7));const s=Math.pow(Math.max(0,v.dot(sun)),14);out.lerp(glow,s*.9).multiplyScalar(1+s*2.2);out.toArray(colors,i*3);}
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));const material=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide});scene.add(new T.Mesh(geometry,material));
 const maker=new T.PMREMGenerator(renderer),target=maker.fromScene(scene,.02,.1,100,{size:64});maker.dispose();geometry.dispose();material.dispose();return target;
}
