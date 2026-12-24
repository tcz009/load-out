import type {Object3D} from 'three';
/** Only decorative animation of baked game mesh nodes. No vehicle controls,
 * mechanisms, operating sequence or real-world ride physics. */
export function fairgroundMotion(root:Object3D){
 const rotor=root.getObjectByName('FerrisRotor');
 const gondolas:{node:Object3D;z:number}[]=[],cars:{node:Object3D;x:number;z:number;yaw:number}[]=[];
 root.traverse(node=>{
  if(/^FerrisGondola_\d+$/.test(node.name))gondolas.push({node,z:node.rotation.z});
  if(/^DodgemCar_\d+$/.test(node.name))cars.push({node,x:node.position.x,z:node.position.z,yaw:node.rotation.y});
 });
 const rotorZ=rotor?.rotation.z??0;
 return {
  active:!!rotor||cars.length>0,
  update(age:number){
   const time=Math.max(0,Number.isFinite(age)?age:0),angle=time*.12;
   if(rotor){rotor.rotation.z=rotorZ+angle;for(const g of gondolas)g.node.rotation.z=g.z-angle;}
   cars.forEach((c,i)=>{const phase=time*.6+i*.9;c.node.position.x=c.x+.12*(Math.sin(phase)-Math.sin(i*.9));c.node.position.z=c.z+.1*(Math.cos(phase)-Math.cos(i*.9));c.node.rotation.y=c.yaw+.045*(Math.sin(phase)-Math.sin(i*.9));});
  }
 };
}
