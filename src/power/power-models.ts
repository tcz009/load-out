import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const mats=new Map<string,T.MeshStandardMaterial>(),geos=new Map<string,T.BufferGeometry>();
function material(c:string,metal=0,rough=.55){const k=c+metal+rough;let m=mats.get(k);if(!m){m=new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});mats.set(k,m);}return m;}
const steel=material('#8e9eaa',.65,.38),black=material('#1b252f',.08,.64),rubber=material('#151c23',.02,.89),yellow=material('#e2b633',.06,.46),body=material('#d9ddd6',.15,.48);
function mesh(g:T.Object3D,geo:T.BufferGeometry,m:T.Material,p:T.Vector3){const o=new T.Mesh(geo,m);o.position.copy(p);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
function rb(g:T.Object3D,d:[number,number,number],p:[number,number,number],m:T.Material,r=.02){const rr=Math.min(r,...d.map(x=>x/2-.0001));const k=d.join(',')+'|'+rr;let geo=geos.get(k);if(!geo){geo=(rr<=.006||Math.min(...d)<=.014)?new T.BoxGeometry(...d):new RoundedBoxGeometry(...d,1,Math.max(.0001,rr));geos.set(k,geo);}return mesh(g,geo,m,v(...p));}
function cyl(g:T.Object3D,r:number,h:number,p:T.Vector3,m:T.Material,axis:'x'|'y'|'z'='y',seg=14){const key='cyl'+[r,h,seg].join('|');let geo=geos.get(key);if(!geo){geo=new T.CylinderGeometry(r,r,h,seg);geos.set(key,geo);}const o=mesh(g,geo,m,p);if(axis==='x')o.rotation.z=Math.PI/2;if(axis==='z')o.rotation.x=Math.PI/2;return o;}
function bolt(g:T.Object3D,p:T.Vector3,r=.015,axis:'x'|'y'|'z'='y'){return cyl(g,r,.012,p,steel,axis,6);}
function pipe(g:T.Object3D,a:T.Vector3,b:T.Vector3,r=.025,m=steel){const d=b.clone().sub(a);const o=cyl(g,r,d.length(),a.clone().lerp(b,.5),m);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
function strut(g:T.Object3D,a:T.Vector3,b:T.Vector3,w=.06,m=steel){const d=b.clone().sub(a),o=rb(g,[w,d.length(),w],a.clone().lerp(b,.5).toArray() as [number,number,number],m,.005);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
function plate(g:T.Object3D,label:string,w:number,h:number,p:T.Vector3,bg='#172a40',fg='#ffdc6b',yaw=0){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d')!;x.fillStyle=bg;x.fillRect(0,0,512,128);x.fillStyle=fg;x.font='800 54px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText(label,256,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}),p);o.rotation.y=yaw;return o;}
function tyre(g:T.Group,x:number,y:number,z:number,r=.32){cyl(g,r,.22,v(x,y,z),rubber,'z',24);for(const sign of [-1,1]){cyl(g,r*.63,.025,v(x,y,z+sign*.113),steel,'z',18);cyl(g,r*.25,.038,v(x,y,z+sign*.13),black,'z',12);for(let n=0;n<5;n++){const a=n*Math.PI*.4;bolt(g,v(x+Math.cos(a)*r*.43,y+Math.sin(a)*r*.43,z+sign*.138),r*.068,'z');}}}
export function generator(){const g=new T.Group();
 // Render-only generator housing on towable base. No real voltage/terminal layout.
 rb(g,[2.52,.17,1.12],[0,.36,0],black,.034);rb(g,[2.26,1.20,.96],[.06,1.02,0],body,.070);rb(g,[2.32,.08,1.02],[.06,1.65,0],yellow,.024);
 rb(g,[.08,1.08,.88],[-1.072,1.02,0],black,.016);
 for(const z of [-.49,.49]){for(const x of [-.48,.48]){rb(g,[.90,1.00,.026],[x,1.00,z],material('#c0c8c7',.12,.53),.031);rb(g,[.84,.92,.017],[x,1.00,z+Math.sign(z)*.014],body,.025);for(const hx of [x-.39,x+.39]){rb(g,[.043,.13,.035],[hx,.80,z+Math.sign(z)*.035],steel,.008);rb(g,[.043,.13,.035],[hx,1.25,z+Math.sign(z)*.035],steel,.008);}}
 for(let k=0;k<10;k++)rb(g,[.63,.036,.036],[-.48,.66+k*.063,z+Math.sign(z)*.040],black,.006);
 rb(g,[.32,.68,.065],[.54,1.03,z+Math.sign(z)*.04],black,.020);
 for(const y of [.90,1.17])rb(g,[.18,.025,.040],[.54,y,z+Math.sign(z)*.080],steel,.008);plate(g,'EVENT POWER',.73,.18,v(.53,1.43,z+Math.sign(z)*.055),'#172a40','#f7dd6a',z>0?0:Math.PI);}
 for(const z of [-.70,.70]){tyre(g,.43,.31,z);rb(g,[.90,.075,.31],[.43,.66,z],steel,.018);}
 // Trailer drawbar, jockey wheel, coupling and rear corner lights.
 strut(g,v(-1.24,.34,-.40),v(-1.92,.29,0),.095,black);strut(g,v(-1.24,.34,.40),v(-1.92,.29,0),.095,black);rb(g,[.27,.13,.19],[-1.92,.29,0],steel,.035);cyl(g,.055,.37,v(-1.63,.18,.14),steel);tyre(g,-1.63,.085,.14,.079);
 for(const z of [-.45,.45]){rb(g,[.055,.16,.14],[1.29,.42,z],material('#b24135',.08,.5),.014);rb(g,[.06,.045,.14],[1.30,.53,z],yellow,.006);}
 rb(g,[.51,.45,.06],[.17,1.09,.52],black,.026);rb(g,[.36,.15,.032],[.17,1.20,.561],material('#446c78',.18,.4),.009);for(let n=0;n<3;n++)cyl(g,.040,.025,v(.05+n*.12,1.03,.574),n===0?yellow:steel,'z');rb(g,[.26,.065,.028],[.17,.84,.57],material('#8c9da5'),.006);
 return g;}
export function distro(main:boolean=true){const g=new T.Group(),w=main?.83:.58,h=main?.80:.48,d=main?.55:.40;
 rb(g,[w,h,d],[0,h/2,0],black,.045);rb(g,[w-.065,h-.055,.032],[0,h/2,d/2],material('#34434c',.13,.50),.019);
 for(const x of [-w/2+.038,w/2-.038])for(const y of [.06,h-.06]){rb(g,[.082,.085,d+.025],[x,y,0],rubber,.021);bolt(g,v(x,y,d*.52),.010,'z');}
 pipe(g,v(-w*.27,h+.045,0),v(w*.27,h+.045,0),.033,yellow);for(const x of [-w*.27,w*.27])pipe(g,v(x,h-.01,0),v(x,h+.045,0),.027);
 plate(g,main?'SITE DISTRO':'STAGE BOX',w*.73,h*.17,v(0,h*.87,d/2+.029));
 const n=main?3:2;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*w*.27;const col=material(i===0?'#cf5942':i===1?'#3976b0':'#e0b33b',.08,.49);rb(g,[.15,.18,.075],[x,h*.42,d/2+.036],col,.028);cyl(g,.065,.035,v(x,h*.42,d/2+.09),col,'z');rb(g,[.075,.022,.025],[x,h*.51,d/2+.102],steel,.006);}
 rb(g,[w*.69,.11,.040],[0,h*.67,d/2+.035],black,.012);for(let i=0;i<4;i++)rb(g,[w*.11,.063,.025],[(i-1.5)*w*.15,h*.67,d/2+.062],material(i%2?'#6f8d91':'#becbce'),.006);
 return g;}
export function coiledCable(heavy:boolean,band:'red'|'blue'|'yellow'='red'){const g=new T.Group(),r=heavy?.27:.20,th=heavy?.032:.023,c=material(band==='red'?'#bd4539':band==='blue'?'#3778b3':'#dbb03e',.04,.55);
 for(let i=0;i<5;i++){const m=mesh(g,new T.TorusGeometry(r,th,8,30),rubber,v(0,th+i*th*1.4,0));m.rotation.x=-Math.PI/2;}
 for(const x of [-r*.85,r*.85]){const m=mesh(g,new T.TorusGeometry(th*2.4,.014,6,13),c,v(x,.11,0));m.rotation.y=Math.PI/2;}
 for(const sign of [-1,1]){const x=sign*(r+.13);pipe(g,v(sign*r,th,.02),v(x,th,.04),th,rubber);const p=cyl(g,heavy?.073:.056,.16,v(x,th+.029,.04),c,'x');cyl(g,heavy?.068:.051,.035,v(x+sign*.086,th+.029,.04),black,'x');for(let i=0;i<3;i++)cyl(g,heavy?.075:.059,.009,v(x+sign*(-.03+i*.022),th+.029,.04),c,'x');}
 return g;}
export function reel(){const g=new T.Group(),r=.30;for(const x of [-.26,.26]){cyl(g,r,.045,v(x,.35,0),steel,'x',24);cyl(g,.12,.035,v(x,.35,0),black,'x',14);for(let k=0;k<5;k++){const a=k*Math.PI*2/5;bolt(g,v(x,.35+Math.cos(a)*.23,Math.sin(a)*.23),.018,'x');}}
 for(let i=0;i<11;i++){const m=mesh(g,new T.TorusGeometry(.235,.021,8,26),rubber,v(-.225+i*.045,.35,0));m.rotation.y=Math.PI/2;}
 for(const x of [-.31,.31]){pipe(g,v(x,.05,-.30),v(x,.35,0),.031);pipe(g,v(x,.05,.30),v(x,.35,0),.031);pipe(g,v(x,.05,-.30),v(x,.05,.30),.031);}
 pipe(g,v(-.29,.62,0),v(.29,.62,0),.035,yellow);return g;}
export function ramp(open=false){const g=new T.Group(),w=1.02,d=.59,h=.10;const sh=new T.Shape();sh.moveTo(-d/2,0);sh.lineTo(-d*.24,h);sh.lineTo(d*.24,h);sh.lineTo(d/2,0);sh.closePath();const geo=new T.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelSegments:1,bevelSize:.005,bevelThickness:.005});const base=mesh(g,geo,rubber,v(w/2,0,0));base.rotation.y=-Math.PI/2;
 for(let i=0;i<5;i++){const z=(i-2)*.054;rb(g,[w-.035,.013,.035],[0,.109,z],black,.004);}
 const lid=new T.Group();lid.position.set(0,h+.014,-.156);rb(lid,[w-.04,.032,.31],[0,.016,.156],yellow,.010);for(let i=0;i<12;i++){const x=-w/2+.05+i*(w-.10)/11;rb(lid,[.024,.009,.26],[x,.038,.156],material('#ac8526',.06,.61),.002);}
 for(const x of [-.40,.40])rb(lid,[.105,.025,.055],[x,.014,0],black,.006);if(open)lid.rotation.x=-Math.PI*.65;g.add(lid);
 for(const x of [-.49,.49])for(const z of [-.22,.22])rb(g,[.04,.022,.08],[x,.035,z],steel,.006);return g;}
export function cableBasket(){const g=new T.Group();rb(g,[1.16,.13,.82],[0,.07,0],steel,.014);for(const x of [-.52,.52])for(const z of [-.36,.36]){pipe(g,v(x,.12,z),v(x,.66,z),.035);bolt(g,v(x,.67,z),.023);}
 for(const x of [-.52,.52])for(const y of [.15,.37,.65])pipe(g,v(x,y,-.36),v(x,y,.36),.025);
 for(const z of [-.36,.36])for(const y of [.15,.37,.65])pipe(g,v(-.52,y,z),v(.52,y,z),.025);
 for(const x of [-.42,-.21,0,.21,.42]){pipe(g,v(x,.15,-.36),v(x,.65,-.36),.016);pipe(g,v(x,.15,.36),v(x,.65,.36),.016);}
 const a=coiledCable(true,'red'),b=coiledCable(false,'blue'),c=coiledCable(false,'yellow');a.position.set(-.20,.15,0);b.position.set(.25,.15,.12);c.position.set(.25,.31,-.14);g.add(a,b,c);return g;}
