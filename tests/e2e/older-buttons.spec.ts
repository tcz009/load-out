import {expect,test,type Locator,type Page} from '@playwright/test';
import {STADIUM_KEY,initialStadium,movePitch,pitchAction} from '../../src/stadium/stadium-changeover-state';
import {BATCHES,EXTERIOR_KEY,IN_SEGMENTS,crossingFor,exteriorStep,initialExterior,type Action,type ExteriorState} from '../../src/stadium-exterior/exterior-plan';
import {FLEET_BED_TOP} from '../../src/forklift/flatbed-sizes';
import {STATION,StationDrive} from '../../src/stadium-exterior/station-drive';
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
/** Station to Stadium, taken up where these actions leave it. */
function station(actions:Action[]){let s=initialExterior();for(const a of actions){const r=exteriorStep(s,a);if(r.issue)throw new Error(r.issue);s=r.state;}return s;}
const DELIVERED=BATCHES.flatMap(batch=>{const tag={batch,bay:batch};return [{type:'spot'},{type:'load',...tag},{type:'travel',...tag},...crossingFor(batch)?[{type:'hold'}]:[],{type:'spot'},{type:'deliver',...tag}] as Action[];});
/** The van a metre short of the crossing, with the first tag on it. */
function shortOfTheCrossing(){const s=station([{type:'spot'},{type:'load',batch:'01',bay:'01'}]),d=new StationDrive(s);d.truck.z=STATION.crossZ-1;d.loaded=true;d.board=0;Object.assign(d.cargo,{x:d.truck.x,z:d.truck.z-1.98,y:FLEET_BED_TOP});d.forklift.pose.z=d.truck.z-STATION.followGap;return {s,save:d.snapshot(s)};}
async function openStation(page:Page,s:ExteriorState,drive?:unknown){
 await page.addInitScript(([k,v,d])=>{localStorage.setItem(k,v);if(d)localStorage.setItem('loadout.stadium-first-delivery.v1',d);},[EXTERIOR_KEY,JSON.stringify(s),drive?JSON.stringify(drive):''] as const);
 await boot(page);await openWorkshopJob(page,'open-stadium-exterior');const job=page.locator('.stadium-exterior');await expect(job.getByTestId('stadium-exterior-scene')).toBeVisible(READY);return job;
}
test('Station to Stadium: Exit is pressed, though the crew make a move under the finger',async({page})=>{
 const s=station([...DELIVERED,...IN_SEGMENTS.map(p=>({type:'fit',id:p.id,count:p.count,turn:p.turn}) as Action)]);expect(s.phase).toBe('arrival');
 const job=await openStation(page,s);await held(page,job,job.locator('[data-sx=exit]'),()=>crewMove(job),'data-phase');await tapped(page);await expect(job).toHaveCount(0);
});
test('Station to Stadium: the stick stays the same one, lets go at the crossing and works again after it',async({page})=>{
 const {s,save}=shortOfTheCrossing(),job=await openStation(page,s,save);await expect(job).toHaveAttribute('data-manual-vehicle','truck',READY);
 const stick=job.locator('.pt-stick'),pad=job.locator('.pt-drive'),far=()=>job.evaluate(e=>JSON.parse((e as HTMLElement).dataset.manualPose!).truck.z as number),clock=()=>job.evaluate(e=>Number((e as HTMLElement).dataset.clock));
 const push=async()=>{await stick.scrollIntoViewIfNeeded();const b=(await stick.boundingBox())!,x=b.x+b.width/2,y=b.y+b.height/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-46,{steps:3});};
 const it=(await stick.elementHandle())!;await push();await expect(job).toHaveAttribute('data-manual-vehicle','hold',READY);
 expect(await it.evaluate(b=>b.isConnected),'the stick under the finger is still there').toBe(true);
 // Nobody drives at the crossing: no stick to press, and none that is still held.
 await expect(pad).toBeHidden();await expect(job.locator('.pt-stick.on')).toHaveCount(0);const stopped=await far();
 await job.locator('[data-sx=hold]').evaluate(b=>(b as HTMLElement).click());await expect(pad).toBeVisible(READY);
 const then=await clock();await expect.poll(clock,READY).toBeGreaterThan(then+1);expect(await far(),'the van does not set off by itself under the old finger').toBeCloseTo(stopped,3);
 await page.mouse.up();await push();await expect.poll(far,READY).toBeGreaterThan(stopped+.3);await page.mouse.up();
});
test('Station to Stadium: the view fits after the phone is turned, and turned back',async({page})=>{
 const {s,save}=shortOfTheCrossing(),job=await openStation(page,s,save);await expect(job).toHaveAttribute('data-manual-vehicle','truck',READY);const was=page.viewportSize()!;
 const fits=()=>job.locator('.sx-view').evaluate(v=>{const c=v.querySelector('canvas')!,box=v.getBoundingClientRect(),r=c.getBoundingClientRect(),shape=c.width/c.height;return Math.abs(r.width-v.clientWidth)<2&&Math.abs(r.height-v.clientHeight)<2&&box.width>100&&Math.abs(shape/(r.width/r.height)-1)<.02;});
 for(const size of [{width:844,height:390},was]){await page.setViewportSize(size);await expect.poll(fits,READY).toBe(true);}
});
