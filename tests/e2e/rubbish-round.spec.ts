import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const KEY='loadout-rubbish-round-v1',BASE={version:1,shift:1,stage:'bags',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0};
const open=async(page:Page,more:object|null)=>{if(more)await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({...BASE,...more})]);await openWorkshopJob(page,'open-rubbish-round');const root=page.getByTestId('rubbish-round-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});return root;};
/** Everything a player can press is a thumb wide, on screen, and not under anything else. */
async function controls(page:Page,where:string){
 const bad=await page.evaluate(()=>{const out:string[]=[],root=document.querySelector('[data-testid=rubbish-round-job]')!;for(const el of root.querySelectorAll<HTMLElement>('button:not([disabled]),.pt-stick,.sp-stick')){const r=el.getBoundingClientRect();if(!r.width||getComputedStyle(el).visibility==='hidden')continue;const name=(el.textContent||el.className).trim().slice(0,24);if(r.width<43||r.height<43)out.push(name+' is '+Math.round(r.width)+'x'+Math.round(r.height));if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1){out.push(name+' runs off the screen');continue;}const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t||!(el===t||el.contains(t)))out.push(name+' is covered by '+(t?.className||t?.tagName));}return out;});expect(bad,where).toEqual([]);
}
/** Plays with the real keys, by what the screen shows: the arrow, the tape, the banksman and the lever's words. */
async function play(page:Page,until:string,limit:number){
 const root=page.getByTestId('rubbish-round-job'),down=new Set<string>(),press=async(want:string[])=>{for(const k of [...down])if(!want.includes(k)){await page.keyboard.up(k);down.delete(k);}for(const k of want)if(!down.has(k)){await page.keyboard.down(k);down.add(k);}},t0=Date.now();let flip=false;
 while(Date.now()-t0<limit){
  const s=await root.evaluate((r:HTMLElement)=>{const v=r.querySelector<HTMLElement>('[data-clock]')!;return {stage:r.dataset.stage!,done:r.dataset.done,hands:r.dataset.hands!,press:!!r.querySelector('.sp-spray'),turn:Number(v.dataset.turn),off:Number(v.dataset.off),read:r.querySelector('.tc-read b')?.textContent??''};});
  if(s.stage===until)break;
  if(s.hands==='walk'||s.hands==='push'){if(s.press)await press([' ']);else{const w:string[]=[];if(Math.abs(s.turn)>.16)w.push(s.turn>0?'a':'d');if(Math.abs(s.turn)<.5&&s.off>.2)w.push('w');await press(w);if(s.off<1.6||Math.abs(s.turn)<.45&&Math.abs(s.turn)>.16){await page.waitForTimeout(45);await press([]);}}}
  else if(s.hands==='drive')await press(s.stage==='away'?['w']:s.read==='DRIVE FORWARD'?['w']:s.read.startsWith('HOLD')?[]:['s']);
  else if(s.hands==='lever'){flip=!flip;await press(s.read==='SHAKE IT'?[flip?'f':'r']:s.read==='BRING IT DOWN'?['f']:s.read.startsWith('EASY')?(flip?['f']:[]):['r']);if(s.read==='SHAKE IT')await page.waitForTimeout(260);}
  else await press([]);await page.waitForTimeout(25);
 }
 await press([]);await expect(root).toHaveAttribute('data-stage',until);
}
test('Rubbish Round: the first shift by hand from the first bag to the gate, with real keys',async({page},info)=>{
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=await open(page,null),shot=(n:string)=>page.screenshot({path:info.outputPath('rubbish-'+n+'.png')});
 await expect(root.locator('.tc-shift')).toHaveCount(3);await expect(root.locator('.tc-shift:not([disabled])')).toHaveCount(1);await controls(page,'shift cards');await shot('cards');await root.locator('.tc-shift').first().click();
 await expect(root).toHaveAttribute('data-hands','walk',{timeout:60000});await controls(page,'on foot');await shot('foot');await play(page,'reverse',150000);
 await expect(root).toHaveAttribute('data-hands','drive',{timeout:60000});await controls(page,'in the lorry');await shot('lorry');await play(page,'bins',90000);
 await expect(root).toHaveAttribute('data-hands','push',{timeout:60000});await controls(page,'pushing');await shot('push');
 await play(page,'away',120000);await play(page,'complete',90000);await expect(root.locator('.rr-stars')).toBeVisible();await controls(page,'result');await shot('result');expect(Number(await root.getAttribute('data-byhand'))).toBeGreaterThanOrEqual(4);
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
