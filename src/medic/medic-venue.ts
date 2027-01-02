import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {addBox} from '../forklift/forklift-rigs';
import {dressSurface} from '../barrier/working-site-visuals';
import {raverCrowd} from '../render/raver-crowd';
import {woodland} from '../render/event-scenery';
import {loadPlantArt} from '../plant/native-plant';
import {weldStatic} from '../render/scene-performance';
import {Stock,canvasTexture} from '../changeover/changeover-venue';
import {blueprintKitAsset} from '../truss/kit-bench';
import {MEDICAL_MODEL_URLS} from '../festival/medical-kit';
import {showBeamMaterial} from '../render/show-presentation';
import {BOARDS,BOTTLE,SEAT,SITE,STAGE,TABLE,TENT,TOWER,TREE,hash} from './medic-plan';
import {bottleOnTable} from './medic-sim';
/** In front of the stage: approved kit for everything that was ever delivered, and grass, a tree and a rug. */
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),band=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const URLS={truss:kit('box-3'),wash:kit('light-moving-wash'),barrier:kit('mojo-front-barrier'),line:band('festival-line-array'),sub:band('festival-subwoofer'),van:band('festival-burger-van'),bar:band('festival-bar-marquee'),tent:MEDICAL_MODEL_URLS['medical-tent']} as const;
export type MedicArtId=keyof typeof URLS;export type MedicArt=Record<MedicArtId,T.Group>;
export async function loadMedicArt():Promise<MedicArt>{const ids=Object.keys(URLS) as MedicArtId[],list=await Promise.all(ids.map(id=>loadPlantArt(URLS[id])));
 // Some of this kit was saved with a picture map on one part and not on the next of the same paint. Nothing reads it there, and parts only join up when they match.
 for(const g of list)g.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const m=o.material as T.MeshStandardMaterial;if(![m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap,m.emissiveMap].some(Boolean))for(const k of ['uv','uv1','tangent'])o.geometry.deleteAttribute(k);if(!m.vertexColors)o.geometry.deleteAttribute('color');});
 return Object.fromEntries(ids.map((id,i)=>[id,list[i]])) as MedicArt;}
const BEAMS=[0xff4fa0,0xffb347,0x4fc3ff,0x9a6bff];
const DAY={sky:new T.Color(0x4d9be0),low:new T.Color(0xd6ebf7)},EVE={sky:new T.Color(0x35406f),low:new T.Color(0xf2a06b)};
export class MedicVenue{
 readonly root=new T.Group();private sky:T.Mesh;private lamps=new T.MeshBasicMaterial({color:0xffe9b8,toneMapped:false});private screen:T.MeshBasicMaterial;private textures:T.Texture[]=[];private owned:{dispose():void}[]=[];private stock:Stock<MedicArtId>;private sun=new T.DirectionalLight(0xfff1d8,2.6);private hemi=new T.HemisphereLight(0xe8f1ff,0x5f6b45,2);private was=-1;private beams:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]=[];
 constructor(private scene:T.Scene,art:MedicArt){
  const stock=this.stock=new Stock(art),still=new T.Group(),put=(...a:Parameters<Stock<MedicArtId>['put']>)=>{const g=stock.put(...a);still.add(g);return g;},box=(s:[number,number,number],p:[number,number,number],c:string,o={})=>addBox(still,s,p,c,o);
  scene.add(this.root,this.sun,this.sun.target,this.hemi);scene.fog=new T.Fog(DAY.low.getHex(),45,120);this.sun.position.set(-9,13,-8);this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:50});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const dome=new T.SphereGeometry(95,24,12);dome.setAttribute('color',new T.BufferAttribute(new Float32Array(dome.attributes.position.count*3),3));this.sky=new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.sky.renderOrder=-5;this.root.add(this.sky);
  const ground=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0xffffff}));ground.rotation.x=-Math.PI/2;ground.position.z=-8;ground.receiveShadow=true;dressSurface(ground,'grass',30,30);this.root.add(ground);
  // ---- the stage: deck, goalpost of truss, hung speakers, screen
  const w=STAGE.x1-STAGE.x0,cz=(STAGE.z0+STAGE.z1)/2;box([w,.16,STAGE.z1-STAGE.z0],[0,STAGE.h-.08,cz],'#2a2d33',{rough:.9});box([w,STAGE.h-.16,.06],[0,(STAGE.h-.16)/2,STAGE.z0+.05],'#15181d',{rough:1});box([w,.05,.05],[0,STAGE.h-.02,STAGE.z0-.01],'#e9edf1');
  for(const z of [STAGE.z0+.5,STAGE.z1-.5]){for(let i=0;i<5;i++)put('truss',-6+i*3,7,z);for(const x of [-7,7])for(let k=0;k<2;k++){const g=put('truss',x,0,z);g.rotation.z=Math.PI/2;g.position.y=STAGE.h+1.4+k*2.9;}}
  for(let i=0;i<8;i++){const g=put('wash',-5.6+i*1.6,6.96,STAGE.z0+.5);g.rotation.x=Math.PI;g.position.y=7;g.scale.setScalar(1.3);}
  for(const s of [-1,1]){for(let i=0;i<7;i++){const g=put('line',s*8.6,6.8-i*.47-i*i*.012,STAGE.z0-.4+i*i*.022,Math.PI);g.rotation.x=-i*.055;g.scale.x=1.1;}box([.12,8,.12],[s*8.6,4,STAGE.z0+.3],'#9aa4ad',{metal:.7,rough:.4});for(let i=0;i<4;i++)put('sub',s*(7.7+(i%2)*1.28),(i>>1)*.82,STAGE.z0-.7,Math.PI);}
  const show=canvasTexture(1024,512,c=>{const g=c.createLinearGradient(0,0,1024,512);g.addColorStop(0,'#3a1d78');g.addColorStop(.5,'#e2467f');g.addColorStop(1,'#ffb347');c.fillStyle=g;c.fillRect(0,0,1024,512);c.globalAlpha=.35;c.fillStyle='#fff3c9';for(let i=0;i<18;i++){const a=i/18*Math.PI*2;c.beginPath();c.moveTo(512,300);c.lineTo(512+Math.cos(a)*900,300+Math.sin(a)*900);c.lineTo(512+Math.cos(a+.16)*900,300+Math.sin(a+.16)*900);c.fill();}c.globalAlpha=1;c.fillStyle='#ffe38a';c.beginPath();c.arc(512,300,120,0,7);c.fill();});this.textures.push(show);
  this.screen=new T.MeshBasicMaterial({map:show,toneMapped:false,color:0xb0b0b0});const led=new T.Mesh(new T.PlaneGeometry(10.5,4.4),this.screen);led.position.set(0,STAGE.h+2.9,STAGE.z1-.9);led.rotation.y=Math.PI;this.root.add(led);box([11,4.8,.1],[0,STAGE.h+2.9,STAGE.z1-.8],'#101216');
  box([1.9,.95,.7],[0,STAGE.h+.475,STAGE.z0+2.45],'#1b1d24',{rough:.6});box([1.5,.06,.5],[0,STAGE.h+.98,STAGE.z0+2.45],'#3b3f49',{metal:.4,rough:.5});
  const bulbs=new T.InstancedMesh(new T.CircleGeometry(.12,14),this.lamps,8),m=new T.Matrix4(),q=new T.Quaternion().setFromEuler(new T.Euler(2.2,0,0));for(let i=0;i<8;i++){m.compose(V(-5.6+i*1.6,6.5,STAGE.z0+.42),q,V(1,1,1));bulbs.setMatrixAt(i,m);}this.root.add(bulbs);
  // The stage lights, once it is getting dark: eight beams fanning out over the crowd.
  const soft=canvasTexture(64,256,c=>{const d=c.createImageData(64,256);for(let y=0;y<256;y++)for(let x=0;x<64;x++){const v=y/255,w=.1+.8*v,u=Math.abs(x-31.5)/31.5/w,n=(y*64+x)*4;d.data[n]=d.data[n+1]=d.data[n+2]=255;d.data[n+3]=255*Math.max(0,1-u*u)**2*(1-v)**1.1;}c.putImageData(d,0,0);});this.textures.push(soft);const shape=new T.PlaneGeometry(2.1,13).translate(0,-6.5,0);for(let i=0;i<8;i++){const b=new T.Mesh(shape,showBeamMaterial(soft,BEAMS[i%4]));b.position.set(-5.6+i*1.6,6.45,STAGE.z0+.3);b.visible=false;b.renderOrder=3;this.beams.push(b);this.root.add(b);}
  // ---- the front: one run of barrier, and the crowd the other side of the rope
  for(let i=0;i<22;i++)put('barrier',-12.65+i*1.15,0,.36,0);
  const post=(x:number,z:number)=>box([.06,1.1,.06],[x,.55,z],'#d8dde2',{metal:.5,rough:.5}),rope=(x0:number,z0:number,x1:number,z1:number)=>{for(const y of [.6,1.05]){const l=Math.hypot(x1-x0,z1-z0),r=box([.025,.025,l],[(x0+x1)/2,y,(z0+z1)/2],'#ffce49');r.rotation.y=Math.atan2(x1-x0,z1-z0);}};
  for(const x of [SITE.x0-.1,SITE.x1+.1]){for(let i=0;i<=9;i++)post(x,SITE.z0+i*2.2);rope(x,SITE.z0,x,-.1);}for(let i=0;i<12;i++)post(SITE.x0+i*2.05,SITE.z0-.1);rope(SITE.x0,SITE.z0-.1,SITE.x1,SITE.z0-.1);
  const people=[];for(let i=0;i<84;i++){const z=-1-(i%12)*1.15-hash(i)*.5;people.push({position:V(9.5+Math.floor(i/12)*1.05+hash(i+40)*.5,0,z),seated:false,yaw:-.25+(hash(i+5)-.5)*.4});}const more=raverCrowd(people,2611);more.reveal(1);this.owned.push(...more.owned);this.root.add(more.group);
  // ---- delay tower
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const)box([.1,5.2,.1],[TOWER.x+x*(TOWER.hx-.1),2.6,TOWER.z+z*(TOWER.hz-.1)],'#aab2ba',{metal:.7,rough:.4});for(const y of [1.2,2.6,4,5.2])for(const s of [-1,1]){box([TOWER.hx*2-.1,.06,.06],[TOWER.x,y,TOWER.z+s*(TOWER.hz-.1)],'#aab2ba',{metal:.7,rough:.4});box([.06,.06,TOWER.hz*2-.1],[TOWER.x+s*(TOWER.hx-.1),y,TOWER.z],'#aab2ba',{metal:.7,rough:.4});}box([TOWER.hx*2-.1,1.1,.04],[TOWER.x,.6,TOWER.z-TOWER.hz+.05],'#1d2027');for(let i=0;i<3;i++)put('line',TOWER.x,4.6-i*.47,TOWER.z-.55,Math.PI);
  // ---- first aid, food and drink at the back
  put('tent',TENT.x,0,TENT.z);put('van',-18.5,0,-13,Math.PI/2);put('bar',-19,0,-3.5,Math.PI/2);
  const sign=(text:string,sub:string,back:string)=>{const t=canvasTexture(512,300,c=>{c.fillStyle=back;c.fillRect(0,0,512,300);c.fillStyle='#fff';c.textAlign='center';c.font='800 96px system-ui';c.fillText(text,256,140);c.font='600 44px system-ui';c.fillText(sub,256,224);});this.textures.push(t);return new T.MeshStandardMaterial({map:t,roughness:.8});};
  const board=(mat:T.Material,x:number,z:number,yaw:number)=>{const g=new T.Mesh(new T.PlaneGeometry(.95,.56),mat);g.position.set(x,1.5,z);g.rotation.y=yaw;this.root.add(g);const b=box([1,.61,.03],[x-Math.sin(yaw)*.02,1.5,z-Math.cos(yaw)*.02],'#f2f4f6');b.rotation.y=yaw;for(const s of [-1,1])box([.04,1.25,.04],[x+Math.cos(yaw)*s*.44-Math.sin(yaw)*.04,.625,z-Math.sin(yaw)*s*.44-Math.cos(yaw)*.04],'#8a939b');};
  const at=(i:number):[number,number,number]=>[BOARDS[i].x,BOARDS[i].z,BOARDS[i].yaw];board(sign('SHADE','sit down, cool down','#2c7f63'),...at(0));board(sign('WATER','help yourself','#2a6fd0'),...at(1));
  // ---- the quiet spot
  const check=canvasTexture(256,256,c=>{c.fillStyle='#f4ead6';c.fillRect(0,0,256,256);c.fillStyle='#d8574a99';for(let i=0;i<4;i++){c.fillRect(i*64,0,32,256);c.fillRect(0,i*64,256,32);}});check.wrapS=check.wrapT=T.RepeatWrapping;check.repeat.set(3,3);this.textures.push(check);
  const r=SEAT.rug,rug=new T.Mesh(new T.BoxGeometry(r.hx*2,.018,r.hz*2),new T.MeshStandardMaterial({map:check,roughness:1}));rug.position.set(r.x,.009,r.z);rug.receiveShadow=true;this.root.add(rug);
  const bark=new T.MeshStandardMaterial({color:0x6a5238,roughness:1}),leaf=new T.MeshStandardMaterial({color:0xffffff,roughness:1}),trunk=new T.Mesh(new T.CylinderGeometry(.19,.33,3.4,12),bark);trunk.position.set(TREE.x,1.7,TREE.z);trunk.castShadow=true;this.root.add(trunk);
  const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),leaf,15),c=new T.Color();for(let i=0;i<15;i++){const a=i*2.4,far=i?.7+hash(i)*1.35:0,size=1.15+hash(i+8)*.55;m.compose(V(TREE.x+Math.cos(a)*far,3.9+hash(i+3)*1.7,TREE.z+Math.sin(a)*far),new T.Quaternion().setFromEuler(new T.Euler(a,i,0)),V(size,size*.82,size));leaves.setMatrixAt(i,m);leaves.setColorAt(i,c.set([0x4f7a3c,0x5e8c46,0x426b36,0x6f9a4e][i%4]));}leaves.castShadow=leaves.receiveShadow=true;this.root.add(leaves);
  // ---- the water table
  box([TABLE.hx*2,.04,TABLE.hz*2],[TABLE.x,TABLE.h-.02,TABLE.z],'#f1f3f5',{rough:.6});for(const a of [-1,1])for(const b of [-1,1])box([.04,TABLE.h-.04,.04],[TABLE.x+a*(TABLE.hx-.05),(TABLE.h-.04)/2,TABLE.z+b*(TABLE.hz-.06)],'#8a939b',{metal:.6,rough:.4});
  const t=bottleOnTable(),glass=new T.InstancedMesh(new T.CylinderGeometry(BOTTLE.r,BOTTLE.r,BOTTLE.h*.84,14),new T.MeshStandardMaterial({color:0x9ed8f5,roughness:.15,transparent:true,opacity:.8}),22),caps=new T.InstancedMesh(new T.CylinderGeometry(.017,.017,BOTTLE.h*.16,10),new T.MeshStandardMaterial({color:0x2a6fd0}),22);let n=0;
  for(let k=0;k<12;k++)for(let j=0;j<3&&n<22;j++){const x=t.x-j*.13,z=t.z+(k-6)*.125;if(j===0&&Math.abs(z-t.z)<.2||Math.abs(z-TABLE.z)>TABLE.hz-.08)continue;m.makeTranslation(x,TABLE.h+BOTTLE.h*.42,z);glass.setMatrixAt(n,m);m.makeTranslation(x,TABLE.h+BOTTLE.h*.92,z);caps.setMatrixAt(n++,m);}glass.count=caps.count=n;this.root.add(glass,caps);
  const wood=woodland(62,62,91);wood.group.position.z=-8;this.root.add(wood.group);this.owned.push(...wood.owned as {dispose():void}[]);
  this.root.add(still);weldStatic([still],this.root);this.light(0);
 }
 /** The beams swing slowly from side to side; held still when less movement is asked for. */
 show(time:number,still:boolean){if(this.was<.05)return;const t=still?0:time;this.beams.forEach((b,i)=>{const s=(i-3.5)/3.5;b.rotation.set(i%2?.35:.22,0,(i%2?Math.PI-s*.75:s*.5)+.16*Math.sin(t*.55+i*1.3),'XYZ');b.material.opacity=.8*this.was;});}
 /** 0 afternoon, 1 night. */
 light(k:number){if(Math.abs(k-this.was)<.01)return;this.was=k;const top=DAY.sky.clone().lerp(EVE.sky,k),low=DAY.low.clone().lerp(EVE.low,k),c=new T.Color(),p=this.sky.geometry.attributes.position,a=this.sky.geometry.attributes.color as T.BufferAttribute;for(let i=0;i<p.count;i++){c.copy(low).lerp(top,Math.max(0,Math.min(1,p.getY(i)/50))**.6);a.setXYZ(i,c.r,c.g,c.b);}a.needsUpdate=true;(this.scene.fog as T.Fog).color.copy(low);this.scene.background=low;this.screen.color.setScalar(.7+.35*k);for(const b of this.beams)b.visible=k>.05;this.sun.intensity=2.6-1.2*k;this.sun.color.set(k>.5?0xffb684:0xfff1d8);this.hemi.intensity=2-.5*k;}
 dispose(){this.scene.fog=null;this.scene.background=null;for(const o of this.owned)o.dispose?.();this.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});this.stock.dispose();for(const t of this.textures)t.dispose();this.sun.shadow.dispose();this.root.removeFromParent();}
}
