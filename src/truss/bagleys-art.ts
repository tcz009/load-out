/**
 * Original, illustrative Coal Drops warehouse interior.
 * The purple main-room brick and Gold Bar foyer are recalled in Andrew
 * Whitehead's Curious King's Cross; original overhead timber is documented
 * by King's Cross history. No surveyed plan, historic texture or copied art.
 * All decoration is outside or above the playable floor; game-only geometry.
 */
import * as THREE from 'three';

export function addBagleysArchitecture(group:THREE.Group,w:number,d:number,h:number,main:boolean):void{
 const brick=main?0x785272:0x865c43, mortar=main?0x382e40:0x412e22, timber=0x49372b, steel=0x353737;
 const batches=new Map<number, {x:number;y:number;z:number;sx:number;sy:number;sz:number;rz:number;ry:number}[]>();
 const box=(color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rz=0,ry=0)=>{
  const list=batches.get(color)??[];list.push({x,y,z,sx,sy,sz,rz,ry});batches.set(color,list);
 };
 // Arch recess is a dark silhouette with raised voussoirs, jambs and lintel.
 // The far walls are continuous cutaway surfaces: these are decorative blind bays.
 const arch=(offset:number,side:boolean,openWidth:number,head:number,bottom:number)=>{
  const radius=openWidth/2, spring=head-radius;
  const shape=new THREE.Shape();
  shape.moveTo(-radius,bottom);shape.lineTo(radius,bottom);shape.lineTo(radius,spring);
  shape.absarc(0,spring,radius,0,Math.PI,false);shape.lineTo(-radius,bottom);
  const recess=new THREE.Mesh(new THREE.ShapeGeometry(shape,24),new THREE.MeshStandardMaterial({color:0x252029,roughness:.92,side:THREE.DoubleSide}));
  recess.position.set(side?.005:offset,0,side?offset:.005);if(side)recess.rotation.y=Math.PI/2;
  recess.name='bagleys-arched-recess';group.add(recess);
  // Wall-local coordinates, converted into side-wall transforms.
  const b=(color:number,u:number,y:number,su:number,sy:number,depth:number,angle=0)=>{
   if(side)box(color,.10,y,offset-u,su,sy,depth,angle,Math.PI/2);
   else box(color,offset+u,y,.10,su,sy,depth,angle);
  };
  for(const sign of [-1,1]){
   for(let y=bottom+.12;y<spring-.05;y+=.22)b(brick,sign*(radius+.13),y,.26,.205,.17);
  }
  const n=15;
  for(let i=0;i<n;i++){
   const a=(i+.5)*Math.PI/n,r=radius+.13;
   b(i%3===0?mortar:brick,r*Math.cos(a),spring+r*Math.sin(a),Math.PI*r/n+.015,.25,.20,a-Math.PI/2);
  }
  // Heavy old iron glazing bars above opaque shutter/panel.
  for(const u of [-radius*.5,0,radius*.5])b(steel,u,(bottom+spring)/2,.045,spring-bottom,.11);
  for(let y=bottom+.45;y<spring;y+=.55)b(steel,0,y,openWidth-.12,.055,.11);
  b(timber,0,bottom+.08,openWidth+.44,.16,.23);
 };
 const bay=main?4:3.3;
 for(let x=bay/2;x<w-bay*.25;x+=bay)arch(x,false,main?2.7:2.2,main?4.75:3.6,main?1.35:.48);
 for(let z=bay/2;z<d-bay*.25;z+=bay){
  arch(z,true,main?2.7:2.2,main?4.75:3.6,main?1.35:.48);
  // Timber roof truss stubs preserve an unobstructed edit view.
  box(timber,.18,h*.5,z+.9,.30,h,.36);
  box(timber,w*.22,h-.36,z,w*.44,.37,.30);
  box(steel,w*.22,h-.55,z,w*.44,.075,.34);
  box(timber,.48,h-.70,z,.95,.22,.38,.55);
  box(timber,w-.29,h-.6,z,.36,1.2,.36);
 }
 for(const x of [.25,w*.26,w-.28])box(timber,x,h-.12,d/2,.23,.23,d-.3);
 // Old conduit and robust service lamps, little pools of warm colour in foyer.
 for(const y of [.29,h-.72]){
  box(steel,w/2,y,.17,w-.15,.085,.085);box(steel,.17,y,d/2,.085,.085,d-.15);
 }
 if(!main)for(let z=2;z<d;z+=3.5){
  box(0x4b3e25,.16,2.75,z,.24,.35,.18);
  box(0xc89758,.29,2.75,z,.12,.23,.19);
 }
 const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),scale=new THREE.Vector3();
 for(const [color,rows] of batches){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:.89}),rows.length);
  rows.forEach((r,i)=>{q.setFromEuler(e.set(0,r.ry,r.rz,'YXZ'));matrix.compose(v.set(r.x,r.y,r.z),q,scale.set(r.sx,r.sy,r.sz));mesh.setMatrixAt(i,matrix);});
  mesh.name='bagleys-warehouse-fabric';mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
 }
}
