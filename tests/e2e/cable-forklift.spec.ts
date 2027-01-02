import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/* The card is up before the forklift that brings the ramps has loaded. Every
 * button on it has to work straight away, however long that takes. */
const SLOW=!!process.env.CI,READY={timeout:60000};
/** The forklift takes this many seconds, never comes at all, or fails. */
type Load=5|'never'|'fails'|/** comes when the test says so */'held';
const open=async(page:Page,load:Load)=>{
 // At window.fetch: a service worker can answer page.route() from its cache.
 await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(load=>{const real=window.fetch.bind(window),w=window as unknown as {forkAsked:number};w.forkAsked=0;window.fetch=(input,init)=>{const url=input instanceof Request?input.url:String(input);if(!/forklifts\/counterbalance[^/]*\.glb/i.test(url))return real(input,init);w.forkAsked++;return load==='never'?new Promise<Response>(()=>{}):load==='held'?new Promise<void>(ok=>{(w as unknown as {letItCome:()=>void}).letItCome=ok;}).then(()=>real(input,init)):load==='fails'?Promise.reject(new Error('no forklift, for this test')):new Promise(ok=>setTimeout(ok,load*1000)).then(()=>real(input,init));};},load);
 await boot(page);await openWorkshopJob(page,'open-cable-crew');const s=page.locator('.cable-run');await expect(s).toHaveAttribute('data-phase','brief',READY);await expect(s.locator('[data-sl=start]')).toBeVisible(READY);expect(await page.evaluate(()=>(window as unknown as {forkAsked:number}).forkAsked),'the forklift was asked for').toBeGreaterThan(0);return s;
};
for(const load of [5,'never','fails'] as const){
 const name=load===5?'a forklift that takes 5 seconds':load==='never'?'a forklift that never comes':'a forklift that fails to load';
 test('Cable Crew with '+name+': the first version opens',async({page})=>{test.setTimeout(SLOW?240000:90000);const s=await open(page,load);await s.locator('[data-sl=old]').click();await expect(page.locator('.cc-shift')).toBeVisible(READY);await expect(s).toHaveCount(0);/* And what was on its way does not come back over it. */await page.waitForTimeout(load===5?6000:500);await expect(s).toHaveCount(0);await expect(page.locator('.cc-shift')).toBeVisible();});
 test('Cable Crew with '+name+': Back leaves, and it opens again',async({page})=>{test.setTimeout(SLOW?240000:90000);const s=await open(page,load);await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);await openWorkshopJob(page,'open-cable-crew');await expect(s).toHaveAttribute('data-phase','brief',READY);await expect(s).toHaveCount(1);});
 test('Cable Crew with '+name+': START starts the job',async({page},info)=>{
  test.setTimeout(SLOW?240000:90000);const s=await open(page,load),start=s.locator('[data-sl=start]'),/* a slow machine can take the five seconds just to get here, and then there is nothing to wait for */here=!!(await s.getAttribute('data-fork'));await start.click();
  if(load!=='fails'&&!here&&!(load===5&&await s.getAttribute('data-phase')==='push')){await expect(start).toHaveText('Getting the forklift...');await info.attach('getting-the-forklift.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});for(const other of ['[data-sl=old]','.pt-head [data-pt=exit]'])await expect(s.locator(other)).toBeEnabled();}
  /* On GitHub's machines the clock of the job runs slower than the one on the wall. */await expect(s).toHaveAttribute('data-phase','push',{timeout:SLOW?120000:25000});await expect(s).toHaveAttribute('data-pallet',load===5?/* it was worth waiting for */'coming':'down');await expect(s.locator('.sl-card')).toBeHidden();
 });
}
test('Cable Crew: while START waits for the forklift, the first version still opens',async({page})=>{test.setTimeout(SLOW?240000:90000);const s=await open(page,'never');await s.locator('[data-sl=start]').click();await s.locator('[data-sl=old]').click();await expect(page.locator('.cc-shift')).toBeVisible(READY);await expect(s).toHaveCount(0);});
/* Lost once on GitHub on 31 December: the forklift came in while the finger was down, the card was drawn again with the same words, and the job stood on its card for thirteen minutes. */
test('Cable Crew: the forklift comes in while a finger is on START, and the job still starts',async({page})=>{test.setTimeout(SLOW?240000:90000);const s=await open(page,'held');expect(await s.getAttribute('data-fork')??'','it is not here yet').toBe('');const b=(await s.locator('[data-sl=start]').boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.evaluate(()=>(window as unknown as {letItCome:()=>void}).letItCome());await expect(s).toHaveAttribute('data-fork',/\d/,READY);await page.mouse.up();await expect(s).toHaveAttribute('data-phase','push',{timeout:SLOW?120000:25000});});
