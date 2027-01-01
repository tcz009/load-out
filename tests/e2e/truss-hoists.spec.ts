import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift} from './truss-hoists-player';
const KEY='loadout.truss-hoists.v1',READY={timeout:60000};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
const put=(page:Page,o:object)=>page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify(o)] as const);
const tally={bumps:0,cuts:0,glances:0,refused:0,under:0,touches:0,tilts:0,time:0};
const open=async(page:Page)=>{await openWorkshopJob(page,'open-truss-hoists');const s=page.locator('.truss-hoists');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
const shoot=async(page:Page,info:TestInfo,name:string)=>{const path=info.outputPath(name+'.png');await page.screenshot({path});await info.attach(name,{path,contentType:'image/png'});};
/** The last picture, upright and with the phone turned. */
const results=async(page:Page,info:TestInfo)=>{const was=page.viewportSize()!;await page.waitForTimeout(1500);await shoot(page,info,'result');await page.setViewportSize({width:844,height:390});await page.waitForTimeout(1500);await shoot(page,info,'result turned');await page.setViewportSize(was);await page.waitForTimeout(500);};
const start=async(s:ReturnType<Page['locator']>)=>s.locator('[data-sl=start]').click();
test('Truss and Hoists, shift one by hand: read, hang the chains, wheel, pin, clip, hoist and fly',async({page},info)=>{
 test.setTimeout(900000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const s=await open(page);await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();
 // One plain card, one button, straight to work.
 await expect(s.locator('.th-todo li')).toHaveCount(5);await start(s);await expect(s).toHaveAttribute('data-do','rig');for(const q of await s.locator('.pt-levers .pt-lift button, .pt-mid [data-pt=creep], .pt-crew button').all()){const r=(await q.boundingBox())!;expect(Math.min(r.width,r.height)).toBeGreaterThanOrEqual(43.5);}
 await playShift(page,async(b,n)=>{await shoot(page,info,b+n);/* once the pin is home nothing may still say to hit it */if(b==='home')await expect(s.locator('.pt-step')).toHaveText('It is home. Put the clip on.');if(b==='fly')for(const q of await s.locator('.th-lever .pt-lift, .pt-levers .pt-lift').all()){const r=(await q.boundingBox())!;expect(r.width).toBeGreaterThanOrEqual(43.5);}},840000);
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});await results(page,info);const o=await saved(page);expect(o.stars[0]).toBeGreaterThanOrEqual(2);expect(o.tally.under).toBe(0);expect(o.hookMiss).toHaveLength(2);
 await s.locator('[data-sl=next]').click();await expect(s).toHaveAttribute('data-shift','2');await expect(s).toHaveAttribute('data-phase','brief');expect(errors).toEqual([]);
});
test('Truss and Hoists: a half-driven pin refuses its clip and is still half driven after a break',async({page})=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await put(page,{v:1,shift:1,phase:'work',step:2,pin:.62,hooks:[],hookMiss:[],lamps:[],final:{height:0,level:0},tally,stars:[0,0,0]});let s=await open(page);
 await expect(s).toHaveAttribute('data-do','pin');for(const b of ['.th-hit','.th-clip','.pt-head [data-pt=exit]','.pt-crew [data-pt=crew-whole]']){const q=(await s.locator(b).boundingBox())!;expect(Math.min(q.width,q.height),b).toBeGreaterThanOrEqual(43.5);}
 await s.locator('.th-clip').click();await expect(s.locator('.pt-step')).toContainText('62% in');await expect(s).toHaveAttribute('data-done','5');
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const o=await saved(page);expect(o.pin).toBeCloseTo(.62);expect(o.tally.refused).toBe(1);
 s=await open(page);await expect(s).toHaveAttribute('data-pin',/^drive,.*0\.620/);await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-done','6',{timeout:60000});await page.keyboard.press('w');await expect(s).toHaveAttribute('data-assist','false');
});
test('Truss and Hoists: nothing moves with somebody underneath while it is flown',async({page})=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const lamps=[[-4,-3.6,-1.15],[-1.2,-1,-1.3],[2.3,1.9,-1.2]].map(([x,mx,mz])=>({x,aim:{pan:Math.atan2(mx-x,-mz),tilt:.75},miss:.02}));
 await put(page,{v:1,shift:2,phase:'work',step:16,pin:0,hooks:[2.6,2.6,2.6],hookMiss:[.01,.01,.01],lamps,final:{height:0,level:0},tally,stars:[3,0,0]});const s=await open(page);await expect(s).toHaveAttribute('data-do','fly');
 await expect(s).toHaveAttribute('data-under','true',{timeout:60000});await page.keyboard.down('r');await page.waitForTimeout(500);const y=(await s.getAttribute('data-rig'))!;if(await s.getAttribute('data-under')==='true')expect(Math.abs(Number(y.split(',')[0])-2.6)).toBeLessThan(.15);await expect(s).toHaveAttribute('data-under','false',{timeout:30000});
 await expect.poll(async()=>Number((await s.getAttribute('data-rig'))!.split(',')[0]),{timeout:30000}).toBeGreaterThan(Number(y.split(',')[0])+.1);await page.keyboard.up('r');
});
for(const id of [2,3] as const)test('Truss and Hoists, shift '+id+' by hand, lights on while it is low',async({page},info)=>{
 test.setTimeout(1100000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await put(page,{v:1,shift:id,phase:'brief',step:0,pin:0,hooks:[],hookMiss:[],lamps:[],final:{height:0,level:0},tally,stars:[3,id>2?3:0,0]});const s=await open(page);await start(s);
 await playShift(page,async(b,n)=>{await shoot(page,info,b+n);},1040000);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});await results(page,info);
 const o=await saved(page);expect(o.stars[id-1],JSON.stringify(o.tally)).toBeGreaterThanOrEqual(2);expect(o.lamps).toHaveLength(3);
});
// The rigger's ending, through the crew button: it comes, it says who it is, and a player who has seen it is not kept waiting.
test('Truss and Hoists: the rigger comes down at the end, and Skip goes straight to the points',async({page},info)=>{
 test.setTimeout(600000);await boot(page);const s=await open(page);await start(s);await s.locator('.pt-crew [data-pt=crew-whole]').click();
 const skip=page.locator('.end-skip');await expect(s).toHaveAttribute('data-ending',/coming|stopped|talking/,{timeout:540000});await expect(skip).toBeVisible();await expect(s.locator('.sl-stars')).toBeHidden();await shoot(page,info,'rigger');
 await skip.click();await expect(s.locator('.sl-stars')).toBeVisible();await expect(skip).toBeHidden();await expect(s).toHaveAttribute('data-ending','staying');
});
// Half way through the strap and away: back up at the beam, the strap just as it was, and the levers gone while the hands are busy.
test('Truss and Hoists: a break up at the beam comes back up at the beam',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await put(page,{v:1,order:2,rig:{pose:{x:-2.225,z:.2,heading:-Math.PI/2,speed:0,steer:0,roll:0,floor:6.6,rise:0},did:0,part:.4},shift:1,phase:'work',step:0,pin:0,hooks:[],hookMiss:[],lamps:[],final:{height:0,level:0},tally:{raised:0,...tally},stars:[2,0,0]});let s=await open(page);
 await expect(s).toHaveAttribute('data-part','hands');await expect(s.locator('.pt-levers .pt-lift')).toBeHidden();await expect(s.locator('.pt-stick')).toBeHidden();await expect(s).toHaveAttribute('data-work',/^over,0\.400/);await shoot(page,info,'beam');
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const o=await saved(page);expect(o.rig.part).toBeCloseTo(.4,1);expect(o.stars).toEqual([2,0,0]);
 s=await open(page);await expect(s).toHaveAttribute('data-part','hands');await s.locator('.pt-crew [data-pt=crew-next]').click();await expect(s).toHaveAttribute('data-part','down',{timeout:90000});await expect(s).toHaveAttribute('data-assist','false',{timeout:10000});await expect(s.locator('.pt-levers .pt-lift')).toBeVisible();
});
