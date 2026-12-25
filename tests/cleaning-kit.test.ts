import {expect,test} from 'vitest';
import {existsSync} from 'node:fs';
import {CLEANING_KIT,CLEANING_MODEL_URLS,CLEANING_THUMBNAILS} from '../src/festival/cleaning-kit';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {CREATIVE_BY_ID,placementIssue,itemFootprint,itemPrice,newDraft,type CreativeItem} from '../src/venues/creative-plan';
import {ConstructionEngine} from '../src/truss/engine';
import {createLiving,stepLiving,assignLiving,restoreLiving,MAX_TICKS, type LivingSave} from '../src/living-festival/simulation';
const item=(key:number,assetId:string,x:number,z:number,quantity=1):CreativeItem=>({key,assetId,x,z,angle:0,height:0,quantity});
const base=()=>({...newDraft('park',42,true),projectId:'test-clean',items:[
 item(1,'set-lounge',0,-12),item(2,'set-pit',0,-2,4),item(3,'set-power',15,0),item(4,'festival-burger-van',10,10),item(5,'crew-security-cabin',-10,10),item(6,'medical-tent',-16,-8),
]});
const draft=()=>{const d=base();d.items.push(item(7,'cleaning-litter-bin',-3,10,2),item(8,'cleaning-wheelie-bin',2,10),item(9,'cleaning-skip',-6,16),item(10,'cleaning-cart',-9,16));return d;};
test('all four hires are real registered independent game assets with validated floor placement',()=>{
 const d=base(),e=new ConstructionEngine({grid:{width:40,depth:32,height:12}});
 for(const [i,kit] of CLEANING_KIT.entries()){
  const p=item(i+7,kit.id,0,15),asset=CREATIVE_BY_ID[kit.id];
  expect(COMPONENTS.some(c=>c.id===kit.id&&c.paletteGroup==='sitekit')).toBe(true);
  expect(KIT_COMPONENT_MODELS[kit.id]).toBe(kit.id);
  expect(KIT_COMPONENT_THUMBNAILS[kit.id]).toBe(CLEANING_THUMBNAILS[kit.id]);
  expect(existsSync('public/'+CLEANING_MODEL_URLS[kit.id].replace(/^\.?\//,''))).toBe(true);
  expect(existsSync('public/'+CLEANING_THUMBNAILS[kit.id].replace(/^\.?\//,''))).toBe(true);
  expect(asset.tags).toContain('cleaning-kit');expect(itemFootprint(p)).toEqual([kit.dims[0],kit.dims[2]]);expect(itemPrice(p)).toBe(kit.hireCredits);
  expect(placementIssue(d,{...p,height:1},100000)).toMatch(/floor/);
  expect(e.check({componentId:kit.id,anchor:[15,0,15],orientation:0}).ok).toBe(true);
  expect(e.check({componentId:kit.id,anchor:[15,2,15],orientation:0}).ok).toBe(false);
 }
});
test('waste jobs unlock only for installed waste; six original calls persist and cart alone does not unlock',()=>{
 const d=base(),s=createLiving(d,true)!;
 expect(s.manager?.jobs).toHaveLength(6);expect(s.cleaning).toBeUndefined();
 d.items.push(item(7,'cleaning-cart',8,10));expect(createLiving(d,true)?.manager?.jobs).toHaveLength(6);
 const clean=createLiving(draft(),true)!;
 expect(clean.manager?.jobs).toHaveLength(8);expect(clean.people.filter(p=>p.kind==='crew')).toHaveLength(8);
 expect(clean.cleaning).toMatchObject({bins:3,skips:1,carts:1});expect(clean.cleaning?.litter).toHaveLength(8);
 expect(clean.cleaning?.litter.every(p=>!p.cleared)).toBe(true);
});
test('matching cleaning lead visits both real destinations, clears only completed rounds, and restores deterministically',()=>{
 const d=draft(),s=createLiving(d,true)!,m=s.manager!;
 const cleaner=s.people.find(p=>p.role==='Cleaning lead')!;
 let saved:LivingSave|undefined,firstClear=0;
 for(let t=0;t<MAX_TICKS;t++){
  for(const j of m.jobs.filter(j=>j.status==='open')){
   if(j.id==='clean-sweep')expect(assignLiving(s,j.id,'person-3')).toMatch(/Wrong department/);
   const p=s.people.find(p=>p.role===j.role)!;
   expect(assignLiving(s,j.id,p.id),j.id).toBe('');
  }
  stepLiving(s);
  if(m.jobs.find(j=>j.id==='clean-sweep')?.status==='complete'&&!firstClear){firstClear=s.ticks;expect(s.cleaning!.litter.filter(p=>p.cleared)).toHaveLength(4);}
  if(t===710)saved={version:2,signature:s.signature,ticks:s.ticks,speed:2,commands:structuredClone(m.commands)};
 }
 expect(firstClear).toBeGreaterThan(36);
 expect(m.jobs.find(j=>j.id==='clean-final')?.status).toBe('complete');
 expect(s.cleaning!.litter.every(p=>p.cleared)).toBe(true);
 expect(cleaner.visits).toBeGreaterThan(0);
 const l=restoreLiving(d,saved!)!;expect(l).toBeTruthy();
 for(let t=l.state.ticks;t<MAX_TICKS;t++){
  for(const j of l.state.manager!.jobs.filter(j=>j.status==='open'))assignLiving(l.state,j.id,l.state.people.find(p=>p.role===j.role)!.id);
  stepLiving(l.state);
 }
 expect(l.state.cleaning).toEqual(s.cleaning);expect(l.state.manager).toEqual(s.manager);expect(l.state.people).toEqual(s.people);
});
test('unresolved or neglected cleaning calls leave the litter visible',()=>{
 const s=createLiving(draft(),true)!;while(s.ticks<MAX_TICKS)stepLiving(s);
 expect(s.manager!.jobs.find(j=>j.id==='clean-sweep')?.status).toBe('missed');expect(s.cleaning!.litter.every(p=>!p.cleared)).toBe(true);
});

test('native cleaning crew carry a broom and sweep with a visible animated ground-contact head',async()=>{
 const {LivingScene}=await import('../src/living-festival/scene');const T=await import('three');
 const s=createLiving(draft(),true)!,scene=new LivingScene(s);
 const head=scene.group.getObjectByName('cleaning-broom-head') as InstanceType<typeof T.InstancedMesh>,bristles=scene.group.getObjectByName('cleaning-broom-bristles') as InstanceType<typeof T.InstancedMesh>;
 expect(head.count).toBe(2);expect(bristles.count).toBe(2);
 const matrix=new T.Matrix4(),brush=()=>{bristles.getMatrixAt(0,matrix);return new T.Vector3().setFromMatrixPosition(matrix);};
 scene.update(0);const carried=brush();expect(carried.y).toBeGreaterThan(.10);
 const j=s.manager!.jobs.find(j=>j.id==='clean-sweep')!;j.status='on-site';j.personId='person-6';
 scene.update(0);const sweepStart=brush();scene.update(.28);const sweepEnd=brush();
 expect(sweepStart.y).toBeLessThan(.05);expect(sweepEnd.y).toBeCloseTo(sweepStart.y);expect(sweepEnd.distanceTo(sweepStart)).toBeGreaterThan(.2);
 scene.update(0,true);const still=brush();scene.update(1,true);expect(brush().distanceTo(still)).toBeCloseTo(0);scene.dispose();
 const original=new LivingScene(createLiving(base(),true)!);expect(original.group.getObjectByName('cleaning-broom-head')).toBeUndefined();original.dispose();
});
