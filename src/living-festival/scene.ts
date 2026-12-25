import * as T from 'three';
import type {LivingState} from './simulation';
import {activeJob} from './manager';
import {isCleaner,cleaningBroomPose,type BroomPoint} from './cleaning-animation';
import {actorGeometries,actorAppearance,actorLimbPose,type ActorGeometryName} from './actor-geometry';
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
 constructor(private state:LivingState){
  const n=state.people.length;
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
  this.update(0);
 }
 update(time:number,reduced=false,fraction=0){
  const parts=this.actorParts;
  for(const [i,p] of this.state.people.entries()){
   const walking=!!p.gatePass||p.path.length>0&&p.blockedTicks===0,step=p.path[0];
   // Interpolate only a reserved, in-progress cell step. Never predict a
   // movement into another person's cell while waiting for clearance.
   const progress=step&&p.progress>0?Math.min(1,p.progress+fraction*.25):p.progress;
   const x0=step&&p.progress>0?p.cell.x+(step.x-p.cell.x)*progress:p.x;
   const z0=step&&p.progress>0?p.cell.z+(step.z-p.cell.z)*progress:p.z;
   const phase=time*7.1+i*.73,bob=walking&&!reduced?Math.abs(Math.sin(phase))*.013:0,yaw=p.heading,c=Math.cos(yaw),s=Math.sin(yaw),appearance=actorAppearance(p,i),hidden=!!(p.departed||p.withdrawn);
   const place=(m:T.InstancedMesh,j:number,x:number,y:number,z:number,rx:number,color:number,scale=1,ground=false)=>{this.matrix.position.set(x0+x*c+z*s,y+(ground?0:bob),z0-x*s+z*c);this.matrix.rotation.set(rx,yaw,0,'YXZ');this.matrix.scale.setScalar(hidden?0:scale);this.matrix.updateMatrix();m.setMatrixAt(j,this.matrix.matrix);m.setColorAt(j,this.colour.setHex(color));};
   place(parts.head,i,0,0,0,0,appearance.skin);
   place(parts.eyeWhites,i,0,0,0,0,0xc8c5bc);
   place(parts.eyes,i,0,0,0,0,0x292823);
   place(parts.brows,i,0,0,0,0,appearance.hair);
   place(parts.mouth,i,0,0,0,0,0x70483d);
   place(parts.torso,i,0,0,0,0,appearance.shirt);
   place(parts.hips,i,0,0,0,0,appearance.trouser);
   place(parts.hair,i,0,0,0,0,appearance.hair,appearance.helmet?0:1);
   place(parts.hardhat,i,0,0,0,0,appearance.hat,appearance.helmet?1:0);
   place(parts.bands,i,0,0,0,0,0xcad7d2,appearance.hiVis?1:0);
   place(parts.vestDetail,i,0,0,0,0,0x49505a,appearance.hiVis?1:0);
   place(parts.radio,i,0,0,0,0,0x22252a,appearance.radio?1:0);
   place(parts.rolePatch,i,0,0,0,0,p.role==='Welfare lead'?0x9de5b4:0xd4dce2,p.role==='Security lead'||p.role==='Welfare lead'?1:0);
   place(parts.bag,i,0,0,0,0,0x42454a,appearance.bag?1:0);
   const job=activeJob(this.state.manager,p.id),broomIdx=this.broomIndex.get(p.id),broom=broomIdx===undefined?undefined:cleaningBroomPose(p,job,time,reduced);
   // Transform broom points in the same body-space as hands. Cylinder and
   // capsule axes are aligned between actual points, including lean and yaw.
   const world=(v:T.Vector3,p:BroomPoint)=>v.set(x0+p[0]*c+p[2]*s,p[1]+bob,z0-p[0]*s+p[2]*c);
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
   place(this.rings,i,0,.02,0,0,job?.status==='on-site'?0x4fdf96:0xffcb63,job?1:0);
   for(let b=0;b<2;b++){const side=b?1:-1,j=i*2+b,limb=actorLimbPose(side,phase,walking&&!reduced,broom);
    span(parts.upperArm,j,limb.shoulder,limb.elbow,1,appearance.hiVis?0x3f4a53:appearance.shirt);
    span(parts.forearm,j,limb.elbow,limb.hand,1,appearance.hiVis?0x3f4a53:appearance.shirt);
    place(parts.wrist,j,...limb.hand,0,appearance.skin);
    span(parts.thigh,j,limb.hip,limb.knee,1,appearance.trouser);
    span(parts.shin,j,limb.knee,limb.ankle,1,appearance.trouser);
    place(parts.boot,j,...limb.foot,0,0x222733,1,true);
   }

  }
  for(const [i,piece] of (this.state.cleaning?.litter??[]).entries()){
   for(const [kind,mesh] of this.litter.entries()){
    this.matrix.position.set(piece.x,.12,piece.z);this.matrix.rotation.set(0,i*1.42,0);this.matrix.scale.setScalar(!piece.cleared&&kind===i%2?1:0);this.matrix.updateMatrix();
    mesh.setMatrixAt(i,this.matrix.matrix);mesh.setColorAt(i,new T.Color(kind===0?0xf3f4e6:0xf6a52a));
   }
  }
  for(const m of [...this.bodyParts,this.rings,...this.litter,...this.brooms]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 }
 dispose(){this.group.removeFromParent();for(const m of [...this.bodyParts,this.rings,...this.litter,...this.brooms]){m.geometry.dispose();(m.material as T.Material).dispose();m.dispose();}this.group.clear();}
}
