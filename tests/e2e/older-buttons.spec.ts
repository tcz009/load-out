import {expect,test,type Locator,type Page} from '@playwright/test';
import {STADIUM_KEY,initialStadium,movePitch,pitchAction} from '../../src/stadium/stadium-changeover-state';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {boot,openWorkshopJob} from './helpers';
/** The older jobs write their buttons anew when something else happens: a machine has loaded, or the crew have made a move.
 * A finger that is down at that moment must keep its button. */
const SLOW=!!process.env.CI,READY={timeout:SLOW?120000:45000};
test.use({serviceWorkers:'block'});
test.beforeEach(async({page})=>{test.setTimeout(SLOW?300000:120000);await page.emulateMedia({reducedMotion:'reduce'});});
/** Finger down on `button`, then `happens`, and in the very picture where `drawn` changes: is it still the same button? */
async function held(page:Page,job:Locator,button:Locator,happens:()=>Promise<unknown>,drawn:string){
 await expect(button).toBeEnabled(READY);await button.scrollIntoViewIfNeeded();const at=(await button.boundingBox())!;await page.mouse.move(at.x+at.width/2,at.y+at.height/2);await page.mouse.down();
 const it=(await button.elementHandle())!,before=await job.getAttribute(drawn);
 await it.evaluate(b=>{b.addEventListener('click',()=>{document.body.dataset.tapped='yes';});});
 await happens();await expect(job).not.toHaveAttribute(drawn,before??'',READY);
 expect(await it.evaluate(b=>b.isConnected),'the button under the finger is still there').toBe(true);await page.mouse.up();
}
const tapped=(page:Page)=>expect(page.locator('body'),'the tap came through').toHaveAttribute('data-tapped','yes');
/** The machine's own file waits until the finger is down. */
async function lateMachine(page:Page,file:RegExp){let let_go=()=>{};const wait=new Promise<void>(r=>{let_go=r;});await page.route(file,async route=>{await wait;await route.continue().catch(()=>{});});return let_go;}
const MACHINE=/(counterbalance|telehandler|f25|t9)[^/]*\.glb/i;
for(const id of ['artic-hard','artic-field'])test(id+': the crew are sent, though the machine arrives under the finger',async({page})=>{
 const arrives=await lateMachine(page,MACHINE);await seedBarrierPrerequisites(page,id);await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-artic-job="'+id+'"]').click();const job=page.locator('.au-shift');await expect(job).toHaveAttribute('data-phase','receive',READY);
 await held(page,job,job.locator('[data-au=crew][data-value="2"]'),async()=>arrives(),'data-machine-art');await tapped(page);await expect(job).toHaveAttribute('data-phase','push',READY);
});
test('Counting from the drawing: a piece is counted, though the machines arrive under the finger',async({page})=>{
 const id='festival-drawing-pit',arrives=await lateMachine(page,MACHINE);await seedBarrierPrerequisites(page,id);await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="'+id+'"]').click();const job=page.locator('.bl-shift');await expect(job).toHaveAttribute('data-phase','survey',READY);
 await held(page,job,job.locator('[data-bl=count][data-value$="|1"]').first(),async()=>arrives(),'data-fleet-ready');await tapped(page);await expect(job.locator('[data-count-kind]').first()).toHaveText('1',READY);
});
const stadium=async(page:Page)=>{await boot(page);await openWorkshopJob(page,'open-stadium-changeover');const job=page.getByTestId('stadium-changeover');await expect(job).toHaveAttribute('data-ready','true',READY);return job;};
const crewMove=(job:Locator)=>job.locator('[data-pt=crew-next]').first().evaluate(b=>(b as HTMLElement).click());
test('Stadium changeover: a pitch button is pressed, though the crew make a move under the finger',async({page})=>{
 const job=await stadium(page);await held(page,job,job.locator('[data-stadium=pitch]').last(),()=>crewMove(job),'data-pitch-cursor');await tapped(page);
});
test('Stadium changeover: the board keeps the piece under the finger when the crew move another',async({page})=>{
 let pitch=initialStadium();for(let i=0;i<20;i++){const p=pitchAction(pitch);if(!p)break;pitch=movePitch(pitch,p.id);}
 await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[STADIUM_KEY,JSON.stringify(pitch)] as const);const job=await stadium(page);
 await held(page,job,job.locator('[data-stadium=stock]').last(),()=>crewMove(job),'data-remaining');
});
