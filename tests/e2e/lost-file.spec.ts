import {expect,test,type Page} from '@playwright/test';
/* On GitHub on 2 January one of the game's files was lost on the way, and the page stood on "Packing the van…" for good:
 * a browser neither runs a module with a missing part nor asks for it again. A phone on a train does the same. */
test.use({serviceWorkers:'block'});
/** The file is lost for this many openings of the page. A browser may ask for it twice in one opening (once ahead of time), so openings are counted, not asks. */
const lose=async(page:Page,times:number)=>{const seen={opened:0};page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())seen.opened++;});await page.route(/\/assets\/three\.module-[^/]+\.js/,route=>seen.opened<=times?route.abort('connectionreset'):route.continue());return seen;};
const ready=(page:Page)=>page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90000});
const count=(page:Page)=>page.evaluate(()=>sessionStorage.getItem('loadout.start-again'));
test('one file lost on the way: the game goes back for it by itself',async({page})=>{
 const seen=await lose(page,1);await page.goto('/',{waitUntil:'commit'});await ready(page);await expect(page.locator('#screen-home')).toBeVisible();expect(seen.opened).toBe(2);expect(await count(page),'the count starts again').toBeNull();
});
test('a file that stays lost: two more goes, then a button that works',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('a-save','kept'));const seen=await lose(page,3);await page.setViewportSize({width:320,height:568});await page.goto('/',{waitUntil:'commit'});
 const again=page.locator('#start-again');await expect(again).toBeVisible({timeout:60000});await expect(page.locator('#boot-screen p')).toContainText('Check your signal');await page.waitForTimeout(4000);expect(seen.opened,'no endless loop').toBe(3);
 const b=(await again.boundingBox())!;expect(Math.min(b.width,b.height)).toBeGreaterThanOrEqual(44);expect(b.x>=0&&b.x+b.width<=320&&b.y+b.height<=568,'on the screen').toBe(true);const path=info.outputPath('lost-file-320x568.png');await page.screenshot({path});await info.attach('lost-file-320x568.png',{path,contentType:'image/png'});
 await again.click();await ready(page);await expect(page.locator('#screen-home')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('a-save'))).toBe('kept');
});
