import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const SLOW=!!process.env.CI,KEY='loadout-rubbish-round-v1';
/** The first shift with only the drive out left, and the crew doing it. */
const LEAVING={version:1,shift:1,stage:'away',done:[],at:{x:-3400,z:13200,yaw:-1571},finished:[],stars:{},hands:false,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:90};
const open=async(page:Page)=>{await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify(LEAVING)] as const);await boot(page);await openWorkshopJob(page,'open-rubbish-round');const root=page.getByTestId('rubbish-round-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});return root;};
for(const [w,h] of [[390,844],[844,390]] as const)test('Rubbish Round ends with the crew climbing in and Rosa calling last orders, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?420000:150000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const late={timeout:SLOW?150000:60000},shot=async(name:string)=>info.attach(name+'-'+w+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 const root=await open(page),view=root.locator('.rv-view'),skip=root.locator('.end-skip');await expect(view).toHaveAttribute('data-people','5',{timeout:60000});await shot('rubbish-people');
 await expect.poll(async()=>Number(await view.getAttribute('data-door')),late).toBeGreaterThan(.95);await shot('rubbish-door');
 await expect(root).toHaveAttribute('data-stage','complete',late);await expect(skip).toBeVisible();const box=(await skip.boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(w);expect(box.y+box.height).toBeLessThanOrEqual(h);
 await expect(view).toHaveAttribute('data-ending','coming',late);await expect(root.locator('.rr-stars')).toBeHidden();await shot('rubbish-coming');
 await expect(view).toHaveAttribute('data-ending','talking',late);await shot('rubbish-talking');await expect(view).toHaveAttribute('data-ending','thumbs up',late);await shot('rubbish-thumb');
 await expect(root.locator('.rr-stars')).toBeVisible(late);await expect(skip).toBeHidden();await shot('rubbish-end-card');expect(errors).toEqual([]);
});
test('Rubbish Round: the ending can be skipped straight to the card',async({page})=>{
 test.setTimeout(SLOW?300000:120000);const root=await open(page),skip=root.locator('.end-skip');await expect(skip).toBeVisible({timeout:150000});await skip.click();await expect(root.locator('.rr-stars')).toBeVisible({timeout:20000});await expect(skip).toBeHidden();
});
