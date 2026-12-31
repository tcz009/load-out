import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const KEY='loadout-rubbish-round-v1',BASE={version:1,shift:1,stage:'bags',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0};
const open=async(page:Page,more:object|null)=>{if(more)await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({...BASE,...more})]);await openWorkshopJob(page,'open-rubbish-round');const root=page.getByTestId('rubbish-round-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});return root;};
/** Everything a player can press is a thumb wide, on screen, and not under anything else. */
async function controls(page:Page,where:string){
 const bad=await page.evaluate(()=>{const out:string[]=[],root=document.querySelector('[data-testid=rubbish-round-job]')!;for(const el of root.querySelectorAll<HTMLElement>('button:not([disabled]),.pt-stick,.sp-stick')){el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();if(!r.width||getComputedStyle(el).visibility==='hidden')continue;const name=(el.textContent||el.className).trim().slice(0,24);if(r.width<43||r.height<43)out.push(name+' is '+Math.round(r.width)+'x'+Math.round(r.height));if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1){out.push(name+' runs off the screen');continue;}const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t||!(el===t||el.contains(t)))out.push(name+' is covered by '+(t?.className||t?.tagName));}root.querySelectorAll('.vt-panel').forEach(p=>{p.scrollTop=0;});return out;});expect(bad,where).toEqual([]);
}
/** Plays by what the screen shows: the arrow, the tape, the banksman and the lever's words. A thumb on the stick for walking and pushing, real keys for the rest. */
async function play(page:Page,until:string,limit:number){
 const root=page.getByTestId('rubbish-round-job'),down=new Set<string>(),t0=Date.now();let flip=false,thumb:{x:number;y:number}|null=null,was='',log='';
 // Held keys repeat, as a real keyboard's do: the job lets go of everything between moves.
 const press=async(want:string[])=>{for(const k of [...down])if(!want.includes(k)){await page.keyboard.up(k);down.delete(k);}for(const k of want){await page.keyboard.down(k);down.add(k);}};
 const lift=async()=>{if(thumb){await page.mouse.up();thumb=null;}},stick=async(steer:number,go:number,now:string)=>{if(now!==was)await lift();if(!thumb){const b=await root.locator('.sp-stick').boundingBox();if(!b)return;was=now;thumb={x:b.x+b.width/2,y:b.y+b.height/2};await page.mouse.move(thumb.x,thumb.y);await page.mouse.down();}await page.mouse.move(thumb.x+steer*44,thumb.y-go*44);};
 while(Date.now()-t0<limit){
  const s=await root.evaluate((r:HTMLElement)=>{const v=r.querySelector<HTMLElement>('[data-clock]')!;return {stage:r.dataset.stage!,done:r.dataset.done,hands:r.dataset.hands!,press:!!r.querySelector('.sp-spray'),label:r.querySelector('.sp-what')?.textContent??'',turn:Number(v.dataset.turn),off:Number(v.dataset.off),read:r.querySelector('.tc-read b')?.textContent??''};});
  log=JSON.stringify(s);if(s.stage===until)break;
  if((s.hands==='walk'||s.hands==='push')&&!s.press){await press([]);const t=Math.max(-1,Math.min(1,-s.turn*.8));await stick(Math.abs(s.turn)<.06?0:t,s.off<.3?0:Math.abs(s.turn)>.6?0:Math.min(1,.35+s.off*.3),s.hands+s.label);}
  else{await lift();
   if(s.hands==='walk'||s.hands==='push')await press([' ']);
   else if(s.hands==='drive')await press(s.stage==='away'?['w']:s.read==='DRIVE FORWARD'?['w']:s.read.startsWith('HOLD')?[]:s.read==='PULL FORWARD'?['w']:s.read==='WHEEL LEFT'?['s','a']:s.read==='WHEEL RIGHT'?['s','d']:['s']);
   else if(s.hands==='lever'){flip=!flip;await press(s.read==='SHAKE IT'?[flip?'f':'r']:s.read==='BRING IT DOWN'?['f']:s.read.startsWith('EASY')?(flip?['f']:[]):['r']);if(s.read==='SHAKE IT')await page.waitForTimeout(260);}
   else await press([]);}
  await page.waitForTimeout(25);
 }
 await lift();await press([]);expect(await root.getAttribute('data-stage'),'ran out of time at '+log).toBe(until);
}
for(const [how,width,height] of [['upright',390,844],['sideways',844,390]] as const)test('Rubbish Round: the first shift by hand from the menu to the gate, phone '+how,async({page},info)=>{
 test.setTimeout(720000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width,height});await boot(page);const flip=async(where:string)=>{await page.setViewportSize({width:height,height:width});await page.waitForTimeout(400);await controls(page,where+', phone turned');await page.setViewportSize({width,height});await page.waitForTimeout(400);};const root=await open(page,null),shot=(n:string)=>page.screenshot({path:info.outputPath('rubbish-'+n+'.png')});
 await expect(root.locator('.tc-shift')).toHaveCount(3);await expect(root.locator('.tc-shift:not([disabled])')).toHaveCount(1);await controls(page,'shift cards');await shot('cards');await root.locator('.tc-shift').first().click();
 await expect(root).toHaveAttribute('data-hands','walk',{timeout:60000});await controls(page,'on foot');await shot('foot');await play(page,'reverse',240000);
 await expect(root).toHaveAttribute('data-hands','drive',{timeout:60000});await controls(page,'in the lorry');await flip('in the lorry');await shot('lorry');await play(page,'bins',120000);
 await expect(root).toHaveAttribute('data-hands','push',{timeout:60000});await controls(page,'pushing');await flip('pushing');await shot('push');
 await play(page,'away',150000);await play(page,'complete',90000);/* Rosa's last orders come first. */await expect(root.locator('.rr-stars')).toBeVisible({timeout:120000});await controls(page,'result');await shot('result');expect(Number(await root.getAttribute('data-byhand'))).toBeGreaterThanOrEqual(4);
 const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);expect(saved.finished).toEqual([1]);expect(saved.stars['1']).toBeGreaterThanOrEqual(1);
});
test('Rubbish Round: crew buttons, save and carry on, the lift lever, sideways and upright',async({page},info)=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);let root=await open(page,{stage:'bins',at:{x:-3400,z:13200,yaw:-1571}});const bar=(k:string)=>root.locator('[data-rv=crew-'+k+']');
 // The next move goes to the crew: they wheel it up, then the lever is the player's.
 await expect(root).toHaveAttribute('data-hands','push',{timeout:60000});await bar('next').click();await expect(root).toHaveAttribute('data-lever','true',{timeout:60000});await controls(page,'at the lever');await page.screenshot({path:info.outputPath('rubbish-lever.png')});
 const up=(await root.locator('[data-pt-hold=up]').boundingBox())!,read=root.locator('.tc-read small');expect(Math.min(up.width,up.height)).toBeGreaterThanOrEqual(60);await page.mouse.move(up.x+up.width/2,up.y+20);await page.mouse.down();await expect.poll(async()=>parseInt((await read.textContent())!)||0,{timeout:20000}).toBeGreaterThan(20);await page.mouse.up();
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(500);await controls(page,'lever, phone on its side');await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await controls(page,'lever, phone upright');
 await bar('speed').click();await bar('speed').click();await expect(root).toHaveAttribute('data-speed','3');await bar('whole').click();await expect(bar('whole')).toHaveAttribute('aria-pressed','true');await expect(root).toHaveAttribute('data-stage','complete',{timeout:120000});
 await root.locator('[data-rv=exit]').first().click();await expect(root).toHaveCount(0);
 // Left half way through the bags, it carries on from there.
 root=await open(page,{shift:2,done:['bag-1','bag-3'],finished:[1],stars:{1:3},hands:false});await expect.poll(async()=>Number(await root.getAttribute('data-done')),{timeout:90000}).toBeGreaterThan(2);await root.locator('[data-rv=exit]').first().click();await expect(root).toHaveCount(0);const kept=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);expect(kept.shift).toBe(2);expect(kept.done.length).toBeGreaterThan(2);
 root=await open(page,null);await expect(root).toHaveAttribute('data-done',String(kept.done.length));
});
test('Rubbish Round: a rat looks out from behind a full bin, and nothing about it is saved',async({page},info)=>{
 test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));await page.setViewportSize({width:390,height:844});await boot(page);const root=await open(page,{});
 // Nobody touches a thing: the first bin is nearly at the brim, so one comes to look.
 await expect.poll(async()=>Number(await root.locator('[data-clock]').getAttribute('data-rats')),{timeout:90000,intervals:[150]}).toBe(1);await page.screenshot({path:info.outputPath('rubbish-rat.png')});
 await root.locator('[data-rv=exit]').first().click();await expect(root).toHaveCount(0);const kept=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);expect(Object.keys(kept).sort()).toEqual(Object.keys(BASE).sort());expect(kept.stage).toBe('bags');expect(errors).toEqual([]);
});
