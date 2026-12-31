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
/** The jobs that open another way or have no sound panel: any other button that makes the job draw itself again, pressed twice, does the same. */
async function tapKept(page:Page,job:Locator,start:string,other:string,shows:'aria-pressed'|'aria-expanded'|'words'){
 const b=job.locator(start).first();await expect(b).toBeVisible(READY);await expect(b).toBeEnabled(READY);await b.scrollIntoViewIfNeeded();const at=(await b.boundingBox())!;
 await page.mouse.move(at.x+at.width/2,at.y+at.height/2);await page.mouse.down();
 const same=await job.evaluate((root,[q,o,s])=>{const was=root.querySelector(q),look=()=>{const e=root.querySelector(o)!;return s==='words'?e.textContent:e.getAttribute(s);},first=look();root.querySelector<HTMLElement>(o)!.click();const second=look();root.querySelector<HTMLElement>(o)!.click();return {drawn:first!==second,kept:!!was&&root.querySelector(q)===was};},[start,other,shows] as const);
 await page.mouse.up();expect(same.drawn,'the job did draw itself again').toBe(true);expect(same.kept,'the button under the finger is still there').toBe(true);
}
for(const [name,action,id] of [['Toilet Compound','open-toilet-compound','toilet-compound-job'],['Rubbish Round','open-rubbish-round','rubbish-round-job']] as const)test(name+': the first shift starts, though its cards are drawn again under the finger',async({page})=>{
 await boot(page);await openWorkshopJob(page,action);const job=page.getByTestId(id);await expect(job).toHaveAttribute('data-ready','true',READY);const before=(await job.getAttribute('data-stage'))!;
 await tapKept(page,job,'[data-rv=start][data-id="1"]','.rv-look','aria-pressed');await expect(job).not.toHaveAttribute('data-stage',before,READY);
});
test('Fizzy Pop Run: the lorry is called in, though the job is drawn again under the finger',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-fizzy-pop-run');const job=page.locator('.restock-shift');await expect(job.locator('canvas')).toBeVisible(READY);await expect(job).toHaveAttribute('data-phase','arrival');
 await tapKept(page,job,'[data-rs=action]','[data-rs=view]','words');await expect(job).not.toHaveAttribute('data-phase','arrival',READY);
});
test('Plant Drop: the ramps go down, though the job is drawn again under the finger',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-plant-drop');const job=page.locator('.plant-drop');await expect(job).toHaveAttribute('data-rendered','true',READY);await expect(job).toHaveAttribute('data-task','open',READY);
 await tapKept(page,job,'.pt-actions [data-pt=go]','.pt-head [data-pt=sound]','aria-expanded');await expect(job).not.toHaveAttribute('data-task','open',READY);
});
test('Pit Team: both crew are called, though the job is drawn again under the finger',async({page})=>{
 await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},['loadout.barrier-logistics.v1.pit-stillage',JSON.stringify({crew:false,mistakes:0,turn:0,kind:null,active:null,phase:'pair',placed:[],installed:[],bolts:4,handover:false})] as const);
 await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();const job=page.locator('.pit-team');await expect(job).toHaveAttribute('data-rendered','true',READY);await expect(job).toHaveAttribute('data-phase','pair');
 await tapKept(page,job,'.pt-actions [data-pt=pair]','.pt-head [data-pt=sound]','aria-expanded');await expect(job).not.toHaveAttribute('data-phase','pair',READY);
});
test('The Full Shift: a piece of kit is picked, though the list is drawn again under the finger',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-tour-day');const job=page.getByTestId('tour-day'),kit=job.locator('[data-tour=choices] button').first();await expect(job).toHaveAttribute('data-ready','true',READY);await expect(kit).toBeEnabled(READY);
 // The list offers one piece at a time. It is picked already, so another finger on it draws the very same list again.
 await kit.click();await expect(kit).toHaveAttribute('aria-pressed','true');await kit.scrollIntoViewIfNeeded();const at=(await kit.boundingBox())!;
 await page.mouse.move(at.x+at.width/2,at.y+at.height/2);await page.mouse.down();
 const kept=await job.evaluate(root=>{const q='[data-tour=choices] button',was=root.querySelector<HTMLElement>(q)!;was.click();root.addEventListener('click',e=>{if((e.target as HTMLElement).closest(q))(root as HTMLElement).dataset.tapped='yes';},{once:true});return root.querySelector(q)===was;});
 await page.mouse.up();expect(kept,'the button under the finger is still there').toBe(true);await expect(job,'the tap came through').toHaveAttribute('data-tapped','yes');
});
