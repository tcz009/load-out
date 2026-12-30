import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {CableAssist} from '../../src/cable/cable-assist';
import {CableJob,SAVE_KEY,freshSave} from '../../src/cable/cable-job';
const SLOW=!!process.env.CI;
/** One lid from the end, with the mate at the ramps as they would be. */
function nearly(){const j=new CableJob({...freshSave(),phase:'push'}),a=new CableAssist();while(j.s.pieces.filter(p=>p.shut).length<3){const o=a.next(1/40,j);if(o.press)j.press();j.step(1/40,o.input);j.events=[];}return JSON.stringify(j.s);}
for(const [w,h] of [[390,844],[844,390]] as const)test('Cable Crew ends with Lee opening the gate, once the crew are out of the way, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?420000:120000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});
 await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,nearly()] as const);await boot(page);await openWorkshopJob(page,'open-cable-crew');const s=page.locator('.cable-run');await expect(s).toHaveAttribute('data-rendered','true',{timeout:90000});
 await expect(s).toHaveAttribute('data-people','3',{timeout:60000});await page.screenshot({path:info.outputPath('cable-people-'+w+'.jpg'),type:'jpeg',quality:80});
 // Every frame: the gate is never moving while either of them is still in the way.
 await s.evaluate(e=>{const w=window as unknown as {__gate:{early:number;most:number}};w.__gate={early:0,most:0};new MutationObserver(()=>{const g=Number(e.dataset.gate);w.__gate.most=Math.max(w.__gate.most,g);if(g>0&&e.dataset.clear!=='true')w.__gate.early++;}).observe(e,{attributes:true,attributeFilter:['data-gate']});});
 await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-phase','result',{timeout:SLOW?120000:30000});
 const skip=s.locator('.end-skip');await expect(skip).toBeVisible();const box=(await skip.boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(w);expect(box.y+box.height).toBeLessThanOrEqual(h);
 const late={timeout:SLOW?120000:30000};await expect(s).toHaveAttribute('data-ending','coming',late);await expect(s).toHaveAttribute('data-gate',/^0\.[3-9]/,late);await page.screenshot({path:info.outputPath('cable-gate-'+w+'.jpg'),type:'jpeg',quality:80});
 await expect(s).toHaveAttribute('data-ending','talking',late);await page.screenshot({path:info.outputPath('cable-lee-'+w+'.jpg'),type:'jpeg',quality:80});
 await expect(s).toHaveAttribute('data-ending','staying',late);await page.screenshot({path:info.outputPath('cable-public-'+w+'.jpg'),type:'jpeg',quality:80});
 await expect(s.locator('.sl-stars')).toBeVisible(late);await expect(skip).toBeHidden();await page.screenshot({path:info.outputPath('cable-end-card-'+w+'.jpg'),type:'jpeg',quality:80});
 expect(await page.evaluate(()=>(window as unknown as {__gate:{early:number;most:number}}).__gate)).toEqual({early:0,most:1});expect(errors).toEqual([]);
});
