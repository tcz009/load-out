import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mulberry32} from '../render/gaffer-animation';
/** The evening behind the crew's tea. Only this scene uses it; the trees of the jobs are in event-scenery.ts and stay as they are. */
const {clamp,smoothstep}=T.MathUtils,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Where the sun goes down: low, behind the trees on the left. */
const SUNDOWN=V(-.42,.045,-1).normalize();
export function sunsetSky(){
 const g=new T.SphereGeometry(140,64,40),p=g.attributes.position,c=new Float32Array(p.count*3),o=new T.Color(),d=V(),gold=new T.Color(0xffd27a);
 const steps:[number,T.Color][]=[[-1,new T.Color(0xf0a572)],[0,new T.Color(0xffb56b)],[.07,new T.Color(0xff9a5e)],[.17,new T.Color(0xf0706a)],[.32,new T.Color(0xb05a8c)],[.55,new T.Color(0x5b4a93)],[1,new T.Color(0x2c3570)]];
 for(let i=0;i<p.count;i++){d.fromBufferAttribute(p,i).normalize();let k=1;while(k<steps.length-1&&d.y>steps[k][0])k++;const [a,x]=steps[k-1],[b,y]=steps[k];o.copy(x).lerp(y,clamp((d.y-a)/(b-a),0,1));const s=Math.max(0,d.dot(SUNDOWN));o.lerp(gold,.75*s**22+.25*s**5);o.toArray(c,i*3);}
 g.setAttribute('color',new T.BufferAttribute(c,3));const sky=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-2;
 const sun=new T.Mesh(new T.CircleGeometry(5.4,40),new T.MeshBasicMaterial({color:0xffc45c,fog:false,depthWrite:false}));sun.position.copy(SUNDOWN).multiplyScalar(130);sun.lookAt(0,0,0);sun.renderOrder=-1;sky.add(sun);return sky;
}
/** One tree, a metre high: a bent trunk and a crown of leafy bunches, lit as one round thing and not bunch by bunch. Without a trunk it is a bush. */
function tree(seed:number,bush:boolean){
 const r=mulberry32(seed),parts:T.BufferGeometry[]=[],paint=(g:T.BufferGeometry,colour:(p:T.Vector3,n:T.Vector3)=>T.Color)=>{const p=g.attributes.position,n=g.attributes.normal,c=new Float32Array(p.count*3),a=V(),b=V();for(let i=0;i<p.count;i++)colour(a.fromBufferAttribute(p,i),b.fromBufferAttribute(n,i)).toArray(c,i*3);g.setAttribute('color',new T.BufferAttribute(c,3));g.deleteAttribute('uv');parts.push(g);};
 const wood=new T.Color(0x6b4a33),dark=new T.Color(0x1d3a20),mid=new T.Color(0x3f6f30),light=new T.Color(0x9a9a3a),out=new T.Color(),lit=V(-.72,.55,.42).normalize();
 if(!bush)for(const [x,z,h0,h1,w] of [[0,0,0,.52,.034],[.12,.03,.34,.62,.017],[-.11,.05,.32,.6,.018]] as const){const g=new T.CylinderGeometry(w*.6,w*1.25,h1-h0,8,3).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=(p.getY(i)+(h1-h0)/2)/(h1-h0);p.setXYZ(i,p.getX(i)+x*k,p.getY(i)+(h0+h1)/2,p.getZ(i)+z*k);}paint(g,()=>wood);}
 const mounds=bush?[[0,.32,0,.42],[-.45,.26,.02,.32],[.44,.24,-.03,.34]]:[[0,.74,0,.25],[-.17,.62,.05,.19],[.18,.64,-.03,.2],[.04,.58,.13,.18],[-.05,.86,-.02,.15],[.02,.62,-.15,.19]];
 const middle=V(0,bush?.1:.64,0),at=V(),n=V(),q=V();
 for(const [mx,my,mz,mr] of mounds){const count=Math.round(bush?30:36*(mr/.2)**2);for(let i=0;i<count;i++){
  // Spread evenly over the mound, and a little in and out.
  const y=1-2*(i+.5)/count,a=i*2.39996+r()*.5,k=Math.sqrt(1-y*y),s=mr*(bush?.34+r()*.16:.2+r()*.16);at.set(mx+Math.cos(a)*k*mr*.86,my+y*mr*.82,mz+Math.sin(a)*k*mr*.86);if(bush&&at.y<0)continue;
  const g=new T.IcosahedronGeometry(s,1),p=g.attributes.position,nn=g.attributes.normal,f=r()*6;
  for(let v=0;v<p.count;v++){q.fromBufferAttribute(p,v);const a=Math.sin(Math.round(q.x/s*50)*12.99+Math.round(q.y/s*50)*78.23+Math.round(q.z/s*50)*37.7+f)*43758.5,m=.9+.22*(a-Math.floor(a));/* ragged, like leaves, and not like a ball */n.copy(q).normalize();q.multiplyScalar(m).add(at);p.setXYZ(v,q.x,q.y,q.z);n.multiplyScalar(.5).add(q.sub(middle).normalize().multiplyScalar(.85)).normalize();nn.setXYZ(v,n.x,n.y,n.z);}
  const own=(r()-.5)*.22;paint(g,(p,n)=>{const up=clamp((p.y-(bush?0:.42))/(bush?.7:.55),0,1),sun=clamp(n.dot(lit)*.75+.2+own,0,1);return out.copy(dark).lerp(mid,smoothstep(up*.6+sun*.6,.1,.75)).lerp(light,smoothstep(sun,.62,1.05)*.75);});
 }}
 const g=mergeGeometries(parts);for(const p of parts)p.dispose();return g;
}
/** A belt of trees with bushes under it, twenty metres back and more. */
export function sunsetTrees(){
 const group=new T.Group(),r=mulberry32(77),leaf=new T.MeshStandardMaterial({vertexColors:true,roughness:1}),spot=new T.Object3D(),many=(g:T.BufferGeometry,all:readonly(readonly[number,number,number,number])[])=>{const m=new T.InstancedMesh(g,leaf,all.length);all.forEach(([x,z,h,w],i)=>{spot.position.set(x,-.05,z);spot.rotation.set(0,(r()-.5)*.9,0);spot.scale.set(h*w,h,h*w);spot.updateMatrix();m.setMatrixAt(i,spot.matrix);m.setColorAt(i,new T.Color().setHSL(.1+r()*.05,.18*r(),.9+r()*.1));});group.add(m);};
 const rows:[number,number,number,number][][]=[[],[],[]];for(let i=0;i<26;i++){const back=i%2,x=-46+i*3.7+(r()-.5)*2.2,z=(back?-34:-22)-r()*6;/* a gap for the sun */if(Math.abs(Math.atan2(x,-z)-Math.atan2(SUNDOWN.x,-SUNDOWN.z))<.075)continue;rows[i%3].push([x,z,(back?8.5:6.4)+r()*2.4,.92+r()*.25]);}
 rows.forEach((row,i)=>many(tree(11+i*7,false),row));
 const low:[number,number,number,number][]=[];for(let i=0;i<30;i++)low.push([-52+i*3.5+(r()-.5),-31-r()*9,1.5+r()*1.3,1.9]);many(tree(5,true),low);return group;
}
