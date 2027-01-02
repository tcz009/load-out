/** Lightweight shared landscape and audience rendering for event scenes.
 * No gameplay/asset IDs are introduced; this is purely scenic decoration.
 * Repeated foliage, limbs and silhouettes use a handful of instanced draws.
 */
import * as T from 'three';
import {raverCrowd} from './raver-crowd';

type Own = {dispose():void};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const easeReveal=(n:number)=>{const x=Math.max(0,Math.min(1,n));return x*x*(3-2*x);};
function rng(seed:number){let n=seed>>>0;return()=>((n=(n*1664525+1013904223)>>>0)/4294967296);}
function canvasTexture(size:number,paint:(c:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d')!);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
/** Mottled turf, subtle growth and compacted grass rather than a solid green board. */
export function grassTexture(seed:number,repeatX:number,repeatZ:number){
 const r=rng(seed),t=canvasTexture(512,c=>{
 c.fillStyle='#657d48';c.fillRect(0,0,512,512);
 for(let i=0;i<185;i++){const x=r()*512,y=r()*512,b=10+r()*62;const g=c.createRadialGradient(x,y,0,x,y,b);
 g.addColorStop(0,['#93a36532','#38583037','#a0985b26','#bbaf7430'][i%4]);g.addColorStop(1,'#61784b00');c.fillStyle=g;c.fillRect(x-b,y-b,2*b,2*b);}
 const strokes=Array.from({length:12},()=>new Path2D());
 for(let i=0;i<13000;i++){const x=r()*512,y=r()*512,width=r(),dx=(r()-.5)*3,dy=-1-r()*3,path=strokes[(i%4)*3+Math.min(2,Math.floor(width*3))];path.moveTo(x,y);path.lineTo(x+dx,y+dy);}
 for(let i=0;i<12;i++){c.strokeStyle=['#c2c18b38','#2d492e48','#a4a76e55','#4360383a'][Math.floor(i/3)];c.lineWidth=.55+(i%3+.5)*.65/3;c.stroke(strokes[i]);}
 });t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatZ);t.anisotropy=4;return t;
}
/** Layered, low-poly broadleaf woodland. Separate irregular canopy lobes,
 * branches and subtle contact shade read like trees at both near/far zoom. */
export function woodland(width:number,length:number,seed:number,gate?:readonly number[],openFront=false,clear?:(x:number,z:number)=>boolean){
 const r=rng(seed),group=new T.Group(),owned:Own[]=[],dummy=new T.Object3D();
 const positions:{x:number;z:number;h:number;yaw:number}[]=[];
 for(const side of [-1,1])for(let i=0;i<20;i++){
 const x=side*(width/2+4+r()*7),z=(i/19-.5)*(length+15)+(r()-.5)*4;
 if(!gate||Math.hypot(x-gate[0],z-gate[2])>7)positions.push({x,z,h:4.5+r()*4.2,yaw:r()*6.28});
 }
 for(const side of openFront?[-1]:[-1,1])for(let i=0;i<24;i++){
 const x=(i/23-.5)*(width+22)+(r()-.5)*4,z=side*(length/2+4+r()*9);
 if(!gate||Math.hypot(x-gate[0],z-gate[2])>7)positions.push({x,z,h:4.1+r()*5,yaw:r()*6.28});
 }
 const mesh=(geo:T.BufferGeometry,mat:T.Material,n:number)=>{const m=new T.InstancedMesh(geo,mat,n);group.add(m);owned.push(geo,mat,m);return m;};
 const trunks=mesh(new T.CylinderGeometry(.14,.27,1,7),new T.MeshStandardMaterial({color:0x69563a,roughness:1}),positions.length);
 const branches=mesh(new T.CylinderGeometry(.035,.12,1,5),new T.MeshStandardMaterial({color:0x796347,roughness:1}),positions.length*3);
 const leaves=mesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:false}),positions.length*7);
 const shadowTx=canvasTexture(64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(21,43,23,.35)');g.addColorStop(.55,'rgba(21,43,23,.16)');g.addColorStop(1,'rgba(21,43,23,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});owned.push(shadowTx);
 const shade=mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadowTx,transparent:true,depthWrite:false}),positions.length);
 const shades=[0x365735,0x496d42,0x557648,0x607f4e,0x49683c,0x779050];
 for(const [i,p] of positions.entries()){
 // A cleared tree keeps its place in the random order, so the rest of the wood never moves.
 if(clear?.(p.x,p.z))p.h=0;
 const {x,z,h,yaw}=p;dummy.position.set(x,h*.30,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(h*.095,h*.62,h*.095);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
 dummy.position.set(x,.014,z);dummy.rotation.set(-Math.PI/2,0,yaw);dummy.scale.set(h*.90,h*.72,1);dummy.updateMatrix();shade.setMatrixAt(i,dummy.matrix);
 for(let b=0;b<3;b++){
 const a=yaw+b*2.094,from=vec(x,h*.40,z),to=vec(x+Math.cos(a)*h*.22,h*.74,z+Math.sin(a)*h*.21),d=to.clone().sub(from);
 dummy.position.copy(from).lerp(to,.5);dummy.quaternion.setFromUnitVectors(vec(0,1,0),h?d.clone().normalize():vec(0,1,0));dummy.scale.set(h*.16,d.length(),h*.16);dummy.updateMatrix();branches.setMatrixAt(i*3+b,dummy.matrix);
 }
 for(let b=0;b<7;b++){
 const a=yaw+b*2.4,rad=b===0?0:h*(.12+r()*.17),s=h*(.23+r()*.07);dummy.position.set(x+Math.cos(a)*rad,h*(b===0?.89:.67+r()*.15),z+Math.sin(a)*rad);
 dummy.rotation.set((r()-.5)*.6,a,(r()-.5)*.7);dummy.scale.set(s*(.88+r()*.4),s*(.95+r()*.45),s*(.84+r()*.45));dummy.updateMatrix();leaves.setMatrixAt(i*7+b,dummy.matrix);leaves.setColorAt(i*7+b,new T.Color(shades[(i+b)%shades.length]));
 }
 }
 return {group,owned};
}
/** Sky points stay outside the site. No extra light or postprocessing pass. */
export function nightSky(seed:number,extent:number){
 const r=rng(seed),pos:number[]=[],colors:number[]=[];
 for(let i=0;i<190;i++){const a=r()*Math.PI*2,h=.22+r()*.72,k=Math.sqrt(1-h*h),radius=extent;pos.push(Math.cos(a)*k*radius,h*radius,Math.sin(a)*k*radius);const v=.5+r()*.5;colors.push(v*.83,v*.90,v);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mat=new T.PointsMaterial({size:.22,sizeAttenuation:true,vertexColors:true,fog:false,depthWrite:false,transparent:true,opacity:0,toneMapped:false});
 const points=new T.Points(geo,mat);points.frustumCulled=false;points.visible=false;
 return {points,mat,owned:[geo,mat]};
}
export type AudiencePosition={position:T.Vector3;seated:boolean;yaw?:number};
/** Drawn 1.55 to 1.84 m tall. `sizes` is only for the riverside show, whose approved picture has the older, mixed crowd. */
/** For a crowd that fills up as the show opens: it is measured with everybody in it. Without this, a picture drawn while nobody is in yet
 * counts the whole crowd as empty, and it stays out of sight for the rest of the show. */
export function seenWhole<C extends {group:T.Group;reveal:(fraction:number)=>void}>(crowd:C):C{crowd.reveal(1);crowd.group.traverse(o=>{if(o instanceof T.InstancedMesh)o.computeBoundingSphere();});crowd.reveal(0);return crowd;}
export function audienceMesh(people:AudiencePosition[],seed:number,style:'default'|'field'='default',sizes:readonly[from:number,spread:number]=[.96,.18]){
 if(style==='field')return raverCrowd(people,seed);
 const r=rng(seed),group=new T.Group(),owned:Own[]=[],dummy=new T.Object3D();group.name='crowd';
 const make=(geo:T.BufferGeometry,mult=1)=>{const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.9});const m=new T.InstancedMesh(geo,mat,people.length*mult);m.userData.mult=mult;group.add(m);owned.push(geo,mat,m);return m;};
 const heads=make(new T.SphereGeometry(.15,7,6)),hair=make(new T.SphereGeometry(.155,7,5,0,Math.PI*2,0,1.75)),bodies=make(new T.CapsuleGeometry(.19,.38,2,6)),arms=make(new T.CapsuleGeometry(.064,.25,2,5),2),legs=make(new T.CapsuleGeometry(.074,.40,2,5),2),shoes=make(new T.BoxGeometry(.14,.10,.21),2);
 const shirts=[0x344d70,0xad5f54,0xd9b456,0x567e71,0x653f68,0x6a7e8b,0xb4bcbb,0x45505b,0xd47e4b],skins=[0xcb916f,0xa47754,0xe8bb92,0x835b45,0xd2a584],trousers=[0x283446,0x46566a,0x394348,0x726251];
 const place=(mesh:T.InstancedMesh,i:number,pos:T.Vector3,scale:T.Vector3,rotation:T.Euler,color:number)=>{dummy.position.copy(pos);dummy.scale.copy(scale);dummy.rotation.copy(rotation);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(color));};
 for(const [i,p] of people.entries()){
 const s=sizes[0]+r()*sizes[1],yaw=(p.yaw??Math.PI)+(r()-.5)*.25,origin=p.position,shirt=shirts[Math.floor(r()*shirts.length)],skin=skins[Math.floor(r()*skins.length)],pants=trousers[i%trousers.length];
 const loc=(x:number,y:number,z:number)=>origin.clone().add(vec(x*s,y*s,z*s).applyAxisAngle(vec(0,1,0),yaw));const rot=(x=0,z=0)=>new T.Euler(x,yaw,z);
 const headY=p.seated?1.19:1.44,bodyY=p.seated?.84:1.02;
 place(heads,i,loc(0,headY,0),vec(s,s*1.06,s),rot(),skin);
 place(hair,i,loc(0,headY+.045,0),vec(s*1.04,s*.82,s*1.04),rot(),[0x49362b,0x5d4d3b,0x2d3033,0x8f7755][i%4]);
 place(bodies,i,loc(0,bodyY,0),vec(s,s*(p.seated?.86:1),s*.82),rot(),shirt);
 for(let b=0;b<2;b++){const side=b?1:-1,j=i*2+b,raised=!p.seated&&i%13===0;
 place(arms,j,loc(side*.23,raised?1.25:bodyY-.05,raised?.11:0),vec(s,s,s),rot(raised?-.8:p.seated?-.55:0,raised?side*1.75:side*.16),shirt);
 place(legs,j,loc(side*.10,p.seated?.39:.35,p.seated?.18:0),vec(s,p.seated?s*.83:s,s),rot(p.seated?Math.PI/2:0),pants);
 place(shoes,j,loc(side*.10,.065,p.seated?.32:.06),vec(s,s,s),rot(),0x252c35);}
 }
 const meshes=[heads,hair,bodies,arms,legs,shoes];const reveal=(fraction:number)=>{const n=Math.floor(people.length*Math.max(0,Math.min(1,fraction)));for(const m of meshes)m.count=n*m.userData.mult;};
 reveal(0);return {group,owned,reveal};
}
