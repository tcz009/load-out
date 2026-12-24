/** Original cutaway interpretation of the publicly documented rooms, not a surveyed rig. */
import * as THREE from 'three';
export const DRUMSHEDS_ROOMS=[
 {id:'drumsheds-x',label:'DRUMSHEDS · X Room',description:'Official X envelope: 95.8 × 87.8 × 8 m. Wide industrial hall; production and interior structure are interpretive.',grid:{width:191,depth:175,height:16},aisle:false},
 {id:'drumsheds-y',label:'DRUMSHEDS · Y Room',description:'Official Y envelope: 86.7 × 22.6 × 4.4 m. Long low industrial hall; production is editable interpretation.',grid:{width:45,depth:173,height:9},aisle:false},
 {id:'drumsheds-z',label:'DRUMSHEDS · Z Room',description:'Official Z envelope: 26.4 × 12.7 m. Height unpublished; 3.5 m illustrative game ceiling. Intimate caged DJ setting.',grid:{width:25,depth:52,height:7},aisle:false},
] as const;
export type DrumshedsId=typeof DRUMSHEDS_ROOMS[number]['id'];
export const drumshedsDimensions=(id:string):readonly [number,number,number]|undefined=>id==='drumsheds-x'?[95.8,87.8,8]:id==='drumsheds-y'?[22.6,86.7,4.4]:id==='drumsheds-z'?[12.7,26.4,3.5]:undefined;
export function buildDrumsheds(id:DrumshedsId,w:number,d:number,h:number):THREE.Group{
 const g=new THREE.Group();g.name='drumsheds-'+id+'-architecture';
 const bins=new Map<number,number[][]>();
 const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:number)=>{const b=bins.get(c)??[];b.push([x,y,z,sx,sy,sz]);bins.set(c,b);};
 const steel=0x454b52,flange=0x747981,black=0x20262b,concrete=0x696768;
 const large=id==='drumsheds-x',small=id==='drumsheds-z',spacing=large?8:small?2.5:5;
 // Side-wall structural bays, roof edge and exposed cross beams. Open cutaway permits editing.
 for(let z=spacing*.5;z<d;z+=spacing){
  box(.24,h*.5,z,.34,h,.4,steel);box(.24,h-.32,z,.53,.32,.63,flange);
  box(w*.24,h-.16,z,w*.48,.32,large?.45:.24,steel);
  if(large)box(w*.76,h-.16,z,w*.48,.32,.45,steel);
  else if(!small)box(w*.80,h-.16,z,w*.4,.32,.24,steel);
  box(.6,h*.72,z,.7,.13,1.2,black);
 }
 for(let x=spacing*.5;x<w;x+=spacing){
  box(x,h*.5,.1,.34,h,.35,steel);
  box(x,h*.80,.20,spacing*.8,h*.17,.12,black);
  for(let y=h*.73;y<h*.88;y+=.19)box(x,y,.28,spacing*.76,.035,.045,flange);
 }
 if(large){
  // Repeated exposed longitudinal ceiling purlins and wide front wall framing.
  for(let x=6;x<w;x+=10)box(x,h-.40,d/2,.16,.26,d-.4,steel);
  for(let z=8;z<d;z+=8)box(w*.5,h-.50,z,w*.97,.12,.12,flange);
  for(let x=4;x<w;x+=10)box(x,.32,.11,6,.63,.16,concrete);
 }else if(!small){
  for(const x of [1.0,w*.35,w*.66,w-1.0])box(x,h-.38,d*.5,.13,.18,d-.3,flange);
  for(let z=3;z<d;z+=6){box(.18,.7,z,.28,1.4,1.7,concrete);box(.29,.72,z,.09,.82,1.3,black);}
 }else{
  // Industrial mesh enclosure behind and beside the intimate booth, not in front of DJ.
  const c=w/2;
  for(let x=c-2.8;x<=c+2.81;x+=.2)box(x,1.38,.45,.035,2.7,.035,flange);
  for(let y=.16;y<2.8;y+=.2)box(c,y,.45,5.6,.025,.035,steel);
  for(const x of [c-2.8,c+2.8]){box(x,1.4,1.15,.08,2.8,.08,flange);for(let z=.5;z<1.5;z+=.18)box(x,1.4,z,.035,2.7,.035,steel);}
 }
 for(const [color,rows] of bins){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:.84,metalness:.34}),rows.length);
  const m=new THREE.Matrix4();for(const [i,[x,y,z,sx,sy,sz]] of rows.entries()){m.makeScale(sx,sy,sz);m.setPosition(x,y,z);mesh.setMatrixAt(i,m);}
  mesh.computeBoundingSphere();g.add(mesh);
 }
 return g;
}
