import * as T from 'three';
import {grassTexture} from '../render/event-scenery';

// Broad world-space wear multiplies the existing detailed repeating grass.
// Nothing is a new kit, collision or real site engineering decision.
const smooth=(x:number)=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v);};
const band=(d:number,width:number)=>1-smooth(d/width);
const range=(v:number,lo:number,hi:number,feather:number)=>smooth((v-lo)/feather)*smooth((hi-v)/feather);
const patch=(x:number,z:number,cx:number,cz:number,rx:number,rz:number)=>1-smooth(Math.hypot((x-cx)/rx,(z-cz)/rz));
export function fieldGrassTint(x:number,z:number){
  const irregular=(Math.sin(x*1.37+z*.71)+Math.sin(x*.37-z*1.81)+Math.sin(x*.13+z*.21))/3;
  const roadEdges=Math.max(band(Math.abs(x-35.3),2.2),band(Math.abs(x-44.1),1.5))*range(z,-34,35,4);
  const walkEdges=Math.max(band(Math.abs(x+8.8),1.1),band(Math.abs(x+5.25),1.1))*range(z,-30,34,4);
  const crossEdges=Math.max(band(Math.abs(z-6.15),1.2),band(Math.abs(z-9.05),1.1))*range(x,-38,34,4);
  const crowdWear=patch(x,z,16,-1,15,11)*.65;
  const gateWear=patch(x,z,-7,31.5,6,5)*.9;
  const serviceWear=patch(x,z,38,-30,7,7)*.8;
  const wear=Math.max(roadEdges,walkEdges,crossEdges,crowdWear,gateWear,serviceWear)*(.78+.22*irregular);
  const base=.88+.12*irregular;
  return [base*(1-.09*wear),base*(1-.45*wear),base*(1-.60*wear)] as const;
}
export function fieldGroundSurface(seed:number){
  const turf=grassTexture(seed,22,21),geo=new T.PlaneGeometry(190,180,96,90),p=geo.getAttribute('position'),colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)colors.set(fieldGrassTint(p.getX(i),-p.getY(i)),i*3);
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const mat=new T.MeshStandardMaterial({map:turf,color:0xbcc3a7,roughness:.95,vertexColors:true});
  const mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.position.y=-.035;mesh.receiveShadow=true;
  return {mesh,owned:[turf,geo,mat]};
}
