import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { signalLead,signalCase,type SignalLead } from './signal-cable-kit';
type P=[number,number,number];
const mat=(color:number,metalness=.15,roughness=.58)=>new T.MeshStandardMaterial({color,metalness,roughness});
const black=mat(0x131820,.08,.75),rubber=mat(0x222831,.05,.85),metal=mat(0xb8c2c8,.82,.31),steel=mat(0x6b7983,.65,.43),dark=mat(0x303d49,.48),gold=mat(0xa98c4b,.65),blue=mat(0x276da5,.2),red=mat(0x9e382c,.3);
const v=(a:P)=>new T.Vector3(...a);
function mesh(g:T.Group,geo:T.BufferGeometry,m:T.Material,p:P){const o=new T.Mesh(geo,m);o.position.set(...p);g.add(o);return o;}
function box(g:T.Group,d:P,p:P,m:T.Material=dark){return mesh(g,new RoundedBoxGeometry(...d,2,Math.min(...d)*.12),m,p)}
function tube(g:T.Group,a:P,b:P,r:number,m:T.Material){const pa=v(a),pb=v(b),d=pb.clone().sub(pa),o=mesh(g,new T.CylinderGeometry(r,r,d.length(),16),m,pa.clone().lerp(pb,.5).toArray() as P);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
function ringX(g:T.Group,x:number,r:number,t:number,m:T.Material){const o=mesh(g,new T.TorusGeometry(r,t,6,24),m,[x,0,0]);o.rotation.y=Math.PI/2;return o;}
function cable(g:T.Group,pts:P[],r:number,m=black){const curve=new T.CatmullRomCurve3(pts.map(v));return mesh(g,new T.TubeGeometry(curve,Math.min(220,Math.max(16,pts.length*2)),r,8,false),m,[0,0,0]);}
function end(type:string,tag:T.Material,female=false):T.Group {
 const g=new T.Group(),c=(a:number,b:number,r:number,m:T.Material)=>tube(g,[a,0,0],[b,0,0],r,m);
 if(type==='trs'){
  c(0,.018,.005,rubber);c(.018,.043,.008,steel);c(.043,.063,.0035,metal);c(.063,.070,.003,gold);ringX(g,.050,.0035,.0009,rubber);ringX(g,.058,.0035,.0009,rubber);
 }else if(type==='hdmi'||type==='network'){
  c(0,.015,.0046,rubber);box(g,[.030,.018,.028],[.021,0,0],black);box(g,[.010,.012,.018],[.040,0,0],metal);box(g,[.012,.009,.012],[.048,0,0],dark);
  if(type==='network'){c(.011,.033,.014,steel);ringX(g,.029,.013,.002,tag);box(g,[.010,.011,.013],[.045,0,0],dark);}
  else box(g,[.007,.018,.029],[.030,0,0],tag);
 }else if(type==='sdi'){
  c(0,.016,.005,rubber);c(.016,.037,.010,metal);ringX(g,.029,.010,.002,tag);c(.035,.048,.0075,steel);c(.048,.055,.0035,metal);
 }else{
  const large=type==='multipin'||type==='loom',r=large?.021:type==='speaker'||type==='power'?.013:.0105;
  c(0,.017,r*.57,rubber);c(.015,.041,r,black);ringX(g,.030,r,.0024,tag);
  c(.041,.057,r*1.02,metal);ringX(g,.052,r*.94,.0019,steel);
  if(type==='speaker'||type==='power'){c(.037,.054,r*1.04,blue);c(.052,.063,r*.71,black);box(g,[.010,.006,.007],[.037,r*.94,0],steel);}
  else{
   c(.055,.058,r*.78,black);
   const count=type==='dmx'?5:large?8:3;
   for(let i=0;i<count;i++){const a=i*Math.PI*2/count,y=Math.cos(a)*r*.42,z=Math.sin(a)*r*.42;tube(g,[.057,y,z],[female?.058:.062,y,z],r*.085,female?dark:gold);}
   box(g,[.013,.004,.006],[.033,r+.002,0],steel);
  }
 }
 return g;
}
function fitEnd(g:T.Group,type:string,tag:T.Material,point:P,dir:P,scale=1,female=false){
 const e=end(type,tag,female);e.position.set(...point);e.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),v(dir).normalize());e.scale.setScalar(scale);g.add(e);
}
function coil(lead:SignalLead){
 const g=new T.Group();g.name=lead.id;
 const heavy=lead.connector==='multipin'||lead.connector==='loom',rad=heavy?.118:.092,t=heavy?.0065:.0042,tag=mat(Number.parseInt(lead.color.slice(1),16),.1,.64);
 const pts:P[]=[[-rad-.08,t,0]];const turns=4.5,n=112;
 for(let i=0;i<=n;i++){const a=Math.PI+turns*Math.PI*2*i/n,rr=rad+t*2.1*(i/n*turns);pts.push([rr*Math.cos(a),t+.003*(i/n*turns),rr*Math.sin(a)]);}
 const last=pts[pts.length-1];pts.push([last[0]+.075,last[1],.005]);cable(g,pts,t);
 for(const z of [-rad-t*4,rad+t*4]){box(g,[.026,.008,t*11],[0,t+.014,z],tag);box(g,[.025,.004,.025],[0,t+.019,z],rubber);}
 fitEnd(g,lead.connector==='loom'?'multipin':lead.connector,tag,pts[0],[-1,0,0],heavy?1.1:1,true);
 if(lead.connector==='loom'){
  for(let i=0;i<4;i++){const off=(i-1.5)*.025,tip:P=[last[0]+.15,.01,off];cable(g,[pts[pts.length-1],[last[0]+.10,.019,off*.6],tip],.0038);fitEnd(g,'xlr',tag,tip,[1,0,0],.7,false);}
 }else fitEnd(g,lead.connector,tag,pts[pts.length-1],[1,0,0],heavy?1.1:1,false);
 return g;
}
function fibre(lead:SignalLead){
 const g=new T.Group();g.name=lead.id;const tag=mat(Number.parseInt(lead.color.slice(1),16),.2,.6),r=.145,axisY=.168;
 tube(g,[-.092,axisY,0],[.092,axisY,0],.097,black);
 for(const x of [-.10,.10]){tube(g,[x-.009,axisY,0],[x+.009,axisY,0],r,steel);tube(g,[x-.011,axisY,0],[x+.011,axisY,0],.045,dark);for(let i=0;i<6;i++){const a=i*Math.PI/3;tube(g,[x-.012,axisY+Math.cos(a)*.095,Math.sin(a)*.095],[x+.012,axisY+Math.cos(a)*.095,Math.sin(a)*.095],.007,rubber);}}
 for(let i=0;i<17;i++){const x=-.080+i*.010;const o=ringX(g,x,.110,.0043,black);o.position.y=axisY;const p=ringX(g,x,.121,.004,black);p.position.y=axisY;}
 for(const x of [-.13,.13]){
  tube(g,[x,.016,-.115],[x,.016,.115],.012,steel);tube(g,[x,.016,-.10],[x,.29,-.035],.010,steel);
  box(g,[.07,.018,.077],[x,.009,-.10],rubber);
 }
 tube(g,[-.13,.30,-.035],[.13,.30,-.035],.012,steel);box(g,[.13,.024,.026],[0,.30,-.035],rubber);
 tube(g,[.115,axisY+.059,.04],[.15,axisY+.059,.04],.010,alu);
 tube(g,[.15,axisY+.059,.04],[.15,axisY+.10,.04],.013,black);
 cable(g,[[.06,.16,.11],[.105,.09,.16],[.17,.025,.15],[.205,.02,.12]],.0045);fitEnd(g,'network',tag,[.205,.02,.12],[1,0,0],.9);
 return g;
}
const alu=metal;
function trunk(id:string,col:string,open:boolean){
 const g=new T.Group(),w=.78,d=.50,h=.21,shell=mat(Number.parseInt(col.slice(1),16),.25,.60);g.name=id;
 box(g,[w,.052,d],[0,.073,0],shell);
 box(g,[w-.02,.022,d-.02],[0,.102,0],rubber);
 for(const x of [-w/2,w/2]){box(g,[.022,h,d],[x,.07+h/2,0],shell);for(const y of [.065,.07+h])box(g,[.026,.024,d],[x,y,0],metal);}
 for(const z of [-d/2,d/2]){box(g,[w,h,.02],[0,.07+h/2,z],shell);for(const y of [.065,.07+h])box(g,[w,.024,.026],[0,y,z],metal);}
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){
  for(const y of [.065,.07+h])mesh(g,new T.SphereGeometry(.023,12,10),metal,[x,y,z]);
  tube(g,[x,.076,z],[x,h+.07,z],.013,metal);
  box(g,[.063,.020,.063],[x*.85,.045,z*.80],steel);
  tube(g,[x*.85-.012,.027,z*.80],[x*.85+.012,.027,z*.80],.026,rubber);
 }
 for(const x of [-w*.29,w*.29]){box(g,[.053,.063,.015],[x,.07+h-.025,d/2+.009],metal);box(g,[.035,.034,.019],[x,.07+h-.026,d/2+.017],black);}
 for(const x of [-w/2,w/2]){box(g,[.012,.045,.105],[x,.15,0],black);tube(g,[x*1.03,.15,-.041],[x*1.03,.15,.041],.008,metal);}
 const lid=new T.Group();lid.position.set(0,.07+h,-d/2);lid.rotation.x=open?-Math.PI*.54:0;
 box(lid,[w,.04,d],[0,.02,d/2],shell);box(lid,[w-.045,.012,d-.045],[0,-.004,d/2],rubber);
 for(const x of [-w/2,w/2])box(lid,[.025,.024,d],[x,.035,d/2],metal);
 for(const z of [0,d])box(lid,[w,.024,.025],[0,.035,z],metal);
 for(const x of [-w/2,w/2])for(const z of [0,d])mesh(lid,new T.SphereGeometry(.019,12,8),metal,[x,.04,z]);
 g.add(lid);return g;
}
function parts(id:string){const lead=signalLead(id);if(!lead)throw Error('Unknown signal lead '+id);return lead.connector==='fibre'?fibre(lead):coil(lead);}
export function buildSignalArt(id:string):T.Group{
 const item=signalLead(id);if(item)return parts(id);
 const c=signalCase(id);if(!c)throw Error('Unknown signal equipment '+id);
 const open=id.endsWith('-open'),g=trunk(id,c.color,open);if(!open)return g;
 box(g,[.73,.026,.46],[0,.201,0],rubber);
 let idx=0;
 for(const entry of c.contents)for(let n=0;n<entry.count;n++){
  const model=parts(entry.componentId),b=new T.Box3().setFromObject(model),size=b.getSize(new T.Vector3()),centre=b.getCenter(new T.Vector3());
  model.position.sub(new T.Vector3(centre.x,b.min.y,centre.z));
  const wrap=new T.Group();wrap.add(model);
  if(entry.componentId==='signal-fibre-reel'){wrap.scale.setScalar(.58);wrap.rotation.z=Math.PI/2;const fit=new T.Box3().setFromObject(wrap);wrap.position.set(.26-(fit.min.x+fit.max.x)/2,.213-fit.min.y,.055-(fit.min.z+fit.max.z)/2);}
  else if(c.family==='video'){const i=idx;wrap.scale.setScalar(Math.min(.58,.20/Math.max(size.x,size.z)));wrap.position.set(-.25+(i%2)*.22,.219+Math.floor(i/4)*.019,-.135+Math.floor(i%4/2)*.22);}
  else{
   wrap.scale.setScalar(Math.min(.60,.22/Math.max(size.x,size.z)));
   wrap.position.set(-.25+(idx%3)*.25,.219+Math.floor(idx/6)*.019,-.12+Math.floor((idx%6)/3)*.24);
  }
  g.add(wrap);idx++;
 }
 return g;
}
