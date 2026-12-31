import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const SLOW=!!process.env.CI,KEY='loadout-toilet-compound-v1';
const open=async(page:Page,stage:string,more:object={})=>{await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({version:1,shift:1,stage,done:[],at:{},finished:[],hands:false,byHand:0,bang:0,knocks:0,over:0,turned:0,...more})] as const);await openWorkshopJob(page,'open-toilet-compound');const root=page.getByTestId('toilet-compound-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});return root;};
for(const [w,h] of [[390,844],[844,390]] as const)test('Toilet Compound: one crew leaves on foot behind the forklift and the next walks on, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?480000:180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});await boot(page);const late={timeout:SLOW?150000:60000},shot=async(name:string)=>info.attach(name+'-'+w+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 const leave=async(root:Awaited<ReturnType<typeof open>>)=>{await root.locator('[data-rv="exit"]').first().click();await expect(root).toHaveCount(0);};
 // The toilet company's two on the first unit, everybody finished in 3D.
 let root=await open(page,'place');const view=root.locator('.rv-view');await expect(view).toHaveAttribute('data-people','5',{timeout:90000});await page.waitForTimeout(SLOW?9000:7000);await shot('toilets-place');await leave(root);
 // Nothing fades: the machine drives off, its crew walk after it, site crew come on.
 root=await open(page,'pull-out');await expect(view).toHaveAttribute('data-people','5',{timeout:90000});await shot('toilets-leaving');await expect(root).toHaveAttribute('data-stage','blocks',late);await page.waitForTimeout(1500);await shot('toilets-site-crew');await expect.poll(async()=>Number(await root.getAttribute('data-done')),late).toBeGreaterThan(1);await shot('toilets-blocks');await leave(root);
 // Clips out of their own bag, then the hand-over.
 root=await open(page,'clips');await expect(view).toHaveAttribute('data-people','5',{timeout:90000});await expect.poll(async()=>Number(await root.getAttribute('data-done')),late).toBeGreaterThan(0);await shot('toilets-clips');await leave(root);
 root=await open(page,'hand-over');await expect(view).toHaveAttribute('data-people','5',{timeout:90000});await shot('toilets-hand-over');await expect(root).toHaveAttribute('data-stage','complete',late);expect(errors).toEqual([]);
});
