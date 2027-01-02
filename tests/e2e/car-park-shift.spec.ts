import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {carParkData,nobodyInside,playCarPark} from './car-park-player';
import {expectSupportClear,expectSupportBadge,supportCareerState} from './support-completion-helpers';
/** Real menu, normal simulation clock, every step done with the on-screen stick, lever and button. No seeded stock,
 * cars, crew, gate, positions, or completion. Read-only rendered HUD telemetry. */
test('Car Park Open: set real kit, admit/park two cars, return both visitors, clear exit',async({page},info)=>{
 test.setTimeout(2_400_000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('site-service-kit')&&r.status()>=400)errors.push(r.status()+' '+r.url());});
 await boot(page);const originalCareer=await supportCareerState(page);await expectSupportClear(page,'open-car-park',0);await expectSupportBadge(page,'open-car-park',0);await openWorkshopJob(page,'open-car-park');
 const abort=page.locator('.car-park-shift');await expect(abort).toBeVisible({timeout:60000});const abortedOwner=await abort.getAttribute('data-board-owner');await expect(abort).toHaveAttribute('data-board-event','workshop:car-park');await abort.locator('[data-cp-action="open-cage"]').click();await expect(abort).toHaveAttribute('data-site-task',/assigned|on-site/);await expect.poll(async()=>JSON.parse((await abort.getAttribute('data-board-claims'))!)).toContain('crew:site-terry');await abort.locator('[data-cp=exit]').click();await expect(abort).toHaveCount(0);await expectSupportClear(page,'open-car-park',0);await expectSupportBadge(page,'open-car-park',0);await openWorkshopJob(page,'open-car-park');
 const root=page.locator('.car-park-shift');await expect(root).toBeVisible({timeout:60000});
 const data=()=>root.evaluate(e=>({...((e as HTMLElement).dataset)}));
 await expect(root).toHaveAttribute('data-board-event','workshop:car-park');expect(await root.getAttribute('data-board-owner')).not.toBe(abortedOwner);await expect(root).toHaveAttribute('data-site-task','open');await expect(root).toHaveAttribute('data-security-task','open');await expect(root).toHaveAttribute('data-board-claims','[]');await expect(root.locator('[data-cp-crew=site]')).toHaveText('Terry · Site kit · Standby');await expect(root.locator('[data-cp-crew=gate]')).toHaveText('Lee · Security · Standby');
 const snap=async(n:string)=>{await page.screenshot({path:info.outputPath(n+'.png')});};
 await expect(root).toHaveAttribute('data-phase','setup');await expect(root).toHaveAttribute('data-stock','5');await expect(root).toHaveAttribute('data-placed','0');await expect(root).toHaveAttribute('data-gate-state','closed');
 const claims=(d:Record<string,string>)=>JSON.parse(d.boardClaims) as string[],seen:string[]=[];let n=0;
 await playCarPark(page,'screen',async(k,d)=>{
  seen.push(k);await snap(String(n++).padStart(2,'0')+'-'+k);
  if(k==='near-take-cones'){expect(d.siteTask).toBe('on-site');expect(claims(d)).toContain('crew:site-terry');}
  if(k==='check-blue-hatch'){expect(d.placed).toBe('5');expect(d.queue).toBe('2');expect(d.gateState).toBe('closed');expect(Object.values(JSON.parse(d.kitLedger))).toEqual(Array(5).fill(['ground']));}
  if(k==='release-in'){expect(d.securityTask).toBe('on-site');expect(claims(d)).toContain('crew:person-3');}
  if(k.startsWith('enter')||k.startsWith('exit')){expect(d.gateState).toBe('open');expect(d.gateAngle).toBe('86');expect(claims(d)).toContain('car-park:gate');}
  if(k.startsWith('park')||k.startsWith('leave')){expect(d.gateZone).toBe('');expect(d.gateAngle).toBe('0');}
  if(k==='enter-blue-hatch'){await expect.poll(()=>page.evaluate(()=>{const y=(window as any).__loadout.audio.getAudioDebugState();return y.contextState==='running'&&y.yard.activeLoopIds.includes('machine.diesel_pull')&&y.audible.yardLoops>0&&y.yard.failures===0;})).toBe(true);}
  if(k==='return-guests'){expect(d.parked).toBe('2');expect(d.queue).toBe('0');expect(JSON.parse(d.guests)).toHaveLength(2);}
 });
 // The real order of the work, every part of it by hand.
 expect(seen.filter(k=>!k.startsWith('near-'))).toEqual(['setup','check-blue-hatch','release-in','raise-in-blue-hatch','enter-blue-hatch','lower-in','park-blue-hatch','check-silver-estate','raise-in-silver-estate','enter-silver-estate','park-silver-estate','show','return-guests','leave-silver-estate','raise-out-silver-estate','exit-silver-estate','lower-out','leave-blue-hatch','raise-out-blue-hatch','exit-blue-hatch','latch-out','pack','complete']);
 const d=await data();expect(d.gone).toBe('2');expect(d.home).toBe('5');expect(d.stock).toBe('5');expect(d.gateState).toBe('closed');expect(d.gateZone).toBe('');expect(JSON.parse(d.guests!)).toEqual([]);expect(JSON.parse(d.ledger!).map((c:any)=>[c.id,c.stage,c.bay,c.guests])).toEqual([['blue-hatch','gone',null,['guest-a']],['silver-estate','gone',null,['guest-b']]]);for(const where of Object.values(JSON.parse(d.kitLedger!)) as string[][]){expect(where).toHaveLength(1);expect(where[0]).toMatch(/^cage:/);}expect(errors).toEqual([]);
 await expect(root).toHaveAttribute('data-site-task','complete');await expect(root).toHaveAttribute('data-security-task','complete');await expect(root).toHaveAttribute('data-board-operations','0');await expect(root).toHaveAttribute('data-board-claims','[]');await expect(root.locator('[data-cp-crew=gate]')).toHaveText('Lee · Security · Done');expect(JSON.parse((await data()).crewBoard!).map((j:any)=>[j.person,j.status])).toEqual([['Terry','complete'],['Lee','complete']]);await expectSupportClear(page,'open-car-park',1);await snap('13-shift-complete');
 const audio=await page.evaluate(()=>{const a=(window as any).__loadout.audio.getAudioDebugState();return {contextState:a.contextState,audible:a.audible,yard:a.yard};});console.log('audio',JSON.stringify(audio));
 await photo(page,root,info);await root.locator('[data-cp-action=complete]').click();await expect(root).toHaveCount(0);await expect(page.locator('#screen-workshop [data-action="open-car-park"]')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>{const a=(window as any).__loadout.audio.getAudioDebugState();return {loops:a.yard.activeLoops,ambience:a.yard.ambienceRequested,failures:a.yard.failures};}),{timeout:20000}).toEqual({loops:0,ambience:null,failures:0});
 const sw=await page.evaluate(async()=>{const r=await fetch('/sw.js');return {status:r.status,type:r.headers.get('content-type'),registered:!!(await navigator.serviceWorker.getRegistration())};});console.log('post-exit SW/audio',JSON.stringify({sw,clean:true}));expect(sw.status).toBe(200);expect(sw.type).toContain('javascript');expect(sw.registered).toBe(true);expect(errors).toEqual([]);
 await expectSupportBadge(page,'open-car-park',1);await page.screenshot({path:info.outputPath('14-workshop-completion-badge.png')});
 await boot(page);await expectSupportBadge(page,'open-car-park',1);await expectSupportClear(page,'open-car-park',1);await openWorkshopJob(page,'open-car-park');await expect(root).toHaveAttribute('data-phase','setup',{timeout:60000});await expect(root).toHaveAttribute('data-board-claims','[]');await expect(root).toHaveAttribute('data-site-task','open');await expect(root).toHaveAttribute('data-security-task','open');await root.locator('[data-cp=exit]').click();await expect(root).toHaveCount(0);await expectSupportBadge(page,'open-car-park',1);await expectSupportClear(page,'open-car-park',1);expect(await supportCareerState(page)).toEqual(originalCareer);
});
test('Car Park Open on its side by keyboard: first car in, and no control covers another',async({page},info)=>{
 test.setTimeout(1_200_000);await page.setViewportSize({width:844,height:390});await boot(page);await openWorkshopJob(page,'open-car-park');await expect(page.locator('.car-park-shift')).toBeVisible({timeout:60000});
 const apart=async(where:string)=>{const hit=await page.evaluate(()=>{const seen=(e:Element)=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&c.visibility!=='hidden'&&c.display!=='none'?r:null;},l=[...document.querySelectorAll('.car-park-shift .cp-head button,.car-park-shift .cp-head div,.car-park-shift .cp-status p,.car-park-shift .pt-crew button,.car-park-shift .pt-stick,.car-park-shift .pt-levers,.car-park-shift .cp-actions button')].flatMap(e=>{const r=seen(e);return r?[{n:e.className||e.textContent,r}]:[];}),bad:string[]=[];
  l.forEach((a,i)=>{if(a.r.left<0||a.r.top<0||a.r.right>innerWidth+.5||a.r.bottom>innerHeight+.5)bad.push(a.n+' off the screen');for(const b of l.slice(i+1))if(a.r.left<b.r.right-1&&b.r.left<a.r.right-1&&a.r.top<b.r.bottom-1&&b.r.top<a.r.bottom-1)bad.push(a.n+' over '+b.n);});return bad;});expect(hit,where).toEqual([]);};
 await playCarPark(page,'keys',async k=>{for(const size of [{width:390,height:844},{width:844,height:390}]){await page.setViewportSize(size);await apart(k+' '+size.width);}await page.screenshot({path:info.outputPath(k+'.png')});},d=>d.phase==='check'&&d.activeCar==='silver-estate',true);
 expect((await carParkData(page)).parked).toBe('1');
});
for(const [w,h] of [[390,844],[844,390]] as const)test('Car Park Open by nothing but the pointer, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(2_400_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});await boot(page);await openWorkshopJob(page,'open-car-park');const root=page.locator('.car-park-shift');await expect(root).toBeVisible({timeout:60000});
 let n=0;await playCarPark(page,'mixed',async k=>{if(/^(setup|near|pack|release)/.test(k))await page.screenshot({path:info.outputPath(String(n++).padStart(2,'0')+'-'+k+'.png')});},()=>false,true);
 const d=await carParkData(page);expect(d.gone).toBe('2');expect(d.home).toBe('5');expect(errors).toEqual([]);
});
test('Car Park Open: the crew take over half way through a drive and do the rest',async({page},info)=>{
 test.setTimeout(1_500_000);await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-car-park');const root=page.locator('.car-park-shift');await expect(root).toBeVisible({timeout:60000});
 // One move done for you, then it is yours again.
 await root.locator('[data-pt=crew-next]').click();await expect(root).toHaveAttribute('data-crew-on','false',{timeout:120_000});expect(JSON.parse((await carParkData(page)).goal).id).toBe('take-cones');
 await playCarPark(page,'mixed',async()=>{},d=>d.phase==='park'&&!!d.wave&&Number(d.wave.split(',')[1])<-15);
 await root.locator('[data-pt=crew-whole]').click();await expect(root).toHaveAttribute('data-crew-on','true');
 for(let last='',at=Date.now();;){const d=await carParkData(page);nobodyInside(d);expect(d.lastCollision).toBe('');if(d.phase==='complete')break;if(d.phase+d.activeCar!==last){last=d.phase+d.activeCar;at=Date.now();}if(Date.now()-at>240_000)throw new Error('The crew are stuck: '+JSON.stringify(d));await page.waitForTimeout(250);}
 await page.screenshot({path:info.outputPath('crew-done.png')});await expect(root).toHaveAttribute('data-home','5');await expect(root).toHaveAttribute('data-gone','2');await expect(root).toHaveAttribute('data-gate-state','closed');
});
