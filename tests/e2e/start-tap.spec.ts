import {expect,test,type Locator,type Page} from '@playwright/test';
import {STADIUM_KEY,initialStadium,movePitch,pitchAction} from '../../src/stadium/stadium-changeover-state';
import {startTicket} from './ticket-player';
import {boot,openWorkshopJob} from './helpers';
/** A tap takes a moment, and on a slow phone a picture can come in between. If the job writes its card
 * again under the finger, the button that went down is gone and the tap is lost. */
const SLOW=!!process.env.CI,READY={timeout:SLOW?120000:45000};
const JOBS:[string,string,string][]=[['Cable Crew','open-cable-crew','.cable-run'],['Laying mats','open-flooring-crew','.mat-run'],['Band Changeover','open-changeover','.changeover'],['Truss hoists','open-truss-hoists','.truss-hoists'],['Lamp Focus','open-lamp-focus','.lamp-focus'],['Roof lamps','open-roof-lamps','.roof-lamps'],['Chair clear-up','open-chair-clear-up','.chair-clear-up']];
async function tapThroughARedraw(page:Page,job:Locator,start:string){
 await expect(job).toHaveAttribute('data-rendered','true',READY);await expect(job).toHaveAttribute('data-phase','brief');const b=job.locator(start);await b.scrollIntoViewIfNeeded();const at=(await b.boundingBox())!;
 await page.mouse.move(at.x+at.width/2,at.y+at.height/2);await page.mouse.down();
 // Sound opened and shut again by another finger: every job draws its card anew for that.
 const same=await job.evaluate((root,q)=>{const was=root.querySelector(q),sound=root.querySelector<HTMLElement>('.pt-head [data-pt=sound]')!;sound.click();const open=(root as HTMLElement).dataset.sound;sound.click();return {open,kept:!!was&&root.querySelector(q)===was};},start);
 await page.mouse.up();expect(same.open,'the job did draw itself again').toBe('open');expect(same.kept,'the button under the finger is still there').toBe(true);await expect(job).not.toHaveAttribute('data-phase','brief',READY);
}
test.beforeEach(async({page})=>{test.setTimeout(SLOW?300000:120000);await page.emulateMedia({reducedMotion:'reduce'});});
for(const [name,action,root] of JOBS)test(name+' starts, though its card is drawn again under the finger',async({page})=>{await boot(page);await openWorkshopJob(page,action);await tapThroughARedraw(page,page.locator(root),'[data-sl=start]');});
test('The end with no crane starts, though its card is drawn again under the finger',async({page})=>{
 let pitch=initialStadium();for(let i=0;i<20;i++){const p=pitchAction(pitch);if(!p)break;pitch=movePitch(pitch,p.id);}
 await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[STADIUM_KEY,JSON.stringify(pitch)] as const);await boot(page);await openWorkshopJob(page,'open-stadium-changeover');await expect(page.getByTestId('stadium-changeover')).toHaveAttribute('data-ready','true',READY);await page.locator('[data-stadium=hands]').click();await tapThroughARedraw(page,page.locator('.end-run'),'[data-sl=start]');
});
test('A forklift ticket starts, though its card is drawn again under the finger',async({page})=>{await boot(page);await openWorkshopJob(page,'open-plant-yard');await startTicket(page,'forklift','practice');await tapThroughARedraw(page,page.locator('.ticket-run'),'[data-tr=start]');});
