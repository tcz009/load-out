import { EXPO_ART_IDS } from '../truss/exhibition-kit';
import { buildExhibitionArt } from '../truss/exhibition-art';
import { SITE_ART_IDS } from '../truss/site-access-kit';
import { buildSiteArt } from '../truss/site-access-art';
/** Original LOAD OUT game art. No engineering dimensions or loading claims. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries,mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIFTING_ART_IDS } from '../truss/lifting-kit';
import { buildLiftingArt } from '../truss/lifting-art';
import { SIGNAL_ART_IDS } from '../truss/signal-cable-kit';
import { buildSignalArt } from '../truss/signal-cable-art';
import { WIRELESS_ART_IDS } from '../truss/wireless-comms-kit';
import { buildWirelessArt } from '../truss/wireless-comms-art';
import { CONTROL_ART_IDS } from '../truss/show-control-kit';
import { buildControlArt } from '../truss/show-control-art';
import { MIC_ART_IDS } from '../truss/microphone-kit';
import { TRUSS_TOOL_ART_IDS } from '../truss/rigging-hand-tools';
import { LED_RIG_PARTS,LED_RIG_CARGO } from './led-rigging-kit';

type P=[number,number,number];
const steel=new T.MeshStandardMaterial({color:0x313a42,metalness:.7,roughness:.42});
const black=new T.MeshStandardMaterial({color:0x161c21,roughness:.73,metalness:.2});
const alu=new T.MeshStandardMaterial({color:0x9cabb3,metalness:.75,roughness:.34});
const gold=new T.MeshStandardMaterial({color:0xd5a741,roughness:.43,metalness:.55});
const blue=new T.MeshStandardMaterial({color:0x22476d,roughness:.62,metalness:.2});
const rubber=new T.MeshStandardMaterial({color:0x20242b,roughness:.88});
const red=new T.MeshStandardMaterial({color:0xa83c31,roughness:.48,metalness:.4});
const v=(p:P)=>new T.Vector3(...p);
function mesh(g:T.Group,geo:T.BufferGeometry,mat:T.Material,p:P){const m=new T.Mesh(geo,mat);m.position.set(...p);g.add(m);return m;}
function box(g:T.Group,s:P,p:P,mat:T.Material=steel){const r=Math.min(...s)*.13;return mesh(g,new RoundedBoxGeometry(...s,2,r),mat,p);}
function tube(g:T.Group,a:P,b:P,r:number,mat=alu){const av=v(a),bv=v(b),d=bv.clone().sub(av),m=mesh(g,new T.CylinderGeometry(r,r,d.length(),14),mat,av.clone().add(bv).multiplyScalar(.5).toArray() as P);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;}
function eye(g:T.Group,p:P,r=.035,t=.008,mat=alu){return mesh(g,new T.TorusGeometry(r,t,8,24),mat,p);}
function pin(g:T.Group,p:P,axis:'x'|'z'='z'){const [x,y,z]=p;return axis==='z'?tube(g,[x,y,z-.018],[x,y,z+.018],.009,gold):tube(g,[x-.018,y,z],[x+.018,y,z],.009,gold);}
function foot(g:T.Group,x:number,z:number){box(g,[.16,.018,.16],[x,.009,z],rubber);tube(g,[x,.018,z],[x,.095,z],.019,alu);turret(g,[x,.087,z]);}
function turret(g:T.Group,p:P){tube(g,[p[0]-.045,p[1],p[2]],[p[0]+.045,p[1],p[2]],.009,gold);}
function bar(g:T.Group,w:number,fly=false){box(g,[w,.065,.095],[0,.046,0],black);box(g,[w-.014,.015,.11],[0,.088,0],alu);
 for(const x of [-w/2+.075,w/2-.075]){box(g,[.095,.035,.11],[x,.093,0],steel);tube(g,[x,.105,0],[x,.137,0],.015,gold);pin(g,[x,.046,.047]);}
 if(w>.7){box(g,[.075,.032,.11],[0,.091,0],steel);pin(g,[0,.045,.047]);}
 if(fly){for(const x of w>.7?[-w*.25,w*.25]:[0]){box(g,[.076,.08,.03],[x,.14,0],steel);eye(g,[x,.20,0],.031,.01);}}
 else for(const x of [-w*.25,w*.25]){box(g,[.11,.065,.11],[x,.05,-.075],steel);pin(g,[x,.05,-.13],'x');}
}
function caseArt(g:T.Group,w:number,h:number,d:number,col:T.MeshStandardMaterial,casters=true){const y0=casters?.105:.018;const height=h-y0;
 box(g,[w,height,d],[0,y0+height/2,0],col);
 const seam=y0+height*.73;
 box(g,[w+.013,.027,d+.014],[0,seam,0],alu);
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){
  tube(g,[x,y0+.02,z],[x,h-.015,z],.016,alu);
  for(const y of [y0+.015,h-.015])mesh(g,new T.SphereGeometry(.036,12,8),alu,[x,y,z]);
  if(casters){box(g,[.063,.031,.065],[x*.85,.095,z*.83],alu);const tire=mesh(g,new T.CylinderGeometry(.046,.046,.029,18),rubber,[x*.85,.048,z*.83]);tire.rotation.z=Math.PI/2;const hub=mesh(g,new T.CylinderGeometry(.019,.019,.036,12),alu,[x*.85,.048,z*.83]);hub.rotation.z=Math.PI/2;}
 }
 for(const x of [-w*.27,w*.27]){box(g,[.066,.076,.016],[x,seam,d/2+.009],alu);box(g,[.046,.046,.023],[x,seam,d/2+.022],black);pin(g,[x,seam,d/2+.036],'x');}
 for(const x of [-w/2,w/2]){box(g,[.014,.09,.17],[x,y0+height*.52,0],black);tube(g,[x,y0+height*.52,-.056],[x,y0+height*.52,.056],.012,alu);}
 for(const z of [-d/2,d/2])for(const y of [y0+.025,h-.026])box(g,[w-.022,.027,.022],[0,y,z],alu);
 box(g,[w*.26,.035,.01],[0,y0+height*.31,d/2+.008],gold);
}
const copper=new T.MeshStandardMaterial({color:0xb76e3e,metalness:.73,roughness:.43});
const brightSteel=new T.MeshStandardMaterial({color:0xb9c2c4,metalness:.88,roughness:.29});
function tool(id:string):T.Group{
 const g=new T.Group();g.name=id;
 if(id==='truss-spigot-pin'){
  const shaft=mesh(g,new T.CylinderGeometry(.0068,.009,.065,20),brightSteel,[0,.010,0]);shaft.rotation.z=-Math.PI/2;
  const head=mesh(g,new T.CylinderGeometry(.015,.014,.010,20),steel,[-.037,.010,0]);head.rotation.z=-Math.PI/2;
  const tip=mesh(g,new T.CylinderGeometry(.003,.0068,.012,16),brightSteel,[.038,.010,0]);tip.rotation.z=-Math.PI/2;
  for(const sign of [-1,1]){const inset=mesh(g,new T.CircleGeometry(.0032,16),black,[.026,.010,sign*.0083]);if(sign<0)inset.rotation.y=Math.PI;}
 }else if(id==='safety-clip'){
  const pts:P[]=[[-.037,.003,0],[-.049,.003,.012],[-.043,.003,.025],[-.025,.003,.024],[-.018,.003,.012],[-.006,.003,.017],[.006,.003,.028],[.018,.003,.021],[.028,.003,.008],[.046,.003,.011]];
  const c=new T.CatmullRomCurve3(pts.map(v));mesh(g,new T.TubeGeometry(c,48,.0029,10,false),brightSteel,[0,0,0]);
  tube(g,[-.037,.003,0],[.048,.003,0],.0029,brightSteel);
 }else if(id==='truss-hammer'){
  // Separate copper head, steel neck and ribbed rubber grip with a small end cap.
  tube(g,[0,.019,-.14],[0,.019,.036],.009,steel);
  tube(g,[0,.019,-.145],[0,.019,-.047],.014,black);
  for(let z=-.135;z<-.052;z+=.012){const ring=eye(g,[0,.019,z],.0138,.0019,rubber);}
  tube(g,[0,.019,-.154],[0,.019,-.142],.015,blue);
  tube(g,[-.044,.027,.055],[.044,.027,.055],.021,copper);
  for(const x of [-.049,.049])tube(g,[x-.003,.027,.055],[x+.003,.027,.055],.024,copper);
  box(g,[.045,.039,.039],[0,.027,.055],steel);
 }else if(id==='rig-truss-hardware-case')caseArt(g,.44,.19,.32,black,false);
 else if(id==='rig-truss-hardware-case-open'){
  const w=.44,d=.32,h=.10;
  // Ribbed foam and separate compartments in a flightcase with an open lid.
  box(g,[w,h,d],[0,h/2,0],black);box(g,[w-.03,.012,d-.03],[0,h+.007,0],rubber);
  for(const x of [-w/2,w/2]){box(g,[.013,.04,d],[x,h+.02,0],alu);box(g,[.018,h,d],[x,h/2,0],alu);}
  for(const z of [-d/2,d/2]){box(g,[w,.04,.013],[0,h+.02,z],alu);box(g,[w,h,.018],[0,h/2,z],steel);}
  for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])mesh(g,new T.SphereGeometry(.024,14,10),alu,[x,h,z]);
  for(const x of [-.13,.13]){box(g,[.045,.052,.012],[x,.075,d/2+.013],alu);box(g,[.027,.026,.012],[x,.075,d/2+.021],black);}
  box(g,[.10,.035,.016],[0,.051,d/2+.022],steel);tube(g,[-.034,.051,d/2+.032],[.034,.051,d/2+.032],.006,alu);
  const lid=new T.Group();lid.position.set(0,h,-d/2);lid.rotation.x=-.18;
  box(lid,[w,.26,.025],[0,.13,-.014],black);box(lid,[w-.035,.225,.012],[0,.13,.006],rubber);
  for(const x of [-w/2,w/2])box(lid,[.015,.26,.03],[x,.13,-.014],alu);
  for(const y of [0,.26])box(lid,[w,.015,.03],[0,y,-.014],alu);
  for(const x of [-.13,.13])tube(g,[x-.032,h,-d/2],[x+.032,h,-d/2],.01,alu);
  g.add(lid);
  box(g,[.019,.036,.285],[-.09,h+.019,0],steel);box(g,[.29,.036,.016],[.065,h+.019,.034],steel);
  // Two separate removable trays: 24 pins and 24 R clips grouped in game stock.
  for(let k=0;k<24;k++){
   const pinPart=tool('truss-spigot-pin');pinPart.scale.setScalar(.78);pinPart.rotation.y=k%2?Math.PI:0;
   pinPart.position.set(-.155,h+.012+Math.floor(k/6)*.013,-.11+(k%6)*.034);g.add(pinPart);
   const clip=tool('safety-clip');clip.scale.setScalar(.65);clip.rotation.y=k%2?Math.PI:0;
   clip.position.set(-.025+(k%3)*.07,h+.013+Math.floor(k/12)*.006,.083+Math.floor((k%12)/3)*.017);g.add(clip);
  }
  const hammer=tool('truss-hammer');hammer.scale.setScalar(.87);hammer.rotation.y=Math.PI/2;hammer.position.set(.064,h+.015,-.052);g.add(hammer);
 }else throw Error('Unknown truss hand tool '+id);
 return g;
}
let micGrilleMaterial:T.MeshStandardMaterial|undefined;
function microphoneGrille(){
 if(micGrilleMaterial)return micGrilleMaterial;
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const c=canvas.getContext('2d')!;c.fillStyle='#24282b';c.fillRect(0,0,512,256);
 // Dense woven silver grille rather than a coarse wireframe cage.
 const pitch=5;
 for(let y=0;y<256;y+=pitch){c.fillStyle='#929b9f';c.fillRect(0,y,512,1.9);c.fillStyle='#dce3e5';c.fillRect(0,y,512,.65);}
 for(let x=0;x<512;x+=pitch){c.fillStyle='#bcc4c7';c.fillRect(x,0,1.8,256);c.fillStyle='#e2e8e9';c.fillRect(x,0,.55,256);}
 for(let y=0;y<256;y+=pitch)for(let x=0;x<512;x+=pitch)if((Math.floor(x/pitch)+Math.floor(y/pitch))%2===0){c.fillStyle='#879195';c.fillRect(x,y,1.8,1.8);c.fillStyle='#e0e5e6';c.fillRect(x,y,1.8,.7);}
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 micGrilleMaterial=new T.MeshStandardMaterial({map:tex,color:0xe5eaeb,metalness:.57,roughness:.42});
 return micGrilleMaterial;
}
function vocalMic(){
 const g=new T.Group();g.name='audio-handheld-mic';
 // Sculpted taper, textured dark grip, silver collar and the recessed XLR base.
 const profile=[new T.Vector2(.0105,.003),new T.Vector2(.012,.013),new T.Vector2(.013,.040),new T.Vector2(.016,.115),new T.Vector2(.0175,.136),new T.Vector2(.019,.139)];
 mesh(g,new T.LatheGeometry(profile,32),black,[0,0,0]);
 const ring=(r:number,y:number,t:number,mat:T.Material)=>{
  const o=mesh(g,new T.TorusGeometry(r,t,8,40),mat,[0,y,0]);o.rotation.x=Math.PI/2;return o;
 };
 for(const y of [.013,.125,.139])ring(y===.013?.012:.0175,y,.0013,steel);
 // Fine woven metallic texture over the shaped capsule keeps the
 // grille readable close up without thousands of individual wire meshes.
 const dome=mesh(g,new T.SphereGeometry(.0256,40,24),microphoneGrille(),[0,.164,0]);dome.scale.y=1.04;
 ring(.0205,.147,.0014,alu);
 ring(.011,.002,.0014,alu);
 for(const a of [0,2*Math.PI/3,4*Math.PI/3])tube(g,[Math.cos(a)*.005,.002,Math.sin(a)*.005],[Math.cos(a)*.005,.009,Math.sin(a)*.005],.0015,alu);
 return g;
}
function micCase(open:boolean){
 const g=new T.Group();g.name=open?'audio-microphone-case-open':'audio-microphone-case';
 const w=.46,d=.285,h=.085,lidH=.034;
 box(g,[w,.024,d],[0,.012,0],black);
 box(g,[w-.019,.036,d-.019],[0,.042,0],rubber);
 for(const x of [-w/2,w/2]){box(g,[.014,h,d],[x,h/2,0],black);for(const y of [.009,h-.006])box(g,[.017,.014,d],[x,y,0],alu);}
 for(const z of [-d/2,d/2]){box(g,[w,h,.014],[0,h/2,z],black);for(const y of [.009,h-.006])box(g,[w,.014,.017],[0,y,z],alu);}
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){
  tube(g,[x,.009,z],[x,h-.007,z],.009,alu);mesh(g,new T.SphereGeometry(.013,12,8),alu,[x,.009,z]);
 }
 for(const x of [-.145,.145]){
  box(g,[.035,.043,.009],[x,h-.018,d/2+.009],alu);box(g,[.025,.023,.012],[x,h-.014,d/2+.016],black);
  pin(g,[x,h-.006,d/2+.020],'x');
 }
 box(g,[.095,.026,.010],[0,.046,d/2+.010],steel);
 tube(g,[-.033,.046,d/2+.019],[.033,.046,d/2+.019],.005,alu);
 for(const x of [-.13,.13])tube(g,[x-.026,h,-d/2],[x+.026,h,-d/2],.007,alu);
 // One removable lid with the same footprint in both inspection states.
 const lid=new T.Group();lid.position.set(0,h,-d/2);lid.rotation.x=open?-Math.PI*.54:0;
 box(lid,[w,lidH,d],[0,lidH/2,d/2],black);box(lid,[w-.025,.010,d-.025],[0,-.004,d/2],rubber);
 for(const x of [-w/2,w/2])for(const z of [0,d]){
  mesh(lid,new T.SphereGeometry(.012,12,8),alu,[x,lidH,z]);
 }
 for(const x of [-w/2,w/2])box(lid,[.012,.015,d],[x,lidH-.004,d/2],alu);
 for(const z of [0,d])box(lid,[w,.015,.012],[0,lidH-.004,z],alu);
 g.add(lid);
 if(open){
  // Foam ribs separate all six identical mics. The same canonical stock is
  // represented by each visible instrument, not a duplicate assembled item.
  for(let i=0;i<=6;i++)box(g,[.018,.034,d-.035],[-.204+i*.068,.075,0],rubber);
  for(let i=0;i<6;i++){
   const mic=vocalMic();mic.rotation.x=Math.PI/2;mic.position.set(-.17+i*.068,.084,-.096);g.add(mic);
  }
 }
 return g;
}
function supports(id:string):T.Group{
 const g=new T.Group();g.name=id;
 if(id==='led-stack-base-bar')bar(g,1);
 else if(id==='led-flying-bar-500')bar(g,.5,true);
 else if(id==='led-flying-bar-1000')bar(g,1,true);
 else if(id==='led-stack-foot'){
  box(g,[.10,.067,.85],[0,.064,-.38],steel);box(g,[.12,.072,.31],[0,.068,-.47],black);
  for(const z of [-.76,-.025])foot(g,0,z);box(g,[.14,.10,.10],[0,.11,-.02],steel);pin(g,[0,.12,-.02],'x');
  for(let i=0;i<5;i++)pin(g,[.052,.065,-.22-i*.09],'x');
 }else if(id==='led-stack-rear-truss'){
  for(const x of [-.09,.09]){tube(g,[x,.018,0],[x,1,0],.019);box(g,[.055,.035,.05],[x,.025,0],steel);box(g,[.055,.035,.05],[x,.987,0],steel);}
  for(let y=.04;y<1;y+=.19){tube(g,[-.09,y,0],[.09,y,0],.013,steel);if(y+.19<1)tube(g,[-.09,y,0],[.09,y+.19,0],.011,alu);}
  for(const y of [.25,.75]){box(g,[.12,.045,.055],[0,y,.025],steel);pin(g,[0,y,.06]);}
 }else if(id==='led-stack-diagonal-brace'){
  tube(g,[0,.03,-.63],[0,.91,0],.023,steel);tube(g,[0,.36,-.39],[0,.79,-.09],.017,alu);pin(g,[0,.56,-.25],'x');
  for(const p of [[0,.035,-.63],[0,.91,0]] as P[])eye(g,p,.023,.008,alu).rotation.y=Math.PI/2;
 }else if(id==='led-stack-rear-connector'){
  box(g,[.21,.046,.045],[0,.05,0],steel);box(g,[.07,.075,.12],[-.075,.045,-.018],black);box(g,[.065,.07,.08],[.075,.045,.02],alu);
  pin(g,[-.075,.05,.04]);pin(g,[.075,.05,.062]);tube(g,[.045,.083,.02],[.13,.083,.02],.012,gold);eye(g,[-.075,.115,-.02],.018,.005);
 }else if(id==='led-lifting-eye'){
  const a=eye(g,[0,.062,0],.041,.012,alu);a.scale.y=1.28;
  box(g,[.084,.022,.035],[0,.018,0],steel);tube(g,[-.055,.018,0],[.055,.018,0],.011,gold);pin(g,[.045,.018,0],'x');
 }else if(id==='led-curve-connector'){
  for(const sign of [-1,1]){const m=box(g,[.16,.018,.073],[sign*.08,.03,0],steel);m.rotation.y=sign*.16;pin(g,[sign*.11,.033,.025]);}
  tube(g,[0,.012,0],[0,.055,0],.022,alu);pin(g,[0,.061,0]);tube(g,[0,.057,0],[.075,.057,0],.008,gold);
 }else if(id==='led-stack-hardware-stillage'){
  for(const x of [-.55,.55])for(const z of [-.30,.30]){box(g,[.07,.75,.07],[x,.40,z],steel);box(g,[.12,.035,.12],[x,.017,z],rubber);}
  for(const z of [-.30,.30])for(const y of [.08,.73])box(g,[1.18,.055,.06],[0,y,z],steel);
  for(const x of [-.55,.55])for(const y of [.08,.73])box(g,[.055,.055,.60],[x,y,0],steel);
  for(let i=0;i<4;i++){box(g,[1.06,.048,.10],[0,.14+i*.104,-.12],black);box(g,[.09,.06,.10],[-.42,.14+i*.104,-.12],alu);}
  for(const x of [-.32,.32])box(g,[.06,.06,.26],[x,.085,.17],steel);
  box(g,[.37,.07,.24],[0,.12,.16],blue);box(g,[.19,.025,.012],[0,.44,.34],gold);
 }else if(id==='led-flying-hardware-case')caseArt(g,1.25,.5,.55,blue);
 else if(id==='rig-motor-compact-case')caseArt(g,.54,.49,.46,black);
 else if(id==='rig-motor-standard-case')caseArt(g,.76,.60,.55,blue);
 else if(id==='rig-motor-heavy-case')caseArt(g,.97,.73,.70,red);
 else throw Error('Unknown LED artwork '+id);
 return g;
}
async function art(id:string):Promise<T.Group>{
 if(EXPO_ART_IDS.some(x=>x===id))return buildExhibitionArt(id);
 if(SITE_ART_IDS.some(x=>x===id))return buildSiteArt(id);
 if(LIFTING_ART_IDS.includes(id))return buildLiftingArt(id);
 if(SIGNAL_ART_IDS.includes(id))return buildSignalArt(id);
 if(WIRELESS_ART_IDS.includes(id))return buildWirelessArt(id,vocalMic);
 if(CONTROL_ART_IDS.includes(id))return buildControlArt(id);
 if(id===MIC_ART_IDS[0])return vocalMic();
 if(id===MIC_ART_IDS[1]||id===MIC_ART_IDS[2])return micCase(id===MIC_ART_IDS[2]);
 if((TRUSS_TOOL_ART_IDS as readonly string[]).includes(id))return tool(id);
 if(id!=='rig-chain-motor-compact'&&id!=='rig-chain-motor-heavy')return supports(id);
 const model=(await new GLTFLoader().loadAsync('/assets/blueprint-kit/models/rig-chain-motor.glb')).scene;
 const scale=id==='rig-chain-motor-compact'?.76:1.24;model.scale.setScalar(scale);model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model);
 model.position.x-=.063*scale;model.position.y-=b.max.y;model.updateMatrixWorld(true);
 const g=new T.Group();g.name=id;g.add(model);
 // Distinct visual casing colour on the end cap, retaining the chain and hook detail.
 const color=id==='rig-chain-motor-compact'?blue:red;
 box(g,[.09*scale,.105*scale,.014],[-.20*scale,-.39*scale,.155*scale],color);
 return g;
}
function compact(g:T.Group){g.updateMatrixWorld(true);const buckets=new Map<string,{mat:T.Material,geo:T.BufferGeometry[]}>();g.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.applyMatrix4(o.matrixWorld);const k=o.material.uuid+Object.keys(geo.attributes).sort().join();const b=buckets.get(k)||{mat:o.material,geo:[] as T.BufferGeometry[]};b.geo.push(geo);buckets.set(k,b);});
 const result=new T.Group();result.name=g.name;for(const b of buckets.values()){const m=mergeGeometries(b.geo,false);b.geo.forEach(x=>x.dispose());if(!m)return g;const welded=mergeVertices(m,1e-5);m.dispose();result.add(new T.Mesh(welded,b.mat));}return result;
}
export async function exportLedRiggingAssets(ids:readonly string[]=[...LED_RIG_PARTS.map(x=>x.id),...LED_RIG_CARGO.map(x=>x.id)]){
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(320,320,false);r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;
 const scene=new T.Scene(),pm=new T.PMREMGenerator(r),room=new RoomEnvironment(),env=pm.fromScene(room,.04);scene.environment=env.texture;room.dispose();pm.dispose();
 scene.add(new T.HemisphereLight(0xddeeff,0x647687,1.5));const key=new T.DirectionalLight(0xffffff,2.4);key.position.set(4,7,5);scene.add(key);const fill=new T.DirectionalLight(0x96cfff,1.25);fill.position.set(-5,3,-4);scene.add(fill);
 const cam=new T.OrthographicCamera(-1,1,1,-1,.001,100),out:{id:string;glb:string;png:string}[]=[];
 const encode=(data:ArrayBuffer)=>{let s='';const b=new Uint8Array(data);for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
 for(const id of ids){
  const original=await art(id);const model=compact(original);const exported=await new GLTFExporter().parseAsync(model,{binary:true});
  if(!(exported instanceof ArrayBuffer))throw Error('GLB export failed '+id);
  const b=new T.Box3().setFromObject(model),c=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());const d=Math.max(size.x,size.y,size.z)*2.7;model.position.sub(c);scene.add(model);
  cam.position.set(d*.85,d*.7,d);cam.lookAt(0,0,0);cam.updateMatrixWorld();const projected=new T.Box3();
  for(const x of [-size.x/2,size.x/2])for(const y of [-size.y/2,size.y/2])for(const z of [-size.z/2,size.z/2])projected.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse));
  const s=projected.getSize(new T.Vector3()),h=Math.max(s.x,s.y)*.61;cam.left=-h;cam.right=h;cam.top=h;cam.bottom=-h;cam.updateProjectionMatrix();r.render(scene,cam);
  out.push({id,glb:encode(exported),png:r.domElement.toDataURL('image/png').split(',')[1]});model.removeFromParent();
 }
 env.dispose();r.dispose();r.forceContextLoss();return out;
}
