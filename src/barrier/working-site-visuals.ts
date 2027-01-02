import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';
import {djArmUp} from './working-site-stage-motion';
import {FESTIVAL_IN,FESTIVAL_OUT,FESTIVAL_EDGE_X,FESTIVAL_RIGID_ROUTE,FESTIVAL_ENTRY_INNER_X,FESTIVAL_ENTRY_LANES,FESTIVAL_ENTRY_QUEUE_END,festivalEntryLane,entryLeafFraction} from './working-site-access-plan';
export {FESTIVAL_IN,FESTIVAL_OUT,FESTIVAL_EDGE_X,FESTIVAL_RIGID_ROUTE} from './working-site-access-plan';

export const FESTIVAL_PIT_GUESTS=144;
export const FESTIVAL_GENERAL_GUESTS=72;
export const FESTIVAL_GUESTS=FESTIVAL_PIT_GUESTS+FESTIVAL_GENERAL_GUESTS;
export const festivalAdmissionStart=(i:number)=>i*.075;
// Decorative vendor plaza outside the central public viewing field.
export const FESTIVAL_VENDORS=[['festival-burger-van',36.5,22.5],['festival-chips-trailer',40,16],['festival-bar-trailer',34,16],['medical-tent',34,-16],['medical-ambulance',39,-24],['crew-security-cabin',35,31],['power-generator-trailer',16,-29]] as const;
const hash = (n:number) => {const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
const ease = (x:number) => {x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
/** The outer signs and actual fence openings share these fictional art coordinates.
 * This is animation choreography, not a capacity, crowd-flow or safety model. */
// Truck world origin is the left bed edge; centreX is the actual scaled body centre.
// This authored swept envelope only keeps decorative game art out of the animation.
export const FESTIVAL_TREE_CANOPY_RADIUS=3.6;
export function festivalRigidFenceOpening(x:number){return Math.abs(x-FESTIVAL_RIGID_ROUTE.centerX)<FESTIVAL_RIGID_ROUTE.halfWidth+1.2;}
const PIT_GATE={x:11.707106781186546,z:-.7928932188134539};
const CONNECTOR={x:31,z:-12.0};
export const FESTIVAL_PUBLIC_WALKWAYS=[
 [PIT_GATE,{x:17,z:PIT_GATE.z},{x:27.5,z:-12},CONNECTOR],
 [CONNECTOR,{x:32.5,z:-4.5},{x:36,z:FESTIVAL_IN.z},FESTIVAL_IN,{x:FESTIVAL_EDGE_X,z:FESTIVAL_IN.z}],
 [CONNECTOR,{x:38,z:FESTIVAL_OUT.z},FESTIVAL_OUT,{x:FESTIVAL_EDGE_X,z:FESTIVAL_OUT.z}],
 [{x:17,z:PIT_GATE.z},{x:14.4,z:13.3},{x:-14.4,z:13.3}],
] as const;
const EXIT_SPEED=5.8,ENTRY_SPEED=7.2;
export function festivalFenceOpening(z:number){return Math.abs(z-FESTIVAL_IN.z)<2.35||Math.abs(z-FESTIVAL_OUT.z)<2.35;}
type Point={x:number;z:number};
type Route={points:Point[];lengths:number[];total:number};
const point=(x:number,z:number):Point=>({x,z});
function route(points:Point[]):Route{
 const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 return {points,lengths,total:lengths.at(-1)!};
}
function along(r:Route,distance:number){
 const d=T.MathUtils.clamp(distance,0,r.total);let segment=0;
 while(segment<r.points.length-2&&d>r.lengths[segment+1])segment++;
 const a=r.points[segment],b=r.points[segment+1],t=(d-r.lengths[segment])/Math.max(1e-8,r.lengths[segment+1]-r.lengths[segment]);
 return {x:T.MathUtils.lerp(a.x,b.x,t),z:T.MathUtils.lerp(a.z,b.z,t),yaw:Math.atan2(b.x-a.x,b.z-a.z),segment};
}
/** General viewers have their own standing area beyond the closed Mojo
 * drawing. They use a separate branch around its rear, not across it. */
export function festivalGuestStanding(i:number):Point&{zone:'pit'|'general'}{
 if(i<FESTIVAL_PIT_GUESTS){const col=i%12,row=Math.floor(i/12);return {x:-8.65+col*1.57+(hash(i+2)-.5)*.23,z:-10.8+row*1.30+(hash(i+7)-.5)*.27,zone:'pit'};}
 const j=i-FESTIVAL_PIT_GUESTS;
 if(j<48){const col=j%12,row=Math.floor(j/12);return {x:-9.8+col*1.78+(hash(i+2)-.5)*.20,z:14.1+row*1.15+(hash(i+7)-.5)*.18,zone:'general'};}
 const k=j-48,side=k<12?1:-1,row=Math.floor((k%12)/2),column=k%2;
 return {x:side*(13.85+column*1.45)+(hash(i+2)-.5)*.18,z:[-10,-7,-4.4,3,6,9][row]+(hash(i+7)-.5)*.18,zone:'general'};
}
function guestRoutes(i:number){
 const standing=festivalGuestStanding(i),zone=standing.zone,col=i%12,row=Math.floor(i/12);
 const gateLane=(i%3-1)*.48,outerLane=(i%5-2)*.48,narrowLane=(i%3-1)*.20;
 const connector=point(CONNECTOR.x,CONNECTOR.z+narrowLane),fork=point(17,PIT_GATE.z+gateLane);
 // Both areas share the signed crossing to the outer portals, but general
 // viewers go around the rear of the closed drawing instead of through Mojo.
 const common=[connector,point(27.5,-12+narrowLane),fork];
 const branch=zone==='pit'?[point(PIT_GATE.x,PIT_GATE.z+gateLane),point(10.35,PIT_GATE.z+gateLane)]
   :standing.x>12?[point(16.75,standing.z)]
   :standing.x< -12?[point(14.4,13.3+gateLane*.35),point(-14.4,13.3+gateLane*.35)]
   :[point(14.4,13.3+gateLane*.35),point(standing.x,13.3+gateLane*.35)];
 const inside=[...common,...branch];
 const lane=festivalEntryLane(i);const entrance=[point(FESTIVAL_EDGE_X+.65,lane.walkZ),point(FESTIVAL_ENTRY_QUEUE_END+.65,lane.walkZ),point(FESTIVAL_IN.x,lane.walkZ),point(FESTIVAL_ENTRY_INNER_X,lane.walkZ),point(36,FESTIVAL_IN.z+outerLane),point(32.5,-4.5+narrowLane)];
 const exit=[point(38,FESTIVAL_OUT.z+outerLane),point(FESTIVAL_OUT.x,FESTIVAL_OUT.z+outerLane),point(FESTIVAL_EDGE_X+.65,FESTIVAL_OUT.z+outerLane)];
 const inbound=route([...entrance,...inside,standing]);
 const outbound=route([standing,...inside.slice().reverse(),...exit]);
 const delay=zone==='pit'?((11-col)*12+row)*.039:((i-FESTIVAL_PIT_GUESTS)%12)*.12+(standing.x>0?.7:0);
 return {inbound,outbound,exit,delay,zone,connectorIndex:entrance.length,entryClearDistance:inbound.lengths[3]};
}

const routes=Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestRoutes(i));
/** Keep the original audience standing layout, but show it entering from
 * the outer IN arch and traversing the actual installed pit access gate. */
export function guestPosition(i:number,showTime:number,reduced=false) {
 const r=routes[i].inbound,elapsed=showTime-festivalAdmissionStart(i);
 const d=T.MathUtils.clamp(elapsed*ENTRY_SPEED,0,r.total),p=along(r,d),t=d/r.total;
 return {...p,zone:routes[i].zone,visible:elapsed>0,y:reduced?0:.035*Math.abs(Math.sin(showTime*4+i*.86)),yaw:t<1?p.yaw:Math.PI,walking:t<1,t};
}
export function festivalEntryGatePose(time:number,egress?:{start:number;elapsed:number}){
 const passes=FESTIVAL_ENTRY_LANES.map(()=>0),clearBy=FESTIVAL_ENTRY_LANES.map(()=>0);
 const clock=egress?egress.start+egress.elapsed:time;
 for(const [i,r] of routes.entries()){
  const lane=festivalEntryLane(i).id,start=festivalAdmissionStart(i),admit=egress?egress.start:Infinity;
  if(start>=admit)continue;
  let clear=start+r.entryClearDistance/ENTRY_SPEED;
  if(egress&&start<egress.start&&clear>egress.start){
   const travelled=(egress.start-start)*ENTRY_SPEED;
   clear=egress.start+r.delay+Math.max(0,r.entryClearDistance-travelled)/EXIT_SPEED;
  }
  clearBy[lane]=Math.max(clearBy[lane],clear);
  if(clock>=clear)passes[lane]++;
 }
 return {passes,fractions:clearBy.map(end=>end>0?entryLeafFraction(clock,end):0)};
}
export const FESTIVAL_ADMISSION_SECS=Math.max(...routes.map((r,i)=>festivalAdmissionStart(i)+r.inbound.total/ENTRY_SPEED))+.5;
export const FESTIVAL_AUTO_SHOW_SECS=Math.ceil(Math.max(35,FESTIVAL_ADMISSION_SECS+8));
function departureRoute(i:number,start:ReturnType<typeof guestPosition>){
 const r=routes[i];if(start.t>=1)return r.outbound;
 // An early close may catch a guest on the way in. Follow the remaining
 // inbound branch to the shared connector, or reverse from the common path.
 // Nobody who is inside the venue leaves through the separate IN arch.
 const connectorIndex=r.connectorIndex,points=start.segment<connectorIndex
  ?r.inbound.points.slice(start.segment+1,connectorIndex+1)
  :r.inbound.points.slice(connectorIndex,start.segment+1).reverse();
 return route([point(start.x,start.z),...points,...r.exit]);
}
const routeLimit=Math.max(...routes.map(r=>r.delay+(r.inbound.total+r.exit.reduce((n,p,j)=>n+Math.hypot(p.x-(j?r.exit[j-1].x:CONNECTOR.x),p.z-(j?r.exit[j-1].z:CONNECTOR.z)),0))/EXIT_SPEED));
// The usual fully admitted audience clears faster. Budget a little extra so
// even an early close can finish and the cleaning beat never races a guest.
export const CROWD_CLEAR_SECS=Math.ceil(routeLimit);
export const SWEEP_SECS=9;
export function departingGuest(i:number,admissionTime:number,elapsed:number,reduced=false) {
 const start=guestPosition(i,admissionTime,reduced),r=departureRoute(i,start),delta=elapsed-routes[i].delay;
 const d=T.MathUtils.clamp(delta*EXIT_SPEED,0,r.total),p=along(r,d),t=d/r.total;
 return {...p,zone:start.zone,visible:start.visible&&t<1,y:reduced?0:.035*Math.abs(Math.sin(elapsed*5+i)),walking:delta>0&&t<1,t};
}
/** When the last guest is `gap` metres from each place and only walking further
 * away, in seconds after the show closes. The very routes the crowd is drawn on. */
export function publicClearTimes(places:readonly {x:number;z:number}[],admissionTime:number,gap:number):number[]{
 const clear=places.map(()=>0),step=.1;
 for(let i=0;i<FESTIVAL_GUESTS;i++){
  const start=guestPosition(i,admissionTime);if(!start.visible)continue;
  const r=departureRoute(i,start),delay=routes[i].delay,end=delay+r.total/EXIT_SPEED;
  for(let t=0;t<=end+step;t+=step){const p=along(r,(t-delay)*EXIT_SPEED);for(let k=0;k<places.length;k++)if((p.x-places[k].x)**2+(p.z-places[k].z)**2<gap*gap)clear[k]=Math.max(clear[k],Math.min(end,t+step));}
 }
 return clear;
}
/** The same route and same admission policy drive both draw and phase count. */
export function visibleFestivalGuestCount(open:boolean,time:number,egress?:{start:number;elapsed:number},reduced=false):number{
 if(!open)return 0;let count=0;
 for(let i=0;i<FESTIVAL_GUESTS;i++){
  if(egress ? departingGuest(i,egress.start,egress.elapsed,reduced).visible : time-festivalAdmissionStart(i)>0)count++;
 }
 return count;
}
/** A line of ten actual articulated workers, broom heads move through virtual litter. */
export function makeSweepLine(scene:T.Scene){
 const crews=Array.from({length:5},()=>makeMojoCrew('steward')),actors=crews.flatMap(c=>c.actors),root=new T.Group();root.name='working-site-cleaners';scene.add(root);
 const wood=new T.MeshStandardMaterial({color:'#b28c59',roughness:.81}),brush=new T.MeshStandardMaterial({color:'#b9a25e',roughness:1}),base=new T.MeshStandardMaterial({color:'#3a4344',roughness:.9});
 const shaftGeo=new T.CylinderGeometry(.026,.026,1,7),headGeo=new T.BoxGeometry(.43,.08,.12),bristleGeo=new T.BoxGeometry(.41,.085,.14),up=new T.Vector3(0,1,0),delta=new T.Vector3();
 const brooms=actors.map((actor,i)=>{root.add(actor.root);actor.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});const broom=new T.Group(),shaft=new T.Mesh(shaftGeo,wood),head=new T.Mesh(headGeo,base),bristles=new T.Mesh(bristleGeo,brush);broom.add(shaft,head,bristles);actor.root.add(broom);return {shaft,head,bristles};});
 const litterGeo=new T.BoxGeometry(.11,.021,.075),litterMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.89});
 const rubbish=new T.InstancedMesh(litterGeo,litterMat,100),dummy=new T.Object3D(),color=new T.Color();rubbish.frustumCulled=false;root.add(rubbish);
 for(let i=0;i<100;i++)rubbish.setColorAt(i,color.set(i%3===0?'#ac4d5e':i%3===1?'#e4dbb8':'#3b799a'));
 root.visible=false;
 return {update(elapsed:number,reduced:boolean){root.visible=elapsed>=0&&elapsed<SWEEP_SECS;if(!root.visible)return 0;const f=ease(elapsed/SWEEP_SECS),z=-11+f*17;for(let i=0;i<actors.length;i++){const actor=actors[i],b=brooms[i],phase=elapsed*6+i*.45,sweep=reduced?0:Math.sin(phase)*.13;actor.root.position.set(-8.7+1.92*i,0,z);actor.root.rotation.y=0;actor.pose(phase,!reduced,.25,1,.83);const head=new T.Vector3(sweep,.10,.86),grip=new T.Vector3(0,.83,.40),top=grip.clone().add(new T.Vector3(-sweep*.26,.38,-.22));delta.subVectors(top,head);b.shaft.position.copy(head).addScaledVector(delta,.5);b.shaft.scale.y=delta.length();b.shaft.quaternion.setFromUnitVectors(up,delta.normalize());b.head.position.copy(head);b.head.rotation.y=sweep*1.1;b.bristles.position.copy(head).add(new T.Vector3(0,-.065,0));b.bristles.rotation.y=b.head.rotation.y;}
  let n=0;for(let i=0;i<100;i++){const orig=-10.4+hash(i+41)*16,px=-9+hash(i+3)*18;if(orig<z-.1){if(z>5.5)continue;dummy.position.set(px,.035,z+.4+hash(i+2)*.28);}else dummy.position.set(px,.035,orig);dummy.rotation.set(0,hash(i+1)*7,0);dummy.updateMatrix();rubbish.setMatrixAt(n++,dummy.matrix);}rubbish.count=n;rubbish.instanceMatrix.needsUpdate=true;return actors.length;},
 dispose(){root.removeFromParent();for(const c of crews)c.dispose();for(const g of [shaftGeo,headGeo,bristleGeo,litterGeo])g.dispose();for(const m of [wood,brush,base,litterMat])m.dispose();rubbish.dispose();}
 };
}
/** A complete animated audience built in six instanced draw calls, not hundreds of separate meshes. */
/** A guest's answer to the DJ's raised arm: from the front row back, everybody a little late in their own way, and one in seven keeps dancing. */
export function crowdAnswer(i:number,z:number,djTime:number|undefined,reduced:boolean){
 if(djTime===undefined||reduced||i%7===3)return 0;
 return djArmUp(djTime-.35-Math.max(0,z+12)*.045-hash(i+71)*.45);
}
export function makeFestivalCrowd(scene:T.Scene) {
 const root=new T.Group();root.name='working-site-animated-audience';scene.add(root);
 const geo=[new T.CapsuleGeometry(.133,.39,3,7),new T.SphereGeometry(.128,10,7),new T.SphereGeometry(.135,9,6),new T.CapsuleGeometry(.061,.38,2,6),new T.CapsuleGeometry(.064,.42,2,6),new T.BoxGeometry(.13,.10,.24)];
 const materials=geo.map(()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.86}));
 const parts=geo.map((g,j)=>{const m=new T.InstancedMesh(g,materials[j],FESTIVAL_GUESTS*(j>=3?2:1));m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;root.add(m);return m;});
 const shirts=['#403b50','#ba425e','#d7bd73','#247f9c','#688558','#e4d5c1','#242d36','#874a9c','#df8756','#3b577a'];
 const skins=['#543628','#9c654b','#d39a72','#e5b08d','#f0c6a6','#ad765d'];
 const hair=['#1e1b1a','#4b3224','#a87545','#151821','#c5a36e','#6a4336'];
 const color=new T.Color(), dummy=new T.Object3D(), base=new T.Matrix4(), rot=new T.Matrix4(), trans=new T.Matrix4(), local=new T.Matrix4(),scale=new T.Matrix4();
 for(let i=0;i<FESTIVAL_GUESTS;i++){parts[0].setColorAt(i,color.set(shirts[Math.floor(hash(i+17)*shirts.length)]));parts[1].setColorAt(i,color.set(skins[Math.floor(hash(i+36)*skins.length)]));parts[2].setColorAt(i,color.set(hair[Math.floor(hash(i+92)*hair.length)]));for(let s=0;s<2;s++){parts[3].setColorAt(i*2+s,color.set(skins[Math.floor(hash(i+36)*skins.length)]));parts[4].setColorAt(i*2+s,color.set(i%4===0?'#87735a':i%3===0?'#323f56':'#262e37'));parts[5].setColorAt(i*2+s,color.set(i%5===0?'#d0c9b6':'#20242b'));}}
 for(const m of parts)if(m.instanceColor)m.instanceColor.needsUpdate=true;
 const place=(mesh:number,index:number,x:number,y:number,z:number,rx=0,rz=0,sx=1,sy=1,sz=1)=>{local.makeTranslation(x,y,z);rot.makeRotationFromEuler(new T.Euler(rx,0,rz));local.multiply(rot);local.multiply(scale.makeScale(sx,sy,sz));parts[mesh].setMatrixAt(index,trans.multiplyMatrices(base,local));};
 return {
  outside:0,
  pit:0,
  general:0,
  furthestX:0,
  update(open:boolean,time:number,reduced:boolean,egress?:{start:number;elapsed:number},djTime?:number) {
   root.visible=open;let n=0;this.outside=0;this.pit=0;this.general=0;this.furthestX=0;if(!open){for(const m of parts)m.count=0;return 0;}
   for(let i=0;i<FESTIVAL_GUESTS;i++){const p=egress?departingGuest(i,egress.start,egress.elapsed,reduced):guestPosition(i,time,reduced);if(!p.visible){if(!egress)break;dummy.position.set(0,-10,0);dummy.scale.setScalar(0);dummy.updateMatrix();for(let j=0;j<parts.length;j++){parts[j].setMatrixAt(j>=3?i*2:i,dummy.matrix);if(j>=3)parts[j].setMatrixAt(i*2+1,dummy.matrix);}continue;}n++;if(!egress&&!p.walking){if(p.zone==='pit')this.pit++;else this.general++;}if(egress){if(p.x>FESTIVAL_OUT.x&&Math.abs(p.z-FESTIVAL_OUT.z)<2.2)this.outside++;this.furthestX=Math.max(this.furthestX,p.x);}const h=.88+hash(i+50)*.19,beat=time*(p.walking?6.5:3.6)+i*.86;dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(h,h,h);dummy.updateMatrix();base.copy(dummy.matrix);
    place(0,i,0,1.05,0,0,0,1.12,1,.82);place(1,i,0,1.52,0);place(2,i,0,1.59,-.027,0,0,1,.66,1.02);
    const answer=p.walking||egress?0:crowdAnswer(i,p.z,djTime,reduced);
    for(let j=0;j<2;j++){const side=j?1:-1,k=i*2+j,walk=reduced?0:Math.sin(beat+j*Math.PI)*(p.walking?.48:.09),wave=!p.walking&&i%5===0&&!reduced;if(answer>0&&!wave&&(j===1||i%3!==0)){const a=.23+answer*(2.5+.14*Math.sin(time*7.4+i*.3));place(3,k,side*(.15+.245*Math.sin(a)),1.28-.245*Math.cos(a),.03+.08*answer,-walk,side*a);}else place(3,k,side*.20,wave?1.48:1.04,wave?.11:.03,-walk,wave?side*2.35:side*.23);place(4,k,side*.075,.40,0,walk);place(5,k,side*.075,.075,Math.sin(walk)*.14+.045);}
   }
   for(const [j,m] of parts.entries()){m.count=(egress?FESTIVAL_GUESTS:n)*(j>=3?2:1);m.instanceMatrix.needsUpdate=true;}return n;
  },
  dispose(){root.removeFromParent();for(const m of parts)m.dispose();for(const g of geo)g.dispose();for(const m of materials)m.dispose();}
 };
}

export function siteSurface(kind:'grass'|'track'|'deck') {
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!;
 ctx.fillStyle=kind==='grass'?'#6b8250':kind==='track'?'#a1a6a2':'#747e82';ctx.fillRect(0,0,512,512);
 for(let i=0;i<11000;i++){const x=hash(i+11)*512,y=hash(i+9834)*512,shade=hash(i+54);ctx.fillStyle=shade<.5?'rgba(20,30,18,.11)':'rgba(255,250,218,.085)';ctx.fillRect(x,y,1+hash(i+5)*4,kind==='grass'?2+hash(i+6)*6:1+hash(i+6)*2);}
 if(kind==='track'){ctx.strokeStyle='#6d777788';ctx.lineWidth=2;for(let i=0;i<512;i+=128){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke();}for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){ctx.fillStyle='#c3cbc57a';ctx.fillRect(x+4+(y%256),y+5,3,3);}}
 if(kind==='deck'){ctx.strokeStyle='#444f54a0';ctx.lineWidth=4;ctx.strokeRect(2,2,508,508);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
export function dressSurface(mesh:T.Mesh,kind:'grass'|'track'|'deck',repeatX:number,repeatY:number){
 const t=siteSurface(kind);t.repeat.set(repeatX,repeatY);const mat=(mesh.material as T.MeshStandardMaterial).clone();mesh.material=mat;/* for the shared look, which finds the ground by this */mesh.userData.ground=kind;
 mat.color.set(0xffffff);mat.map=t;mat.roughness=kind==='deck'?.83:.98;mat.needsUpdate=true;
}
/** Broadleaf trees along the outer perimeter, with layered foliage and actual trunks. */
export function festivalTreelinePositions():Array<[number,number,number]>{
 const trees:Array<[number,number,number]>=[];for(let i=0;i<20;i++){let x=-44+(i%10)*8.9;const z=i<10?-37:37;if(z>=FESTIVAL_RIGID_ROUTE.farZ&&z<=FESTIVAL_RIGID_ROUTE.nearZ&&Math.abs(x-FESTIVAL_RIGID_ROUTE.centerX)<=FESTIVAL_RIGID_ROUTE.halfWidth+FESTIVAL_TREE_CANOPY_RADIUS)x=45.2;trees.push([x,z,i]);}return trees;
}
export function addFestivalTreeline(scene:T.Scene) {
 const trees=festivalTreelinePositions();
 const trunk=new T.InstancedMesh(new T.CylinderGeometry(.13,.25,1,7),new T.MeshStandardMaterial({color:'#685b45',roughness:1}),trees.length);
 const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),trees.length*7);
 const m=new T.Object3D(),color=new T.Color();
 for(const [x,z,i] of trees){const height=2.5+hash(i+12)*1.4;m.position.set(x,height/2,z);m.rotation.set(0,0,0);m.scale.set(1,height,1);m.updateMatrix();trunk.setMatrixAt(i,m.matrix);
 for(let k=0;k<7;k++){const a=k*Math.PI*2/6,r=k===6?0:.92+hash(i*7+k)*.45;m.position.set(x+Math.cos(a)*r,height+1.25+(k===6?1.4:hash(i+k)*.58),z+Math.sin(a)*r);m.scale.set(1.45+hash(i+k)*.65,1.25+hash(i*2+k)*.55,1.45+hash(i*4+k)*.60);m.rotation.set(.15*k,k*.65,.06*k);m.updateMatrix();leaves.setMatrixAt(i*7+k,m.matrix);leaves.setColorAt(i*7+k,color.set(k%3===0?'#354d37':k%3===1?'#4c6942':'#5c7748'));}}
 trunk.castShadow=true;leaves.castShadow=true;trunk.receiveShadow=true;leaves.receiveShadow=true;scene.add(trunk,leaves);return [trunk,leaves];
}
