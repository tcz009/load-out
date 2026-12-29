import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {siteSurface} from '../barrier/working-site-visuals';
import {compactPlantProp} from '../plant/native-plant';
import {nightSky} from '../render/event-scenery';
import {BOWL_SEGMENTS,bowlPoint,buildStadiumBowl} from '../stadium/stadium-bowl';
import {bar,box} from './riverside-art';
import {MatchNight} from './stadium-match-night';
import {BAY,BOARDS,BOWL,PITCH,SEAT,TUNNEL} from './stadium-pyro-plan';
import {buildTunnel} from './stadium-tunnel';
/** The ground itself: the changeover job's own bowl, closed all the way round,
 * with a football pitch in it, a vehicle bay under one corner and a full house.
 * No real club, badge or ground: made-up colours and house adverts only. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI;
export const HOME=0x6b3fd1,AWAY=0xe9edf2,TRIM=0x5fe0c0;
type Fan={x:number;y:number;z:number;yaw:number;row:number};
const WEDGES=14,wedge=(f:Fan)=>Math.min(WEDGES-1,Math.floor((Math.atan2(f.z,f.x)+PI)/(PI*2)*WEDGES)),tier=(f:Fan)=>f.row<8?0:f.row<15?1:2;
function rng(seed:number){let n=seed>>>0;return()=>((n=(n*1664525+1013904223)>>>0)/4294967296);}
const rgb=(hex:number)=>new T.Color(hex);

/** A supporter in forty-odd triangles. `part` says what colour it takes and the
 * shader moves it: in through the gates, up out of the seat, arms in the air. */
function fanShape(arms:boolean){
 const parts:T.BufferGeometry[]=[],put=(g:T.BufferGeometry,part:number,arm=0)=>{const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');const n=q.attributes.position.count;q.setAttribute('part',new T.BufferAttribute(new Float32Array(n).fill(part),1));q.setAttribute('arm',new T.BufferAttribute(new Float32Array(n).fill(arm),1));parts.push(q);};
 put(new T.CylinderGeometry(.13,.17,.62,arms?6:5,1,true).scale(1.18,1,.74).translate(0,1.0,0),0);put(new T.ConeGeometry(.155,.1,arms?6:5,1,true).scale(1.18,1,.74).translate(0,1.36,0),0);
 put(new T.CylinderGeometry(.15,.1,.7,4,1,true).translate(0,.35,0),4);
 put(arms?new T.IcosahedronGeometry(.115,0).scale(1,1.15,1).translate(0,1.52,0):new T.OctahedronGeometry(.13,0).translate(0,1.52,0),1);
 put(new T.ConeGeometry(.128,.13,5,1,true).translate(0,1.6,-.02),2);
 // Arms lie along +y from the shoulder; the shader swings them.
 if(arms)for(const s of [-1,1])put(new T.CylinderGeometry(.035,.05,.56,3,1,true).translate(0,.28,0),3,s);
 const g=mergeGeometries(parts)!;for(const p of parts)p.dispose();return g;
}
export class Crowd{
 readonly group=new T.Group();readonly seats:number;private readonly shared={clock:{value:0},full:{value:0},joy:{value:0},standing:{value:0}};
 /** 0 empty to 1 full house, eased towards; how loud they are; sat or stood. */
 full=0;joy=0;standing=0;
 constructor(fans:readonly Fan[],private readonly still:boolean){
  this.seats=fans.length;const r=rng(1882),shapes=[fanShape(true),fanShape(false)],seat=mergeGeometries([new T.PlaneGeometry(.44,.36).rotateX(-PI/2).translate(0,.42,.02),new T.PlaneGeometry(.44,.42).translate(0,.62,-.2)])!,o=new T.Object3D(),c=new T.Color();
  const cloth=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide}),chair=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
  cloth.onBeforeCompile=s=>{Object.assign(s.uniforms,this.shared);
   s.vertexShader='uniform float clock,full,joy,standing;attribute float part,arm;attribute vec3 skin;attribute vec2 who;\n'+s.vertexShader
    .replace('#include <color_vertex>','#include <color_vertex>\nif(part>.5&&part<1.5)vColor.rgb=skin;else if(part>1.5&&part<2.5)vColor.rgb=mix(vec3(.02,.014,.01),vec3(.2,.1,.04),who.x*who.x);else if(part>3.5)vColor.rgb=vec3(.018,.022,.035);')
    .replace('#include <begin_vertex>',`vec3 transformed=position;
     float here=smoothstep(who.y,who.y+.03,full*1.03),up=smoothstep(who.x*.6,who.x*.6+.4,standing),keen=step(fract(who.x*7.3),.8)*joy;
     if(arm!=0.){float a=mix(.22,2.55+.3*sin(clock*6.+who.x*40.),clamp(keen*1.25-who.x*.25,0.,1.));transformed=vec3(arm*(.19+position.x+sin(a)*position.y),1.27-cos(a)*position.y,position.z+.1*position.y);}
     transformed.y-=(1.-up)*.36*step(.45,transformed.y);transformed.y+=keen*abs(sin(clock*(4.+who.x*2.)+who.x*50.))*.11;transformed*=here;`);};
  const seatTint=[HOME,HOME,0x5a34b8,0x4d2ca3,0xb9bfd0].map(rgb),shirts=[HOME,HOME,0x4a2a96,0x20242e,0x2b3246,0x3c4454,0x1d2b3a,0x6a6f78,0x8c2f3c,0x2f5a4c,0xd9dde2,0x41372f,0x39506b].map(rgb),visitors=[AWAY,AWAY,AWAY,0xaab4c2,0x23303f,0x33363d].map(rgb),skins=[0xd8a27c,0xb97e58,0x8a5a3c,0xe6bb98,0x5f3d29,0xc98f68].map(rgb);
  // A wedge at a time, so whatever is behind the camera costs nothing.
  const wedges=new Map<string,Fan[]>();for(const f of fans){const k=wedge(f)+':'+tier(f);(wedges.get(k)??wedges.set(k,[]).get(k)!).push(f);}
  for(const list of wedges.values()){
   const detail=tier(list[0])<2&&list[Math.floor(list.length/2)].z<0,shape=shapes[detail?0:1],g=new T.BufferGeometry();for(const [k,a] of Object.entries(shape.attributes))g.setAttribute(k,a);
   const people=new T.InstancedMesh(g,cloth,list.length),chairs=new T.InstancedMesh(seat,chair,list.length),skin=new Float32Array(list.length*3),who=new Float32Array(list.length*2);
   list.forEach((f,i)=>{o.position.set(f.x,f.y,f.z);o.rotation.set(0,f.yaw,0);o.scale.setScalar(1);o.updateMatrix();chairs.setMatrixAt(i,o.matrix);chairs.setColorAt(i,seatTint[Math.floor(r()*seatTint.length)]);
    o.rotation.y+=(r()-.5)*.35;o.scale.setScalar(.9+r()*.16);o.updateMatrix();people.setMatrixAt(i,o.matrix);const away=f.x<-27&&f.z<-9&&f.row<15,from=away?visitors:shirts;people.setColorAt(i,c.copy(from[Math.floor(r()*from.length)]).multiplyScalar(.8+r()*.3));skins[Math.floor(r()*skins.length)].toArray(skin,i*3);who.set([r(),r()*.97],i*2);});
   g.setAttribute('skin',new T.InstancedBufferAttribute(skin,3));g.setAttribute('who',new T.InstancedBufferAttribute(who,2));for(const m of [people,chairs]){m.computeBoundingSphere();this.group.add(m);}
  }
 }
 update(dt:number,time:number,want:{full:number;joy:number;standing:number}){
  this.full+=T.MathUtils.clamp(want.full-this.full,-dt,dt*(this.still?9:.15));this.joy=T.MathUtils.lerp(this.joy,want.joy,Math.min(1,dt*2.4));this.standing=T.MathUtils.lerp(this.standing,want.standing,Math.min(1,dt*1.3));
  this.shared.clock.value=this.still?0:time;this.shared.full.value=this.full;this.shared.joy.value=this.joy;this.shared.standing.value=this.standing;
 }
 fill(){this.full=1;}empty(){this.full=0;}
}

/** The shared bowl, its seat boxes swapped for a lighter chair and a person in each. */
function bowl(world:T.Object3D):{fans:Fan[];lamps:T.Vector3[]}{
 const g=new T.Group(),bay:readonly number[]=BAY.segments,gap:readonly number[]=TUNNEL.segments,open=(i:number)=>bay.includes(i)||gap.includes(i);buildStadiumBowl(g,{grounds:false,open,far:()=>true,high:()=>true,wall:i=>!bay.includes(i)});
 const base=g.getObjectByName('individual-seat-bases') as T.InstancedMesh,back=g.getObjectByName('individual-seat-backs') as T.InstancedMesh,fans:Fan[]=[],a=new T.Matrix4(),b=new T.Matrix4(),p=V(),q=V();
 const r=rng(77);for(let k=0;k<base.count;k++){
  base.getMatrixAt(k,a);back.getMatrixAt(k,b);p.setFromMatrixPosition(a);q.setFromMatrixPosition(b);const x=p.x*BOWL,z=p.z*BOWL,y=(p.y-.095)*BOWL,row=y<7.4?Math.round(((p.y-.095)-.32)/.34):15+Math.round(((p.y-.095)-5.8)/.43);
  // One seat is kept free beside the bay, and a few round it have gone for a pie.
  if(Math.abs(x-SEAT.x)<(row===0?.62:row<6?1.5-row*.05:0)+(row&&row<6&&x<SEAT.x?1.1:0)&&z<-32&&row<6||r()<.025)continue;
  // Nor any so close to the tunnel wall that their arms come through it.
  if(z<-32&&row<15&&x>TUNNEL.left-1.3&&x<TUNNEL.right+.6)continue;
  fans.push({x,y,z,yaw:Math.atan2(p.x-q.x,p.z-q.z),row});
 }
 for(const m of [base,back]){m.removeFromParent();m.geometry.dispose();(m.material as T.Material).dispose();m.dispose();}
 const lamp=g.getObjectByName('roof-floodlights') as T.InstancedMesh,halo:number[]=[];(lamp.material as T.MeshStandardMaterial).emissiveIntensity=2.4;for(let k=0;k<lamp.count;k++){lamp.getMatrixAt(k,a);p.setFromMatrixPosition(a);halo.push(p.x,p.y-.1,p.z);}
 // Side walls where the seats stop at the bay, and a ceiling under the upper tier.
 const wall:number[]=[],quad=(...v:T.Vector3[])=>{for(const k of [0,1,2,0,2,3])wall.push(...v[k].toArray());},tri=(...v:T.Vector3[])=>v.forEach(x=>wall.push(...x.toArray()));
 for(const i of [139,25]){const at=(r:number,y:number)=>bowlPoint(i/BOWL_SEGMENTS,r,y);quad(at(25.1,0),at(41.2,0),at(41.2,.5),at(25.1,.5));quad(at(33.95,.5),at(41.2,.5),at(41.2,5.35),at(33.95,5.35));tri(at(25.1,.5),at(33.95,.5),at(33.95,5.35));}
 // The same with a way through it, where the tunnel comes in and goes out.
 const from=-TUNNEL.near/BOWL,to=-TUNNEL.far/BOWL,top=TUNNEL.high/BOWL;for(const i of [2,22]){const at=(r:number,y:number)=>bowlPoint(i/BOWL_SEGMENTS,r,y);quad(at(25.1,0),at(from,0),at(from,.5),at(25.1,.5));quad(at(from,top),at(to,top),at(to,5.35),at(from,5.35));quad(at(to,0),at(41.2,0),at(41.2,5.35),at(to,5.35));tri(at(25.1,.5),at(from,.5),at(from,5.35));}
 for(const i of [139,140,141,142,143,144,145,22,23,24]){const at=(k:number,r:number)=>bowlPoint(k/BOWL_SEGMENTS,r,5.3);quad(at(i,33.95),at(i+1,33.95),at(i+1,41.4),at(i,41.4));}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(wall,3));geo.computeVertexNormals();const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x59646e,roughness:.9,side:T.DoubleSide}));m.receiveShadow=true;g.add(m);
 const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d')!,glow=x.createRadialGradient(32,32,0,32,32,32);glow.addColorStop(0,'rgba(255,255,255,1)');glow.addColorStop(.18,'rgba(235,242,255,.55)');glow.addColorStop(1,'rgba(200,220,255,0)');x.fillStyle=glow;x.fillRect(0,0,64,64);
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(halo,3));const halos=new T.Points(hg,new T.PointsMaterial({map:new T.CanvasTexture(c),size:4.2,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.75,color:0xe6efff}));halos.name='floodlight-halos';g.add(halos);
 g.scale.setScalar(BOWL);world.add(g);return {fans,lamps:Array.from({length:halo.length/3},(_,k)=>V(halo[k*3],halo[k*3+1],halo[k*3+2]).multiplyScalar(BOWL))};
}
function pitch(world:T.Object3D){
 const flat=(list:readonly (readonly [number,number,number,number,number])[],y:number)=>{const p:number[]=[],c:number[]=[],uv:number[]=[],k=new T.Color();for(const [x0,z0,x1,z1,hex] of list){k.setHex(hex);for(const [x,z] of [[x0,z0],[x0,z1],[x1,z1],[x0,z0],[x1,z1],[x1,z0]]){p.push(x,y,z);c.push(k.r,k.g,k.b);uv.push(x/5,z/5);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;};
 const {halfX:X,halfZ:Z}=PITCH,turf=siteSurface('grass'),stone=siteSurface('track'),lay=(g:T.BufferGeometry,map:T.Texture|null,name:string)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({map,vertexColors:true,roughness:.95}));m.name=name;m.receiveShadow=true;world.add(m);};
 // Dark surround right round, concrete in the bay and out of the back of it.
 lay(flat([[-70,-46,70,46,0x5f8a5c]],-.012),turf,'surround');lay(flat([[BAY.left,-54.5,37.5,-31.6,0xb4b8b8]],.004),stone,'bay-floor');lay(flat([[TUNNEL.left-.4,TUNNEL.far,TUNNEL.right,-31.6,0xa4a9aa],[TUNNEL.right,TUNNEL.far,BAY.left,TUNNEL.near,0xa4a9aa]],.004),stone,'tunnel-floor');lay(flat([[-60,-130,110,-54.4,0x4b5158]],-.012),stone,'outside');
 const stripes:[number,number,number,number,number][]=[];const n=18,w=(X+2)*2/n;for(let i=0;i<n;i++)stripes.push([-X-2+i*w,-Z-2,-X-2+(i+1)*w,Z+2,i%2?0x6fae52:0x5c9a45]);lay(flat(stripes,.006),turf,'pitch');
 const W=.06,L:[number,number,number,number,number][]=[],white=0xffffff,line=(x0:number,z0:number,x1:number,z1:number)=>L.push([Math.min(x0,x1)-W,Math.min(z0,z1)-W,Math.max(x0,x1)+W,Math.max(z0,z1)+W,white]);
 line(-X,-Z,X,-Z);line(-X,Z,X,Z);line(-X,-Z,-X,Z);line(X,-Z,X,Z);line(0,-Z,0,Z);L.push([-.16,-.16,.16,.16,white]);
 for(const s of [-1,1]){for(const [d,h] of [[11.5,13.4],[4.2,6.2]]){line(s*X,-h,s*(X-d),-h);line(s*X,h,s*(X-d),h);line(s*(X-d),-h,s*(X-d),h);}L.push([s*(X-7.8)-.14,-.14,s*(X-7.8)+.14,.14,white]);}
 const marks=[flat(L,.014)],ring=(r:number,x:number,from:number,by:number)=>{const g=new T.RingGeometry(r-W,r+W,64,1,from,by).rotateX(-PI/2).translate(x,.014,0).toNonIndexed();g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));marks.push(g);};
 ring(6.4,0,0,PI*2);const arc=Math.acos(3.7/6.4);ring(6.4,X-7.8,PI-arc,arc*2);ring(6.4,-X+7.8,-arc,arc*2);const m=new T.Mesh(mergeGeometries(marks)!,new T.MeshStandardMaterial({color:0xf3f6f0,roughness:.9}));m.name='pitch-lines';m.receiveShadow=true;for(const g of marks)g.dispose();world.add(m);
 // Goals.
 const g=new T.Group(),post=new T.MeshStandardMaterial({color:0xffffff,roughness:.4}),net:number[]=[];for(const s of [-1,1]){const x=s*X,b=s*(X+1.7);for(const z of [-3.1,3.1]){bar(g,post,V(x,0,z),V(x,2.3,z),.06);bar(g,post,V(b,0,z),V(x+s*.7,2.3,z),.025);}bar(g,post,V(x,2.3,-3.1),V(x,2.3,3.1),.06);
  for(let i=0;i<=20;i++){const z=-3.1+i*.31;net.push(x,2.3,z,x+s*.7,2.3,z,x+s*.7,2.3,z,b,0,z);}for(let i=0;i<=7;i++){const u=i/7,nx=x+s*(.7+u),y=2.3*(1-u);net.push(nx,y,-3.1,nx,y,3.1);for(const z of [-3.1,3.1])net.push(x,y,z,nx,y,z);}}
 compactPlantProp(g,true);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});const ng=new T.BufferGeometry();ng.setAttribute('position',new T.Float32BufferAttribute(net,3));g.add(new T.LineSegments(ng,new T.LineBasicMaterial({color:0xdfe6ee,transparent:true,opacity:.4})));world.add(g);
}
/** House adverts round the pitch, one long strip of lights in a single draw. */
function boards(world:T.Object3D){
 const words=['LOAD OUT','JIM’S TEA BAR','COCKNEY ENTERTAINMENT','CLIPS GO ON LAST','FIFTEEN FLAMES'],c=document.createElement('canvas');c.width=2048;c.height=64;const x=c.getContext('2d')!;x.textAlign='center';x.textBaseline='middle';x.font='900 40px system-ui';words.forEach((t,i)=>{const w=2048/words.length;x.fillStyle=['#2a1560','#0e4a44','#141b2c','#5b2b0d','#3b1d86'][i];x.fillRect(i*w,0,w+1,64);x.fillStyle=['#ffffff','#a8ffe6','#ffd269','#ffe3c2','#ffffff'][i];x.fillText(t,(i+.5)*w,34,w-30);});
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4;const faces:T.BufferGeometry[]=[],backs:T.BufferGeometry[]=[];
 const run=(l:number,x:number,z:number,yaw:number)=>{const g=new T.PlaneGeometry(l,.86),uv=g.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,uv.getX(i)*l/30);faces.push(g.translate(0,.47,.05).rotateY(yaw).translate(x,0,z));backs.push(new T.BoxGeometry(l,.92,.08).translate(0,.46,0).rotateY(yaw).translate(x,0,z));};
 run(BOARDS.to-BOARDS.from,(BOARDS.to+BOARDS.from)/2,BOARDS.z,0);run(52,0,31.4,PI);for(const s of [-1,1])run(34,s*45,2,-s*PI/2);
 const face=new T.Mesh(mergeGeometries(faces)!,new T.MeshBasicMaterial({map,color:0xd0d0d0})),back=new T.Mesh(mergeGeometries(backs)!,new T.MeshStandardMaterial({color:0x1b2129,roughness:.7}));back.castShadow=true;for(const g of [...faces,...backs])g.dispose();world.add(back,face);
}
/** Two big screens under the roof. */
class Screens{
 private readonly c=document.createElement('canvas');private readonly map:T.CanvasTexture;private shown='';
 constructor(world:T.Object3D){this.c.width=512;this.c.height=144;this.map=new T.CanvasTexture(this.c);this.map.colorSpace=T.SRGBColorSpace;const m=new T.MeshBasicMaterial({map:this.map}),steel=new T.MeshStandardMaterial({color:0x20262e,roughness:.6}),g=new T.Group();
  for(const s of [-1,1]){const q=new T.Group();box(q,steel,13.6,4.1,.4,0,0,-.24);const f=new T.Mesh(new T.PlaneGeometry(13,3.65),m);q.add(f);q.position.set(0,18.1,s*46.6);if(s>0)q.rotation.y=PI;g.add(q);}world.add(g);this.show('WELCOME','GATES OPEN SOON');}
 show(a:string,b:string){if(this.shown===a+b)return;this.shown=a+b;const x=this.c.getContext('2d')!;x.fillStyle='#120a2c';x.fillRect(0,0,512,144);x.fillStyle='#6b3fd1';x.fillRect(0,0,512,10);x.fillRect(0,134,512,10);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.font='900 58px system-ui';x.fillText(a,256,58,490);x.fillStyle='#5fe0c0';x.font='800 30px system-ui';x.fillText(b,256,110,490);this.map.needsUpdate=true;}
}
export function buildGround(world:T.Scene,still:boolean){
 pitch(world);const {fans,lamps}=bowl(world),crowd=new Crowd(fans,still),night=new MatchNight(lamps);world.add(night.group);world.add(crowd.group);boards(world);const screens=new Screens(world),sky=nightSky(9,170);sky.points.visible=true;world.add(sky.points);
 // Bay fittings: lamps on the ceiling and hazard edges on the walls.
 const g=new T.Group(),lamp=new T.MeshBasicMaterial({color:0xfff0d0}),kerb=new T.MeshStandardMaterial({color:0xe6b93a,roughness:.7});for(const x of [20,25,30])box(g,lamp,2.6,.07,.22,x,6.78,-47).castShadow=false;box(g,kerb,.14,.16,11.4,BAY.left+.1,.08,-38.4);compactPlantProp(g,true);world.add(g);buildTunnel(world);
 return {crowd,screens,sky,night};
}

/** Soft white puffs: an extinguisher's cloud, and the haze the flames leave. */
export class Puffs{
 readonly mesh:T.InstancedMesh;private readonly live:{at:T.Vector3;go:T.Vector3;age:number;life:number;size:number}[]=[];private readonly fade:Float32Array;private next=0;
 constructor(private readonly n=70){
  const geo=new T.PlaneGeometry(1,1);this.fade=new Float32Array(n);geo.setAttribute('fade',new T.InstancedBufferAttribute(this.fade,1).setUsage(T.DynamicDrawUsage));
  this.mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`attribute float fade;varying vec2 p;varying float f;void main(){p=uv*2.-1.;f=fade;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*c;}`,
   fragmentShader:`varying vec2 p;varying float f;void main(){float r=length(p)+.12*sin(atan(p.y,p.x)*5.+f*9.);float a=f*(1.-smoothstep(.15,1.,r));if(a<.004)discard;gl_FragColor=vec4(vec3(.86,.9,.95),a);\n#include <colorspace_fragment>\n}`}),n);
  this.mesh.frustumCulled=false;this.mesh.renderOrder=6;for(let i=0;i<n;i++)this.live.push({at:V(),go:V(),age:9,life:1,size:1});
 }
 puff(at:T.Vector3,go:T.Vector3,size=1,life=1.3){const p=this.live[this.next++%this.n];p.at.copy(at);p.go.copy(go);p.age=0;p.life=life;p.size=size;}
 update(dt:number){const m=new T.Matrix4();let any=false;this.live.forEach((p,i)=>{p.age+=dt;const u=p.age/p.life;this.fade[i]=u<1?.5*Math.min(1,u*9)*(1-u):0;if(u<1){any=true;p.at.addScaledVector(p.go,dt);p.go.multiplyScalar(1-Math.min(.9,dt*2.2));}m.makeScale(p.size*(.3+u),p.size,1).setPosition(p.at);this.mesh.setMatrixAt(i,m);});this.mesh.visible=any;this.mesh.instanceMatrix.needsUpdate=true;this.mesh.geometry.attributes.fade.needsUpdate=true;}
}
