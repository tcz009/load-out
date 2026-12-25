import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
/** The other stadium specs use reduced motion for speed; this one watches real movement. */
test('stadium changeover: forklift and crew physically work an order at normal motion, then the save resumes it',async({page})=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'no-preference'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-stadium-changeover');
 const root=page.getByTestId('stadium-changeover'),view=root.locator('.stadium-view'),btn=(a:string,id?:string)=>root.locator(`[data-stadium="${a}"]${id?`[data-id="${id}"]`:''}`);
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await btn('pace','8').click();
 const motion=async()=>JSON.parse((await view.getAttribute('data-motion'))!) as {fork:number[];set:number;hand:number;pallet:number};
 const start=await motion();
 // Record every published frame: polling from outside can miss a short trip.
 await view.evaluate(v=>{const seen={pitchSide:false,hand:0,inKerb:0};(window as unknown as {seen:typeof seen}).seen=seen;new MutationObserver(()=>{const m=JSON.parse((v as HTMLElement).dataset.motion!);if(m.fork[0]<36)seen.pitchSide=true;seen.hand=Math.max(seen.hand,m.hand);if(Math.abs(m.fork[0]-42.05)<.6&&(m.fork[1]<-11||m.fork[1]>-2))seen.inKerb++;}).observe(v,{attributes:true,attributeFilter:['data-motion']});});
 await btn('pitch','deliver-underlay').click();await btn('pitch','lay-underlay').click();
 await expect(root).toHaveAttribute('data-busy','true');await expect(root.locator('[data-stadium-value=work]')).toContainText('Forklift');
 await expect(root).toHaveAttribute('data-busy','false',{timeout:120000});const end=await motion(),seen=await page.evaluate(()=>(window as unknown as {seen:{pitchSide:boolean;hand:number;inKerb:number}}).seen);
 expect(seen.pitchSide).toBe(true);expect(seen.hand).toBeGreaterThan(0);expect(seen.inKerb).toBe(0);
 expect(end.set-start.set).toBe(18);expect(end.set+end.pallet).toBe(start.set+start.pallet);
 await expect(view).toHaveAttribute('data-pedestrian-violations','0');await expect(view).toHaveAttribute('data-pedestrian-stalls','0');
 await btn('exit').click();await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(root).toHaveAttribute('data-pitch-cover','terram');expect((await motion()).set).toBe(end.set);expect(errors).toEqual([]);
});
