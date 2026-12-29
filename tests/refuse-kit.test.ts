import {beforeAll,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {listAssets} from '../src/assets';
import {HOOKED_Y,LIFT,LID_OPEN,lorryRig,poseLift,posePacker,poseTailgate,poseWheels,showFill,type LorryRig} from '../src/refuse/refuse-rig';

/** The rubbish round kit: real files, real sizes, and a big bin that truly hooks on and tips into the lorry. */
const KIT:Record<string,{size:[number,number,number];tris:number;bytes:number;nodes:string[]}>={
 'dustbin-lorry':{size:[3.06,3.49,9.18],tris:24000,bytes:768*1024,nodes:['Body','Cab','Tailgate','LiftArms','LiftComb','BinSocket','PackerCarriage','PackerBlade','LiftLever','HopperLoad','LeverPoint','CabPoint','BinStand','Beacon_CabL','Beacon_CabR','Beacon_RearL','Beacon_RearR']},
 'big-wheeled-bin':{size:[1.41,1.32,1.28],tris:9500,bytes:352*1024,nodes:['Body','Lid','Fill_1','Fill_2','Fill_3','HookPoint','PushPoint','DropPoint',...['FL','FR','BL','BR'].flatMap(k=>['Castor_'+k,'CastorWheel_'+k])]},
 'refuse-bags':{size:[1.50,1.03,1.15],tris:5200,bytes:192*1024,nodes:['bag-roll','bag-flat','bag-liner','bin-rubbish','bag-open','bag-full','bag-pile']},
};
const bytes=(id:string)=>readFileSync(`public/assets/cleaning-kit/models/${id}.glb`),models:Record<string,T.Object3D>={};
beforeAll(async()=>{
 (globalThis as unknown as {self:unknown}).self??=globalThis;
 for(const id of Object.keys(KIT)){const b=bytes(id),loader=new GLTFLoader();loader.register(()=>({name:'no-pictures',loadTexture:async()=>new T.Texture()}) as never);models[id]=(await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;}
});
const tris=(o:T.Object3D)=>{let n=0;o.traverse(x=>{if(x instanceof T.Mesh)n+=(x.geometry.index?.count??0)/3;});return n;};
const at=(o:T.Object3D)=>{o.updateWorldMatrix(true,true);return o.getWorldPosition(new T.Vector3());};
const get=(o:T.Object3D,n:string)=>o.getObjectByName(n)!;
describe('rubbish round kit',()=>{
 for(const [id,want] of Object.entries(KIT)){
  it(id+' has its real size, moving parts and a small file',()=>{
   const box=new T.Box3().setFromObject(models[id],true),size=box.getSize(new T.Vector3());size.toArray().forEach((v,i)=>expect(Math.abs(v-want.size[i]),`${id} axis ${i}: ${v}`).toBeLessThan(.06));
   if(id!=='refuse-bags')expect(Math.abs(box.min.y)).toBeLessThan(.004);
   for(const n of want.nodes)expect(models[id].getObjectByName(n),id+' '+n).toBeTruthy();
   expect(tris(models[id])).toBeLessThanOrEqual(want.tris);expect(bytes(id).byteLength).toBeLessThan(want.bytes);
  });
  it(id+' is registered once, with the file it names',()=>{expect(listAssets({kind:'model'}).filter(a=>a.path===`assets/cleaning-kit/models/${id}.glb`)).toHaveLength(1);});
 }
 it('one full bag is light enough to draw many',()=>{expect(tris(get(models['refuse-bags'],'bag-full'))).toBeLessThan(650);});
 it('every hook comes up inside the hollow lip, not against the wall of the bin',()=>{
  const lorry=models['dustbin-lorry'].clone(true),rig=lorryRig(lorry),bin=models['big-wheeled-bin'].clone(true);bin.position.set(LIFT.stand.x,0,LIFT.stand.z);bin.updateMatrixWorld(true);poseLift(rig,0);lorry.updateMatrixWorld(true);
  const body=get(bin,'Body'),z=at(get(bin,'HookPoint')).z,ray=(o:T.Object3D,from:T.Vector3,dir:T.Vector3)=>{o.traverse(m=>{if(m instanceof T.Mesh)(m.material as T.Material).side=T.DoubleSide;});return new T.Raycaster(from,dir.normalize(),0,.12).intersectObject(o,true)[0]?.distance;};
  for(let k=0;k<6;k++){const x=-.39+k*.156;
   expect(ray(rig.comb,new T.Vector3(x,1.15,z),new T.Vector3(0,-1,0)),'hook '+k).toBeCloseTo(.046,2);
   for(const dx of[-.031,.031])expect(ray(body,new T.Vector3(x+dx,1.15,z),new T.Vector3(0,1,0)),'lip over hook '+k).toBeCloseTo(.046,2);
   expect(ray(body,new T.Vector3(x,1.17,z),new T.Vector3(0,0,1)),'outer edge at hook '+k).toBeGreaterThan(.02);
  }
 });
 it('a big bin hooks on without a jump, tips its open mouth over the hopper and comes back down to the same spot',()=>{
  const lorry=models['dustbin-lorry'].clone(true),rig:LorryRig=lorryRig(lorry),bin=models['big-wheeled-bin'].clone(true);bin.position.set(LIFT.stand.x,0,LIFT.stand.z);bin.updateMatrixWorld(true);
  expect(at(get(lorry,'BinStand')).z).toBeCloseTo(LIFT.stand.z,3);
  // The hooks start below the lip, and touch it exactly when the bin is taken over.
  const comb=new T.Box3(),hook=at(get(bin,'HookPoint'));poseLift(rig,0);lorry.updateMatrixWorld(true);comb.setFromObject(rig.comb,true);expect(comb.max.y).toBeLessThan(hook.y-.05);expect(hook.z).toBeGreaterThan(comb.min.z);expect(hook.z).toBeLessThan(comb.max.z);
  let hooked=false,before=at(bin);const heights:number[]=[];
  for(let i=0;i<=200;i++){
   const p=poseLift(rig,i/200);lorry.updateMatrixWorld(true);
   if(p.hooked&&!hooked){hooked=true;comb.setFromObject(rig.comb,true);expect(Math.abs(comb.max.y-hook.y)).toBeLessThan(.02);rig.socket.add(bin);bin.position.set(0,HOOKED_Y,0);bin.rotation.set(0,0,0);}
   get(bin,'Lid').rotation.x=-p.lid;const now=at(bin);expect(now.distanceTo(before)).toBeLessThan(.04);before=now;heights.push(now.y);
  }
  expect(hooked).toBe(true);
  // Tipped: the mouth is inside the hopper, between the lip at z -4.17 and the packer, and points down.
  const mouth=at(get(bin,'DropPoint')),down=new T.Vector3(0,1,0).transformDirection(bin.matrixWorld);expect(mouth.z).toBeGreaterThan(-4.17);expect(mouth.z).toBeLessThan(-3.2);expect(mouth.y).toBeGreaterThan(1.3);expect(down.y).toBeLessThan(-Math.sin(35*Math.PI/180));expect(down.z).toBeGreaterThan(.6);
  poseLift(rig,LIFT.touch/LIFT.raise*.15);const back=at(bin);expect(back.y).toBeCloseTo(0,2);expect(back.z).toBeCloseTo(LIFT.stand.z,2);expect(LID_OPEN).toBeGreaterThan(Math.PI/2);
 });
 it('the packer comes back to where it started and the tailgate rams stay joined',()=>{
  const lorry=models['dustbin-lorry'].clone(true),rig=lorryRig(lorry),start=rig.carriage.position.clone();posePacker(rig,.5);expect(rig.carriage.position.distanceTo(start)).toBeGreaterThan(.7);posePacker(rig,1);expect(rig.carriage.position.distanceTo(start)).toBeLessThan(.002);expect(rig.blade.rotation.x).toBeCloseTo(0);
  for(const open of [0,.5,1]){
   poseTailgate(rig,open);lorry.updateMatrixWorld(true);const a=at(rig.rams[0]),b=at(rig.rods[0]),line=b.clone().sub(a).normalize(),along=new T.Vector3(0,2.02-3.02,-3.18+1.50).normalize();
   for(const o of [rig.rams[0],rig.rods[0]])expect(along.clone().transformDirection(o.matrixWorld).dot(line),'open '+open).toBeGreaterThan(.9999);
   expect(b.distanceTo(a)).toBeLessThan(3.1);
  }
 });
 it('every wheel rolls the same way and only the right pairs steer',()=>{
  const lorry=models['dustbin-lorry'].clone(true),rig=lorryRig(lorry);poseWheels(rig,.5*Math.PI/2,0);lorry.updateMatrixWorld(true);
  for(const w of rig.wheels){const top=new T.Vector3(0,1,0).transformDirection(w.wheel.matrixWorld);expect(top.z,w.axle+w.face).toBeCloseTo(1,3);}
  poseWheels(rig,0,.4);expect(rig.wheels.map(w=>Math.sign(w.steer.rotation.y))).toEqual([1,1,-0,-0,-1,-1].map(v=>v||0));
 });
 it('a big bin shows one fill level at a time',()=>{const bin=models['big-wheeled-bin'].clone(true);for(const n of [0,1,2,3] as const){showFill(bin,n);expect([1,2,3].filter(i=>get(bin,'Fill_'+i).visible)).toEqual(n?[n]:[]);}});
});
