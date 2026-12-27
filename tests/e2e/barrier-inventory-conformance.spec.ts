import {expect,test,type Page} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS,surveyKinds,type LogisticsJob} from '../../src/barrier/logistics-plan';
// Published fleet identities, written out: the game module needs Vite to load.
const ASSETS={BX18:'model.vehicle.rigid18',AB44:'model.vehicle.artic44',F25:'model.forklift.counterbalance'} as const;type FleetCode=keyof typeof ASSETS;

const getJob=(id:string)=>LOGISTICS_JOBS.find(j=>j.id===id)!;
const open=async(page:Page,job:LogisticsJob)=>{
 await page.emulateMedia({reducedMotion:'reduce'});await seedBarrierPrerequisites(page,job.id);
 await page.goto('/?inventoryAudit=1');
 await openWorkshopJob(page,'open-barrier-shift');
 await page.locator('[data-logistics-job="'+job.id+'"]').click();
 const shift=page.locator('.bl-shift');
 await expect(shift).toHaveAttribute('data-phase',job.survey?'survey':'delivery',{timeout:60000});
 const click=async(action:string,value?:string)=>{
  await shift.locator('.bl-console [data-bl="'+action+'"]'+(value===undefined?'':'[data-value="'+value+'"]')).click();
  await expect(shift).toHaveAttribute('data-busy','false',{timeout:30000});
 };
 if(job.survey){
  for(const kind of surveyKinds(job))for(const _ of job.slots.filter(s=>s.kind===kind))await click('count',kind+'|1');
  await click('survey-confirm');
 }
 await expect(shift).toHaveAttribute('data-phase','delivery');
 await expect(shift).toHaveAttribute('data-rendered','true');
 await expect.poll(async()=>JSON.parse(await shift.getAttribute('data-inventory-audit')??'{}').phase,{timeout:30000}).toBe('delivery');
 return {shift,click,read:async()=>JSON.parse(await shift.getAttribute('data-inventory-audit')??'{}')};
};
function assertFleet(actual:any,code:FleetCode,label:string){
 expect.soft(actual,label).toMatchObject({status:'glb',code,assetId:ASSETS[code],visibleModels:[code]});
 expect.soft(actual.hiddenProcedural,label+' procedural visual roots hidden').toBeGreaterThan(0);
}
test('canonical inventory · positive control: Main Stage Barrier Drawing',async({page})=>{
 const job=getJob('festival-drawing-pit'),a=await open(page,job);
 // This control was already using the fleet loader on .37; do not relax the negative cases.
 await expect(a.shift).toHaveAttribute('data-truck-art','glb',{timeout:60000});
 await expect(a.shift).toHaveAttribute('data-machine-art','glb',{timeout:60000});
 await expect.poll(async()=>{const s=await a.read();return [s.truck?.status,s.machine?.status];},{timeout:30000}).toEqual(['glb','glb']);
 const s=await a.read();
 console.log('inventory positive',JSON.stringify(s));
 assertFleet(s.truck,'AB44','Main Stage delivery');assertFleet(s.machine,'F25','Main Stage counterbalance');
 expect(s.carrier).toContain('pit-dolly-empty');
 expect(s.payload).toEqual(Array(9).fill('pit-folded'));
 expect(s.installed).toEqual([]);
});
test('canonical inventory · Velvet Route delivery uses inventory fleet',async({page})=>{
 const job=getJob('reception-queue'),a=await open(page,job);
 await expect.poll(async()=>{const s=await a.read();return Boolean(s.truck&&s.machine&&s.truck.status!=='loading'&&s.machine.status!=='loading');},{timeout:60000}).toBe(true);
 const s=await a.read();console.log('inventory Velvet Route',JSON.stringify(s));
 assertFleet(s.truck,'BX18','Velvet Route 18t rigid');assertFleet(s.machine,'F25','Velvet Route counterbalance');
 // Queue modules are a different carrier family: do not assert folded pit stock or bolts.
 await a.click('delivery',job.truck);await a.click('pair','2');const first=job.slots[0];await a.click('select',first.kind);await a.click('fit',first.id);await a.click('bolt','0');
 await expect.poll(async()=>{const s=await a.read();return s.installed.length;},{timeout:30000}).toBe(1);
 expect((await a.read()).installed).toEqual(['queue-belt-chrome-black']);
});
