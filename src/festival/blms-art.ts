import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {pitVariantArt} from '../barrier/pit-variant-art';
import type {BlmsId} from './blms-kit';

const mat=(name:string,col:string,metal=0,rough=.6)=>new T.MeshStandardMaterial({name,color:col,metalness:metal,roughness:rough});
type Palette=ReturnType<typeof palette>;
const palette=()=>({
 steel:mat('Satin aluminium edges','#aeb9c1',.65,.3), dark:mat('Powder coated enclosure','#202830',.22,.62),
 plastic:mat('Textured black moulding','#181d21',.05,.77), rubber:mat('Black rubber connector rings','#15191a',0,.75),
 body:mat('Weatherproof cool-grey polymer','#7b858e',.12,.55), fastener:mat('Machined bright fittings','#c9ced0',.65,.32),
 amber:mat('Fictional amber identifier','#e3a342',.08,.45),cyan:mat('Fictional cyan identifier','#4099a9',.05,.5)
});
type Vec=[number,number,number];
function box(g:T.Group,p:T.Material,pos:Vec,size:Vec,edge=0){
 const geom=edge?new RoundedBoxGeometry(...size,1,edge):new T.BoxGeometry(...size);
 const m=new T.Mesh(geom,p);m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
}
function rod(g:T.Group,p:T.Material,a:Vec,b:Vec,r:number,n=12){const d=new T.Vector3(...b).sub(new T.Vector3(...a));if(d.length()<.0001)return;
 const m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),n),p);m.position.copy(new T.Vector3(...a).addScaledVector(d,.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.castShadow=true;g.add(m);return m;
}
function ball(g:T.Group,p:T.Material,pos:Vec,r:number){const m=new T.Mesh(new T.SphereGeometry(r,12,7),p);m.position.set(...pos);g.add(m);}
function screenTexture(){const c=document.createElement('canvas');c.width=256;c.height=160;const ctx=c.getContext('2d')!;
 ctx.fillStyle='#122b36';ctx.fillRect(0,0,256,160);ctx.strokeStyle='#4b7280';ctx.strokeRect(9,9,238,142);ctx.font='bold 20px sans-serif';ctx.fillStyle='#e0f1f2';ctx.fillText('LOAD OUT',18,32);ctx.font='11px sans-serif';ctx.fillText('FICTIONAL MONITOR',18,48);
 for(let i=0;i<3;i++){ctx.fillStyle='#bed3d8';ctx.fillText('LINK '+(i+1),18,71+i*25);ctx.fillStyle=i===1?'#d5ac55':'#409fae';ctx.fillRect(90,61+i*25,13,13);ctx.fillStyle='#253e49';ctx.fillRect(114,61+i*25,122,13);ctx.fillStyle='#7a9ea6';for(let j=0;j<(2+i);j++)ctx.fillRect(118+j*16,65+i*25,11,5);}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function densePerforation(){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!;
 x.fillStyle='#25292d';x.fillRect(0,0,512,512);for(let y=0;y<512;y+=4){x.fillStyle='rgba(100,110,120,.035)';x.fillRect(0,y,512,1);}x.globalCompositeOperation='destination-out';
 for(let y=0;y<64;y++)for(let j=-1;j<65;j++){x.beginPath();x.arc((j+.5+(y%2)*.5)*8,(y+.5)*8,2.6,0,Math.PI*2);x.fill();}x.globalCompositeOperation='source-over';const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
/** Visual-only black sensor section with original game frame and new scenic rear boxes. */
function sensor(g:T.Group,p:Palette){
 const base=pitVariantArt('pit-straight-1m');g.add(base);
 base.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
  if(m instanceof T.MeshStandardMaterial){if(m.name==='Through-perforated aluminium'){m.map?.dispose();m.map=densePerforation();m.color.set('#ffffff');m.name='Original fine perforated black upright';}
   else if(m.name!=='Embossed checker plate')m.color.set('#30383e');}
 }});
 for(const dx of [-.29,0,.29])box(g,p.dark,[dx,.625,.021],[.026,1.04,.036]);
 for(const dy of [.38,.76])box(g,p.dark,[0,dy,.021],[.94,.027,.034]);
 // Rear sensor shapes are purely fictional decorative props, not working internals.
 for(const xx of [-.35,.35]){box(g,p.steel,[xx,.265,-.41],[.102,.098,.072],.009);box(g,p.dark,[xx,.27,-.451],[.084,.068,.026],.007);box(g,p.amber,[xx,.27,-.467],[.052,.015,.008],.002);
  rod(g,p.rubber,[xx,.265,-.45],[xx,.18,-.49],.011,10);rod(g,p.rubber,[xx,.18,-.49],[0,.18,-.49],.008,9);}
 box(g,p.body,[0,.21,-.47],[.12,.12,.09],.01);box(g,p.dark,[0,.21,-.525],[.095,.084,.022],.008);
 for(const x of [-.034,.034])box(g,p.cyan,[x,.227,-.54],[.015,.012,.006],.002);
 // Rear front-view identifier; abstract and not electrical data.
 box(g,p.cyan,[.40,.12,.033],[.06,.022,.008],.002);
}
function junction(g:T.Group,p:Palette){
 box(g,p.body,[0,.09,0],[.252,.17,.224],.012);box(g,p.dark,[0,.086,.114],[.23,.145,.02],.007);box(g,p.steel,[0,.178,0],[.256,.018,.21],.003);
 for(const x of [-.085,-.028,.028,.085]){
  rod(g,p.rubber,[x,.075,.118],[x,.075,.145],.022);rod(g,p.fastener,[x,.075,.145],[x,.075,.153],.014);
  box(g,p.cyan,[x,.123,.128],[.017,.015,.007],.002);
 }
 for(const x of [-.112,.112])for(const z of [-.087,.087])ball(g,p.fastener,[x,.186,z],.008);
 box(g,p.plastic,[0,.115,-.121],[.128,.033,.032],.005);
 // Compact carry lip.
 box(g,p.rubber,[0,.17,-.10],[.11,.015,.07],.004);
}
function controller(g:T.Group,p:Palette){
 // Passive rack-case game prop plus visual screen, matching vendor silhouette rather than wiring or settings.
 box(g,p.plastic,[0,.27,0],[.61,.52,.46],.015);
 for(const s of [-1,1]){box(g,p.steel,[s*.295,.27,0],[.023,.52,.48]);box(g,p.steel,[0,s===1?.515:.035,0],[.61,.023,.48]);for(const t of [-1,1]){box(g,p.steel,[s*.295,.27,t*.225],[.034,.52,.024]);ball(g,p.fastener,[s*.292,.035,t*.223],.033);ball(g,p.fastener,[s*.292,.515,t*.223],.033);}}
 box(g,p.dark,[0,.27,.237],[.53,.45,.025],.007);
 for(const y of [.12,.22,.32]){box(g,p.body,[0,y,.254],[.45,.075,.016],.003);for(const x of [-.16,-.085,.0,.085,.16]){rod(g,p.rubber,[x,y,.263],[x,y,.276],.018,12);}}
 box(g,p.steel,[0,.55,.03],[.57,.048,.50],.006);box(g,p.dark,[0,.58,.02],[.54,.019,.43],.005);
 // Laptop-like controller screen; no actual load values or limits.
 const bb=box(g,p.dark,[0,.775,-.08],[.48,.34,.035],.009);bb.rotation.x=-.10;
 const m=new T.MeshBasicMaterial({name:'Fictional link monitor',map:screenTexture()});
 const display=new T.Mesh(new T.PlaneGeometry(.435,.29),m);display.position.set(0,.777,-.058);display.rotation.x=-.10;g.add(display);
 for(let row=0;row<4;row++)for(let col=0;col<9;col++)box(g,p.plastic,[(col-4)*.045,.595,.025+row*.034],[.039,.008,.026],.002);
 box(g,p.body,[0,.596,.185],[.14,.006,.07],.003);
 for(const x of [-.23,.23]){box(g,p.steel,[x,.08,-.25],[.085,.075,.016],.005);}
}
function flightcase(g:T.Group,p:Palette){
 box(g,p.plastic,[0,.24,0],[.64,.445,.435],.011);
 for(const x of [-.317,.317])for(const z of [-.216,.216])box(g,p.steel,[x,.24,z],[.027,.455,.027],.003);
 for(const y of [.04,.45,.35]){for(const x of [-.317,.317])box(g,p.steel,[x,y,0],[.027,.026,.44]);for(const z of [-.216,.216])box(g,p.steel,[0,y,z],[.64,.026,.027]);}
 for(const x of [-.313,.313])for(const z of [-.215,.215])for(const y of [.039,.448])ball(g,p.fastener,[x,y,z],.033);
 for(const x of [-.205,.205]){box(g,p.steel,[x,.344,.223],[.083,.095,.017],.005);box(g,p.dark,[x,.352,.238],[.045,.064,.018],.004);box(g,p.steel,[x,.345,.251],[.037,.026,.012],.002);}
 box(g,p.steel,[0,.235,.224],[.21,.086,.018],.006);box(g,p.dark,[0,.235,.238],[.178,.057,.013],.007);
 rod(g,p.rubber,[-.062,.232,.25],[.062,.232,.25],.014);
 for(const s of [-1,1]){box(g,p.steel,[s*.326,.24,0],[.014,.08,.17],.006);box(g,p.dark,[s*.339,.24,0],[.018,.052,.14],.003);}
 for(const x of [-.23,.23])for(const z of [-.16,.16])box(g,p.rubber,[x,.009,z],[.083,.018,.074],.003);
 box(g,p.cyan,[0,.289,.223],[.19,.043,.01],.004);
}
function compact(g:T.Group){g.updateMatrixWorld(true);const buckets=new Map<T.Material,T.BufferGeometry[]>();const old:T.BufferGeometry[]=[];g.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const c=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());c.applyMatrix4(o.matrixWorld);(buckets.get(o.material)??(buckets.set(o.material,[]),buckets.get(o.material)!)).push(c);old.push(o.geometry);});
 g.clear();for(const [m,parts] of buckets){const merged=mergeGeometries(parts);parts.forEach(v=>v.dispose());if(!merged)throw Error('Cannot combine '+m.name);const v=mergeVertices(merged);merged.dispose();v.computeBoundingBox();v.computeBoundingSphere();const mesh=new T.Mesh(v,m);mesh.name=m.name;mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);}old.forEach(o=>o.dispose());
 const b=new T.Box3().setFromObject(g);for(const o of g.children)if(o instanceof T.Mesh){o.geometry.translate(0,-b.min.y,0);o.geometry.computeBoundingBox();}
}
export function blmsArt(id:BlmsId){const g=new T.Group();g.name=id;const p=palette();switch(id){case 'blms-sensor-barrier':sensor(g,p);break;case 'blms-junction':junction(g,p);break;case 'blms-controller':controller(g,p);break;case 'blms-flightcase':flightcase(g,p);break;}compact(g);g.userData.visualOnly=true;return g;}
