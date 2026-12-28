import {beforeAll,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {listAssets} from '../src/assets';
import {F25} from '../src/plant/forklift-motion';
import {STILLAGE} from '../src/barrier/steelshield-moves';
import {STEEL_CARGO} from '../src/barrier/steelshield-drive';
import {PED_CARGO} from '../src/stadium-exterior/station-drive';

/** The kit for Band Changeover and Truss and Hoists: real files, real sizes, and the moving parts the jobs will ask for by name. */
const LEGS=['FL','FR','BL','BR'],rolling=LEGS.flatMap(k=>['Leg_'+k,'Castor_'+k,'Wheel_'+k,'Brake_'+k]);
const KIT:Record<string,{size:[number,number,number];tris:number;nodes:string[];centred?:boolean;held?:boolean}>={
 'stage-rolling-riser':{size:[2.44,.90,1.22],tris:7500,nodes:['Deck',...rolling]},
 'stage-riser-steps':{size:[1.06,1.86,.98],tris:3500,nodes:['Steps','Handrail_Left','Handrail_Right']},
 'stage-deck-trolley-empty':{size:[2.76,1.73,1.22],tris:9500,nodes:['Bed','EndFrame_Left','EndFrame_Right',...rolling]},
 'stage-deck-trolley-loaded':{size:[2.76,1.77,1.28],tris:19500,nodes:['Bed',...[1,2,3,4,5,6,7].map(i=>'Deck_'+i),...rolling]},
 'stage-fan':{size:[.66,1.12,.53],tris:9000,nodes:['Case','Yoke','Head','Blades']},
 'stage-impact-driver':{size:[.085,.24,.2],tris:4500,nodes:['Body','Trigger','Bit','Anchor_Hand','Anchor_BitTip']},
 'stage-marking-tape':{size:[.6,.05,.22],tris:1500,nodes:['Roll','Mark_Corner','Mark_Cross']},
 'stage-warning-tape':{size:[2.38,1.07,.38],tris:2500,nodes:['Post_A','Post_B','Tape']},
 'stage-ballast-block':{size:[1.5,1.28,.75],tris:1500,nodes:['Block']},
 'crowd-barrier-mesh':{size:[2.35,1.1,.66],tris:4000,nodes:['Panel','Foot_Left','Foot_Right','Anchor_HookEnd','Anchor_EyeEnd']},
 'stage-running-order-board':{size:[.35,.5,.05],tris:1500,nodes:['Board','Face','Prop']},
 'show-drone':{size:[.46,.13,.44],tris:1200,nodes:['Frame','Lamp','Prop_FL_Grey','Prop_FR_Red','Prop_BL_Red','Prop_BR_Grey']},
 'show-drone-close':{size:[.46,.15,.44],tris:9000,nodes:['Frame','Lamp','Prop_FL_Grey','Prop_FR_Red','Prop_BL_Red','Prop_BR_Grey']},
 'led-mesh-panel-500':{size:[.496,.496,.1],tris:1500,nodes:['Frame','Screen'],centred:true},
 'led-mesh-panel-1000':{size:[.496,.996,.1],tris:2500,nodes:['Frame','Screen'],centred:true},
 'stage-riser-skirt-hung':{size:[2.44,.9,.05],tris:2600,nodes:['Skirt']},
 'stage-riser-skirt-rolled':{size:[.89,.16,.24],tris:3500,nodes:['Skirt']},
 'stage-lighting-cart':{size:[4.32,1.24,.8],tris:15000,nodes:['Frame','EndCloth_Left','EndCloth_Right',...['FL','FR','ML','MR','BL','BR'].flatMap(k=>['Leg_'+k,'Castor_'+k,'Wheel_'+k,'Brake_'+k]),...[1,2,3,4].flatMap(i=>['Socket_Top_'+i,'Socket_Base_'+i])]},
 'heras-green-cloth':{size:[2.99,1.92,.1],tris:4000,nodes:['Cloth','Ties']},
 'event-mat':{size:[1.22,.04,1.22],tris:900,nodes:['Mat','Fastener_1','Fastener_2','Fastener_3','Fastener_4']},
 'event-mat-pallet':{size:[2.45,1.28,1.24],tris:1900,nodes:['Pallet','Stack_A','Stack_B','Straps']},
 'event-mat-field':{size:[4.472,.038,4.472],tris:40,nodes:['EventMatField']},
 'strapping-tool':{size:[.099,.212,.387],tris:2000,nodes:['Body','TensionLever','SealLever','Grip','StrapPath','TensionLever_Hold','SealLever_Hold']},
 'strapping-trolley':{size:[.534,1.017,.885],tris:6500,nodes:['Frame','Reel','Wheel_L','Wheel_R','StrapTail','ToolTray','Handle']},
 'pallet-strap-loop':{size:[.052,1.166,1.24],tris:600,nodes:['Strap','Buckle'],held:true},
 'strap-offcut':{size:[.032,.037,.436],tris:150,nodes:['Strap']},
 'fork-extensions':{size:[.912,.08,1.89],tris:1700,nodes:['Sleeve_L','Sleeve_R','Pin_L','Pin_R']},
 'fork-extensions-stored':{size:[.521,.155,1.92],tris:1800,nodes:['Sleeve_L','Sleeve_R','Pin_L','Pin_R','Bearers']},
 'crew-phone':{size:[.074,.15,.012],tris:900,nodes:['Body','Screen'],held:true},
};
const bytes=(id:string)=>readFileSync(`public/assets/festival-kit/models/${id}.glb`);
const models:Record<string,T.Object3D>={};
beforeAll(async()=>{
 (globalThis as unknown as {self:unknown}).self??=globalThis;
 for(const id of Object.keys(KIT)){const b=bytes(id),loader=new GLTFLoader();loader.register(()=>({name:'no-pictures',loadTexture:async()=>new T.Texture()}) as never);models[id]=(await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;}
});
const meshes=(o:T.Object3D)=>{const out:T.Mesh[]=[];o.traverse(x=>{if(x instanceof T.Mesh)out.push(x);});return out;};
describe('changeover and hoist kit',()=>{
 for(const [id,want] of Object.entries(KIT))it(id+' has its real size, moving parts and a small file',()=>{
  const root=models[id],box=new T.Box3().setFromObject(root,true),size=box.getSize(new T.Vector3());
  size.toArray().forEach((v,i)=>expect(Math.abs(v-want.size[i]),`${id} axis ${i}: ${v}`).toBeLessThan(want.held?.003:.06));
  if(want.centred)expect(Math.abs(box.min.y+box.max.y)).toBeLessThan(.002);else if(id==='stage-riser-skirt-hung')expect(box.min.y).toBeCloseTo(.011,2);else if(id==='heras-green-cloth')expect(box.min.y).toBeGreaterThan(.05);else if(!want.held)expect(Math.abs(box.min.y)).toBeLessThan(.004);
  for(const n of want.nodes)expect(root.getObjectByName(n),id+' '+n).toBeTruthy();
  expect(meshes(root).reduce((n,m)=>n+(m.geometry.index?.count??0)/3,0)).toBeLessThanOrEqual(want.tris);
  expect(bytes(id).byteLength).toBeLessThan(250*1024);
 });
 it('is registered once each, with the file it names',()=>{
  const rows=listAssets({kind:'model'}).filter(a=>a.tags?.includes('changeover-kit'));
  expect(rows.map(r=>r.path?.split('/').pop()?.replace('.glb','')).sort()).toEqual(Object.keys(KIT).sort());
  for(const r of rows)expect(r.model!.budget).toContain(`${bytes(r.id.replace('model.equipment.','')).byteLength} bytes`);
 });
 it('stores a repeated part once: seven decks and four castors share their shapes',()=>{
  const t=models['stage-deck-trolley-loaded'],geo=(n:string)=>(t.getObjectByName(n) as T.Mesh).geometry;
  for(let i=1;i<8;i++)expect(geo('Deck_'+i)).toBe(geo('Bed'));for(const k of LEGS)expect(geo('Wheel_'+k)).toBe(geo('Wheel_FL'));
 });
 it('keeps wheels on the ground when they roll and steer',()=>{
  const r=models['stage-rolling-riser'].clone(true);for(const k of LEGS){r.getObjectByName('Castor_'+k)!.rotation.y=1.2;r.getObjectByName('Wheel_'+k)!.rotation.x=.7;}
  r.updateMatrixWorld(true);for(const k of LEGS){const y=new T.Box3().setFromObject(r.getObjectByName('Wheel_'+k)!,true).min.y;expect(Math.abs(y)).toBeLessThan(.002);}
 });
 it('gives the game its own surfaces for the lamp, the screen, the sheet and the tapes',()=>{
  const names=(id:string)=>meshes(models[id]).map(m=>(m.material as T.Material).name);
  expect(names('show-drone')).toContain('DroneLamp');expect(names('led-mesh-panel-500')).toContain('Screen');expect(names('stage-running-order-board')).toContain('BoardFace');expect(names('stage-marking-tape')).toContain('MarkingTape');expect(names('stage-warning-tape')).toContain('WarningTape');
  const tape=models['stage-warning-tape'].getObjectByName('Tape') as T.Mesh;expect(tape.morphTargetDictionary).toHaveProperty('Sag');
 });
 it('puts the phone in the palm: back at the origin, two screens in one small picture',()=>{
  const p=models['crew-phone'],s=p.getObjectByName('Screen') as T.Mesh,uv=s.geometry.attributes.uv;expect((s.material as T.Material).name).toBe('PhoneScreen');
  for(let i=0;i<uv.count;i++)expect(uv.getX(i)).toBeLessThanOrEqual(.501);
  expect(s.geometry.attributes.position.getZ(0)).toBeGreaterThan(.008);expect(bytes('crew-phone').byteLength).toBeLessThan(40*1024);
 });
 it('stands the existing moving lights the right way up on the lighting cart',()=>{
  const c=models['stage-lighting-cart'],up=new T.Vector3(0,1,0);for(let i=1;i<5;i++){const s=c.getObjectByName('Socket_Top_'+i)!;expect(up.clone().applyQuaternion(s.getWorldQuaternion(new T.Quaternion())).y).toBeCloseTo(-1,5);expect(s.getWorldPosition(new T.Vector3()).y).toBeCloseTo(1.238,2);}
 });
 it('lays event mats flush on one grid and counts a stack down from the top',()=>{
  const mat=new T.Box3().setFromObject(models['event-mat'].getObjectByName('Mat')!);expect(mat.max.x).toBeCloseTo(.559,3);expect(mat.min.x).toBeCloseTo(-.661,3);expect(mat.max.z).toBeCloseTo(.559,3);expect(mat.min.z).toBeCloseTo(-.661,3);
  const field=models['event-mat-field'].getObjectByName('EventMatField') as T.Mesh;expect(field.geometry.groups.length).toBe(0);expect(field.geometry.attributes.color).toBeTruthy();
  const p=models['event-mat-pallet'],a=p.getObjectByName('Stack_A') as T.Mesh,b=p.getObjectByName('Stack_B') as T.Mesh;expect(a.geometry).toBe(b.geometry);
  const ix=a.geometry.index!,y=a.geometry.attributes.position,per=ix.count/30;expect(per).toBe(66);
  for(const n of [1,12,30]){let top=0;for(let i=0;i<per*n;i++)top=Math.max(top,y.getY(ix.getX(i)));expect(top).toBeCloseTo(n*.038,2);}
 });
 it('puts one strap exactly where the pallet has its own, tight as supplied',()=>{
  const own=new T.Box3().setFromObject(models['event-mat-pallet'].getObjectByName('Straps')!,true),strap=models['pallet-strap-loop'].getObjectByName('Strap') as T.Mesh,buckle=models['pallet-strap-loop'].getObjectByName('Buckle') as T.Mesh;
  // The mesh's own bounding box also takes in the slack shape, so measure the tight points alone.
  const b=new T.Box3().setFromBufferAttribute(strap.geometry.attributes.position as T.BufferAttribute).applyMatrix4(strap.matrixWorld);
  expect(b.max.y).toBeCloseTo(own.max.y,3);expect(b.min.z).toBeCloseTo(own.min.z,3);expect(b.max.x-b.min.x).toBeCloseTo(.032,3);expect(b.min.y).toBeLessThan(own.min.y);
  for(const m of [strap,buckle]){expect(m.morphTargetDictionary).toHaveProperty('Slack');expect(m.morphTargetInfluences).toEqual([0]);}
 });
 it('turns each strapping lever about its own pin and leaves the strap a way through',()=>{
  const m=models['strapping-tool'],up=(n:string)=>m.getObjectByName(n)!.getWorldPosition(new T.Vector3()),seal=m.getObjectByName('SealLever')!,start=up('SealLever_Hold').y;
  expect(up('StrapPath').y).toBeCloseTo(.0105,3);expect(up('Grip').z).toBeLessThan(-.15);seal.rotation.x=1;m.updateMatrixWorld(true);expect(up('SealLever_Hold').y).toBeLessThan(start-.06);seal.rotation.x=0;m.updateMatrixWorld(true);
  const reel=models['strapping-trolley'].getObjectByName('Reel') as T.Mesh,b=new T.Box3().setFromObject(reel,true),c=reel.getWorldPosition(new T.Vector3());expect(Math.abs(b.min.y+b.max.y-2*c.y)).toBeLessThan(.006);expect(Math.abs(b.min.z+b.max.z-2*c.z)).toBeLessThan(.006);expect(b.min.y).toBeGreaterThan(.03);
 });
 it('slides the fork sleeves over the F25 forks and into both carriers',()=>{
  const m=models['fork-extensions'],l=m.getObjectByName('Sleeve_L') as T.Mesh,r=m.getObjectByName('Sleeve_R') as T.Mesh,mesh=(o:T.Object3D)=>meshes(o).find(x=>!x.name.startsWith('Pin'))!;expect(mesh(l).geometry).toBe(mesh(r).geometry);
  const inv=l.matrixWorld.clone().invert(),b=new T.Box3();for(const x of meshes(l)){if(x.name.startsWith('Pin')||x.parent?.name.startsWith('Pin'))continue;x.geometry.computeBoundingBox();b.union(x.geometry.boundingBox!.clone().applyMatrix4(x.matrixWorld).applyMatrix4(inv));}
  const fork=F25.tip-F25.face,cover=fork/b.max.z,high=b.max.y-b.min.y,half=b.max.x;
  expect(F25.face+b.max.z).toBeCloseTo(3.3,3);expect(cover).toBeGreaterThan(.6);expect(fork/(b.max.z-b.min.z)).toBeGreaterThan(.6);
  // A ray straight in at each corner of the fork must run clear to beyond the fork tip.
  const ray=new T.Raycaster(),parts=meshes(l).filter(x=>!x.name.startsWith('Pin')&&!x.parent?.name.startsWith('Pin'));
  for(const x of [-F25.tineHalf,F25.tineHalf])for(const y of [-.0005,-F25.tine]){ray.set(new T.Vector3(x,y,-.2).applyMatrix4(l.matrixWorld),new T.Vector3(0,0,1));const hit=ray.intersectObjects(parts,false)[0];expect(hit,`${x} ${y}`).toBeTruthy();expect(hit.distance-.2).toBeGreaterThan(fork);}
  const pocket=STILLAGE.top-STEEL_CARGO.channelBottom;expect(pocket-high).toBeGreaterThan(.05);expect(PED_CARGO.slab-PED_CARGO.channelBottom-high).toBeGreaterThan(.05);
  for(const [cargo,at] of [[STEEL_CARGO,STILLAGE.pocket],[PED_CARGO,PED_CARGO.tineAt]] as const)for(const [x,h] of cargo.channelWalls)expect(Math.abs(at-Math.abs(x))-h-half,`wall ${x}`).toBeGreaterThan(.03);
 });
 it('draws a drone in few enough pieces to repeat hundreds of times',()=>{
  const m=meshes(models['show-drone']);expect(new Set(m.map(x=>x.geometry)).size).toBe(4);
 });
});
