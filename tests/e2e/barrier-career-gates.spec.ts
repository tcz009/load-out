import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {boot,openWorkshopJob} from './helpers';
import {BARRIER_MISSIONS} from '../../src/barrier/barrier-career';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
import {FINAL_MOJO_KEY} from '../../src/barrier/capstone-plan';
import {SITE_KEY,initialSite} from '../../src/barrier/working-site-plan';
import {LOGISTICS_JOBS,logisticsStep,newLogisticsState} from '../../src/barrier/logistics-plan';

test('fresh mobile career is local only; native training unlocks next tier, no home shortcut bypass',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'no-preference'});
 const errors:string[]=[],http:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());});
 await boot(page);
 await page.locator('#screen-home [data-action=open-main-stage-build]').tap();
 const hub=page.locator('.bc-hub'),cards=hub.locator('[data-career-tier]'),final=hub.locator('[data-bch=working-site]'),big=hub.locator('[data-bch=full-festival]');
 await expect(cards).toHaveCount(31);await expect(final).toBeDisabled();await expect(big).toBeDisabled();await expect(page.locator('.ws-shift')).toHaveCount(0);await expect(hub.locator('[data-ws-load-status=locked]')).toContainText('to unlock');await expect(final).toContainText('earlier shifts');
 const fresh=await cards.evaluateAll(elements=>elements.map(el=>({id:(el as HTMLElement).dataset.job||(el as HTMLElement).dataset.logisticsJob||(el as HTMLElement).dataset.articJob||(el as HTMLElement).dataset.bch,disabled:(el as HTMLButtonElement).disabled,missing:(el as HTMLElement).dataset.careerMissing??''})));
 expect(fresh.filter(x=>!x.disabled).map(x=>x.id)).toEqual(['ped','mojo','chapter','met','heras','pit-stillage','reception-queue']);
 await final.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fresh-final-locked.png')});
 const first=hub.locator('[data-job=mojo]'),next=hub.locator('[data-job=mojo-2]');
 await first.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fresh-local-available.png')});
 await expect(next).toBeDisabled();const tapped=Date.now();await first.tap();const shift=hub.locator('.bc-shift');
 await expect(shift).toHaveAttribute('data-stock-count','4',{timeout:60000});/* its art loads first, and a player waits too */console.log('OPENING mojo '+(Date.now()-tapped)+' ms');await expect(shift).toHaveAttribute('data-crew-count','2');
 for(let i=1;i<=4;i++){await shift.locator('[data-bc=pick]').tap();await shift.locator('[data-bc=fit]').tap();await expect(shift).toHaveAttribute('data-placed',String(i),{timeout:45000});}
 await expect(shift).toHaveAttribute('data-phase','open');await page.screenshot({path:info.outputPath('native-mojo-training-completed.png')});
 await shift.locator('[data-bc=exit]').tap();await expect(first).toContainText('COMPLETE');await expect(next).toBeEnabled();await expect(hub.locator('[data-job=mojo-3]')).toBeDisabled();await expect(hub.locator('[data-logistics-job=arena-dolly]')).toBeDisabled();await expect(final).toBeDisabled();
 await next.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('native-next-venue-unlocked.png')});
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),BARRIER_PROGRESS_KEY)).toEqual(['mojo']);
 expect(errors).toEqual([]);expect(http).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 writeFileSync(info.outputPath('actual-native-proof.json'),JSON.stringify({fixture:'fresh normal-speed 390×844 mobile emulated Chromium, home shortcut then actual training taps, no seeded progress or time scaling',fresh,actualCompletion:['mojo'],next:'mojo-2',errors,http},null,2));
});

test('seeded gate regression: earlier festival jobs unlock final Mojo, all 30 required for Big Job; no credit for a legacy resume',async({page},info)=>{
 test.setTimeout(240000);
 const finalMission=BARRIER_MISSIONS.find(m=>m.id==='working-site')!,ids=finalMission.requires.filter(id=>id!=='festival-drawing-pit');
 const old=LOGISTICS_JOBS.find(j=>j.id==='arena-dolly')!,resume=logisticsStep(old,newLogisticsState(old),{type:'delivery',truck:old.truck}).state;
 await boot(page);
 // This is explicitly a fixture for gate/replay behavior, not played history.
 const snapshot=await page.evaluate(({resume})=>{localStorage.setItem('loadout.barrier-logistics.v1.arena-dolly',JSON.stringify(resume));localStorage.setItem('loadout.barrier-logistics.v1.arena-corner.complete','true');return Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith('loadout.barrier')));},{resume});
 await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),final=hub.locator('[data-bch=working-site]'),big=hub.locator('[data-bch=full-festival]');
 await expect(hub.locator('[data-logistics-job=arena-dolly]')).toBeEnabled();await expect(hub.locator('[data-logistics-job=arena-dolly]')).not.toContainText('COMPLETE');await expect(hub.locator('[data-logistics-job=arena-corner]')).toContainText('COMPLETE');await expect(hub.locator('[data-logistics-job=arena-stadium]')).toBeDisabled();await expect(final).toBeDisabled();
 const after=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith('loadout.barrier'))));expect(after).toEqual(snapshot);
 await page.evaluate(({missions,compactKey})=>{localStorage.setItem(compactKey,JSON.stringify(missions.filter(m=>m.kind==='compact').map(m=>m.id)));for(const m of missions){if(m.kind==='logistics')localStorage.setItem('loadout.barrier-logistics.v1.'+m.id+'.complete','true');if(m.kind==='artic')localStorage.setItem('loadout.artic-unload.v1.'+m.id+'.complete','true');}},{missions:BARRIER_MISSIONS.filter(m=>ids.includes(m.id)),compactKey:BARRIER_PROGRESS_KEY});
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(hub.locator('[data-logistics-job=festival-drawing-pit]')).toBeEnabled();await expect(final).toBeDisabled();await expect(final).toHaveAttribute('data-career-missing','festival-drawing-pit');
 await final.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fixture-final-last-drawing-required.png')});
 await page.evaluate(()=>localStorage.setItem('loadout.barrier-logistics.v1.festival-drawing-pit.complete','true'));
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(final).toBeEnabled();await expect(big).toBeDisabled();await final.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fixture-final-unlocked-big-locked.png')});
 // No construction or completion claimed here; assert actual final entry is permitted.
 await final.tap();const shift=hub.locator('.ws-shift');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:65000});await expect(shift).toHaveAttribute('data-fitted','0');await page.screenshot({path:info.outputPath('fixture-final-actual-entry.png')});await shift.locator('[data-ws=exit]').tap();
 await page.evaluate(({missions,compactKey,finalKey})=>{localStorage.setItem(compactKey,JSON.stringify(missions.filter(m=>m.kind==='compact').map(m=>m.id)));for(const m of missions){if(m.kind==='logistics')localStorage.setItem('loadout.barrier-logistics.v1.'+m.id+'.complete','true');if(m.kind==='artic')localStorage.setItem('loadout.artic-unload.v1.'+m.id+'.complete','true');}localStorage.removeItem(finalKey);},{missions:BARRIER_MISSIONS,compactKey:BARRIER_PROGRESS_KEY,finalKey:FINAL_MOJO_KEY});
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(big).toBeDisabled();await expect(big).toHaveAttribute('data-career-missing','working-site');await big.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fixture-big-last-moJo-required.png')});
 // A modern completed barrier count is not yet the final departure: preserve
 // the resumable state and continue to block Big Job until a real marker.
 const departure=initialSite();departure.phase='complete';departure.handover=true;departure.loads=departure.loads.map(()=> 'returned');departure.transit={mode:'closing',batch:0,elapsed:0,z:2,gate:.5};
 await page.evaluate(({key,departure})=>localStorage.setItem(key,JSON.stringify(departure)),{key:SITE_KEY,departure});await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(final).toBeEnabled();await expect(final).not.toContainText('COMPLETE');await expect(big).toBeDisabled();expect(await page.evaluate(key=>localStorage.getItem(key),FINAL_MOJO_KEY)).toBeNull();
 await big.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fixture-final-departure-pending-no-credit.png')});
 // A pre-transit legacy complete save earns only its existing mastery marker;
 // the actual original saved game is untouched, and replay cannot lose it.
 delete departure.transit;await page.evaluate(({key,departure})=>localStorage.setItem(key,JSON.stringify(departure)),{key:SITE_KEY,departure});await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(final).toContainText('COMPLETE');await expect(big).toBeEnabled();expect(await page.evaluate(key=>localStorage.getItem(key),FINAL_MOJO_KEY)).toBe('true');expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),SITE_KEY)).toEqual(departure);
 await page.evaluate(key=>localStorage.removeItem(key),SITE_KEY);await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(big).toBeEnabled();await big.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('fixture-big-all-30-unlocked.png')});
 writeFileSync(info.outputPath('seeded-gate-proof.json'),JSON.stringify({fixture:'explicit saved prerequisite flags, not actual completed gameplay; tested legacy resume, no save changes, final missing drawing then actual entry, Big Job requires final Mojo',finalRequirements:finalMission.requires,legacyStoredUnchanged:true,bigRequiresAll30:true,pendingDepartureNotCredited:true,preTransitLegacyCompletionPreserved:true},null,2));
});
