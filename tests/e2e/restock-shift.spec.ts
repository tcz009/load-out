import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {backOff,driveBack,driveToBar,forksToLift,noseIn} from './restock-driver';
import {expectSupportClear,expectSupportBadge,supportCareerState} from './support-completion-helpers';
/** Native keyboard and normal Workshop navigation. Only the rendered HUD's
 * read-only data is inspected; no simulation clock, pose or stock mutation. */
test('restock: four actual pallet deliveries and checked departure',async({page},info)=>{
 /* 52 minutes: four long drives by hand took 40 in WebKit on a GitHub machine at half speed. The run is cut off at 60. */test.setTimeout(3_120_000);
 const failures:string[]=[];page.on('pageerror',e=>failures.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().includes('site-service-kit'))failures.push(r.status()+' '+r.url());});
 await boot(page);const originalCareer=await supportCareerState(page);await expectSupportClear(page,'open-fizzy-pop-run',0);await expectSupportBadge(page,'open-fizzy-pop-run',0);await openWorkshopJob(page,'open-fizzy-pop-run');
 const abort=page.locator('.restock-shift');await expect(abort).toBeVisible({timeout:60000});const abortedOwner=await abort.getAttribute('data-board-owner');await abort.locator('[data-rs=action]').click();await expect(abort).toHaveAttribute('data-cold-task',/assigned|on-site/);expect(JSON.parse((await abort.getAttribute('data-board-claims'))!)).toContain('restock:truck');await abort.locator('[data-rs=exit]').click();await expect(abort).toHaveCount(0);await expectSupportClear(page,'open-fizzy-pop-run',0);await expectSupportBadge(page,'open-fizzy-pop-run',0);await openWorkshopJob(page,'open-fizzy-pop-run');
 const root=page.locator('.restock-shift');await expect(root).toBeVisible({timeout:60_000});
 const read=()=>root.evaluate(e=>({...((e as HTMLElement).dataset)}));
 const tasks=async()=>JSON.parse((await read()).crewBoard!) as {id:string;person:string;status:string}[];
 const claims=async()=>JSON.parse((await read()).boardClaims!) as string[];
 const status=async(id:string)=>(await tasks()).find(j=>j.id===id)?.status;
 const phase=async(x:string)=>{await page.waitForFunction(x=>{const d=(document.querySelector('.restock-shift') as HTMLElement)?.dataset;return d?.phase===x||d?.boardFailed==='true';},x,{timeout:180_000});await expect(root).toHaveAttribute('data-board-failed','false');await expect(root).toHaveAttribute('data-phase',x);};
 await expect(root).toHaveAttribute('data-board-event','workshop:fizzy-pop-run');expect(await root.getAttribute('data-board-owner')).not.toBe(abortedOwner);await expect(root).toHaveAttribute('data-board-claims','[]');expect((await tasks()).every(j=>j.status==='open')).toBe(true);
 await expect(root.locator('[data-rs-crew=cold]')).toHaveText('Colin · Delivery · Standby');await expect(root.locator('[data-rs-crew=fork]')).toHaveText('Mick · F25 (you) · Standby 0/4');await expect(root.locator('[data-rs-crew=bar]')).toHaveText('Rosa · Bar · Standby 0/4');
 const until=async(key:string,field:string,op:'>'|'<'|'=',value:number|string)=>{
  await page.keyboard.down(key);
  try{await page.waitForFunction(({field,op,value})=>{const d=(document.querySelector('.restock-shift') as HTMLElement)?.dataset,actual=d?.[field];if(d?.boardFailed==='true')return true;if(actual===undefined)return false;return op==='='?actual===String(value):op==='>'?Number(actual)>Number(value):Number(actual)<Number(value);},{field,op,value},{timeout:120_000});await expect(root).toHaveAttribute('data-board-failed','false');}
  finally{await page.keyboard.up(key);}
 };
 const stop=()=>page.waitForFunction(()=>Math.abs(Number((document.querySelector('.restock-shift') as HTMLElement)?.dataset.speed))<.025,undefined,{timeout:45_000});
 const snap=async(name:string)=>{console.log(name,JSON.stringify(await read(),null,0));await page.screenshot({path:info.outputPath(name+'.png')});};
 await expect(root).toHaveAttribute('data-total','96');await expect(root).toHaveAttribute('data-delivered','0');await snap('01-workshop-entry');
 await root.locator('[data-rs=action]').click();await phase('ready');expect(await status('supplier')).toBe('on-site');expect(await claims()).toContain('restock:truck');await snap('02-truck-arrived-open');
 for(let i=0;i<4;i++){
  const pallet='pop-'+(i+1),forkTask='fork:'+pallet,barTask='bar:'+pallet;
  // Only the first is asked for. The rest Colin fetches as soon as the forklift is out of the way.
  if(!i){await root.locator('[data-rs=action]').click();await phase('stage');expect(await status('supplier')).toBe('on-site');expect(await status(forkTask)).toBe('open');expect(await claims()).toContain('restock:pallet:'+pallet);expect(await claims()).toContain('restock:lorry-jack');expect(await claims()).not.toContain('restock:vehicle:F25');await snap('02b-cold-crew-staging-owned-pallet');}await phase('pickup');await expect(root).toHaveAttribute('data-active-id',pallet);await expect(root).toHaveAttribute('data-ledger-at','slot');expect(await status(forkTask)).toBe('assigned');expect(await status(barTask)).toBe('open');expect(await claims()).toContain('restock:vehicle:F25');expect(await claims()).toContain('restock:pallet:'+pallet);expect(await claims()).not.toContain('restock:pallet-jack');
  if(i===0){const fit=await root.evaluate(e=>{const a=e.querySelector('.rs-status')!.getBoundingClientRect(),b=e.querySelector('.pt-stick')!.getBoundingClientRect(),buttons=[...e.querySelectorAll('.pt-drive button')].map(x=>x.getBoundingClientRect());return {gap:b.top-a.bottom,all44:buttons.every(r=>r.width>=44&&r.height>=44),overflow:document.documentElement.scrollWidth-innerWidth};});expect(fit.gap).toBeGreaterThan(0);expect(fit.all44).toBe(true);expect(fit.overflow).toBeLessThanOrEqual(0);console.log('phone-fit',fit);}
  await snap('03-pallet-'+(i+1)+'-on-lift');
  if(i){await driveBack(page,i-1);}await forksToLift(page);
  // Approach quickly along the shared service road, then creep into the
  // physical openings. No test pose or contact injection.
  if(i)await noseIn(page);else if(Number((await read()).forkZ)>4.5){await until('w','forkZ','<',4.5);await stop();}
  await root.locator('[data-rs=creep]').click();
  await until('w','inserted','>',.985);await stop();
  await root.locator('[data-rs=view]').click();await snap('04-pallet-'+(i+1)+'-real-forks-in');
  await until('r','phase','=','carry');await expect(root).toHaveAttribute('data-carrying','true');await expect(root).toHaveAttribute('data-ledger-at','fork');expect(await status(forkTask)).toBe('on-site');expect(await claims()).toContain('crew:forklift-mick');await snap('05-pallet-'+(i+1)+'-lifted');if(i===0){const a=await page.evaluate(()=>{const d=(window as any).__loadout.audio.getAudioDebugState();return {contextState:d.contextState,audible:d.audible,activeLoopIds:d.yard.activeLoopIds,loadedIds:d.yard.loadedIds,failures:d.yard.failures};});console.log('native audio while loaded',JSON.stringify(a));expect(a.contextState).toBe('running');expect(a.activeLoopIds).toContain('machine.diesel_idle');expect(a.audible.yardLoops).toBeGreaterThan(0);expect(a.failures).toBe(0);}
  await until('r','forkHeight','>',.36);
  for(let tap=0;tap<5&&await root.getAttribute('data-view')!=='rear';tap++)await root.locator('[data-rs=view]').click();
  await expect(root).toHaveAttribute('data-view','rear');
  await root.locator('[data-rs=creep]').click();
  if(i===0){
   // Existing proven native wrong-drop route: floor outside goods-in. Same
   // real player drives/lowers, then picks up that exact same pallet again.
   await until('s','palletZ','>',2.5);await stop();await until('f','phase','=','pickup');
   await expect(root).toHaveAttribute('data-total','96');await expect(root).toHaveAttribute('data-delivered','0');await expect(root).toHaveAttribute('data-ledger-at','floor');await expect(root).toHaveAttribute('data-active-id',pallet);expect(await status(forkTask)).toBe('on-site');expect(await status(barTask)).toBe('open');expect(await claims()).toContain('restock:pallet:'+pallet);expect(await claims()).toContain('restock:vehicle:F25');await snap('05b-wrong-drop-same-pallet-still-owned');
   await until('r','phase','=','carry');await expect(root).toHaveAttribute('data-ledger-at','fork');await until('r','forkHeight','>',.36);
  }
  await driveToBar(page,i);
  await snap('06-pallet-'+(i+1)+'-at-bar');
  await until('f','phase','=','clear');await expect(root).toHaveAttribute('data-carrying','false');await expect(root).toHaveAttribute('data-ledger-at','bay');expect(await status(forkTask)).toBe('on-site');expect(await status(barTask)).toBe('open');await expect(root).toHaveAttribute('data-board-operations',/^[01]$/);expect(await claims()).toContain('restock:vehicle:F25');expect(await claims()).not.toContain('restock:pallet-jack');await snap('06b-checked-but-fork-still-owned-'+(i+1));
  /* Caught as it happens, all in one look: on a slow machine the pallet is away and the next one claimed before a second look. */
  const handed=page.waitForFunction(bar=>{const d=(document.querySelector('.restock-shift') as HTMLElement|null)?.dataset;if(d?.phase!=='store')return null;const jobs=JSON.parse(d.crewBoard!) as {id:string;status:string}[];return jobs.find(j=>j.id===bar)?.status==='on-site'?{jobs,claims:JSON.parse(d.boardClaims!) as string[],failed:d.boardFailed}:null;},barTask,{timeout:300_000}).then(h=>h.jsonValue());
  const [hand]=await Promise.all([handed,backOff(page,i)]);expect(hand!.failed).toBe('false');expect(hand!.jobs.find(j=>j.id===forkTask)?.status).toBe('complete');expect(hand!.claims).not.toContain('restock:vehicle:F25');expect(hand!.claims).toContain('restock:pallet:'+pallet);expect(hand!.claims).toContain('restock:pallet-jack');await snap('06c-bar-crew-physical-handover-'+(i+1));
  await expect(root).toHaveAttribute('data-delivered',String(i+1),{timeout:120_000});
  await expect(root).toHaveAttribute('data-total','96');
  await expect(root).toHaveAttribute('data-stage-index',String(i+1),{timeout:120_000});if(i===3)await phase('complete');expect(await status(forkTask)).toBe('complete');expect(await status(barTask)).toBe('complete');expect(await claims()).not.toContain('restock:pallet:'+pallet);expect(await status('supplier')).toBe(i<3?'on-site':'complete');await snap('07-pallet-'+(i+1)+'-checked-in');
  // Reset view to chase for the next approach, using the actual control.
  if(i<3){let loops=0;while((await read()).view!=='chase'&&loops++<5)await root.locator('[data-rs=view]').click();}
 }
 await expect(root).toHaveAttribute('data-truck-away','true');await expect(root).toHaveAttribute('data-delivered','4');await expect(root).toHaveAttribute('data-total','96');
 expect((await tasks()).every(j=>j.status==='complete')).toBe(true);await expect(root).toHaveAttribute('data-board-claims','[]');await expect(root).toHaveAttribute('data-board-operations','0');await expect(root.locator('[data-rs-crew=cold]')).toHaveText('Colin · Delivery · Done');await expect(root.locator('[data-rs-crew=fork]')).toHaveText('Mick · F25 (you) · Done 4/4');await expect(root.locator('[data-rs-crew=bar]')).toHaveText('Rosa · Bar · Done 4/4');{const people=JSON.parse((await read()).people!) as {id:string;cab:boolean}[];expect(people.find(p=>p.id==='colin')!.cab,'the driver went with the lorry').toBe(true);}await expectSupportClear(page,'open-fizzy-pop-run',1);await snap('08-complete');const ledger=JSON.parse((await read()).manifest!);expect(ledger.map((v:any)=>[v.id,v.at.in,v.at.bay,v.count])).toEqual([1,2,3,4].map(i=>['pop-'+i,'bay','bar-'+i,24]));expect(failures).toEqual([]);
 console.log('audio',JSON.stringify(await page.evaluate(()=>{const a=(window as any).__loadout.audio.getAudioDebugState();return {contextState:a.contextState,audible:a.audible,yard:a.yard};})));
 /* Rosa opens the bar first */await expect(root).toHaveAttribute('data-ending',/thumbs up|staying/,{timeout:120_000});await snap('09-rosa-opens-the-bar');await root.locator('[data-rs=action]').click();await expect(root).toHaveCount(0);await expect(page.locator('#screen-workshop [data-action="open-fizzy-pop-run"]')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>{const a=(window as any).__loadout.audio.getAudioDebugState();return {loops:a.yard.activeLoops,ambience:a.yard.ambienceRequested,failures:a.yard.failures};}),{timeout:20000}).toEqual({loops:0,ambience:null,failures:0});
 const sw=await page.evaluate(async()=>{const r=await fetch('/sw.js');return {status:r.status,type:r.headers.get('content-type'),registered:!!(await navigator.serviceWorker.getRegistration())};});console.log('post-exit SW/audio',JSON.stringify({sw,clean:true}));expect(sw.status).toBe(200);expect(sw.type).toContain('javascript');expect(sw.registered).toBe(true);expect(failures).toEqual([]);
 await expectSupportBadge(page,'open-fizzy-pop-run',1);await page.screenshot({path:info.outputPath('14-workshop-completion-badge.png')});
 await boot(page);await expectSupportBadge(page,'open-fizzy-pop-run',1);await expectSupportClear(page,'open-fizzy-pop-run',1);await openWorkshopJob(page,'open-fizzy-pop-run');await expect(root).toHaveAttribute('data-phase','arrival',{timeout:60000});await expect(root).toHaveAttribute('data-board-claims','[]');expect((await tasks()).every(j=>j.status==='open')).toBe(true);await root.locator('[data-rs=exit]').click();await expect(root).toHaveCount(0);await expectSupportBadge(page,'open-fizzy-pop-run',1);await expectSupportClear(page,'open-fizzy-pop-run',1);expect(await supportCareerState(page)).toEqual(originalCareer);
});
