import * as T from 'three';
import type {LivingState} from './simulation';
import {activeJob} from './manager';
import {isCleaner,cleaningBroomPose,type BroomPoint} from './cleaning-animation';
import {LITTER_KINDS,LITTER_MAX,SACK_MAX,litterCounts,sackOf} from './litter';
import {VIP_PEOPLE} from './festival-life';
import {VipCars} from './vip-cars';
import {litterShapes} from './life-models';
import type {FestivalCrew} from './festival-crew';
import {actorGeometries,actorAppearance,actorLimbPose,type ActorGeometryName} from './actor-geometry';
const DOUBLE=new Set(['upperArm','forearm','thigh','shin','boot','wrist'].map(p=>'living-actor-'+p));
const DETAIL=new Set<ActorGeometryName>(['eyeWhites','eyes','brows','mouth','rolePatch','radio','vestDetail','wrist']);
const FRUSTUM=new T.Frustum(),PROJECTION=new T.Matrix4();
/** True size, plus a touch so a cup still reads from a phone held upright. */
export const LITTER_SCALE=1.35;
/** Metres beyond which a face is only a pixel or two on a phone. */
const DETAIL_RANGE=24;
/** One instanced mesh per body part, not one draw call per person. */
export class LivingScene {
 readonly group=new T.Group();
 private readonly bodyParts:T.InstancedMesh[]=[];
 private readonly actorParts={} as Record<ActorGeometryName,T.InstancedMesh>;
 private readonly colour=new T.Color();
 private readonly matrix=new T.Object3D();
 private readonly rings:T.InstancedMesh;
 private readonly litter:T.InstancedMesh[]=[];
 private readonly brooms:T.InstancedMesh[]=[];
 private readonly broomIndex=new Map<string,number>();
 private readonly startVector=new T.Vector3();
 private readonly endVector=new T.Vector3();
 private readonly axisVector=new T.Vector3(0,1,0);
 private readonly betweenVector=new T.Vector3();
 private readonly pieces:T.InstancedMesh[]=[];
 private pieceArt?:{dispose():void};
 private pieceMark='';
 private sacks?:T.InstancedMesh;
 readonly cars?:VipCars;
 private disposed=false;
 private readonly near=new T.Sphere();
 private readonly person=new T.Sphere(new T.Vector3(),1.3);
 private eye?:T.Vector3;
 /** `finished` are the crew with a 3D body of their own; without it everyone is a shared figure. */
 constructor(private state:LivingState,private readonly finished?:FestivalCrew){
  if(finished)this.group.add(finished.group);
  const n=state.people.length+(state.vip?VIP_PEOPLE:0);
  const doubleParts=new Set<ActorGeometryName>(['upperArm','forearm','thigh','shin','boot','wrist']);
  for(const [key,geo] of Object.entries(actorGeometries())){
   const part=key as ActorGeometryName,mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:.81}),doubleParts.has(part)?n*2:n);
   mesh.name='living-actor-'+part;mesh.frustumCulled=false;this.actorParts[part]=mesh;this.bodyParts.push(mesh);this.group.add(mesh);
  }
  this.rings=new T.InstancedMesh(new T.RingGeometry(.46,.55,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}),n);this.rings.frustumCulled=false;this.group.add(this.rings);
  const litterCount=state.cleaning?.litter.length??0;
  if(litterCount){
   // Tiny discarded virtual cups and packets are visibly removed only once
   // the matching cleaning job is complete. No physics or real waste capacity.
   for(const geo of [new T.CylinderGeometry(.12,.085,.20,8).rotateZ(Math.PI/2),new T.BoxGeometry(.23,.06,.16)]){
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:.75}),litterCount);
    mesh.frustumCulled=false;this.group.add(mesh);this.litter.push(mesh);
   }
  }
  for(const p of state.people.filter(isCleaner))this.broomIndex.set(p.id,this.broomIndex.size);
  if(this.broomIndex.size){
   // One set of instanced geometry for every actual cleaning actor. Wooden
   // shaft, painted head and stiff brush bristles match the cleaning trolley.
   const parts=[
    {name:'cleaning-broom-handle',geo:new T.CylinderGeometry(.025,.025,1,8),color:0xc8a475},
    {name:'cleaning-broom-head',geo:new T.BoxGeometry(.42,.07,.13),color:0xe2ad37},
    {name:'cleaning-broom-bristles',geo:new T.BoxGeometry(.40,.095,.145),color:0x997343}
   ];
   for(const part of parts){const mesh=new T.InstancedMesh(part.geo,new T.MeshStandardMaterial({color:part.color,roughness:.83}),this.broomIndex.size);mesh.name=part.name;mesh.frustumCulled=false;this.group.add(mesh);this.brooms.push(mesh);}
  }
  if(state.litter){void this.loadPieces();
   if(this.broomIndex.size){
    // A tied waste sack on the hip that fills as the cleaner works.
    const sack=new T.SphereGeometry(.17,9,7),q=sack.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i),k=y>.06?1-(y-.06)*5.2:1+.06*Math.sin(Math.atan2(q.getZ(i),q.getX(i))*4);q.setXYZ(i,q.getX(i)*k,y*1.35-.2,q.getZ(i)*k*.8);}sack.computeVertexNormals();
    this.sacks=new T.InstancedMesh(sack,new T.MeshStandardMaterial({color:0x2b3a36,roughness:.42}),this.broomIndex.size);this.sacks.name='cleaning-sack';this.sacks.frustumCulled=false;this.group.add(this.sacks);
   }
  }
  if(state.vip){this.cars=new VipCars(state.vip.plans,state.floor);this.group.add(this.cars.group);}
  this.update(0);
 }
 private async loadPieces(){
  try{
   const art=await litterShapes();if(this.disposed){art.dispose();return;}this.pieceArt=art;
   for(const kind of LITTER_KINDS){const m=new T.InstancedMesh(art.shapes[kind],art.material,LITTER_MAX);m.name='litter-'+kind;m.count=0;m.frustumCulled=false;m.receiveShadow=true;this.group.add(m);this.pieces.push(m);}
   this.pieceMark='';this.updatePieces();
  }catch{/* The counts stay true; only the small art is missing. */}
 }
 private updatePieces(){
  const l=this.state.litter;if(!l||!this.pieces.length)return;const c=litterCounts(l),mark=c.dropped+':'+c.ground;if(mark===this.pieceMark)return;this.pieceMark=mark;
  for(const [k,kind] of LITTER_KINDS.entries()){const m=this.pieces[k];let n=0;
   for(const i of l.items)if(i.state==='ground'&&i.kind===kind){this.matrix.position.set(i.x,.004+(this.state.floor?.(i.x,i.z)??0),i.z);this.matrix.rotation.set(0,i.turn,0,'YXZ');this.matrix.scale.setScalar(LITTER_SCALE);this.matrix.updateMatrix();m.setMatrixAt(n++,this.matrix.matrix);}
   m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;}
 }
 /** Called before update with this frame's camera. On a big finished site each
  * person is skipped when out of the picture; the creative park shows or hides
  * the whole group, so a paused preview stays complete. */
 view(camera:T.PerspectiveCamera){
  camera.updateMatrixWorld();FRUSTUM.setFromProjectionMatrix(PROJECTION.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  this.near.makeEmpty();const at=this.startVector;let close=Infinity;
  for(const p of [...this.state.people,...this.state.vip?.people??[]])if(!p.departed&&!p.withdrawn){at.set(p.x,.9,p.z);this.near.expandByPoint(at);close=Math.min(close,at.distanceTo(camera.position));}
  this.near.radius+=1.6;
  if(this.state.endless)this.eye=camera.position;
  else{const seen=FRUSTUM.intersectsSphere(this.near),detail=seen&&close<DETAIL_RANGE;
   for(const [key,m] of Object.entries(this.actorParts))m.visible=DETAIL.has(key as ActorGeometryName)?detail:seen;
   for(const m of [...this.brooms,this.sacks])if(m)m.visible=seen;}
  this.rings.visible=!!this.state.manager;
  for(const m of this.pieces)m.visible=m.count>0&&close<70;
 }
 /** `dt` and `rate` are real seconds and the preview speed, for the 3D crew. */
 update(time:number,reduced=false,fraction=0,dt=0,rate=1){
  const parts=this.actorParts;
  const vips=this.state.vip?.people??[];let slot=0,close=0;
  this.cars?.update(time);this.updatePieces();
  for(const [i,p] of (vips.length?[...this.state.people,...vips]:this.state.people).entries()){
   const walking=!!p.gatePass||!!p.kerb||p.path.length>0&&p.blockedTicks===0,step=p.path[0];
   // Interpolate only a reserved, in-progress cell step. Never predict a
   // movement into another person's cell while waiting for clearance.
   const progress=step&&p.progress>0?Math.min(1,p.progress+fraction*.25):p.progress;
   let x0=step&&p.progress>0?p.cell.x+(step.x-p.cell.x)*progress:p.x;
   let z0=step&&p.progress>0?p.cell.z+(step.z-p.cell.z)*progress:p.z;
   if(p.kerb){const span=Math.hypot(p.cell.x-p.kerb.x,p.cell.z-p.kerb.z)||.01,t=Math.min(1,(this.state.ticks+fraction-p.kerb.start)*.25/span);x0=p.kerb.x+(p.cell.x-p.kerb.x)*t;z0=p.kerb.z+(p.cell.z-p.kerb.z)*t;}
   const lift=this.state.floor?.(x0,z0)??0;
   // A big finished site draws only the people in the picture, and faces and badges only up close.
   const eye=this.eye,near=!eye||Math.hypot(x0-eye.x,1-eye.y,z0-eye.z)<DETAIL_RANGE;
   if(eye){this.person.center.set(x0,.9+lift,z0);if(!FRUSTUM.intersectsSphere(this.person)){const b=this.broomIndex.get(p.id);if(b!==undefined){this.matrix.scale.setScalar(0);this.matrix.updateMatrix();for(const m of [...this.brooms,this.sacks])m?.setMatrixAt(b,this.matrix.matrix);}continue;}}
   const n=slot++,f=near?close++:-1;
   const phase=time*7.1+i*.73,bob=walking&&!reduced?Math.abs(Math.sin(phase))*.013:0,yaw=p.heading,c=Math.cos(yaw),s=Math.sin(yaw),appearance=actorAppearance(p,i),gone=!!(p.departed||p.withdrawn),solid=!!this.finished?.has(p.id),hidden=gone||solid;
   if(solid)this.finished!.place(p.id,{x:x0,y:lift,z:z0,heading:p.heading,walking,gone},dt,rate);
   const place=(m:T.InstancedMesh,j:number,x:number,y:number,z:number,rx:number,color:number,scale=1,ground=false,always=false)=>{this.matrix.position.set(x0+x*c+z*s,lift+y+(ground?0:bob),z0-x*s+z*c);this.matrix.rotation.set(rx,yaw,0,'YXZ');this.matrix.scale.setScalar(hidden&&!always?0:scale);this.matrix.updateMatrix();m.setMatrixAt(j,this.matrix.matrix);m.setColorAt(j,this.colour.setHex(color));};
   place(parts.head,n,0,0,0,0,appearance.skin);
   if(near)place(parts.eyeWhites,f,0,0,0,0,0xc8c5bc);
   if(near)place(parts.eyes,f,0,0,0,0,0x292823);
   if(near)place(parts.brows,f,0,0,0,0,appearance.hair);
   if(near)place(parts.mouth,f,0,0,0,0,0x70483d);
   place(parts.torso,n,0,0,0,0,appearance.shirt);
   place(parts.hips,n,0,0,0,0,appearance.trouser);
   place(parts.hair,n,0,0,0,0,appearance.hair,appearance.helmet?0:1);
   place(parts.hardhat,n,0,0,0,0,appearance.hat,appearance.helmet?1:0);
   place(parts.bands,n,0,0,0,0,0xcad7d2,appearance.hiVis?1:0);
   if(near)place(parts.vestDetail,f,0,0,0,0,0x49505a,appearance.hiVis?1:0);
   if(near)place(parts.radio,f,0,0,0,0,0x22252a,appearance.radio?1:0);
   if(near)place(parts.rolePatch,f,0,0,0,0,p.role==='Welfare lead'?0x9de5b4:0xd4dce2,p.role==='Security lead'||p.role==='Welfare lead'?1:0);
   place(parts.bag,n,0,0,0,0,0x42454a,appearance.bag?1:0);
   const job=activeJob(this.state.manager,p.id),broomIdx=this.broomIndex.get(p.id),broom=broomIdx===undefined?undefined:cleaningBroomPose(p,job,time,reduced);
   // Transform broom points in the same body-space as hands. Cylinder and
   // capsule axes are aligned between actual points, including lean and yaw.
   const world=(v:T.Vector3,p:BroomPoint)=>v.set(x0+p[0]*c+p[2]*s,lift+p[1]+bob,z0-p[0]*s+p[2]*c);
   const span=(mesh:T.InstancedMesh,j:number,from:BroomPoint,to:BroomPoint,basisLength:number,colour?:number)=>{
    const a=world(this.startVector,from),b=world(this.endVector,to),delta=this.betweenVector.subVectors(b,a),length=delta.length();
    this.matrix.position.copy(a).addScaledVector(delta,.5);this.matrix.quaternion.setFromUnitVectors(this.axisVector,delta.normalize());this.matrix.scale.set(hidden?0:1,hidden?0:length/basisLength,hidden?0:1);this.matrix.updateMatrix();
    mesh.setMatrixAt(j,this.matrix.matrix);if(colour!==undefined)mesh.setColorAt(j,this.colour.setHex(colour));
   };
   if(broom&&broomIdx!==undefined){
    const [shaft,head,bristles]=this.brooms;
    span(shaft,broomIdx,broom.head,broom.top,1);
    for(const [mesh,offset] of [[head,-.018],[bristles,-.088]] as const){
     world(this.matrix.position,[broom.head[0],broom.head[1]+offset,broom.head[2]]);
     this.matrix.rotation.set(0,yaw+broom.headYaw,0);this.matrix.scale.setScalar(hidden?0:1);this.matrix.updateMatrix();mesh.setMatrixAt(broomIdx,this.matrix.matrix);
    }
   }
   if(this.sacks&&broomIdx!==undefined){
    const load=this.state.litter?sackOf(this.state.litter,p.id).length:0;world(this.matrix.position,[-.30,.80,-.05]);this.matrix.rotation.set(0,yaw,walking&&!reduced?Math.sin(phase)*.07:0,'YXZ');this.matrix.scale.setScalar(hidden||!load?0:.72+.6*load/SACK_MAX);this.matrix.updateMatrix();this.sacks.setMatrixAt(broomIdx,this.matrix.matrix);
   }
   place(this.rings,n,0,.02,0,0,job?.status==='on-site'?0x4fdf96:0xffcb63,job&&!gone?1:0,false,true);
   for(let b=0;b<2;b++){const side=b?1:-1,j=n*2+b,limb=actorLimbPose(side,phase,walking&&!reduced,broom);
    span(parts.upperArm,j,limb.shoulder,limb.elbow,1,appearance.hiVis?0x3f4a53:appearance.shirt);
    span(parts.forearm,j,limb.elbow,limb.hand,1,appearance.hiVis?0x3f4a53:appearance.shirt);
    if(near)place(parts.wrist,f*2+b,...limb.hand,0,appearance.skin);
    span(parts.thigh,j,limb.hip,limb.knee,1,appearance.trouser);
    span(parts.shin,j,limb.knee,limb.ankle,1,appearance.trouser);
    place(parts.boot,j,...limb.foot,0,0x222733,1,true);
   }

  }
  for(const [key,m] of Object.entries(parts))m.count=(DETAIL.has(key as ActorGeometryName)?close:slot)*(DOUBLE.has(m.name)?2:1);
  this.rings.count=slot;
  for(const [i,piece] of (this.state.cleaning?.litter??[]).entries()){
   for(const [kind,mesh] of this.litter.entries()){
    this.matrix.position.set(piece.x,.12,piece.z);this.matrix.rotation.set(0,i*1.42,0);this.matrix.scale.setScalar(!piece.cleared&&kind===i%2?1:0);this.matrix.updateMatrix();
    mesh.setMatrixAt(i,this.matrix.matrix);mesh.setColorAt(i,new T.Color(kind===0?0xf3f4e6:0xf6a52a));
   }
  }
  for(const m of [...this.bodyParts,this.rings,...this.litter,...this.brooms,...(this.sacks?[this.sacks]:[])]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 }
 dispose(){this.disposed=true;this.cars?.dispose();for(const m of this.pieces)m.dispose();this.pieceArt?.dispose();this.group.removeFromParent();for(const m of [...this.bodyParts,this.rings,...this.litter,...this.brooms,...(this.sacks?[this.sacks]:[])]){m.geometry.dispose();(m.material as T.Material).dispose();m.dispose();}this.group.clear();}
}
