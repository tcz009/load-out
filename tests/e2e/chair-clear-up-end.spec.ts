import {expect,test,type Page} from '@playwright/test';
import {ChairHand} from '../../src/chairs/chair-assist';
import {ChairJob,newHall,type Hall} from '../../src/chairs/chair-job';
import {SHIFTS} from '../../src/chairs/chair-plan';
import {boot,openWorkshopJob} from './helpers';
const SLOW=!!process.env.CI,KEY='loadout.chair-clear-up.v1';
/** The first shift played by the crew's own head as far as this step, with no picture. */
function upTo(stage:Hall['stage']):Hall{const j=new ChairJob(newHall(SHIFTS[0])),hand=new ChairHand();for(let i=0;i<60*600&&j.h.stage!==stage;i++){j.step(1/60,hand.next(1/60,j));j.events=[];}if(j.h.stage!==stage)throw new Error('never got to '+stage);return JSON.parse(JSON.stringify(j.h));}
const open=async(page:Page,hall:Hall)=>{await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({v:1,phase:'work',shift:1,hall,stars:[0,0,0],help:''})] as const);await boot(page);await openWorkshopJob(page,'open-chair-clear-up');const s=page.locator('.chair-clear-up');await expect(s).toHaveAttribute('data-rendered','true',{timeout:90000});await expect(s).toHaveAttribute('data-phase','work');return s;};
for(const [w,h] of [[390,844],[844,390]] as const)test('Chair Clear-up ends with Sam looking the stacks over, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?480000:150000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const late={timeout:SLOW?150000:60000},shot=async(name:string)=>info.attach(name+'-'+w+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 const s=await open(page,upTo('lights')),skip=s.locator('.end-skip');await expect(s).toHaveAttribute('data-people','5',{timeout:90000});await shot('chairs-cleaners');
 await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-phase','result',late);await expect(skip).toBeVisible();const box=(await skip.boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(w);expect(box.y+box.height).toBeLessThanOrEqual(h);
 await expect(s).toHaveAttribute('data-ending','coming',late);await expect(s.locator('.sl-stars')).toBeHidden();await shot('chairs-coming');await page.waitForTimeout(SLOW?2500:3500);await shot('chairs-looking');
 await expect(s).toHaveAttribute('data-ending','talking',late);await shot('chairs-talking');await expect(s).toHaveAttribute('data-ending','thumbs up',late);await shot('chairs-thumb');
 await expect(s.locator('.sl-stars')).toBeVisible(late);await expect(skip).toBeHidden();await expect(s).not.toContainText('The crew did a job');await shot('chairs-end-card');expect(errors).toEqual([]);
});
test('Chair Clear-up: finished people on the chairs, and the ending can be skipped straight to the card',async({page},info)=>{
 test.setTimeout(SLOW?480000:150000);let s=await open(page,newHall(SHIFTS[0]));await expect(s).toHaveAttribute('data-people','5',{timeout:90000});await s.locator('[data-pt=crew-whole]').click();await expect.poll(async()=>Number(await s.getAttribute('data-stored')),{timeout:SLOW?150000:60000}).toBeGreaterThanOrEqual(0);await page.waitForTimeout(6000);await info.attach('chairs-people-390.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);s=await open(page,upTo('lights'));await expect(s).toHaveAttribute('data-people','5',{timeout:90000});await s.locator('[data-pt=crew-whole]').click();const skip=s.locator('.end-skip');await expect(skip).toBeVisible({timeout:150000});await skip.click();await expect(s.locator('.sl-stars')).toBeVisible({timeout:20000});await expect(skip).toBeHidden();
});
