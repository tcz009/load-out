import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';

export const FESTIVAL_GUESTS = 180;
const hash = (n:number) => {const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
const ease = (x:number) => {x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
/** Original visual-only guest positions; the physical gameplay drawing is unchanged. */
export function guestPosition(i:number,showTime:number,reduced=false) {
 const col=i%15,row=Math.floor(i/15),x=-8.85+col*1.26+(hash(i+2)-.5)*.30,z=-10.8+row*1.30+(hash(i+7)-.5)*.33;
 const elapsed=showTime-i*.085,open=elapsed>0;
 // East gate to a central lane, then spread into the individual standing rows.
 const t=reduced?1:ease(elapsed/4.4),u=ease(t/.38),v=ease((t-.38)/.62);
 const gateZ=-.79+(i%3-1)*.52;
 const px=T.MathUtils.lerp(T.MathUtils.lerp(12.35,8.85,u),x,v);
 const pz=T.MathUtils.lerp(T.MathUtils.lerp(gateZ,z,u),z,v);
 const facing=t<.99?Math.atan2(x-px,z-pz):Math.PI;
 return {visible:open,x:px,z:pz,y:reduced?0: .035*Math.abs(Math.sin(showTime*4+i*.86)),yaw:facing+(reduced?0:.10*Math.sin(showTime*2+i)),walking:t<.99,t};
}
export const CROWD_CLEAR_SECS=13;
export const SWEEP_SECS=9;
export function departingGuest(i:number,admissionTime:number,elapsed:number,reduced=false) {
 const start=guestPosition(i,admissionTime,reduced),col=i%15,row=Math.floor(i/15);
 // The fictional exit is a visual route inside the closed drawing; no real-world crowd calculation.
 const delay=(14-col)*.34+Math.abs(row-8)*.29+(i%3)*.19;
 const f=ease((elapsed-delay)/4.6),gateZ=-.79+(i%3-1)*.45;
 const x=T.MathUtils.lerp(start.x,12.35,f),z=T.MathUtils.lerp(start.z,gateZ,f);
 return {...start,visible:start.visible&&f<1,x,z,y:reduced?0:.035*Math.abs(Math.sin(elapsed*5+i)),yaw:Math.atan2(12.35-start.x,gateZ-start.z),walking:f>0&&f<1,t:f};
}
/** Cheap phase-count query for intermediate simulation steps; only the final
 * render step needs to rebuild the actual instanced guest matrices. */
export function visibleFestivalGuestCount(open:boolean,time:number,egress?:{start:number;elapsed:number}):number{
 if(!open)return 0;let count=0;
 for(let i=0;i<FESTIVAL_GUESTS;i++){
  if(egress ? departingGuest(i,egress.start,egress.elapsed,true).visible : time-i*.085>0)count++;
 }
 return count;
}
/** A line of ten actual articulated workers, broom heads move through virtual litter. */
export function makeSweepLine(scene:T.Scene){
 const crews=Array.from({length:5},()=>makeMojoCrew('steward')),actors=crews.flatMap(c=>c.actors),root=new T.Group();root.name='working-site-cleaners';scene.add(root);
 const wood=new T.MeshStandardMaterial({color:'#b28c59',roughness:.81}),brush=new T.MeshStandardMaterial({color:'#b9a25e',roughness:1}),base=new T.MeshStandardMaterial({color:'#3a4344',roughness:.9});
 const shaftGeo=new T.CylinderGeometry(.026,.026,1,7),headGeo=new T.BoxGeometry(.43,.08,.12),bristleGeo=new T.BoxGeometry(.41,.085,.14),up=new T.Vector3(0,1,0),delta=new T.Vector3();
 const brooms=actors.map((actor,i)=>{root.add(actor.root);actor.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});const broom=new T.Group(),shaft=new T.Mesh(shaftGeo,wood),head=new T.Mesh(headGeo,base),bristles=new T.Mesh(bristleGeo,brush);broom.add(shaft,head,bristles);actor.root.add(broom);return {shaft,head,bristles};});
 const litterGeo=new T.BoxGeometry(.11,.021,.075),litterMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.89});
 const rubbish=new T.InstancedMesh(litterGeo,litterMat,100),dummy=new T.Object3D(),color=new T.Color();rubbish.frustumCulled=false;root.add(rubbish);
 for(let i=0;i<100;i++)rubbish.setColorAt(i,color.set(i%3===0?'#ac4d5e':i%3===1?'#e4dbb8':'#3b799a'));
 root.visible=false;
 return {update(elapsed:number,reduced:boolean){root.visible=elapsed>=0&&elapsed<SWEEP_SECS;if(!root.visible)return 0;const f=ease(elapsed/SWEEP_SECS),z=-11+f*17;for(let i=0;i<actors.length;i++){const actor=actors[i],b=brooms[i],phase=elapsed*6+i*.45,sweep=reduced?0:Math.sin(phase)*.13;actor.root.position.set(-8.7+1.92*i,0,z);actor.root.rotation.y=0;actor.pose(phase,!reduced,.25,1,.83);const head=new T.Vector3(sweep,.10,.86),grip=new T.Vector3(0,.83,.40),top=grip.clone().add(new T.Vector3(-sweep*.26,.38,-.22));delta.subVectors(top,head);b.shaft.position.copy(head).addScaledVector(delta,.5);b.shaft.scale.y=delta.length();b.shaft.quaternion.setFromUnitVectors(up,delta.normalize());b.head.position.copy(head);b.head.rotation.y=sweep*1.1;b.bristles.position.copy(head).add(new T.Vector3(0,-.065,0));b.bristles.rotation.y=b.head.rotation.y;}
  let n=0;for(let i=0;i<100;i++){const orig=-10.4+hash(i+41)*16,px=-9+hash(i+3)*18;if(orig<z-.1){if(z>5.5)continue;dummy.position.set(px,.035,z+.4+hash(i+2)*.28);}else dummy.position.set(px,.035,orig);dummy.rotation.set(0,hash(i+1)*7,0);dummy.updateMatrix();rubbish.setMatrixAt(n++,dummy.matrix);}rubbish.count=n;rubbish.instanceMatrix.needsUpdate=true;return actors.length;},
 dispose(){root.removeFromParent();for(const c of crews)c.dispose();for(const g of [shaftGeo,headGeo,bristleGeo,litterGeo])g.dispose();for(const m of [wood,brush,base,litterMat])m.dispose();rubbish.dispose();}
 };
}
/** A complete animated audience built in six instanced draw calls, not hundreds of separate meshes. */
export function makeFestivalCrowd(scene:T.Scene) {
 const root=new T.Group();root.name='working-site-animated-audience';scene.add(root);
 const geo=[new T.CapsuleGeometry(.133,.39,3,7),new T.SphereGeometry(.128,10,7),new T.SphereGeometry(.135,9,6),new T.CapsuleGeometry(.061,.38,2,6),new T.CapsuleGeometry(.064,.42,2,6),new T.BoxGeometry(.13,.10,.24)];
 const materials=geo.map(()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.86}));
 const parts=geo.map((g,j)=>{const m=new T.InstancedMesh(g,materials[j],FESTIVAL_GUESTS*(j>=3?2:1));m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;root.add(m);return m;});
 const shirts=['#403b50','#ba425e','#d7bd73','#247f9c','#688558','#e4d5c1','#242d36','#874a9c','#df8756','#3b577a'];
 const skins=['#543628','#9c654b','#d39a72','#e5b08d','#f0c6a6','#ad765d'];
 const hair=['#1e1b1a','#4b3224','#a87545','#151821','#c5a36e','#6a4336'];
 const color=new T.Color(), dummy=new T.Object3D(), base=new T.Matrix4(), rot=new T.Matrix4(), trans=new T.Matrix4(), local=new T.Matrix4(),scale=new T.Matrix4();
 for(let i=0;i<FESTIVAL_GUESTS;i++){parts[0].setColorAt(i,color.set(shirts[Math.floor(hash(i+17)*shirts.length)]));parts[1].setColorAt(i,color.set(skins[Math.floor(hash(i+36)*skins.length)]));parts[2].setColorAt(i,color.set(hair[Math.floor(hash(i+92)*hair.length)]));for(let s=0;s<2;s++){parts[3].setColorAt(i*2+s,color.set(skins[Math.floor(hash(i+36)*skins.length)]));parts[4].setColorAt(i*2+s,color.set(i%4===0?'#87735a':i%3===0?'#323f56':'#262e37'));parts[5].setColorAt(i*2+s,color.set(i%5===0?'#d0c9b6':'#20242b'));}}
 for(const m of parts)if(m.instanceColor)m.instanceColor.needsUpdate=true;
 const place=(mesh:number,index:number,x:number,y:number,z:number,rx=0,rz=0,sx=1,sy=1,sz=1)=>{local.makeTranslation(x,y,z);rot.makeRotationFromEuler(new T.Euler(rx,0,rz));local.multiply(rot);local.multiply(scale.makeScale(sx,sy,sz));parts[mesh].setMatrixAt(index,trans.multiplyMatrices(base,local));};
 return {
  update(open:boolean,time:number,reduced:boolean,egress?:{start:number;elapsed:number}) {
   root.visible=open;let n=0;if(!open){for(const m of parts)m.count=0;return 0;}
   for(let i=0;i<FESTIVAL_GUESTS;i++){const p=egress?departingGuest(i,egress.start,egress.elapsed,reduced):guestPosition(i,time,reduced);if(!p.visible){if(!egress)break;dummy.position.set(0,-10,0);dummy.scale.setScalar(0);dummy.updateMatrix();for(let j=0;j<parts.length;j++){parts[j].setMatrixAt(j>=3?i*2:i,dummy.matrix);if(j>=3)parts[j].setMatrixAt(i*2+1,dummy.matrix);}continue;}n++;const h=.88+hash(i+50)*.19,beat=time*(p.walking?6.5:3.6)+i*.86;dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(h,h,h);dummy.updateMatrix();base.copy(dummy.matrix);
    place(0,i,0,1.05,0,0,0,1.12,1,.82);place(1,i,0,1.52,0);place(2,i,0,1.59,-.027,0,0,1,.66,1.02);
    for(let j=0;j<2;j++){const side=j?1:-1,k=i*2+j,walk=reduced?0:Math.sin(beat+j*Math.PI)*(p.walking?.48:.09),wave=!p.walking&&i%5===0&&!reduced;place(3,k,side*.20,wave?1.48:1.04,wave?.11:.03,-walk,wave?side*2.35:side*.23);place(4,k,side*.075,.40,0,walk);place(5,k,side*.075,.075,Math.sin(walk)*.14+.045);}
   }
   for(const [j,m] of parts.entries()){m.count=(egress?FESTIVAL_GUESTS:n)*(j>=3?2:1);m.instanceMatrix.needsUpdate=true;}return n;
  },
  dispose(){root.removeFromParent();for(const m of parts)m.dispose();for(const g of geo)g.dispose();for(const m of materials)m.dispose();}
 };
}

export function siteSurface(kind:'grass'|'track'|'deck') {
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!;
 ctx.fillStyle=kind==='grass'?'#6b8250':kind==='track'?'#a1a6a2':'#747e82';ctx.fillRect(0,0,512,512);
 for(let i=0;i<11000;i++){const x=hash(i+11)*512,y=hash(i+9834)*512,shade=hash(i+54);ctx.fillStyle=shade<.5?'rgba(20,30,18,.11)':'rgba(255,250,218,.085)';ctx.fillRect(x,y,1+hash(i+5)*4,kind==='grass'?2+hash(i+6)*6:1+hash(i+6)*2);}
 if(kind==='track'){ctx.strokeStyle='#6d777788';ctx.lineWidth=2;for(let i=0;i<512;i+=128){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke();}for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){ctx.fillStyle='#c3cbc57a';ctx.fillRect(x+4+(y%256),y+5,3,3);}}
 if(kind==='deck'){ctx.strokeStyle='#444f54a0';ctx.lineWidth=4;ctx.strokeRect(2,2,508,508);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
export function dressSurface(mesh:T.Mesh,kind:'grass'|'track'|'deck',repeatX:number,repeatY:number){
 const t=siteSurface(kind);t.repeat.set(repeatX,repeatY);const mat=(mesh.material as T.MeshStandardMaterial).clone();mesh.material=mat;
 mat.color.set(0xffffff);mat.map=t;mat.roughness=kind==='deck'?.83:.98;mat.needsUpdate=true;
}
/** Broadleaf trees along the outer perimeter, with layered foliage and actual trunks. */
export function addFestivalTreeline(scene:T.Scene) {
 const trees:Array<[number,number,number]>=[];for(let i=0;i<20;i++){const x=-44+(i%10)*8.9,z=i<10?-37:37;trees.push([x,z,i]);}
 const trunk=new T.InstancedMesh(new T.CylinderGeometry(.13,.25,1,7),new T.MeshStandardMaterial({color:'#685b45',roughness:1}),trees.length);
 const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),trees.length*7);
 const m=new T.Object3D(),color=new T.Color();
 for(const [x,z,i] of trees){const height=2.5+hash(i+12)*1.4;m.position.set(x,height/2,z);m.rotation.set(0,0,0);m.scale.set(1,height,1);m.updateMatrix();trunk.setMatrixAt(i,m.matrix);
 for(let k=0;k<7;k++){const a=k*Math.PI*2/6,r=k===6?0:.92+hash(i*7+k)*.45;m.position.set(x+Math.cos(a)*r,height+1.25+(k===6?1.4:hash(i+k)*.58),z+Math.sin(a)*r);m.scale.set(1.45+hash(i+k)*.65,1.25+hash(i*2+k)*.55,1.45+hash(i*4+k)*.60);m.rotation.set(.15*k,k*.65,.06*k);m.updateMatrix();leaves.setMatrixAt(i*7+k,m.matrix);leaves.setColorAt(i*7+k,color.set(k%3===0?'#354d37':k%3===1?'#4c6942':'#5c7748'));}}
 trunk.castShadow=true;leaves.castShadow=true;trunk.receiveShadow=true;leaves.receiveShadow=true;scene.add(trunk,leaves);return [trunk,leaves];
}
