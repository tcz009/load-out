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
for(const [w,h] of [[390,844],[375,667],[360,640],[320,568],[844,390],[667,375],[568,320]] as const)test('Toilet Compound: the longest advice stays clear of the drive stick, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width:w,height:h});await page.emulateMedia({reducedMotion:'reduce'});await boot(page,{folded:true});const root=await open(page,'place',{hands:true});
 await expect(root).toHaveAttribute('data-mode','drive',{timeout:30000});await page.evaluate(()=>{const job=(window as any).__loadout.nyeJob;job.tell('Can’t see past it? Turn round and reverse, or go forwards nice and steady. Your banksman will see you in.');job.render();});
 await expect(root.locator('.rv-message')).toContainText('Turn round and reverse');await page.waitForTimeout(400);await info.attach('advice '+w,{body:await page.screenshot(),contentType:'image/png'});
 const over=()=>root.evaluate(e=>{e.querySelector('[data-rv-text=step]')!.textContent='SHIFT 3 · STEP 10 OF 10';const box=(x:Element)=>x.getBoundingClientRect(),there=[...e.querySelectorAll('.pt-stick,.pt-drive button,.tc-read,.vt-head button')].filter(x=>x.checkVisibility());return [...e.querySelectorAll<HTMLElement>('.rv-steps,.rv-panel>:not(.rv-controls),.rv-panel button')].filter(x=>x.checkVisibility()&&box(x).height>0).flatMap(x=>there.filter(t=>{const r=box(x),s=box(t);return r.left<s.right-1&&s.left<r.right-1&&r.top<s.bottom-1&&s.top<r.bottom-1;}).map(t=>(x.className||x.textContent)+' over '+(t.className||t.textContent)));});
 expect(await over(),'with the advice up').toEqual([]);
 await expect(root.locator('.rv-message')).toBeEmpty({timeout:30000});/* As when he has just said something new: read once, his line steps back. */await root.evaluate(e=>{(e as HTMLElement).dataset.words='fresh';});await expect(root.locator('.rv-jim')).toBeVisible();expect(await over(),'with what Jim says up').toEqual([]);
 // A tap on Crew brings the three buttons out for a few seconds: they too stand clear of everything, with the longest advice up.
 await root.locator('.glass-crew').click();await expect(root.locator('.crew-bar').first()).toBeVisible();await page.evaluate(()=>{const job=(window as any).__loadout.nyeJob;job.tell('Can’t see past it? Turn round and reverse, or go forwards nice and steady. Your banksman will see you in.');job.render();});
 await expect(root.locator('.rv-message')).toContainText('Turn round and reverse');expect(await over(),'with the crew buttons out').toEqual([]);await info.attach('crew '+w,{body:await page.screenshot(),contentType:'image/png'});
});
