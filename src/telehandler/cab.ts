import * as T from 'three';

/** Fictional driver-eye view fitted to the existing T9 native model. */
export function cabEye(heading:number,x:number,z:number,look=0){
 const sin=Math.sin(heading),cos=Math.cos(heading);
 const position=new T.Vector3(x+.65*cos+.04*sin,2.02,z-.65*sin+.04*cos);
 const direction=new T.Vector3(Math.sin(heading+look),-.15,Math.cos(heading+look));
 return {position,target:position.clone().addScaledVector(direction,5)};
}
export function createCab(){
 const root=new T.Group();root.name='driver-eye-interior';
 const trim=new T.MeshStandardMaterial({color:0x25292b,roughness:.55});
 const rubber=new T.MeshStandardMaterial({color:0x111416,roughness:.85});
 const steel=new T.MeshStandardMaterial({color:0x62696e,metalness:.45,roughness:.38});
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=trim)=>{
   const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);root.add(mesh);return mesh;
 };
 // Protective black bars, interior cowl and steering column are attached in chassis space.
 for(const x of [.35,.94])box(.045,1.04,.045,x,1.91,.92);
 box(.67,.05,.05,.645,2.39,.92);box(.67,.045,.05,.645,1.48,.92);
 box(.68,.055,.35,.65,1.48,.72);
 // The wheel's plane is angled up toward the driver's eye, not down
 // toward the windscreen. Align the column with the back of the hub.
 const wheel=new T.Group();wheel.position.set(.65,1.50,.67);wheel.rotation.x=.69;root.add(wheel);
 const backAxis=new T.Vector3(0,0,1).applyQuaternion(wheel.quaternion);
 const column=new T.Mesh(new T.CylinderGeometry(.045,.055,.27,16),steel);
 column.position.copy(wheel.position).addScaledVector(backAxis,.145);
 column.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),backAxis);root.add(column);
 const ring=new T.Mesh(new T.TorusGeometry(.15,.025,10,32),rubber);wheel.add(ring);
 for(let i=0;i<3;i++){const spoke=new T.Mesh(new T.BoxGeometry(.035,.14,.025),steel);spoke.rotation.z=i*Math.PI*2/3;spoke.position.set(-Math.sin(spoke.rotation.z)*.065,Math.cos(spoke.rotation.z)*.065,0);wheel.add(spoke);}
 const hub=new T.Mesh(new T.CylinderGeometry(.05,.05,.035,16),rubber);hub.rotation.x=Math.PI/2;hub.position.z=-.022;wheel.add(hub);
 root.visible=false;
 return {root,wheel};
}
