import {existsSync,readFileSync,statSync} from 'node:fs';
import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {buildLambdenAuditorium,CEILING_CLEAR_M} from '../src/truss/lambden-theatre-art';
import {HOUSE_FADE_S,HOUSE_SHOW,HouseLights} from '../src/truss/house-lights';
import {LAMBDEN_EXTERIOR_URL,LAMBDEN_EXTERIOR_ART} from '../src/truss/lambden-exterior';
import {ROOM_PRESETS,THEATRE_STAGE,clubStarterPieces,roomPlacementError} from '../src/truss/room-blueprint';

const model='public/assets/models/venues/lambden-exterior.glb';
const glb=()=>{const b=readFileSync(model);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));};
const corners=(o:THREE.Object3D,each:(x:number,y:number,z:number,name:string)=>void)=>o.traverse(m=>{if(!(m instanceof THREE.Mesh))return;const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i++)each(p.getX(i),p.getY(i),p.getZ(i),m.name);});

describe('Lambden Palace, the building',()=>{
 it('stands on the same ground as the old one and costs no more to draw',()=>{
  const g=glb(),lo=[9,9,9],hi=[-9,-9,-9];let tris=0,parts=0;
  for(const m of g.meshes)for(const p of m.primitives){parts++;tris+=g.accessors[p.indices].count/3;const a=g.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a.min[i]);hi[i]=Math.max(hi[i],a.max[i]);}}
  expect(hi[0]-lo[0]).toBeCloseTo(22,1);expect(hi[1]-lo[1]).toBeCloseTo(22.73,1);expect(hi[2]-lo[2]).toBeCloseTo(17.05,0);expect(lo[1]).toBeCloseTo(0,2);
  expect(tris).toBeLessThan(26000);expect(parts).toBeLessThanOrEqual(19);expect(statSync(model).size).toBeLessThanOrEqual(1_605_000);
 });
 it('has real surfaces: brick, tile, slate and stone, with lamps that can be turned up at dusk',()=>{
  const g=glb(),names=g.materials.map((m:any)=>m.name);
  for(const n of ['Honey brick','Teal glazed tile','Blue-green slate','Cream stone'])expect(g.materials.find((m:any)=>m.name===n)?.pbrMetallicRoughness.baseColorTexture,n).toBeTruthy();
  for(const n of ['Foyer glow','Canopy bulbs','Sign letters'])expect(names).toContain(n);
 });
 it('ships under its own name only',()=>{
  expect(LAMBDEN_EXTERIOR_URL).toContain('lambden-exterior.glb');expect(LAMBDEN_EXTERIOR_ART).toContain('lambden-exterior.png');
  for(const f of ['public/assets/models/venues/koko-exterior.glb','public/assets/venue-previews/koko-exterior.png'])expect(existsSync(f),f).toBe(false);
  expect(readFileSync('public/assets/asset-manifest.json','utf8')).not.toMatch(/koko|camden palace/i);
  expect(JSON.stringify(glb())).not.toMatch(/koko|camden palace/i);
 });
});
describe('Lambden Palace, the room',()=>{
 const root=buildLambdenAuditorium(),room=ROOM_PRESETS.find(r=>r.id==='koko-theatre-2025')!;
 it('keeps the stage and the whole floor clear for kit',()=>{
  const bad:string[]=[];
  corners(root,(x,y,z,name)=>{
   if(x<-.2||x>13.2||y<-.01||y>12.01||z<-.0301||z>24.2)bad.push(`outside ${name} ${x},${y},${z}`);
   const s=THEATRE_STAGE;
   // Above the boards, between the drawn curtains, up to the lintel.
   if(y>1.02&&y<8.05&&z<8.6&&x>2.36&&x<10.64)bad.push(`stage ${name} ${x},${y},${z}`);
   // The hall floor right up to the ceiling, between the balconies.
   if(z>8.9&&z<21.1&&x>1.75&&x<11.25&&y>.01&&y<CEILING_CLEAR_M&&!(y>5.5&&y<6.5&&z>18.1&&(x<2.45||x>10.55)))bad.push(`hall ${name} ${x},${y},${z}`);
   if(z<s.far-.3&&y>1.02&&y<CEILING_CLEAR_M&&x>2.36&&x<10.64&&z<7.6)bad.push(`over stage ${name} ${x},${y},${z}`);
  });
  expect(bad.slice(0,5)).toEqual([]);
 });
 it('has a ring of lamps, no mirror ball, and stays cheap to draw',()=>{
  const names:string[]=[];let tris=0,draws=0;root.traverse(o=>{names.push(o.name);if(o instanceof THREE.Mesh){draws++;tris+=o.geometry.getAttribute('position').count/3;}});
  expect(names.join()).not.toMatch(/mirror/);expect(names).toContain('lambden-lamp');expect(draws).toBeLessThanOrEqual(22);console.info('room triangles',tris,'draws',draws);expect(tris).toBeLessThanOrEqual(85000);
 });
 it('opens a project saved before the change with every piece still where it was',()=>{
  const saved=clubStarterPieces(room);expect(saved.length).toBeGreaterThan(40);
  for(const p of saved)expect(roomPlacementError(p,saved.filter(q=>q!==p),room.grid,room),p.componentId).toBeNull();
  expect(saved.filter(p=>p.componentId==='festival-led-outdoor').map(p=>p.anchor[1]/2).sort()).toEqual([1,2,3,4].flatMap(y=>Array(7).fill(y)));
 });
 it('brings the house down smoothly for the show, and right back up to build by',()=>{
  const sky={hemi:new THREE.HemisphereLight(0,0,1.35),sun:new THREE.DirectionalLight(0,2.7),fill:new THREE.DirectionalLight(0,.85)},wash=new THREE.PointLight(0,45),theirs=new THREE.PointLight(0,26);
  const hall=buildLambdenAuditorium(),glow=(name:string)=>{let v=-1;hall.traverse(o=>{if(o instanceof THREE.Mesh&&o.name===name)v=(o.material as THREE.MeshStandardMaterial).emissiveIntensity;});return v;},full=glow('lambden-lamp'),
   wall=()=>{let v=new THREE.Color();hall.traverse(o=>{if(o instanceof THREE.Mesh&&o.name==='lambden-cream')v=(o.material as THREE.MeshStandardMaterial).color.clone();});return v;},day=wall();
  const house=new HouseLights(sky,[1.35,2.7,.85],[.2,.1,.2],hall);house.down([[wash,15]]);
  expect(sky.hemi.intensity).toBe(1.35);expect(wash.intensity).toBe(0);
  let last=1.35,biggest=0;for(let t=0;t<HOUSE_FADE_S-.001;t+=.05){expect(house.step(.05)).toBe(true);expect(sky.hemi.intensity).toBeLessThan(last);biggest=Math.max(biggest,last-sky.hemi.intensity);last=sky.hemi.intensity;}
  expect(biggest).toBeLessThan(.07);expect(sky.hemi.intensity).toBeCloseTo(.2,3);expect(wash.intensity).toBeCloseTo(15,3);expect(theirs.intensity).toBe(26);
  expect(glow('lambden-lamp')).toBeCloseTo(full*HOUSE_SHOW,3);expect(glow('lambden-gold')).toBeGreaterThan(.2);
  expect(wall().r/day.r).toBeLessThan(.5);expect(wall().r/day.r).toBeGreaterThan(wall().b/day.b);
  house.up();for(let i=0;i<40;i++)house.step(.05);
  expect([sky.hemi.intensity,sky.sun.intensity,sky.fill.intensity]).toEqual([1.35,2.7,.85]);expect(glow('lambden-lamp')).toBe(full);expect(glow('lambden-gold')).toBe(0);expect(wall().equals(day)).toBe(true);expect(house.step(.05)).toBe(false);
 });
 it('shows no sky from the hall, the stage or the balconies',()=>{
  // The two walls and the floor every room has, as the scene builds them, round the theatre's own art.
  const house=new THREE.Group();house.add(buildLambdenAuditorium());
  for(const [x,y,z,w,h,d] of [[6.5,6,-.13,13.3,12,.2],[-.13,6,12,.2,12,24.2],[6.5,-.045,12,13,.085,24]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial());m.position.set(x,y,z);house.add(m);}
  house.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),sky:string[]=[];
  for(const [name,x,y,z] of [['hall',6.5,1.7,20],['front',3,1.7,10.5],['film',6.55,6.2,19.8],['stage',6.5,2.7,3],['left balcony',1,4.4,12],['right upper',12,7.6,16],['rear',6.5,7.5,22.6]] as const)
   for(let i=0;i<90;i++){
    // Even spread over the upper half, where a hole would be.
    const up=.03+.96*(i+.5)/90,a=i*2.39996,r=Math.sqrt(1-up*up);
    ray.set(new THREE.Vector3(x,y,z),new THREE.Vector3(Math.cos(a)*r,up,Math.sin(a)*r));
    if(!ray.intersectObject(house,true).length)sky.push(`${name} ${i}`);
   }
  // And straight at the old gap: between the cornice and the ceiling, either side of the lamb.
  for(const x of [1,3,4.5,8.5,10,12])for(const y of [9.5,10,10.6]){const from=new THREE.Vector3(6.5,1.7,20);ray.set(from,new THREE.Vector3(x,y,8).sub(from).normalize());if(!ray.intersectObject(house,true).length)sky.push(`gap ${x},${y}`);}
  expect(sky).toEqual([]);
 },30000);
});
