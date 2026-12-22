import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wirelessCase,wirelessPart } from './wireless-comms-kit';
type P=[number,number,number];
const m=(color:number,metalness=.2,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness});
const black=m(0x181e24,.3),rubber=m(0x101417,.02,.82),steel=m(0x8c9ba4,.75,.34),alu=m(0xc4ced0,.8,.31),dark=m(0x29333b,.4),teal=m(0x31545d,.45),cream=m(0xc99973,.07,.7),gold=m(0xd2a446,.55),red=m(0xb64432,.4),green=new T.MeshStandardMaterial({color:0x4ed5a1,emissive:0x056d48,emissiveIntensity:.45}),screen=m(0x213e50,.25,.28);
const v=(x:P)=>new T.Vector3(...x);
function mesh(g:T.Group,geo:T.BufferGeometry,mat:T.Material,p:P){const o=new T.Mesh(geo,mat);o.position.set(...p);g.add(o);return o;}
function box(g:T.Group,d:P,p:P,mat:T.Material=black){return mesh(g,new RoundedBoxGeometry(...d,2,Math.min(...d)*.18),mat,p)}
function tube(g:T.Group,a:P,b:P,r:number,mat:T.Material=steel){const x=v(a),y=v(b),d=y.clone().sub(x),o=mesh(g,new T.CylinderGeometry(r,r,d.length(),12),mat,x.clone().lerp(y,.5).toArray() as P);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
function curve(g:T.Group,pts:P[],r:number,mat:T.Material=black){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v)),Math.max(20,pts.length*4),r,8,false),mat,[0,0,0]);}
function donut(g:T.Group,p:P,r:number,t:number,mat:T.Material=steel){return mesh(g,new T.TorusGeometry(r,t,9,30),mat,p);}
function label(g:T.Group,s:string,w:number,h:number,p:P){const cv=document.createElement('canvas');cv.width=256;cv.height=64;const c=cv.getContext('2d')!;c.fillStyle='#171d22';c.fillRect(0,0,256,64);c.font='bold 38px sans-serif';c.fillStyle='#dbe9ee';c.fillText(s,5,45,246);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),p);}
function status(g:T.Group,x:number,y:number,z:number,w:number,h:number){
 box(g,[w+.004,h+.004,.005],[x,y,z],rubber);box(g,[w,h,.003],[x,y,z+.003],screen);
 for(let j=0;j<4;j++)box(g,[w*.12,h*.18*(1+j%3),.001],[x-w*.33+j*w*.20,y-h*.20,z+.005],green);
}
function belt(g:T.Group,iem:boolean,comms=false){
 const w=comms?.079:.065,h=comms?.109:.090,d=.028,col=iem?teal:black;
 box(g,[w,h,d],[0,h/2,0],col);box(g,[w-.009,.009,d+.003],[0,h-.012,0],dark);
 status(g,0,h*.70,d/2+.001,w*.65,.019);
 for(const x of [-.020,0,.020])box(g,[.014,.011,.003],[x,h*.40,d/2+.001],rubber);
 box(g,[.022,h*.55,.005],[0,h*.48,-d/2-.003],steel);box(g,[.026,.009,.009],[0,h*.77,-d/2-.003],dark);
 tube(g,[-w*.26,h,0],[-w*.26,h+.008,0],.007,steel);
 if(!comms){tube(g,[w*.31,h,0],[w*.31,h+(iem?.037:.064),0],.003,rubber);}
 else{for(const x of [-.022,.022])tube(g,[x,h,0],[x,h+.011,0],.006,steel);box(g,[.028,.016,.006],[0,.016,d/2+.004],red);}
 label(g,iem?'MONITOR':comms?'COMMS':'TX',w*.66,.009,[-.008,h*.19,d/2+.003]);
}
function lapel(g:T.Group){
 const lead:P[]=[];for(let i=0;i<=46;i++){const a=i/46*Math.PI*4;lead.push([.042*Math.cos(a),.004,.042*Math.sin(a)]);}curve(g,lead,.0017,rubber);
 tube(g,[-.045,.013,.012],[-.045,.030,.012],.0048,dark);
 box(g,[.017,.006,.007],[-.040,.013,.012],steel);
 tube(g,[.035,.004,-.029],[.054,.004,-.029],.0033,alu);box(g,[.012,.009,.009],[.054,.004,-.029],black);
}
function performerHeadset(g:T.Group){
 const pts:P[]=[];for(let i=0;i<=26;i++){const a=Math.PI*i/26;pts.push([.078*Math.cos(a),.055+.070*Math.sin(a),0]);}curve(g,pts,.00175,cream);
 for(const sign of [-1,1])curve(g,[[sign*.078,.06,0],[sign*.080,.035,.014],[sign*.074,.018,.018],[sign*.067,.014,.007]],.003,cream);
 curve(g,[[-.075,.045,.01],[-.055,.033,.055],[-.027,.025,.085]],.0018,cream);tube(g,[-.028,.025,.085],[-.020,.025,.091],.0036,cream);
}
function earphones(g:T.Group){
 for(const x of [-.020,.020]){const ear=mesh(g,new T.SphereGeometry(.014,16,10),teal,[x,.014,.028]);ear.scale.set(.8,1,.65);tube(g,[x,.018,.035],[x,.020,.043],.005,rubber);curve(g,[[x,.013,.018],[x*1.5,.008,0],[x*.8,.005,-.044],[0,.006,-.061]],.0016,rubber);}
 curve(g,[[0,.006,-.061],[.031,.003,-.07],[.049,.004,-.040],[.028,.004,-.018],[.01,.004,-.052]],.0017,rubber);tube(g,[.010,.004,-.052],[.010,.004,-.068],.003,alu);
}
function paddle(g:T.Group){
 const sh=new T.Shape();sh.moveTo(-.13,.05);sh.lineTo(-.13,.25);sh.lineTo(.085,.21);sh.lineTo(.14,.13);sh.lineTo(.085,.05);sh.closePath();
 mesh(g,new T.ExtrudeGeometry(sh,{depth:.014,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004}),dark,[0,0,-.007]);
 box(g,[.18,.028,.019],[-.018,.052,0],black);tube(g,[.015,.047,0],[.015,.012,0],.008,steel);box(g,[.054,.014,.036],[.015,.009,0],steel);
 label(g,'RF',.058,.032,[-.065,.155,.012]);for(const y of [.085,.217])tube(g,[-.108,y,-.015],[-.108,y,.015],.003,alu);
}
function radio(g:T.Group){
 const w=.061,h=.137,d=.034;box(g,[w,h,d],[0,h/2,0],black);for(const x of [-w/2,w/2])box(g,[.007,.105,.031],[x,.067,0],rubber);
 tube(g,[-.019,h,0],[-.019,h+.105,0],.0042,rubber);tube(g,[.019,h,0],[.019,h+.013,0],.009,black);
 status(g,0,.103,d/2+.002,.040,.017);
 for(let j=0;j<6;j++)for(let i=0;i<8;i++)box(g,[.0023,.0023,.001],[-.019+i*.0055,.043+j*.005,d/2+.0008],dark);
 box(g,[.026,.012,.004],[0,.024,d/2+.003],rubber);box(g,[.007,.033,.019],[-w/2-.004,.083,0],red);
 box(g,[.022,.073,.005],[0,.073,-d/2-.004],steel);
 label(g,'CREW',.041,.012,[-.002,.121,d/2+.003]);
}
function overear(g:T.Group){
 const pts:P[]=[];for(let i=0;i<=32;i++){const a=Math.PI*i/32;pts.push([.088*Math.cos(a),.077+.098*Math.sin(a),0]);}curve(g,pts,.007,black);
 const pad=pts.slice(5,-5);curve(g,pad,.010,rubber);
 for(const x of [-.088,.088]){
  const cup=mesh(g,new T.SphereGeometry(.033,20,12),black,[x,.069,0]);cup.scale.set(.56,1,1.05);
  const seam=donut(g,[x*.88,.069,0],.025,.007,rubber);seam.rotation.y=Math.PI/2;
  tube(g,[x,.099,0],[x,.121,0],.005,steel);
 }
 curve(g,[[-.091,.051,.012],[-.078,.027,.065],[-.039,.021,.098]],.0042,black);
 tube(g,[-.040,.021,.098],[-.024,.021,.108],.006,rubber);
}
function charger(g:T.Group){
 box(g,[.42,.045,.135],[0,.023,0],black);
 for(let j=0;j<6;j++){const x=-.175+j*.07;box(g,[.062,.011,.094],[x,.05,0],dark);box(g,[.054,.012,.070],[x,.053,0],rubber);for(const dx of [-.015,.015])tube(g,[x+dx,.052,-.025],[x+dx,.056,-.025],.0031,gold);tube(g,[x,.025,.067],[x,.025,.070],.0025,green);}
}
function intercomBase(g:T.Group){
 box(g,[.44,.044,.23],[0,.022,-.115],black);box(g,[.48,.044,.009],[0,.022,0],dark);
 for(const x of [-.23,.23])tube(g,[x,.022,.004],[x,.022,.007],.003,alu);
 status(g,-.10,.018,.007,.09,.018);label(g,'CREW INTERCOM',.15,.012,[-.143,.035,.007]);
 for(let i=0;i<5;i++){box(g,[.017,.012,.006],[.005+i*.034,.017,.008],i%2?green:teal);}
 donut(g,[.192,.018,.008],.009,.002,steel);
}
function part(id:string,micFactory:()=>T.Group){
 if(id==='wireless-handheld-mic'){
  const g=micFactory();g.name=id;g.scale.y=1.06;tube(g,[0,.010,0],[0,.092,0],.0145,dark);status(g,0,.078,.014,.017,.013);box(g,[.009,.009,.003],[0,.059,.015],rubber);tube(g,[0,.001,0],[0,.013,0],.014,black);return g;
 }
 const g=new T.Group();g.name=id;
 if(id==='wireless-bodypack-tx')belt(g,false);
 else if(id==='wireless-iem-pack')belt(g,true);
 else if(id==='comms-beltpack')belt(g,false,true);
 else if(id==='wireless-lavalier')lapel(g);
 else if(id==='wireless-headset-mic')performerHeadset(g);
 else if(id==='wireless-rf-paddle')paddle(g);
 else if(id==='wireless-iem-earphones')earphones(g);
 else if(id==='comms-handheld-radio')radio(g);
 else if(id==='comms-sixway-charger')charger(g);
 else if(id==='comms-overear-headset')overear(g);
 else if(id==='comms-base-station')intercomBase(g);
 else throw Error('Unknown wireless part '+id);
 return g;
}
/** Shared small touring case with foam cells, hinges, front latch and corners.
 * Closed cargo and open inspection keep exactly the same footprint. */
function flightcase(id:string,w:number,d:number,h:number,col:string,open:boolean){
 const g=new T.Group();g.name=id;const shell=m(Number.parseInt(col.slice(1),16),.15,.63),lidH=.034;
 box(g,[w,.023,d],[0,.012,0],shell);box(g,[w-.021,.022,d-.022],[0,.025,0],rubber);
 for(const x of [-w/2,w/2]){box(g,[.014,h,d],[x,h/2,0],shell);for(const y of [.008,h-.004])box(g,[.018,.016,d],[x,y,0],alu);}
 for(const z of [-d/2,d/2]){box(g,[w,h,.014],[0,h/2,z],shell);for(const y of [.008,h-.004])box(g,[w,.016,.018],[0,y,z],alu);}
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){tube(g,[x,.012,z],[x,h-.007,z],.010,alu);for(const y of [.01,h])mesh(g,new T.SphereGeometry(.015,12,8),alu,[x,y,z]);}
 for(const x of [-w*.30,w*.30]){box(g,[.041,.043,.012],[x,h-.02,d/2+.007],steel);box(g,[.027,.025,.010],[x,h-.019,d/2+.015],black);}
 box(g,[.090,.023,.010],[0,.036,d/2+.009],dark);tube(g,[-.034,.036,d/2+.017],[.034,.036,d/2+.017],.005,steel);
 for(const x of [-w*.29,w*.29])tube(g,[x-.023,h,-d/2],[x+.023,h,-d/2],.006,alu);
 const lid=new T.Group();lid.position.set(0,h,-d/2);lid.rotation.x=open?-Math.PI*.54:0;
 box(lid,[w,lidH,d],[0,lidH/2,d/2],shell);box(lid,[w-.025,.010,d-.025],[0,-.004,d/2],rubber);
 for(const x of [-w/2,w/2])box(lid,[.015,.014,d],[x,lidH-.004,d/2],alu);
 for(const z of [0,d])box(lid,[w,.014,.015],[0,lidH-.004,z],alu);
 for(const x of [-w/2,w/2])for(const z of [0,d])mesh(lid,new T.SphereGeometry(.013,12,8),alu,[x,lidH,z]);
 g.add(lid);return g;
}
const dims:Record<string,P>={'wireless-performer-case':[.61,.40,.10],'wireless-aerial-case':[.62,.40,.095],'wireless-iem-case':[.52,.33,.095],'comms-radio-case':[.65,.39,.12],'comms-intercom-case':[.64,.44,.11]};
export function buildWirelessArt(id:string,micFactory:()=>T.Group):T.Group{
 if(wirelessPart(id))return part(id,micFactory);
 const c=wirelessCase(id);if(!c)throw Error('Unknown wireless art '+id);const [w,d,h]=dims[c.id],open=id.endsWith('-open'),g=flightcase(id,w,d,h,c.color,open);if(!open)return g;
 // Place each linked component as individual model in the packed inspection view.
 const add=(id:string,x:number,z:number,rotation:P=[0,0,0],scale=1)=>{
  const a=part(id,micFactory);a.rotation.set(...rotation);a.scale.multiplyScalar(scale);const b=new T.Box3().setFromObject(a),center=b.getCenter(new T.Vector3());a.position.set(x-center.x,.04-b.min.y,z-center.z);g.add(a);
 };
 if(c.id==='wireless-performer-case'){
  for(const x of [-.22,-.12])add('wireless-handheld-mic',x,-.035,[Math.PI/2,0,0],.90);
  for(const x of [.022,.13])add('wireless-bodypack-tx',x,-.10,[Math.PI/2,0,0],.80);
  for(const x of [-.22,-.12])add('wireless-lavalier',x,.135,[0,0,0],.73);
  for(const z of [.015,.125])add('wireless-headset-mic',.158,z,[Math.PI/2,0,0],.78);
  box(g,[.014,.035,.36],[-.062,.057,0],rubber);
 }else if(c.id==='wireless-aerial-case'){
  for(const x of [-.147,.147])add('wireless-rf-paddle',x,0,[Math.PI/2,0,0],.88);
  box(g,[.018,.035,.36],[0,.057,0],rubber);
 }else if(c.id==='wireless-iem-case'){
  for(let i=0;i<4;i++){const x=-.174+i*.116;add('wireless-iem-pack',x,-.055,[Math.PI/2,0,0],.80);add('wireless-iem-earphones',x,.092,[0,0,0],.82);}
  box(g,[.48,.026,.014],[0,.05,.028],rubber);
 }else if(c.id==='comms-radio-case'){
  add('comms-sixway-charger',0,-.114,[0,0,0],.98);
  for(let i=0;i<6;i++)add('comms-handheld-radio',-.245+i*.098,.067,[Math.PI/2,0,0],.73);
  box(g,[.60,.030,.014],[0,.054,-.02],rubber);
 }else{
  add('comms-base-station',0,-.135,[0,0,0],.81);
  for(const x of [-.21,.21])add('comms-overear-headset',x,.064,[Math.PI/2,0,0],.82);
  for(const x of [-.052,.052])add('comms-beltpack',x,.087,[Math.PI/2,0,0],.80);
 }
 return g;
}
