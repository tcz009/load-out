import * as T from 'three';
import {addCylinder} from '../forklift/forklift-rigs';
import {V,canvasTexture} from '../changeover/changeover-venue';
import {at,wrapAngle} from '../plant/forklift-motion';
import {disposePlantTree} from '../plant/native-plant';
import {fuse,paintedMaterial} from '../plant/fuse';
import {welded} from '../render/scene-performance';
import {CABLE,PIECE,PULL,ROAD,PUT,STACK,TRUNK,pickTime,stackY} from './cable-plan';
import type {CableJob,Piece} from './cable-job';
import type {CableStock} from './cable-venue';
/** The kit in people's hands: the trunk with the cable in it, the cable itself, and the ramps. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),smooth=(a:number,b:number,v:number)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u);};
/** How high the top of a ramp piece is, this far from its middle. */
const profile=(across:number,open:number)=>{const d=Math.abs(across),top=open>.3?PIECE.top:PIECE.h;return top*(1-smooth(.15,PIECE.wide/2,d));};
/** The height of the ground somewhere: the grass, or the top of a ramp that is down. */
export function groundAt(x:number,z:number,pieces:readonly Piece[]){let y=0;for(const p of pieces)if(p.at==='laid'&&Math.abs(z-p.z)<PIECE.len/2&&Math.abs(x-p.x)<PIECE.wide/2)y=Math.max(y,profile(x-p.x,p.open));return y;}
/** A tube along a list of points that is redrawn in place, with no new memory. */
const SIDES=6;
class Rope{
 readonly mesh:T.Mesh;private pos:Float32Array;private nor:Float32Array;private side=V();private up=V();private dir=V();
 constructor(private most:number,private r:number,mat:T.Material){
  const g=new T.BufferGeometry();this.pos=new Float32Array(most*SIDES*3);this.nor=new Float32Array(most*SIDES*3);for(const [k,a] of [['position',this.pos],['normal',this.nor]] as const){const b=new T.BufferAttribute(a,3);b.setUsage(T.DynamicDrawUsage);g.setAttribute(k,b);}
  const ix:number[]=[];for(let i=0;i<most-1;i++)for(let k=0;k<SIDES;k++){const a=i*SIDES+k,b=i*SIDES+(k+1)%SIDES;/* Seen from outside. The other way round only the inside of the far wall is drawn, and over the road it looks hollow. */ix.push(a,b,a+SIDES,b,b+SIDES,a+SIDES);}g.setIndex(ix);this.mesh=new T.Mesh(g,mat);this.mesh.frustumCulled=false;this.mesh.castShadow=this.mesh.receiveShadow=true;
 }
 /** Points nearer each other than the cable is thick only fold its skin: those are left out. */
 private line:T.Vector3[]=[];
 draw(all:readonly T.Vector3[]){
  const p=this.line;p.length=0;for(const [i,v] of all.entries()){if(p.length&&v.distanceTo(p[p.length-1])<this.r){if(i<all.length-1)continue;if(p.length>1)p.pop();}p.push(v);}
  const n=Math.min(p.length,this.most);this.mesh.visible=n>1;if(n<2)return;
  for(let i=0;i<n;i++){this.dir.copy(p[Math.min(n-1,i+1)]).sub(p[Math.max(0,i-1)]).normalize();/* The ring is carried along from the last one. Taken from the compass each time, it turns over where the cable goes past upright, and pinches it. */if(!i)this.side.set(this.dir.z,0,-this.dir.x);this.side.addScaledVector(this.dir,-this.side.dot(this.dir));if(this.side.lengthSq()<1e-6)this.side.set(this.dir.y,-this.dir.x,0);this.side.normalize();this.up.crossVectors(this.dir,this.side);for(let k=0;k<SIDES;k++){const a=k/SIDES*Math.PI*2,c=Math.cos(a),s=Math.sin(a),o=(i*SIDES+k)*3;for(const [j,x] of (['x','y','z'] as const).entries()){const d=this.side[x]*c+this.up[x]*s;this.nor[o+j]=d;this.pos[o+j]=p[i][x]+d*this.r;}}}
  const g=this.mesh.geometry;g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;g.setDrawRange(0,(n-1)*SIDES*6);
 }
}
/** One turn of the figure of eight in the trunk, and how many of them the whole length makes. */
const EIGHT=48,LOOPS=16,eight=(u:number,out:T.Vector3)=>{const a=u*Math.PI*2;return out.set(.225*Math.sin(2*a),0,.5*Math.sin(a));};
class Trunk{
 readonly root=new T.Group();private lid=new T.Group();private pile:T.InstancedMesh;private top:T.Mesh;private side=0;private castors:T.Group[]=[];private wheels:T.Object3D[]=[];private roll=0;private badge:T.Texture;
 constructor(rubber:T.Material,art:T.Object3D){
  // The case, as supplied: every part is one painted mesh. The cable drawn in the model stays on the shelf; the job lays its own.
  const paint=paintedMaterial(.5,.16),part=(name:string)=>{const o=art.getObjectByName(name),g=new T.Group();if(!o)throw Error('Cable case art has changed: no '+name);const c=o.clone(true);c.position.set(0,0,0);c.rotation.set(0,0,0);g.add(c);return g;},one=(g:T.Group)=>{fuse(g,paint);return g;};
  this.root.add(one(part('box')));this.lid.add(one(part('lid')));this.root.add(this.lid);
  for(let i=1;i<=4;i++){const c=part('castor-'+i),w=part('wheel-'+i),at=art.getObjectByName('castor-'+i)!.position,hub=art.getObjectByName('wheel-'+i)!.position;c.getObjectByName('wheel-'+i)!.removeFromParent();one(c);one(w).position.copy(hub);c.add(w);c.position.set(at.x,0,at.z);this.root.add(c);this.castors.push(c);this.wheels.push(w);}
  // CABLE, sprayed through a stencil on both long sides.
  const {hx,base,top}=TRUNK;this.badge=canvasTexture(512,160,c=>{c.fillStyle='#e9e4d3';c.font='800 128px system-ui';c.textAlign='center';c.textBaseline='middle';const word=[...'CABLE'],wide=word.map(l=>c.measureText(l).width+10),full=wide.reduce((a,b)=>a+b,0);let x=256-full/2;for(const [i,l] of word.entries()){c.fillText(l,x+wide[i]/2,86);/* The bridges that hold the middles of the letters in. */if('CAB'.includes(l))c.clearRect(x+wide[i]/2-4,0,8,160);x+=wide[i];}});
  for(const s of [-1,1]){const p=new T.Mesh(new T.PlaneGeometry(.44,.1375),new T.MeshStandardMaterial({map:this.badge,transparent:true,roughness:.85,depthWrite:false}));p.position.set(s*(hx+.0008),(base+top)/2+.01,0);p.rotation.y=s*Math.PI/2;p.receiveShadow=true;this.root.add(p);}
  // The pile: one figure of eight after another, each lying a little differently from the last.
  const run=Array.from({length:EIGHT+1},(_,i)=>eight(i/EIGHT,V())),curve=new T.CatmullRomCurve3(run.slice(0,-1),true),g=new T.TubeGeometry(curve,EIGHT,CABLE.r,5,true);this.pile=new T.InstancedMesh(g,rubber,LOOPS);this.pile.castShadow=this.pile.receiveShadow=true;const q=new T.Matrix4();for(let i=0;i<LOOPS;i++)this.pile.setMatrixAt(i,this.bed(i,q));this.pile.frustumCulled=false;this.root.add(this.pile);this.top=new T.Mesh(g.clone(),rubber);this.top.castShadow=true;this.top.matrixAutoUpdate=false;this.root.add(this.top);
 }
 private bed(i:number,m:T.Matrix4){const w=Math.sin(i*2.4)*.055;return m.makeRotationY(w).scale(V(1-.05*(i%3),1,1-.035*((i*2)%3))).setPosition(Math.sin(i*5.1)*.022,TRUNK.base+.055+i*.031,Math.cos(i*3.7)*.03);}
 /** What is left in it, 1 full to 0 empty. Gives back where the cable lifts off the pile. */
 fill(left:number,out:T.Vector3){const n=clamp(left,0,1)*LOOPS,whole=Math.max(0,Math.ceil(n)-1),part=n-whole;this.pile.count=whole;this.top.visible=n>.01;if(n<=.01)return out.set(0,TRUNK.base+.05,0).applyMatrix4(this.root.matrixWorld);const segs=Math.max(1,Math.round(part*EIGHT));this.top.geometry.setDrawRange(0,segs*30);this.bed(whole,this.top.matrix);return eight(segs/EIGHT,out).applyMatrix4(this.top.matrix).applyMatrix4(this.root.matrixWorld);}
 set(x:number,z:number,heading:number,open:number,side:number,moved:number,castor:number){this.root.position.set(x,0,z);this.root.rotation.y=heading;if(side!==this.side){this.side=side;/* Hinged on the side the cable does not come over. */this.lid.position.set(-side*TRUNK.hx,TRUNK.top,0);this.lid.rotation.y=side>0?0:Math.PI;}const u=open*open*(3-2*open);this.lid.children[0].rotation.z=u*1.68;this.roll+=moved/.058;for(const w of this.wheels)w.rotation.x=this.roll;for(const c of this.castors)c.rotation.y=castor;this.root.updateMatrixWorld();}
 dispose(){this.badge.dispose();this.pile.dispose();}
}
/** A ramp piece: the supplied model, with its own lid on its own hinge. */
type Ramp={root:T.Group;lid:T.Object3D;y:number;/** being picked up: from here to the hands */from:T.Vector3;yaw:number;u:number;held:boolean;/** seconds since it left the hands' height, on its way down */down:number};
const SHUT=0,OPEN=-1.8;
/** Setting something down: gently off, one steady speed, gently on to the ground. No fast middle for the knees to catch up with. */
/** Metres of a drawn line from each point to its end, and the point that far from it. */
/** Points of the piece from the pile over the edge of the trunk; the edge itself is the one at EDGE. */
const /** the bed of a ramp, as the model has it, and the middle of a cable with the lid shut on it */BED=.118,SHUT_IN=.08,OVER=15,EDGE=10,/** out of a filled ramp and over to the side of the next takes this long */OUT=.62,/** the tightest it turns, metres across half the bend */TURN=.13;
const measure=(q:readonly T.Vector3[],from:number)=>{const l=new Array<number>(q.length-from).fill(0);for(let i=q.length-2;i>=from;i--)l[i-from]=l[i-from+1]+q[i].distanceTo(q[i+1]);return l;},along=(q:readonly T.Vector3[],l:readonly number[],d:number)=>{if(d>=l[0])return q[0].clone();let i=q.length-2;while(i>0&&l[i]<d)i--;return q[i+1].clone().lerp(q[i],Math.min(1,(d-l[i+1])/Math.max(1e-6,l[i]-l[i+1])));};
const lower=(u:number,a=.25)=>u<=0?0:u>=1?1:u<a?u*u/(2*a*(1-a)):u>1-a?1-(1-u)*(1-u)/(2*a*(1-a)):(u-a/2)/(1-a);
export class CableProps{
 readonly root=new T.Group();private rubber=new T.MeshStandardMaterial({color:0x22262e,roughness:.62});private rope:Rope;private trunk:Trunk;private ramps:Ramp[]=[];private path:T.Vector3[]=[];private tape:T.InstancedMesh;private plug:T.Group;/** under the ramps: it comes on the forks */private pallet:T.Group;private lift=V();private last={x:0,z:0};
 /** where the player's two hands are on the cable, and the feeder's */readonly grip=[V(),V()];readonly fed=[V(),V()];
 constructor(scene:T.Object3D,stock:CableStock){
  scene.add(this.root);this.pallet=stock.put('stack',STACK.x,0,STACK.z,STACK.yaw);this.root.add(this.pallet);this.trunk=new Trunk(this.rubber,stock.art.case);this.root.add(this.trunk.root);this.rope=new Rope(520,CABLE.r,this.rubber);this.root.add(this.rope.mesh);
  // Coloured tape round it every couple of metres: it shows how fast the cable is coming.
  this.tape=new T.InstancedMesh(new T.CylinderGeometry(CABLE.r*1.12,CABLE.r*1.12,.09,8).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0xffb733,roughness:.6}),24);this.tape.frustumCulled=false;this.root.add(this.tape);
  this.plug=new T.Group();const p=new T.Group();addCylinder(p,.034,.16,[0,0,.05],'#b9c2ca',{metal:.8,rough:.3} as never).rotation.x=Math.PI/2;addCylinder(p,.04,.05,[0,0,-.02],'#3a424b').rotation.x=Math.PI/2;this.plug.add(welded(p));this.root.add(this.plug);
  const lidded=(()=>{const src=stock.art.cover;src.updateMatrixWorld(true);let lid:T.Object3D|null=null;src.traverse(o=>{if(!(o instanceof T.Mesh)&&Math.abs(o.position.y-.11)<.02&&Math.abs(o.position.z+.16)<.02&&o.children.length>8)lid=o;});if(!lid)throw Error('Cable ramp art has changed: no lid');const l=lid as T.Object3D,top=new T.Group();for(const c of l.children)top.add(c.clone(true));l.visible=false;const base=src.clone(true);l.visible=true;const gone:T.Object3D[]=[];base.traverse(o=>{if(!o.visible)gone.push(o);});for(const o of gone)o.removeFromParent();return {base:welded(base),top:welded(top)};})();
  for(let i=0;i<4;i++){const root=new T.Group(),b=lidded.base.clone(true),hinge=new T.Group();hinge.position.set(0,.11,-.16);hinge.add(lidded.top.clone(true));root.add(b,hinge);root.traverse(o=>{if(o instanceof T.Mesh&&o.layers.mask){o.castShadow=o.receiveShadow=true;}});this.root.add(root);this.ramps.push({root,lid:hinge,y:stackY(i),from:V(),yaw:0,u:1,held:false,down:9});}
 }
 /** Where a piece's lid edge is, for the hands on it. */
 /** The drawn cable where it passes this z, nearest this x: where a hand takes hold of it. */
 cableAt(x:number,z:number){const q=this.path;let best:T.Vector3|null=null,d=1.3;for(let i=0;i+1<q.length;i++){const a=q[i],b=q[i+1];if((a.z-z)*(b.z-z)>0||a.z===b.z)continue;const p=a.clone().lerp(b,(z-a.z)/(b.z-a.z)),e=Math.abs(p.x-x);if(e<d){d=e;best=p;}}return best??V(x,CABLE.r,z);}
 lidEdge(i:number,side:number){const r=this.ramps[i],y=.02+.02,p=V(side*.24,y,.31);r.lid.updateWorldMatrix(true,false);return r.lid.localToWorld(p);}
 /** The case, and where each ramp piece is drawn. */
 get caseRoot():T.Object3D{return this.trunk.root;}
 get rampRoots():readonly T.Object3D[]{return this.ramps.map(r=>r.root);}
 /** Where the cable lies: on the grass, on the road, over a ramp, or on the bed of one it is in. As the lid comes down over it, it goes down with it. */
 private bed(p:{x:number;z:number},pieces:readonly Piece[]){const c=pieces.find(q=>q.in&&q.at==='laid'&&Math.abs(p.z-q.z)<PIECE.len/2&&Math.abs(p.x-q.x)<.1);return c?SHUT_IN+(BED+CABLE.r-SHUT_IN)*smooth(.1,.45,c.open):Math.max(groundAt(p.x,p.z,pieces),ROAD.y*smooth(-.45,-.15,Math.min(p.z-ROAD.z0,ROAD.z1-p.z)))+CABLE.r;}
 private lidded(x:number,z:number,pieces:readonly Piece[]){return pieces.some(c=>c.in&&c.at==='laid'&&c.open<.1&&Math.abs(z-c.z)<PIECE.len/2&&Math.abs(x-c.x)<.1);}
 pieceY(i:number){return this.ramps[i].y;}
 /** A point on a piece, wherever it is drawn just now. */
 onPiece(i:number,x:number,y:number,z:number){const r=this.ramps[i].root;r.updateWorldMatrix(true,false);return r.localToWorld(V(x,y,z));}
 /** Everything where the job says it is. */
 sync(dt:number,j:CableJob,time:number){
  const s=j.s,pose=j.pose,m=j.trunk,f=j.feed,moved=Math.hypot(pose.x-this.last.x,pose.z-this.last.z);this.trunk.set(pose.x,pose.z,pose.heading,s.lid,f?.side??1,moved<1?moved*(m&&m.speed>=0?1:-1):0,m?m.pose.castor:0);this.last={x:pose.x,z:pose.z};
  const from=this.trunk.fill(j.line?j.line.left/PULL.length:1,this.lift);
  // ---- the ramps
  const load=j.drop&&!j.drop.down?j.drop.pallet:null;this.pallet.position.set(load?.x??STACK.x,load?.y??0,load?.z??STACK.z);
  s.pieces.forEach((p,i)=>{const r=this.ramps[i],held=p.at==='hand'||p.at==='mate',want=p.at==='stack'?stackY(i):held?.86:0;if(held&&!r.held){r.from.copy(r.root.position);r.yaw=r.root.rotation.y;r.u=0;}if(!held&&r.held){r.down=0;r.from.y=r.y;}r.held=held;
   if(held){r.u=Math.min(1,r.u+dt/pickTime(r.from.y));const u=lower(r.u);r.y=r.from.y+(want-r.from.y)*u;r.root.position.set(r.from.x+(p.x-r.from.x)*u,r.y,r.from.z+(p.z-r.from.z)*u);r.root.rotation.y=r.yaw+wrapAngle(p.yaw-r.yaw)*u;}
   else{const on=p.at==='stack'?load:null;r.down+=dt;r.y=p.at==='stack'?want+(on?.y??0):r.down<PUT?want+(r.from.y-want)*(1-lower(r.down/PUT)):want;r.root.position.set(on?.x??p.x,r.y,on?.z??p.z);r.root.rotation.y=p.yaw;}r.lid.rotation.x=SHUT+(OPEN-SHUT)*p.open*p.open*(3-2*p.open);});
  // ---- the cable: up off the pile, over the side, along the ground, and up to the shoulder
  const line=j.line,q=this.path;q.length=0;this.plug.visible=true;
  if(!line||!f){// The end hangs over the edge, ready to be taken.
   if(s.lid>.35&&f){const lip=V(f.lip.x,TRUNK.top+.03,f.lip.z),u=smooth(.35,1,s.lid),g=f.ground;this.bend(q,[from.clone(),V((from.x+lip.x)/2,TRUNK.top+.09,(from.z+lip.z)/2),lip,V(lip.x+(g.x-lip.x)*.24,TRUNK.top-.2,lip.z+(g.z-lip.z)*.24),V(lip.x+(g.x-lip.x)*.3,TRUNK.top-.2-.3*u,lip.z+(g.z-lip.z)*.3)],24);this.rope.draw(q);this.end(q);}
   else{this.rope.mesh.visible=false;this.plug.visible=false;}this.tape.count=0;return;}
  const pts=this.finer(line.pts,s.pieces),n=pts.length-1,lip=V(f.lip.x,TRUNK.top+.035,f.lip.z),reach=j.fed?.5+.5*Math.sin(time*7):0,/* Eased in: the feeder's hands go up and down with it. */hop=.03+(j.fed?(.02+.07*reach)*smooth(0,.15,line.feed):0),g0=pts[Math.min(n,1)];
  /* From right under the edge it would double back on itself: then the top of the arch is further in. */const room=Math.max(1,.3/Math.max(.05,Math.hypot(from.x-lip.x,from.z-lip.z)));
  this.bend(q,[from.clone(),V(lip.x+(from.x-lip.x)/2*room,TRUNK.top+.07+hop,lip.z+(from.z-lip.z)/2*room),lip,V(lip.x+(g0.x-lip.x)*.34,.34,lip.z+(g0.z-lip.z)*.34)],OVER);
  const u=j.taken,sunk=j.sunk,held=s.cable==='pull'||s.cable==='tidy'&&u>0,rise=held?1.1+1.5*line.strain:0,start=q.length,smoothPts:T.Vector3[]=[];let run=0;
  for(let i=n;i>=1;i--){const p=pts[i];if(i<n)run+=Math.hypot(p.x-pts[i+1].x,p.z-pts[i+1].z);const x=this.across(p,s.pieces);let y=this.bed({x,z:p.z},s.pieces);if(run<rise){const u=1-run/rise;y=Math.max(y,(1.36-sunk)*u**(1.5+.6*(1-line.strain)));}if(line.wave!==null){const d=Math.abs(run-line.wave);if(d<1.1)y+=.34*Math.cos(d/1.1*Math.PI/2)**2;}
   if(j.mode==='guide'&&j.at>=0){const c=s.pieces[j.at],d=Math.abs(p.z-c.z);if(d<1.05)y=Math.max(y,CABLE.r+.27*j.raised*Math.cos(d/1.05*Math.PI/2)**2);}/* A lid that is shut holds it down, however high the next bit is lifted. */if(this.lidded(x,p.z,s.pieces))y=this.bed({x,z:p.z},s.pieces);smoothPts.push(V(x,y,p.z));}
  smoothPts.reverse();for(let i=0;i<smoothPts.length;i++){q.push(smoothPts[i]);const a=smoothPts[i],b=smoothPts[i+1],o=smoothPts[i-1]??a,e=smoothPts[i+2]??b;if(b){const m=V((-(o.x+e.x)+9*(a.x+b.x))/16,0,(-(o.z+e.z)+9*(a.z+b.z))/16);m.y=Math.max((a.y+b.y)/2,this.bed(m,s.pieces));q.push(m);}}
  this.bridge(q,start,s.pieces);
  if(held){// Over the shoulder and down the front, with both hands on it.
   const w=j.me,o=(x:number,y:number,z:number)=>{const p=at(w,x,z);return V(p.x,y,p.z);},ground=u<1&&s.cable==='tidy'?q.slice(start).map(p=>V(p.x,this.bed(p,s.pieces),p.z)):null;this.grip[0].copy(o(-.1,1.12,.27));this.grip[1].copy(o(-.03,.93,.27));/* What trails behind goes up to the shoulder from behind it: not past it first and back again. */while(q.length>start+2){const p=q[q.length-1],x=p.x-w.x,z=p.z-w.z;if(Math.hypot(x,z)>.6||x*Math.sin(w.heading)+z*Math.cos(w.heading)<-.22)break;q.pop();}
   this.bend(q,[q.pop()!,o(-.15,Math.max(1.24,1.47-sunk),-.01),o(-.14,Math.max(1.2,1.36-sunk),.17),this.grip[0].clone(),this.grip[1].clone(),o(0,.7,.24)],14);
   if(u<1){/* On its way up from the side of the trunk, or down to the ground: every bit of it goes across, and the hands with it. */const low:T.Vector3[]=ground??[];if(!ground){const g=f.ground;this.bend(low,[lip,V(lip.x+(g.x-lip.x)*.24,TRUNK.top-.2,lip.z+(g.z-lip.z)*.24),V(lip.x+(g.x-lip.x)*.3,TRUNK.top-.5,lip.z+(g.z-lip.z)*.3)],16);}
    const first=ground?start:EDGE/* from the edge of the trunk on, or a bit of it would still hang there on its own */,far=measure(q,first),under=measure(low,0),L=under[0],most=ground?Math.min(far[0],2.6):0,/* This far from the end of it held is that far from the end of it lying: all of it down to the edge of the trunk, or the last bit only. */lies=(d:number)=>ground?d>=most?d-(most-Math.min(L,most*.62)):d*Math.min(L,most*.62)/most:L*(1-Math.exp(-d/L)),put=(p:T.Vector3,d:number)=>p.lerpVectors(along(low,under,lies(d)),p,u);
    /* Which bit of it is in each hand; that same bit stays there. */const seg=new T.Line3(),near=V(),bits=this.grip.map(g=>{let i=start,t=0,b=9;for(let k=start;k+1<q.length;k++){const e=seg.set(q[k],q[k+1]).closestPointToPointParameter(g,true),d=seg.at(e,near).distanceTo(g);if(d<b){b=d;i=k;t=e;}}return {i,t};});
    for(let i=first;i<q.length;i++)put(q[i],far[i-first]);if(ground){/* Going down it meets the grass in a long bend, not in a kink: more so as the hands get lower. `u` is 1 with it still up. */const more=this.round(q,start,bits[0].i,2.2,TURN*(1+smooth(0,.35,1-u)));for(const b of bits)b.i+=more;}else{const more=this.round(q,EDGE-1,bits[0].i);for(const b of bits)b.i+=more;}bits.forEach(({i,t},n)=>this.grip[n].lerpVectors(q[i],q[i+1],t));}}
  if(held&&u>=1)this.round(q,start,q.length-7/* the first hand comes just after this one */);this.rope.draw(this.landed(q,start,s.pieces));this.end(q);
  // Hands on the bit between the pile and the edge, one over the other.
  const on=(u:number,out:T.Vector3)=>{const n=(8+5*u)*OVER/14,i=Math.floor(n);out.lerpVectors(q[i],q[i+1],n-i);};on(.28+.36*reach,this.fed[0]);on(.72-.36*reach,this.fed[1]);
  // The tape marks ride on the cable, so they are counted from the far end back.
  let seen=0,k=0;const M=new T.Matrix4(),Q=new T.Quaternion(),Z=V(0,0,1),d=V();for(let i=q.length-1;i>start&&k<24;i--){d.copy(q[i-1]).sub(q[i]);const l=d.length();if(seen<1.5&&seen+l>=1.5||Math.floor((seen-1.5)/2)!==Math.floor((seen+l-1.5)/2)&&seen>=1.5){M.compose(V().lerpVectors(q[i],q[i-1],.5),Q.setFromUnitVectors(Z,d.normalize()),V(1,1,1));this.tape.setMatrixAt(k++,M);}seen+=l;}this.tape.count=k;this.tape.instanceMatrix.needsUpdate=true;
 }
 /** A cable as thick as a thumb does not fold: wherever it turns tighter than it can, it is drawn out rounder. What is in the hands stays. */
 private ease(q:T.Vector3[],from:number,to:number,turn=TURN){const a=this.legA,b=this.legB;for(let k=0;k<60;k++)for(let i=Math.max(1,from);i<to&&i+1<q.length;i++){a.subVectors(q[i],q[i-1]);b.subVectors(q[i+1],q[i]);const m=a.length(),n=b.length();if(m<1e-4||n<1e-4)continue;const tight=a.angleTo(b)*turn/Math.max(.03,(m+n)/2);if(tight>1){q[i].lerp(a.copy(q[i-1]).lerp(q[i+1],m/(m+n)),Math.min(.5,tight-1));}}}
 /** The last metre and a half up to the hands: its points every five centimetres first, or there are too few of them over the shoulder to be round. How many came in is handed back. */
 private round(q:T.Vector3[],start:number,to:number,long=1.5,turn=TURN){let from=to,l=0;while(from>start+1&&l<long)l+=q[from].distanceTo(q[--from]);if(to-from<4)return 0;const n=Math.max(to-from,Math.ceil(l/.05)),was=q.slice(from,to+1),left=measure(was,0),even:T.Vector3[]=[];for(let i=1;i<n;i++)even.push(along(was,left,left[0]*(1-i/n)));q.splice(from+1,to-from-1,...even);this.ease(q,from+1,from+n,turn);return from+n-to;}
 /** In a ramp that is shut it lies in the channel to the very end, and from there it goes over to where it still lies beside the next: in a long bend, not round a corner. It comes in with the lid. */
 private across(p:{x:number;z:number},pieces:readonly Piece[]){let x=p.x;for(const c of pieces)if(c.in&&c.at==='laid'&&Math.abs(p.x-c.x)<.6){const e=Math.abs(p.z-c.z)-PIECE.len/2;if(e<OUT){const free=smooth(0,OUT,e);x=c.x+(x-c.x)*(free+(1-free)*clamp(c.open,0,1));}}return x;}
 /** Where a line comes out of a filled ramp and goes over to one side: how far past the end of that ramp, or nothing. */
 private past(p:{x:number;z:number},pieces:readonly Piece[]){for(const c of pieces)if(c.in&&c.at==='laid'&&Math.abs(p.x-c.x)<.6){const e=Math.abs(p.z-c.z)-PIECE.len/2;if(e>-.1&&e<OUT+.1&&!pieces.some(o=>o!==c&&o.in&&o.at==='laid'&&Math.abs(p.z-o.z)<PIECE.len/2))return true;}return false;}
 /** The line with more points there, or it would go over in three straight bits. */
 private finer(pts:readonly {x:number;z:number}[],pieces:readonly Piece[]){const out:{x:number;z:number}[]=[];pts.forEach((p,i)=>{out.push(p);const b=pts[i+1];if(!b||!this.past(p,pieces)&&!this.past(b,pieces))return;const n=Math.ceil(Math.hypot(b.x-p.x,b.z-p.z)/.07);for(let k=1;k<n;k++)out.push({x:p.x+(b.x-p.x)*k/n,z:p.z+(b.z-p.z)*k/n});});return out;}
 /** It is too stiff to follow the edge of the next ramp down: it bridges it, and never sinks in. */
 private bridge(q:T.Vector3[],start:number,pieces:readonly Piece[]){for(let i=start+1;i<q.length;i++){if(!this.past(q[i],pieces))continue;let to=i;while(to+1<q.length&&this.past(q[to+1],pieces))to++;for(let k=0;k<4;k++){this.ease(q,i,to);for(let n=i;n<to;n++)q[n].y=Math.max(q[n].y,this.bed(q[n],pieces));}i=to+1;}}
 /** For the drawing only: it comes up out of the pile in a round arch, and where it comes down off the edge and meets the ground it lies down in a bend, not in a corner. */
 private landed(q:readonly T.Vector3[],start:number,pieces:readonly Piece[]){const from=start-2;let to=start,l=0;while(to+1<q.length&&l<.7)l+=q[to].distanceTo(q[++to]);/* The arch out of the pile, up to where the feeder's hands begin: evenly spaced, and round. */const pile=q.slice(0,EDGE),deep=measure(pile,0),m=Math.ceil(deep[0]/.035),arch:T.Vector3[]=[];for(let i=0;i<=m;i++)arch.push(along(pile,deep,deep[0]*(1-i/m)));this.ease(arch,1,m);if(to-start<2||to>q.length-9)return [...arch,...q.slice(EDGE)];const was=q.slice(from,to+1),left=measure(was,0),n=Math.ceil(left[0]/.05),mid:T.Vector3[]=[];for(let i=0;i<=n;i++)mid.push(along(was,left,left[0]*(1-i/n)));for(let k=0;k<4;k++){this.ease(mid,1,n);for(let i=1;i<n;i++)mid[i].y=Math.max(mid[i].y,this.bed(mid[i],pieces));}return [...arch,...q.slice(EDGE,from),...mid,...q.slice(to+1)];}
 private legA=new T.Vector3();private legB=new T.Vector3();
 private bend(into:T.Vector3[],p:T.Vector3[],n:number){const c=new T.CatmullRomCurve3(p,false,'centripetal');for(let i=0;i<=n;i++)into.push(c.getPoint(i/n));}
 private end(q:readonly T.Vector3[]){const a=q[q.length-2],b=q[q.length-1];this.plug.position.copy(b);this.plug.quaternion.setFromUnitVectors(V(0,0,1),b.clone().sub(a).normalize());}
 dispose(){this.trunk.dispose();this.tape.dispose();this.rubber.dispose();disposePlantTree(this.root);}
}
