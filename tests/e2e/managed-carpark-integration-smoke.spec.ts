import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playCarPark} from './car-park-player';
import {expectSupportClear,expectSupportBadge,supportCareerState} from './support-completion-helpers';
test('combined Workshop: named real Car Park kit claims and first vehicle park, then honest abort',async({page},info)=>{
 test.setTimeout(1200000);const errors:string[]=[],http:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))http.push(r.status()+' '+r.url());});await boot(page);const career=await supportCareerState(page);await expectSupportClear(page,'open-car-park',0);await openWorkshopJob(page,'open-car-park');const root=page.locator('.car-park-shift');await expect(root).toBeVisible({timeout:60000});
 const capture=async(label:string)=>{await page.screenshot({path:info.outputPath(label+'.png')});return root.evaluate(e=>({...e.dataset}));};const records:any[]=[];
 await expect(root).toHaveAttribute('data-phase','setup');await expect(root).toHaveAttribute('data-board-event','workshop:car-park');await expect(root).toHaveAttribute('data-board-claims','[]');await expect(root.locator('[data-cp-crew=site]')).toHaveText('Terry · Site kit · Standby');await expect(root.locator('[data-cp-crew=gate]')).toHaveText('Lee · Security · Standby');records.push({label:'start',values:await capture('01-start-named-crew')});
 const claims=(d:Record<string,string>)=>JSON.parse(d.boardClaims) as string[],note=async(label:string)=>{records.push({label,values:await capture(label)});};
 await playCarPark(page,'screen',async(k,d)=>{
  if(k==='near-place'){expect(d.siteTask).toBe('on-site');expect(claims(d)).toContain('crew:site-terry');await note('02-terry-actual-stock-claim');}
  if(k==='check-blue-hatch'){expect(d.placed).toBe('5');expect(d.queue).toBe('2');await note('03-five-real-kit-placed');}
  if(k==='release-in'){expect(d.securityTask).toBe('on-site');expect(claims(d)).toContain('crew:person-3');}
  if(k==='enter-blue-hatch'){expect(d.gateAngle).toBe('86');expect(d.gateZone).toBe('blue-hatch');expect(claims(d)).toContain('car-park:gate');await note('04-first-car-physical-crossing');}
 },d=>d.parked==='1');
 await expect(root).toHaveAttribute('data-parked','1');await note('06-first-car-parked');
 await root.locator('[data-cp=exit]').tap();await expect(root).toHaveCount(0);await expectSupportClear(page,'open-car-park',0);await expectSupportBadge(page,'open-car-park',0);for(const id of ['open-red-can-round','open-yellow-folding','open-water-round','open-fizzy-pop-run'])await expect(page.locator(`#screen-workshop [data-action="${id}"]`)).toBeVisible();expect(await supportCareerState(page)).toEqual(career);await expect.poll(()=>page.evaluate(()=>{const a=(window as any).__loadout.audio.getAudioDebugState();return{loops:a.yard.activeLoops,ambience:a.yard.ambienceRequested,failures:a.yard.failures};}),{timeout:20000}).toEqual({loops:0,ambience:null,failures:0});expect(errors).toEqual([]);expect(http).toEqual([]);await page.screenshot({path:info.outputPath('07-workshop-other-jobs-preserved.png')});const fs=await import('node:fs/promises');await fs.writeFile(info.outputPath('native-managed-integration.json'),JSON.stringify({fixture:'Actual normal-time touch input; first real car parked, intentionally abort before terminal; no simulated completion or earned clear. Full independent native lifecycle already archived separately.',records,errors,http},null,2));
});
