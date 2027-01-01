import {test} from '@playwright/test';
import {boot,openWorkshopJob} from '../e2e/helpers';
import {seedBarrierPrerequisites} from '../e2e/barrier-career-fixtures';
/** The one picture a job draws straight after the phone is turned, before its next ordinary one, and that next one. Both ways. */
for(const id of ['pit-stillage','arena-dolly','pit-two-plant'])test(id,async({page})=>{test.setTimeout(150000);const out=process.env.OUT!;await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{const w=window as any,raf=window.requestAnimationFrame.bind(window);let held:FrameRequestCallback[]|null=null;window.requestAnimationFrame=f=>held?held.push(f):raf(f);w.__hold=()=>{held=[];};w.__go=()=>{const q=held??[];held=null;q.forEach(f=>raf(f));};});
 await seedBarrierPrerequisites(page,id);await boot(page);await openWorkshopJob(page,'open-barrier-shift');const card=page.locator('[data-logistics-job="'+id+'"]').first();if(!await card.count()){console.log('no',id,await page.locator('[data-logistics-job]').evaluateAll(a=>a.map(e=>(e as HTMLElement).dataset.logisticsJob).join(' ')));return;}await card.click({timeout:20000});await page.waitForTimeout(7000);
 for(const [n,width,height] of [['wide',844,390],['tall',390,844]] as const){await page.evaluate(()=>(window as any).__hold());await page.setViewportSize({width,height});await page.waitForTimeout(500);await page.screenshot({path:`${out}/${id}-${n}-turned.png`});await page.evaluate(()=>(window as any).__go());await page.waitForTimeout(1200);await page.screenshot({path:`${out}/${id}-${n}-next.png`});}
});
