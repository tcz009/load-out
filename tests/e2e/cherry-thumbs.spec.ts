import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {Fingers} from './telehandler-player';
import {driveTicket,startTicket} from './ticket-player';
/** The cherry picker ticket under a real thumb. */
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const done={bestMistakes:0,plays:1};
const open=async(page:Page)=>{await page.setViewportSize({width:390,height:844});await boot(page);await page.evaluate(v=>localStorage.setItem('loadout.plant-tickets.v1',v),JSON.stringify({height:{practice:done,assessment:done},cherry:{practice:done}}));await openWorkshopJob(page,'open-plant-yard');await startTicket(page,'cherry','assessment');return page.locator('.ticket-run');};
test('cherry picker: every thumb control can be seen, is big enough and moves the machine',async({page,browserName})=>{
 test.setTimeout(900_000);await page.addInitScript(()=>localStorage.setItem('loadout.crew-speed.v1','3'));const run=await open(page);await run.locator('[data-tr=start]').click();await expect(run).toHaveAttribute('data-phase','run');
 // A real finger where the browser can be sent one; WebKit gets the mouse, pressing and dragging the same controls.
 const fingers=browserName==='chromium'?await Fingers.on(page):null,put=async(p:{x:number;y:number},first=false)=>{if(fingers)return fingers.put(1,p);await page.mouse.move(p.x,p.y);if(first)await page.mouse.down();},lift=()=>fingers?fingers.all():page.mouse.up();
 const mid=async(sel:string)=>{const e=run.locator(sel);await expect(e).toBeVisible();const b=(await e.boundingBox())!;expect(Math.min(b.width,b.height),sel+' for a thumb').toBeGreaterThanOrEqual(43.5);expect(await e.evaluate(e=>{const r=e.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e===at||e.contains(at);}),sel+' is on top').toBe(true);return {x:b.x+b.width/2,y:b.y+b.height/2,h:b.height};};
 // x, z, heading, speed, steer, slew, raise, reach
 const boom=async(n:number)=>Number((await run.getAttribute('data-boom'))!.split(',')[n]),soon={/* the game's own clock runs slow where few pictures are drawn */timeout:120_000};
 const stick=await mid('.pt-stick');
 await put(stick,true);await put({x:stick.x,y:stick.y-22});await expect.poll(()=>boom(3),{message:'the stick drives it',...soon}).toBeGreaterThan(.05);await lift();await expect.poll(()=>boom(3),{message:'letting go stops it',...soon}).toBe(0);
 await put(stick,true);await put({x:stick.x+34,y:stick.y});await expect.poll(async()=>Math.abs(await boom(4)),{message:'the stick steers it',...soon}).toBeGreaterThan(.05);await lift();
 const lever=await mid('.pt-levers .pt-lift');await put(lever,true);await put({x:lever.x,y:lever.y-lever.h*.25});await expect.poll(()=>boom(6),{message:'the lever raises the basket',...soon}).toBeGreaterThan(.3);await lift();
 const out=await mid('[data-pt-hold=tilt-forward]');await put(out,true);await expect.poll(()=>boom(7),{message:'BOOM OUT',...soon}).toBeGreaterThan(.25);await lift();await page.waitForTimeout(600);const far=await boom(7);
 const back=await mid('[data-pt-hold=tilt-back]');await put(back,true);await expect.poll(()=>boom(7),{message:'BOOM IN',...soon}).toBeLessThan(far-.15);await lift();
 // The crew take it to the lamp, one move at a time, and the player holds the button there.
 const hold=run.locator('.sl-clamp');for(let n=0;n<8&&!await hold.isVisible();n++){await run.locator('[data-pt=crew-next]').click();await expect(run).toHaveAttribute('data-turn','next');await expect(run).toHaveAttribute('data-turn','you',{timeout:240_000});}
 await expect(run).toHaveAttribute('data-act','plug');const grip=await mid('.sl-clamp');await put(grip,true);await expect.poll(async()=>Number(await run.getAttribute('data-held'))>.15||await run.getAttribute('data-act')!=='plug',{message:'the hold button does the job',...soon}).toBe(true);await lift();
});
test('cherry picker: the whole assessment by thumb',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','Two real fingers at once can only be sent to Chromium; WebKit plays it with mouse and keys');test.setTimeout(900_000);const run=await open(page);
 // Nobody can steer with a thumb at two or three pictures a second. Measured in the job itself, on this machine, now.
 const rate=await page.evaluate(()=>new Promise<number>(done=>{let n=-1,t=0;const f=(now:number)=>{if(n<0)t=now;n++;if(now-t>=3000)done(n*1000/(now-t));else requestAnimationFrame(f);};requestAnimationFrame(f);}));
 console.log('cherry picker by thumb: '+rate.toFixed(1)+' pictures a second');test.skip(rate<10,'a thumb needs 10 pictures a second to steer by; this machine draws '+rate.toFixed(1));
 await driveTicket(page,'cherry','assessment','touch');await page.screenshot({path:info.outputPath('cherry-thumb.png')});await expect(run).toHaveAttribute('data-passed','true');expect(await run.getAttribute('data-faults')).toBe('');
});
