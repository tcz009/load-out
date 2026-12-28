import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {ForkliftAssist,type ForkliftMotion} from '../../src/plant/forklift-motion';
import {reverseRun,reverseSteps} from '../../src/plant/reverse-run';
import {LOADS} from '../../src/toilets/toilet-load';
import {SHIFTS} from '../../src/toilets/toilet-plan';
import {standOff,yardSolids} from '../../src/toilets/toilet-run';
const KEY='loadout-toilet-compound-v1';
test('Toilet Compound: pick a shift, drive with the real stick, save and resume, fence by hand, cloth last, every door, hand over',async({page},info)=>{
 test.setTimeout(260000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('toilet-compound-job'),button=(name:string)=>root.getByRole('button',{name,exact:true});
 const at=async(stage:string,more:object={})=>{await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({version:1,shift:1,stage,done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0,...more})]);await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});};
 const leave=async()=>{await root.locator('[data-rv="exit"]').first().click();await expect(root).toHaveCount(0);};
 // The shift cards carry the drawing; only the first is open to begin with.
 await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root.locator('.tc-shift:not([disabled])')).toHaveCount(1);await expect(root.locator('.tc-plan')).toHaveCount(3);await root.locator('.tc-shift').first().click();await expect(root).toHaveAttribute('data-stage','place');
 // On the forks: the same pad as the other forklift jobs, big enough for a thumb, and it drives.
 await expect(root).toHaveAttribute('data-mode','drive');const stick=(await root.locator('.pt-stick').boundingBox())!;expect(Math.min(stick.width,stick.height)).toBeGreaterThanOrEqual(100);for(const b of await root.locator('button:visible').all()){const r=(await b.boundingBox())!;expect(r.height,await b.textContent()??'').toBeGreaterThanOrEqual(43.5);}
 const metres=async()=>parseFloat((await root.locator('.tc-read b').textContent())!),far=await metres();await page.keyboard.down('w');await expect.poll(metres,{timeout:20000}).toBeLessThan(far-1);await page.keyboard.up('w');await page.screenshot({path:info.outputPath('toilets-drive.png')});
 await root.locator('[data-rv=crew-next]').click();
 // Slow machines draw few pictures, but a second of work is still a second.
 const pace=await page.evaluate(async()=>{const el=document.querySelector<HTMLElement>('[data-testid=toilet-compound-job] [data-clock]')!,t0=performance.now(),c0=Number(el.dataset.clock);let n=0;while(performance.now()-t0<4000){await new Promise(requestAnimationFrame);n++;}const sec=(performance.now()-t0)/1000;return {pictures:+(n/sec).toFixed(1),pace:+((Number(el.dataset.clock)-c0)/sec).toFixed(2)};});console.log('toilet compound pace',JSON.stringify(pace));expect(pace.pace).toBeGreaterThan(.7);
 await expect(root).toHaveAttribute('data-done','1',{timeout:90000});await leave();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).done.length,KEY)).toBe(1);
 // Site crew: a block in the player's hands, then handed to the crew.
 await at('blocks');await expect(root).toHaveAttribute('data-hands','carry',{timeout:60000});await page.screenshot({path:info.outputPath('toilets-block.png')});await root.locator('[data-rv=crew-next]').click();await expect.poll(async()=>Number(await root.getAttribute('data-done')),{timeout:60000}).toBeGreaterThan(0);await leave();
 // The last cloth goes up after everything else, then the doors and the hand-over.
 await at('cloth',{hands:false,done:Array.from({length:10},(_,i)=>'cloth-'+(i+1))});await expect(root).toHaveAttribute('data-stage','doors',{timeout:60000});await expect(root).toHaveAttribute('data-stage','complete',{timeout:120000});await page.screenshot({path:info.outputPath('toilets-done.png')});
 await expect(root.locator('.rv-score')).toBeVisible();await expect(button('Shift 2: Back to back')).toBeEnabled();
 // Jim rolls up, says his piece and stays with his tea while the public come in and take a toilet each.
 const view=root.locator('.rv-view');await expect(view).toHaveAttribute('data-jim','staying',{timeout:90000});await expect(root.locator('.rv-jim')).toContainText('Build it, and they will come.');await expect(view).toHaveAttribute('data-inside','6',{timeout:90000});await page.screenshot({path:info.outputPath('toilets-jim.png')});await leave();
});
test('Toilet Compound: next move is ready again straight away, whole job runs load after load, and the speed button only speeds the crew',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('toilet-compound-job'),bar=(k:string)=>root.locator('[data-rv=crew-'+k+']');
 await page.evaluate(k=>{localStorage.removeItem('loadout.crew-speed.v1');localStorage.setItem(k,JSON.stringify({version:1,shift:1,stage:'place',done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0}));},KEY);
 await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 const pace=()=>page.evaluate(async()=>{const el=document.querySelector<HTMLElement>('[data-testid=toilet-compound-job] [data-clock]')!,t=performance.now(),c=Number(el.dataset.clock);await new Promise(r=>setTimeout(r,2500));return (Number(el.dataset.clock)-c)/((performance.now()-t)/1000);});
 for(const k of ['next','whole','speed']){const b=(await bar(k).boundingBox())!;expect(b.height,k).toBeGreaterThanOrEqual(44);expect(b.width,k).toBeGreaterThanOrEqual(60);}
 await bar('speed').click();await bar('speed').click();await expect(root).toHaveAttribute('data-speed','3');expect(await pace(),'normal speed in the player\u2019s own hands').toBeLessThan(1.3);
 await bar('next').click();await expect(bar('next')).toBeDisabled();expect(await pace(),'the crew at three times').toBeGreaterThan(1.9);
 await expect(root).toHaveAttribute('data-crew','false',{timeout:90000});await expect(bar('next')).toBeEnabled({timeout:600});await expect(root).toHaveAttribute('data-done','1');
 await bar('whole').click();await expect(bar('whole')).toHaveAttribute('aria-pressed','true');await expect.poll(async()=>Number(await root.getAttribute('data-done')),{timeout:120000}).toBeGreaterThanOrEqual(3);await page.screenshot({path:info.outputPath('toilets-whole-job.png')});
 await bar('whole').click();await expect(root).toHaveAttribute('data-crew','false');await expect(bar('whole')).toHaveAttribute('aria-pressed','false');await page.waitForTimeout(700);expect(await pace(),'back to normal once taken over').toBeLessThan(1.3);
});
test('Toilet Compound: a player turns round with a toilet on, reverses across, and the banksman sees them in on the mark',async({page},info)=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('toilet-compound-job');
 await page.evaluate(k=>{localStorage.setItem('loadout.crew-speed.v1','1');localStorage.setItem(k,JSON.stringify({version:1,shift:1,stage:'place',done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0}));},KEY);
 await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root).toHaveAttribute('data-mode','drive');
 const read=()=>root.evaluate(e=>{const [x,z,heading,speed,steer,fork,carrying,sense,side]=e.dataset.at!.split(',').map(Number);return {pose:{x,z,heading,speed,steer,fork,tilt:0,roll:0,shift:0},carrying:!!carrying,sense,side,clock:Number(e.querySelector<HTMLElement>('[data-clock]')!.dataset.clock),sign:e.querySelector<HTMLElement>('.tc-read')!.dataset.sign??'',word:e.querySelector('.tc-sign')!.textContent??'',done:Number(e.dataset.done)};});
 // The crew pick the first one up; the player takes the wheel as soon as it is off the ground.
 const p=SHIFTS[0];await root.locator('[data-rv=crew-next]').click();await expect.poll(async()=>{const r=await read();return r.carrying&&r.pose.fork>.2;},{timeout:90000,intervals:[60]}).toBe(true);
 // Whichever one the crew chose: the one standing where the machine picked up.
 const picked=(await read()).pose,u=p.units.reduce((a,b)=>Math.abs(a.stock.x-picked.x)<=Math.abs(b.stock.x-picked.x)?a:b);info.annotations.push({type:'unit',description:u.id});console.log('on the forks:',u.id,u.kind,picked.x);
 const pad=(await root.locator('.pt-stick').boundingBox())!,cx=pad.x+pad.width/2,cy=pad.y+pad.height/2;await page.mouse.move(cx,cy);await page.mouse.down();
 // The other way round from the pad's own sums: where the thumb goes for this much throttle and steer.
 const stick=async(throttle:number,steer:number)=>{const n=Math.min(1,Math.hypot(throttle,steer)),r=n<.02?0:46*(.085+(1-.085)*n**(1/1.22)),l=Math.hypot(throttle,steer)||1;await page.mouse.move(cx+steer/l*r,cy-throttle/l*r);};
 await stick(0,0);await expect(root).toHaveAttribute('data-crew','false');await expect.poll(async()=>Math.abs((await read()).pose.speed),{timeout:20000}).toBeLessThan(.05);
 // The same way round the crew had started on, from where the toilet stood.
 const back=standOff(u.kind)-.78,solids=yardSolids(p.units.filter(o=>o!==u).map(o=>({kind:o.kind,at:o.stock,set:false}))),plan=(room:number)=>reverseRun({x:u.stock.x,z:u.stock.z-back},{x:u.mark.x,z:u.mark.z-back},0,LOADS[u.kind],back,solids,room),way=plan(.2)??plan(.12);expect(way,'room to turn').toBeTruthy();
 const robot=new ForkliftAssist(reverseSteps(way!)),signs:string[]=[];let looked=false,reversed=0,slow=.03,last=await read(),fault='';const until=Date.now()+200000;
 while(!robot.done&&Date.now()<until){
  const r=await read(),dt=Math.max(.001,r.clock-last.clock);if(!r.carrying){fault='lost the load';break;}if(r.pose.speed<0)reversed+=Math.hypot(r.pose.x-last.pose.x,r.pose.z-last.pose.z);last=r;
  const i=robot.input({pose:r.pose,carrying:true,chassis:{wheelbase:1.56,maxSteer:.62}} as unknown as ForkliftMotion,null,dt);
  if(r.sense<0&&!looked){looked=true;await page.screenshot({path:info.outputPath('toilets-reversing.png')});}
  if(r.sign&&signs.at(-1)!==r.sign){signs.push(r.sign);if(r.sign==='slow')await page.screenshot({path:info.outputPath('toilets-banksman.png')});}
  // Once the view has come round the stick is worked the way the picture shows it.
  // A machine that draws few pictures a second hears the stick late, so there it is driven slower.
  slow=slow*.8+dt*.2;const cap=Math.min(.85,.07/slow);await stick(Math.sign(i.throttle)*Math.min(Math.abs(i.throttle)*.85,Math.max(.14,cap)),i.steer*(r.sense<0?-1:1));await page.waitForTimeout(15);
 }
 // Whatever is left, do as the banksman says until it is "stop".
 for(const end=Date.now()+30000;Date.now()<end;){const s=(await read()).sign;if(s==='stop')break;await stick(.2,s==='left'?-.5:s==='right'?.5:0);await page.waitForTimeout(30);}
 await stick(0,0);await page.mouse.up();expect(fault).toBe('');expect(robot.done,'drove the whole way').toBe(true);expect(looked,'the view came round').toBe(true);expect(reversed).toBeGreaterThan(4);expect(signs.length,signs.join()).toBeGreaterThan(1);
 await expect.poll(async()=>(await read()).sign,{timeout:20000}).toBe('stop');expect((await read()).word).toContain('STOP');
 // From the seat: head out of one side, and one drag puts it out of the other, there and back.
 await root.locator('[data-rv=view]').click();const swipe=async(dx:number)=>{await page.mouse.move(195,280);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(195+dx*i/6,280);await page.mouse.up();};
 await page.waitForTimeout(400);for(const way of [-1,1,-1]){await swipe(-way*80);await expect.poll(async()=>(await read()).side,{timeout:8000}).toBe(way);}await page.waitForTimeout(1200);await page.screenshot({path:info.outputPath('toilets-head-out.png')});
 await page.keyboard.down('f');await expect(root).toHaveAttribute('data-done','1',{timeout:40000});await page.keyboard.up('f');
});
