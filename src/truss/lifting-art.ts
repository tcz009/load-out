import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { liftingPart,liftingCase,liftingCaseDims,liftingCaseSlots } from './lifting-kit';
type P=[number,number,number];
const material=(color:number,metalness=.2,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});
const steel=material(0x9daab0,.8,.35),alu=material(0xc4cdd0,.75,.31),iron=material(0x39414a,.68,.48),black=material(0x181e24,.08,.86),red=material(0xb94430,.45,.42),gold=material(0xc9a84b,.55,.42),purple=material(0x684d91,.02,.85),orange=material(0xd38137,.03,.85),fabric=material(0x24282f,.05,.9),tag=material(0xdcd8bd,.03,.78);
const v=(x:P)=>new T.Vector3(...x);
function mesh(g:T.Group,geo:T.BufferGeometry,mat:T.Material,p:P){const o=new T.Mesh(geo,mat);o.position.set(...p);g.add(o);return o;}
function box(g:T.Group,d:P,p:P,mat:T.Material=iron){return mesh(g,new RoundedBoxGeometry(...d,2,Math.min(...d)*.16),mat,p)}
function tube(g:T.Group,a:P,b:P,r:number,mat:T.Material=steel){const x=v(a),y=v(b),d=y.clone().sub(x),o=mesh(g,new T.CylinderGeometry(r,r,d.length(),16),mat,x.clone().lerp(y,.5).toArray() as P);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
function curve(g:T.Group,pts:P[],r:number,mat:T.Material=steel,closed=false){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v),closed),Math.max(20,pts.length*4),r,10,closed),mat,[0,0,0]);}
function torus(g:T.Group,p:P,r:number,t:number,mat=steel,flat=true){const o=mesh(g,new T.TorusGeometry(r,t,10,32),mat,p);if(flat)o.rotation.x=Math.PI/2;return o;}
function oval(g:T.Group,x:number,y:number,z:number,rx:number,rz:number,r:number,mat:T.Material=steel,flat=true){
 const pts:P[]=[];for(let n=0;n<28;n++){const a=2*Math.PI*n/28;pts.push(flat?[x+rx*Math.cos(a),y,z+rz*Math.sin(a)]:[x+rx*Math.cos(a),y+rz*Math.sin(a),z]);}return curve(g,pts,r,mat,true);
}
function woven(mat:T.MeshStandardMaterial){
 if(mat.map)return;
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d')!;c.fillStyle='#c6c6c6';c.fillRect(0,0,128,128);
 for(let x=0;x<128;x+=4){c.fillStyle=x%8?'#9e9e9e':'#eeeeee';c.fillRect(x,0,1.4,128);}
 for(let y=0;y<128;y+=5){c.fillStyle='#a7a7a7';c.fillRect(0,y,128,.8);}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(4,2);mat.map=tex;mat.needsUpdate=true;
}
function paddedLink(g:T.Group){
 woven(purple);
 const pts:P[]=[];for(let i=0;i<36;i++){const a=2*Math.PI*i/36;pts.push([.13*Math.cos(a),.018+.004*Math.sin(a*5),.061*Math.sin(a)]);}curve(g,pts,.018,purple,true);
 box(g,[.046,.006,.025],[.095,.036,.039],tag);box(g,[.020,.008,.039],[-.125,.018,0],fabric);
}
function webbing(g:T.Group){
 woven(orange);
 box(g,[.21,.006,.046],[0,.012,0],orange);
 for(const x of [-.145,.145]){const pts:P[]=[];for(let n=0;n<28;n++){const a=2*Math.PI*n/28;pts.push([x+.055*Math.cos(a),.012,.032*Math.sin(a)]);}
  const outer=new T.Shape();outer.absellipse(x,0,.064,.042,0,Math.PI*2,false,0);
  const hole=new T.Path();hole.absellipse(x,0,.040,.018,0,Math.PI*2,true,0);outer.holes.push(hole);
  const ring=mesh(g,new T.ExtrudeGeometry(outer,{depth:.009,curveSegments:28,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2}),orange,[0,.016,0]);ring.rotation.x=Math.PI/2;
  for(let i=0;i<4;i++)box(g,[.002,.001,.040],[x*.72+i*.005,.016,0],gold);
 }
 box(g,[.031,.002,.026],[0,.016,.007],tag);
}
function shackle(g:T.Group,bow:boolean){
 const pts:P[]=bow?[[-.031,.014,-.035],[-.046,.014,-.012],[-.054,.014,.015],[-.038,.014,.046],[0,.014,.056],[.038,.014,.046],[.054,.014,.015],[.046,.014,-.012],[.031,.014,-.035]]:
 [[-.031,.014,-.043],[-.032,.014,.025],[-.023,.014,.047],[0,.014,.054],[.023,.014,.047],[.032,.014,.025],[.031,.014,-.043]];
 curve(g,pts,.0115,steel);
 for(const x of [-.032,.032]){tube(g,[x-.009,.014,-.038],[x+.009,.014,-.038],.015,steel);}
 tube(g,[-.052,.014,-.038],[.052,.014,-.038],.009,bow?red:gold);
 tube(g,[-.056,.014,-.038],[-.047,.014,-.038],.014,bow?red:gold);
 torus(g,[.058,.014,-.038],.014,.0045,bow?red:gold);
}
function safetyBond(g:T.Group){
 const pts:P[]=[];for(let i=0;i<=66;i++){const a=Math.PI+Math.PI*4.5*i/66;pts.push([(.075+.004*i/66)*Math.cos(a),.005+.008*i/66,(.075+.004*i/66)*Math.sin(a)]);}curve(g,[[-.122,.009,-.03],...pts,[.123,.009,0]],.0035,steel);
 oval(g,-.142,.010,-.03,.022,.012,.0033,steel);oval(g,.141,.010,.022,.018,.012,.0033,steel);
 box(g,[.013,.010,.010],[-.118,.009,-.03],alu);box(g,[.014,.010,.010],[.119,.009,.015],alu);
 oval(g,.161,.011,.045,.025,.014,.005,steel);tube(g,[.155,.013,.057],[.176,.013,.049],.0035,gold);
}
function chain(g:T.Group){
 oval(g,-.187,.016,0,.036,.022,.008,red);
 for(let i=0;i<16;i++){
  const x=-.145+i*.018,z=.022*Math.sin(i*.26);
  oval(g,x,.012+(i%2)*.004,z,.015,.008,.0038,steel,i%2===0);
 }
 curve(g,[[.13,.015,-.014],[.159,.015,-.022],[.188,.015,-.014],[.195,.015,.012],[.173,.015,.035],[.151,.015,.025],[.151,.015,.009]],.009,red);
 tube(g,[.15,.015,.012],[.184,.015,-.009],.003,steel);
}
function jaw(g:T.Group){
 const pts:P[]=[];for(let i=0;i<=20;i++){const a=-Math.PI*.87+Math.PI*1.74*i/20;pts.push([.035*Math.cos(a),.038+.035*Math.sin(a),0]);}
 curve(g,pts,.009,steel);
 for(const z of [-.014,.014])torus(g,[0,.038,z],.035,.004,steel,false);
 box(g,[.014,.016,.043],[-.036,.035,0],iron);box(g,[.014,.016,.043],[.035,.033,0],iron);tube(g,[.044,.016,0],[.044,.060,0],.004,steel);tube(g,[.033,.055,0],[.055,.055,0],.005,alu);
}
function doubleCoupler(g:T.Group,swivel:boolean){
 jaw(g);const second=new T.Group();jaw(second);second.position.set(0,.080,0);second.rotation.y=swivel?.55:Math.PI/2;g.add(second);
 box(g,[.045,.016,.045],[0,.079,0],iron);tube(g,[0,.072,0],[0,.089,0],.013,steel);
}
function beamClamp(g:T.Group){
 for(const sign of [-1,1]){
  box(g,[.022,.079,.052],[sign*.045,.052,0],iron);
  box(g,[.058,.024,.052],[sign*.034,.089,0],iron);
  box(g,[.042,.019,.052],[sign*.027,.015,0],iron);
 }
 tube(g,[-.081,.051,0],[.08,.051,0],.009,steel);
 for(let i=0;i<9;i++) {const o=torus(g,[-.045+i*.010,.051,0],.009,.002,steel,false);o.rotation.y=Math.PI/2;}
 tube(g,[.076,.026,0],[.076,.078,0],.005,iron);
 torus(g,[0,.011,0],.024,.007,steel,false);
}
function chainBag(g:T.Group){
 const w=.14,d=.12,h=.13;
 box(g,[w,.014,d],[0,.008,0],fabric);
 for(const x of [-w/2,w/2])box(g,[.012,h,d],[x,h/2,0],fabric);
 for(const z of [-d/2,d/2])box(g,[w,h,.012],[0,h/2,z],fabric);
 for(const x of [-.043,.043]){curve(g,[[x,.02,-d/2-.005],[x,h+.047,-d/2],[x,h+.047,d/2],[x,.02,d/2+.005]],.006,black);box(g,[.016,.017,.013],[x,.073,d/2+.006],tag);}
 for(let i=0;i<12;i++)oval(g,-.042+(i%4)*.027,.025+Math.floor(i/4)*.023,-.022+(i%2)*.038,.015,.008,.0035,steel,i%2===0);
}
function part(id:string):T.Group{
 const g=new T.Group();g.name=id;
 if(id==='rig-round-sling')paddedLink(g);
 else if(id==='rig-webbing-sling')webbing(g);
 else if(id==='rig-steel-safety-bond')safetyBond(g);
 else if(id==='rig-chain-sling')chain(g);
 else if(id==='rig-bow-shackle')shackle(g,true);
 else if(id==='rig-dee-shackle')shackle(g,false);
 else if(id==='rig-master-link')oval(g,0,.017,0,.044,.074,.014,red);
 else if(id==='rig-fixed-double-coupler')doubleCoupler(g,false);
 else if(id==='rig-swivel-coupler')doubleCoupler(g,true);
 else if(id==='rig-beam-clamp')beamClamp(g);
 else if(id==='rig-spare-chain-bag')chainBag(g);
 else throw Error('Unknown rigging hardware '+id);
 return g;
}
export function liftingCaseShell(id:string,open:boolean){
 const c=liftingCase(id)!;const g=new T.Group();g.name=id;
 const {w,d,h}=liftingCaseDims(id);const shell=material(Number.parseInt(c.color.slice(1),16),.20,.65);
 box(g,[w,.028,d],[0,.014,0],shell);box(g,[w-.026,.018,d-.026],[0,.028,0],black);
 for(const x of [-w/2,w/2]){box(g,[.017,h,d],[x,h/2,0],shell);for(const y of [.01,h])box(g,[.020,.016,d],[x,y,0],alu);}
 for(const z of [-d/2,d/2]){box(g,[w,h,.017],[0,h/2,z],shell);for(const y of [.01,h])box(g,[w,.016,.020],[0,y,z],alu);}
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){tube(g,[x,.015,z],[x,h-.005,z],.010,alu);for(const y of [.013,h])mesh(g,new T.SphereGeometry(.016,10,8),alu,[x,y,z]);}
 for(const x of [-w*.27,w*.27]){box(g,[.047,.044,.011],[x,h-.028,d/2+.008],steel);box(g,[.029,.022,.011],[x,h-.024,d/2+.016],black);}
 box(g,[.098,.029,.009],[0,.065,d/2+.009],iron);tube(g,[-.034,.065,d/2+.016],[.034,.065,d/2+.016],.006,steel);
 const lid=new T.Group();lid.name='case-lid';lid.position.set(0,h,-d/2);lid.rotation.x=open?-Math.PI*.54:0;
 box(lid,[w,.035,d],[0,.0175,d/2],shell);box(lid,[w-.026,.009,d-.026],[0,-.004,d/2],black);
 for(const x of [-w/2,w/2])box(lid,[.018,.019,d],[x,.035,d/2],alu);
 for(const z of [0,d])box(lid,[w,.019,.018],[0,.035,z],alu);
 for(const x of [-w/2,w/2])for(const z of [0,d])mesh(lid,new T.SphereGeometry(.014,10,8),alu,[x,.035,z]);g.add(lid);
 return g;
}
export function buildLiftingArt(id:string):T.Group{
 if(liftingPart(id))return part(id);
 const c=liftingCase(id);if(!c)throw Error('Unknown lifting model '+id);
 const open=id.endsWith('-open'),g=liftingCaseShell(id,open);if(!open)return g;
  const {w,d}=liftingCaseDims(id);box(g,[w-.04,.022,d-.04],[0,.042,0],black);
 for(const slot of liftingCaseSlots(id)){
  const model=part(slot.key),bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
  model.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z));const wrap=new T.Group();wrap.add(model);
  wrap.scale.setScalar(Math.min(.95,slot.cw/Math.max(.001,size.x),slot.cd/Math.max(.001,size.z),slot.height/Math.max(.001,size.y)));
  wrap.position.set(slot.x,.054,slot.z);g.add(wrap);
 }
 return g;
}
