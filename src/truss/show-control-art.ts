import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONTROL_U,CONTROL_RACK_BASE,controlUnit,controlRack,controlSlots,type ControlUnit,type ControlRack } from './show-control-kit';
type V=[number,number,number];
const mat=(color:number,metalness=.25,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness});
const body=mat(0x22262c,.48),face=mat(0x141a20,.42),alu=mat(0xaab6bb,.8,.32),rib=mat(0x353f49,.6),black=mat(0x0a0e12,.1,.8),steel=mat(0x616f7a,.75),rubber=mat(0x12161b,.03,.9),yellow=mat(0xd9aa41,.55),red=mat(0xb53c2c,.35),green=new T.MeshStandardMaterial({color:0x128b54,emissive:0x05692f,emissiveIntensity:.65}),blue=new T.MeshStandardMaterial({color:0x367ca5,emissive:0x135b86,emissiveIntensity:.5}),screen=mat(0x193b4e,.2,.25);
const v=(p:V)=>new T.Vector3(...p);
function mesh(g:T.Group,geo:T.BufferGeometry,m:T.Material,p:V){const o=new T.Mesh(geo,m);o.position.set(...p);g.add(o);return o;}
function box(g:T.Group,d:V,p:V,m:T.Material=body){return mesh(g,new RoundedBoxGeometry(...d,2,Math.min(...d)*.14),m,p)}
function cyl(g:T.Group,r:number,len:number,p:V,m:T.Material,axis:'z'|'x'|'y'='z'){const o=mesh(g,new T.CylinderGeometry(r,r,len,16),m,p);if(axis==='z')o.rotation.x=Math.PI/2;if(axis==='x')o.rotation.z=Math.PI/2;return o;}
function ring(g:T.Group,r:number,t:number,p:V,m:T.Material=steel){return mesh(g,new T.TorusGeometry(r,t,6,18),m,p);}
function beam(g:T.Group,a:V,b:V,r:number,m:T.Material){const pa=v(a),pb=v(b),d=pb.clone().sub(pa),o=mesh(g,new T.CylinderGeometry(r,r,d.length(),10),m,pa.clone().lerp(pb,.5).toArray() as V);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
function label(g:T.Group,str:string,w:number,h:number,p:V,color='#dbe5eb'){
 const cv=document.createElement('canvas');cv.width=512;cv.height=96;const c=cv.getContext('2d')!;c.fillStyle='#151c22';c.fillRect(0,0,512,96);c.font='bold 54px sans-serif';c.fillStyle=color;c.textAlign='left';c.textBaseline='middle';c.fillText(str,12,48,490);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
 return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),p);
}
function display(g:T.Group,x:number,y:number,z:number,w:number,h:number,style:'meter'|'lines'|'matrix'='lines'){
 box(g,[w+.006,h+.004,.006],[x,y,z],black);box(g,[w,h,.003],[x,y,z+.005],screen);
 for(let i=0;i<5;i++){
   const left=x-w*.38+i*w*.15;
   if(style==='meter'){const h2=h*(.23+.10*(i%4));box(g,[w*.095,h2,.001],[left,y-h*.35+h2*.5,z+.007],i===4?yellow:green);}
   else if(style==='matrix')for(let j=0;j<3;j++)box(g,[w*.09,h*.15,.001],[left,y-h*.23+j*h*.23,z+.007],(i+j)%4===0?yellow:blue);
   else box(g,[w*.1,h*.17,.001],[left,y+(i%2?.15:-.13)*h,z+.008],blue);
 }
}
function knob(g:T.Group,x:number,y:number,z:number,r=.010){cyl(g,r,.010,[x,y,z],black);cyl(g,r*.85,.003,[x,y,z+.006],steel);box(g,[r*.17,r*.65,.001],[x,y+r*.32,z+.008],alu);}
function socket(g:T.Group,x:number,y:number,z:number,r=.010){
 ring(g,r,.0018,[x,y,z],steel);cyl(g,r*.82,.003,[x,y,z-.001],black);
 for(const a of [0,2*Math.PI/3,4*Math.PI/3])cyl(g,r*.11,.001,[x+Math.cos(a)*r*.35,y+Math.sin(a)*r*.35,z+.002],alu);
}
function squarePort(g:T.Group,x:number,y:number,z:number,w=.017,h=.014){box(g,[w,h,.004],[x,y,z],steel);box(g,[w*.78,h*.70,.003],[x,y,z+.0025],black);box(g,[w*.50,.002,.001],[x,y+h*.20,z+.004],yellow);}
function vents(g:T.Group,x:number,y:number,z:number,w:number,h:number){for(let j=0;j<4;j++)for(let i=0;i<9;i++)box(g,[w/12,h/10,.001],[x-w*.42+i*w*.105,y-h*.33+j*h*.22,z],black);}
function keys(g:T.Group,x:number,y:number,z:number,count:number,step=.018){for(let i=0;i<count;i++){box(g,[.011,.009,.006],[x+i*step,y,z],i%4===0?yellow:i%3===0?blue:rib);}}
function unitModel(unit:ControlUnit,withText=true):T.Group{
 const g=new T.Group();g.name=unit.id;const h=unit.u*CONTROL_U-.003,d=unit.depth,z=.008;const mid=h/2;
 box(g,[.437,h,d],[0,mid,-d/2],body);
 box(g,[.482,h,.009],[0,mid,0],face);
 for(const x of [-.232,.232])for(const y of [.009,h-.009])cyl(g,.0032,.003,[x,y,.006],alu);
 for(let i=0;i<8;i++)box(g,[.007,.002,.039],[-.15+i*.044,h+.0003,-d*.52],rib);
 // Rear of every model is modelled, not just a front-panel image.
 for(let i=0;i<6;i++)socket(g,-.16+i*.055,mid,-d-.005,.009);
 box(g,[.032,.022,.006],[.19,mid,-d-.005],black);
 const title=unit.short.toUpperCase();if(withText)label(g,title,.127,.013,[-.152,h-.0095,z+.002]);
 const y=mid-.005;
 switch(unit.id){
 case 'control-radio-receiver':
   display(g,-.083,y,z,.088,.021,'meter');display(g,.061,y,z,.088,.021,'meter');knob(g,.177,y,z,.008);cyl(g,.006,.006,[-.204,y,z],alu);cyl(g,.006,.006,[.21,y,z],alu);break;
 case 'control-iem-transmitter':
   display(g,-.036,y,z,.15,.021,'meter');knob(g,.112,y,z);socket(g,.174,y,z,.007);cyl(g,.003,.003,[.204,y,z],green);break;
 case 'control-audio-dsp':
   display(g,-.064,y,z,.135,.021,'lines');keys(g,.03,y,z,4,.023);knob(g,.16,y,z);cyl(g,.004,.004,[.204,y,z],green);break;
 case 'control-power-amplifier':
   vents(g,-.13,mid,z,.17,.054);vents(g,.13,mid,z,.17,.054);knob(g,-.028,mid-.012,z,.013);knob(g,.028,mid-.012,z,.013);for(let i=0;i<5;i++)cyl(g,.0025,.002,[0,.016+i*.011,z],i===4?yellow:green);break;
 case 'control-digital-stagebox':
   for(let j=0;j<2;j++)for(let i=0;i<8;i++)socket(g,-.181+i*.049,.021+j*.035,z,.012);squarePort(g,.207,.021,z,.017,.016);cyl(g,.003,.002,[.207,.050,z],green);break;
 case 'control-dmx-splitter':
   for(let i=0;i<8;i++)socket(g,-.175+i*.049,y,z,.010);break;
 case 'control-lighting-node':
   display(g,-.115,y,z,.071,.021);for(let i=0;i<6;i++){squarePort(g,-.045+i*.044,y,z);cyl(g,.002,.002,[-.045+i*.044,y+.010,z],green);}break;
 case 'control-dimmer-rack-unit':
   display(g,-.15,mid,z,.09,.032,'meter');for(let i=0;i<6;i++){knob(g,-.067+i*.051,mid-.010,z,.010);cyl(g,.003,.002,[-.067+i*.051,mid+.016,z],green);}break;
 case 'control-motor-controller':
   cyl(g,.017,.010,[-.167,mid,z],yellow);cyl(g,.013,.016,[-.167,mid,z+.008],red);
   for(let i=0;i<4;i++){knob(g,-.092+i*.066,mid-.009,z,.011);keys(g,-.097+i*.066,mid+.016,z,1);}cyl(g,.005,.003,[.196,mid,z],green);break;
 case 'control-led-processor':
   display(g,-.064,y,z,.13,.024,'matrix');keys(g,.029,y,z,4,.024);knob(g,.172,y,z);break;
 case 'control-media-server':
   vents(g,-.15,mid,z,.13,.055);for(let i=0;i<4;i++)box(g,[.045,.052,.005],[-.045+i*.052,mid,z],rib);cyl(g,.009,.005,[.194,mid,z],blue);break;
 case 'control-vision-switcher':
   keys(g,-.175,y,z,12,.025);display(g,.171,y,z,.08,.021,'matrix');break;
 case 'control-fibre-converter':
   display(g,-.143,y,z,.08,.021);for(let i=0;i<6;i++){squarePort(g,-.038+i*.041,y,z,.018,.011);cyl(g,.002,.002,[-.038+i*.041,y+.010,z],green);}break;
 }
 return g;
}
/** Empty rack chassis is shared by the open/closed case and the gameplay rack.
 * Module faces remain on the same rack rails and at the same slot height. */
export function rackChassis(rack:ControlRack,closed=false):T.Group{
 const g=new T.Group();g.name=rack.id;const w=.57,d=.53,h=rack.capacity*CONTROL_U+CONTROL_RACK_BASE+.048;
 const shell=mat(Number.parseInt(rack.color.slice(1),16),.20,.64);
 const z=-.245;
 box(g,[w,.026,d],[0,.049,z],shell);box(g,[w,.025,d],[0,h,z],shell);
 for(const x of [-w/2,w/2])box(g,[.022,h-.045,d],[x,(h+.05)/2,z],shell);
 for(const x of [-w/2,w/2])for(const y of [.052,h])box(g,[.023,.020,d],[x,y,z],alu);
 for(const y of [.052,h])for(const zz of [-.51,.02])box(g,[w,.021,.026],[0,y,zz],alu);
 for(const x of [-w/2,w/2])for(const zz of [-.51,.02]){
  beam(g,[x,.055,zz],[x,h,zz],.012,alu);
  for(const y of [.053,h])mesh(g,new T.SphereGeometry(.020,12,8),alu,[x,y,zz]);
 }
 for(const x of [-.24,.24])for(const zz of [-.43,-.045]){
  box(g,[.045,.014,.045],[x,.037,zz],steel);cyl(g,.022,.024,[x,.019,zz],rubber,'x');cyl(g,.009,.027,[x,.019,zz],alu,'x');
 }
 // Actual mounting rails and hole pattern.
 for(const x of [-.235,.235]){box(g,[.017,rack.capacity*CONTROL_U,.012],[x,CONTROL_RACK_BASE+rack.capacity*CONTROL_U/2,-.002],steel);
  for(let n=0;n<rack.capacity*3;n++)cyl(g,.0028,.002,[x,CONTROL_RACK_BASE+.008+n*CONTROL_U/3,.006],black);
 }
 for(const x of [-w/2,w/2]){box(g,[.013,.045,.095],[x,(h+.05)/2,z],black);beam(g,[x*1.025,(h+.05)/2,z-.035],[x*1.025,(h+.05)/2,z+.035],.006,alu);}
 if(closed){
  for(const zz of [.034,-.529]){
   box(g,[w,h-.05,.032],[0,(h+.05)/2,zz],black);
   for(const y of [.052,h])box(g,[w,.020,.032],[0,y,zz],alu);
   for(const x of [-w/2,w/2]){box(g,[.022,h-.045,.032],[x,(h+.05)/2,zz],alu);box(g,[.027,.044,.016],[x*.84,(h+.05)/2,zz+(zz>0?.021:-.021)],steel);}
  }
 }
 return g;
}
export function buildControlArt(id:string):T.Group{
 const unit=controlUnit(id);if(unit)return unitModel(unit);
 const rack=controlRack(id);if(!rack)throw Error('Unknown control rack '+id);
 const open=id.endsWith('-open'),g=rackChassis(rack,!open);
 if(open)for(const slot of controlSlots(rack)){const model=unitModel(slot.unit);model.position.y=slot.at;g.add(model);}
 return g;
}
