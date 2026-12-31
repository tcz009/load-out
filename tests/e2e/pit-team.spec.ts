import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {driveLeg,idle} from './pit-team-player';
import {ForkliftMotion} from '../../src/plant/forklift-motion';
import {LEG_START} from '../../src/barrier/pit-team-plan';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';
const job=LOGISTICS_JOBS.find(j=>j.id==='pit-stillage')!,all=job.slots.map(s=>s.id),KEY='loadout.barrier-logistics.v1.pit-stillage';
const crewed={crew:true,mistakes:0,turn:0,kind:null,active:null};
async function open(page:Page,state?:object,size={width:390,height:844}){
 // Only a backstop: GitHub plays two real seconds to each second of the game, and every drive and wait has its own limit in game seconds.
 test.setTimeout(600000);await page.setViewportSize(size);if(state)await page.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s);},[KEY,JSON.stringify(state)]);
 await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();const shift=page.locator('.pit-team');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:30000});return shift;
}
/** Every line the prompt has shown from now on: on a slow computer one can come and go between two looks. */
async function prompts(shift:Locator){await shift.evaluate(e=>{const q=e.querySelector('.pt-step')!,w=window as unknown as {__said:string[]};w.__said=[q.textContent??''];new MutationObserver(()=>w.__said.push(q.textContent??'')).observe(q,{childList:true,characterData:true,subtree:true});});return ()=>shift.evaluate(()=>(window as unknown as {__said:string[]}).__said.join('\n'));}
const press=(page:Page,k:string,v?:string)=>page.locator('.pt-actions [data-pt='+k+']'+(v?'[data-value="'+v+'"]':'')).click();
/** Waits for the game's own clock, so a lever is held just as long however slowly the pictures come. */
const gameTime=(page:Page,seconds:number)=>page.locator('.pit-team').evaluate((e,wait)=>new Promise<void>(done=>{const now=()=>Number((e as HTMLElement).dataset.clock),from=now(),look=()=>now()-from>=wait?done():requestAnimationFrame(look);look();}),seconds);
test('Pit Team delivery: the player drives the stillage off the real rigid, the rigid leaves and the plant parks',async({page})=>{
 const shift=await open(page);await expect(shift).toHaveAttribute('data-truck-art','glb');await expect(shift).toHaveAttribute('data-phase','delivery');
 // Captions and prompts can never take a touch from the controls.
 expect(await page.locator('.pt-top').evaluate(e=>getComputedStyle(e).pointerEvents)).toBe('none');await expect(page.locator('#gaffer-subtitle')).toBeHidden();
 const steps=await driveLeg(page);expect(steps.join('\n')).toContain('Down and delivered');await expect(shift).toHaveAttribute('data-phase','pair');await expect(shift).toHaveAttribute('data-truck','away');await expect(shift).toHaveAttribute('data-tin','stillage');
});
/** Waits for something the job publishes, at most so many seconds of the game's own
 * time: the crew walk as fast as ever on a machine where the game runs at half speed. */
async function shows(shift:Locator,name:string,value:string,seconds:number){
 const got=await shift.evaluate((e,[name,value,seconds])=>new Promise<string>(done=>{const d=(e as HTMLElement).dataset,from=Number(d.clock);const look=()=>{if(d[name as string]===value||Number(d.clock)-from>(seconds as number)||!e.isConnected)done(d[name as string]??'');else requestAnimationFrame(look);};look();}),[name,value,seconds]);
 expect(got,'data-'+name+' within '+seconds+' game seconds').toBe(value);
}
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
// The crew need about 50 game seconds a section, so the run is built and struck in
// two halves. Each second half starts from the very save the first one must end with.
const HALF_BUILT={...crewed,phase:'build',placed:['A1','A2'],installed:['A1','A2'],bolts:2,handover:false},HALF_STRUCK={...crewed,phase:'strike',placed:['A1','A2'],installed:['A1','A2'],bolts:2,handover:true};
const part=(s:typeof HALF_BUILT)=>({phase:s.phase,placed:s.placed,installed:s.installed,bolts:s.bolts,handover:s.handover,crew:s.crew});
async function buildSections(page:Page,shift:Locator,from:number,to:number){
 for(let i=from;i<to;i++){await press(page,'fit',all[i]);
  // The count follows the section off the dolly, not the end of the job.
  await shift.evaluate((e,want)=>new Promise<void>((done,no)=>{const d=(e as HTMLElement).dataset,at=Number(d.clock);const look=()=>{if(e.querySelector('.pt-stock')!.textContent!.includes(want))done();else if(Number(d.clock)-at>20)no(new Error('Section still on the dolly'));else requestAnimationFrame(look);};look();}),'folded on dolly '+(3-i)+'/4');
  await expect(shift).toHaveAttribute('data-placed',String(i));await shows(shift,'placed',String(i+1),60);await shows(shift,'busy','false',60);await press(page,'bolt');await shows(shift,'installed',String(i+1),30);await shows(shift,'busy','false',60);}
}
test('Pit Team build: both crew carry and bolt the first half of the drawing run',async({page})=>{
 const shift=await open(page,{...crewed,crew:false,phase:'pair',placed:[],installed:[],bolts:4,handover:false});await press(page,'pair');await shows(shift,'phase','build',40);await expect(shift).toHaveAttribute('data-tin','pit');
 await buildSections(page,shift,0,2);expect(part(await saved(page))).toEqual(part(HALF_BUILT));
});
test('Pit Team build: both crew carry and bolt the second half of the drawing run',async({page})=>{
 const shift=await open(page,HALF_BUILT);await idle(page);await buildSections(page,shift,2,4);await expect(shift).toHaveAttribute('data-phase','collect');
});
test('Pit Team clear: empty stillage goes backstage, plant parks and the gate shuts before the public come in',async({page})=>{
 const shift=await open(page,{...crewed,phase:'collect',placed:all,installed:all,bolts:0,handover:false});await driveLeg(page);await expect(shift).toHaveAttribute('data-phase','inspect');await expect(shift).toHaveAttribute('data-public','false');
 await press(page,'inspect');await expect(shift).toHaveAttribute('data-phase','show',{timeout:30000});await expect(shift).toHaveAttribute('data-public','true');
});
test('Pit Team show: the crew let the show be called, then end it and start the strike themselves',async({page})=>{
 const shift=await open(page,{...crewed,phase:'show',placed:all,installed:all,bolts:0,handover:true});await page.locator('[data-pt=crew-whole]:visible').click();await expect(shift).toHaveAttribute('data-turn','whole');
 /* Maya gets to finish: the show is not ended before the thumbs up */await expect(shift).toHaveAttribute('data-ending','thumbs up',{timeout:60000});await expect(shift).toHaveAttribute('data-phase','show');
 await expect(shift).toHaveAttribute('data-phase','strike-delivery',{timeout:60000});await expect(shift).toHaveAttribute('data-public','false');await expect(shift).toHaveAttribute('data-turn','whole');
});
test('Pit Team show: audience is gone and the gate open before plant brings the stillage back',async({page},info)=>{
 const shift=await open(page,{...crewed,phase:'show',placed:all,installed:all,bolts:0,handover:true});await expect(shift).toHaveAttribute('data-public','true');await idle(page);await expect(page.locator('.pt-drive')).toBeHidden();await photo(page,shift,info);
 await press(page,'close');await expect(shift).toHaveAttribute('data-phase','strike-delivery',{timeout:40000});await expect(shift).toHaveAttribute('data-public','false');await driveLeg(page);await expect(shift).toHaveAttribute('data-phase','strike');
});
test('Pit Team show: Maya turns up to call it, and Skip goes straight to the stage',async({page})=>{
 const shift=await open(page,{...crewed,phase:'show',placed:all,installed:all,bolts:0,handover:true}),skip=page.locator('.end-skip');await expect(shift).toHaveAttribute('data-ending',/coming|stopped|talking/,{timeout:20000});await expect(skip).toBeVisible();await skip.click();
 await expect(shift).toHaveAttribute('data-ending','staying');await expect(skip).toBeHidden();await idle(page);await press(page,'close');await expect(shift).toHaveAttribute('data-ending','',{timeout:60000});
});
for(const how of ['held Enter','very fast clicks'] as const)test('Pit Team show cannot be ended before it starts, or lock up, with '+how,async({page})=>{
 const shift=await open(page,{...crewed,phase:'inspect',placed:all,installed:all,bolts:0,handover:false});await idle(page);const said=await prompts(shift);
 // Every button the job offers, for as long as it offers one, until the show is on.
 if(how==='held Enter'){await page.locator('[data-pt=inspect]').focus();const until=Date.now()+25000;while(Date.now()<until&&await shift.getAttribute('data-phase')!=='show')await page.keyboard.down('Enter');for(let i=0;i<40;i++){await page.keyboard.down('Enter');await page.waitForTimeout(25);}await page.keyboard.up('Enter');}
 else await page.evaluate(()=>{const t=setInterval(()=>{const b=document.querySelector<HTMLButtonElement>('.pt-actions:not([hidden]) button.main');if(document.querySelector<HTMLElement>('.pit-team')?.dataset.phase==='strike-delivery')clearInterval(t);else b?.click();},4);});
 await expect(shift).toHaveAttribute('data-phase','show',{timeout:30000});
 if(how==='held Enter'){await expect.poll(said).toContain('Audience coming in');await idle(page);await press(page,'close');}
 await expect(shift).toHaveAttribute('data-phase','strike-delivery',{timeout:60000});await expect(shift).toHaveAttribute('data-public','false');
});
test('Pit Team strike: the first two sections go back on the dolly',async({page})=>{
 const shift=await open(page,{...crewed,phase:'strike',placed:all,installed:all,bolts:0,handover:true});
 for(const i of [3,2]){await press(page,'strike');await shows(shift,'placed',String(i),60);await shows(shift,'busy','false',60);}
 expect(part(await saved(page))).toEqual(part(HALF_STRUCK));
});
test('Pit Team strike: the last two sections and the hardware tin go back on the stillage',async({page})=>{
 const shift=await open(page,HALF_STRUCK);await idle(page);await press(page,'strike');await shows(shift,'placed','1',60);await shows(shift,'busy','false',60);await press(page,'strike');await shows(shift,'phase','dispatch',90);
 await expect(shift).toHaveAttribute('data-tin','stillage');await expect(shift.locator('.pt-stock')).toHaveText('Barriers fitted 0/4 · folded on dolly 4/4 · bolts in tin 4/4');
});
test('Pit Team return: the rigid comes back, takes the load and leaves before the job completes',async({page})=>{
 const shift=await open(page,{...crewed,phase:'dispatch',placed:[],installed:[],bolts:4,handover:true});await driveLeg(page);await expect(shift).toHaveAttribute('data-phase','dispatch');
 await expect(shift).toHaveAttribute('data-phase','complete',{timeout:90000});await expect(shift).toHaveAttribute('data-truck','away');await expect(shift).toHaveAttribute('data-tin','stillage');
 await press(page,'exit');await expect(page.locator('[data-logistics-job="pit-stillage"]')).toContainText('COMPLETE');
});
const LEGS=[
 ['unload',undefined,'pair'],['collect',{...crewed,phase:'collect',placed:all,installed:all,bolts:0,handover:false},'inspect'],
 ['bring',{...crewed,phase:'strike-delivery',placed:all,installed:all,bolts:0,handover:true},'strike'],['load',{...crewed,phase:'dispatch',placed:[],installed:[],bolts:4,handover:true},'complete'],
] as const;
for(const [hands,size] of [['screen',{width:844,height:390}],['keys',{width:1440,height:900}]] as const)for(const [leg,state,next] of LEGS)test('Pit Team '+leg+' drive with '+(hands==='screen'?'on-screen controls only, on a phone held sideways':'the keyboard only'),async({page})=>{
 const shift=await open(page,state,size);await driveLeg(page,hands);await expect(shift).toHaveAttribute('data-phase',next,{timeout:90000});
});
// Where an independent run got stuck: 1.5 m short, a third of a metre across.
// The machine stays put however long W is held; S must free it, and the same
// keys must then line up, pick up, deliver and park. Nothing is moved by script.
for(const [name,at,turn] of [['nose to the left',[-8.72,5.069,1.493],'a'],['swung well round',[-8.601,4.965,1.998],'d']] as const)test('Pit Team keyboard gets out of a crooked approach and finishes the leg, '+name,async({page})=>{
 await page.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s);},['loadout.pit-team.place.v1.pit-stillage',JSON.stringify({phase:'collect',lorry:'gone',stillage:LEG_START.collect,fork:{pose:{x:at[0],z:at[1],heading:at[2],fork:.128,tilt:0,shift:0},hold:{x:0,z:0,yaw:0},carrying:false}})]);
 const shift=await open(page,{...crewed,phase:'collect',placed:all,installed:all,bolts:0,handover:false},{width:1440,height:900}),read=()=>shift.evaluate(e=>{const d=(e as HTMLElement).dataset;return {fork:d.fork!.split(',').map(Number),stillage:d.stillage};}),was=await read();
 expect(Math.hypot(was.fork[0]-at[0],was.fork[1]-at[1])).toBeLessThan(.02);
 // Both keys together: given one after the other, a slow computer drives straight on in between.
 await Promise.all([page.keyboard.down('w'),page.keyboard.down(turn)]);await expect(shift.locator('.pt-step')).toContainText('Back off and straighten',{timeout:15000});await page.waitForTimeout(3000);await Promise.all([page.keyboard.up(turn),page.keyboard.up('w')]);
 const jam=await read();expect(Math.hypot(jam.fork[0]-at[0],jam.fork[1]-at[1])).toBeLessThan(.25);expect(jam.stillage).toBe(was.stillage);
 await page.keyboard.down('s');await expect.poll(async()=>{const [x,z]=(await read()).fork;return Math.hypot(x-jam.fork[0],z-jam.fork[1]);},{timeout:15000,intervals:[60]}).toBeGreaterThan(1.3);await page.keyboard.up('s');await page.waitForTimeout(400);
 await driveLeg(page,'keys');await expect(shift).toHaveAttribute('data-phase','inspect',{timeout:90000});
});
test('Pit Team hitting a flight case stops the machine, says so, and lets the player back out',async({page})=>{
 const shift=await open(page,{...crewed,phase:'strike-delivery',placed:all,installed:all,bolts:0,handover:true},{width:1440,height:900}),fork=()=>shift.evaluate(e=>(e as HTMLElement).dataset.fork!.split(',').map(Number));
 // Straight ahead out of the bay stands the sound desk case.
 await page.keyboard.down('w');
 await expect(shift.locator('.pt-step')).toContainText(/Back off|Mind that/,{timeout:20000});await page.waitForTimeout(700);const hit=await fork();expect(Math.abs(hit[4])).toBeLessThan(.1);await page.waitForTimeout(600);const same=await fork();expect(Math.hypot(same[0]-hit[0],same[1]-hit[1])).toBeLessThan(.08);
 await page.keyboard.up('w');await page.keyboard.down('s');/* Until it is out, however slow the machine under the test: how long that takes is measured in picture-time.test.ts. */await expect.poll(async()=>{const back=await fork();return Math.hypot(back[0]-hit[0],back[1]-hit[1]);},{timeout:15000,intervals:[60]}).toBeGreaterThan(.5);await page.keyboard.up('s');await expect(shift).toHaveAttribute('data-phase','strike-delivery');
});
test('Pit Team can be left half built and picked up again after closing the game',async({page})=>{
 let shift=await open(page,{...crewed,phase:'build',placed:['A1'],installed:['A1'],bolts:3,handover:false});await press(page,'fit','A2');await expect(shift).toHaveAttribute('data-placed','2',{timeout:60000});await idle(page);
 await page.locator('[data-pt=exit]').click();await expect(shift).toHaveCount(0);await page.reload();await page.waitForFunction(()=>(window as unknown as {__loadoutReady?:boolean}).__loadoutReady===true);
 await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();shift=page.locator('.pit-team');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:30000});
 await expect(shift).toHaveAttribute('data-phase','build');await expect(shift).toHaveAttribute('data-placed','2');await expect(shift).toHaveAttribute('data-installed','1');await expect(shift.locator('.pt-stock')).toHaveText('Barriers fitted 1/4 · folded on dolly 2/4 · bolts in tin 3/4');
 await press(page,'bolt');await expect(shift).toHaveAttribute('data-installed','2',{timeout:30000});
});
test('Pit Team sound levels open in the job and save to the game settings',async({page})=>{
 const shift=await open(page,{...crewed,phase:'pair',placed:[],installed:[],bolts:4,handover:false,crew:false});await page.locator('[data-pt=sound]').click();const music=page.locator('.pt-sound [data-setting=musicVolume]');await expect(music).toBeVisible();
 await music.fill('35');await expect(page.locator('.pt-sound [data-output=musicVolume]')).toHaveText('35%');await page.keyboard.press('Escape');await expect(music).toBeHidden();await expect(shift).toBeVisible();
});
for(const [name,size] of [['a phone held sideways',{width:844,height:390}],['an upright phone',{width:390,height:844}],['the smallest phone',{width:320,height:568}],['desktop',{width:1440,height:900}]] as const)test('Pit Team open sound panel covers no control and no prompt on '+name,async({page})=>{
 const shift=await open(page,undefined,size);await expect(shift).toHaveAttribute('data-driving','true');await page.locator('[data-pt=sound]').click();await expect(page.locator('.pt-sound')).toBeVisible();
 const covered=()=>page.evaluate(()=>{const box=(e:Element)=>e.getBoundingClientRect(),p=box(document.querySelector('.pt-sound')!);
  return [...document.querySelectorAll<HTMLElement>('.pt-stick,.pt-drive button,.pt-gauge,.pt-head button,.pt-top p')].filter(e=>{const b=box(e);return b.width>0&&getComputedStyle(e).visibility==='visible'&&b.left<p.right-1&&b.right>p.left+1&&b.top<p.bottom-1&&b.bottom>p.top+1;}).map(e=>e.className||e.textContent);});
 expect(await covered()).toEqual([]);await page.waitForTimeout(6000);expect(await covered()).toEqual([]);
 await page.locator('[data-pt=sound]').click();await expect(page.locator('[data-pt=horn]')).toBeVisible();
});
for(const [width,height] of [[844,390],[812,375],[780,360],[740,360],[667,331],[640,360],[568,320]] as const)test('Pit Team at '+width+' by '+height+' keeps prompts and every button clear, sound panel open or shut, at the wheel and with the crew',async({page})=>{
 const clashes=()=>page.evaluate(()=>{const seen=[...document.querySelectorAll<HTMLElement>('.pt-sound,.pt-stick,.pt-drive button,.pt-gauge,.pt-actions button,.pt-head button,.pt-top p')].map(e=>({n:e.className||e.textContent||'',r:e.getBoundingClientRect(),v:getComputedStyle(e).visibility})).filter(b=>b.r.width>0&&b.v==='visible');
  return seen.flatMap((a,i)=>[...a.r.left<0||a.r.top<0||a.r.right>innerWidth||a.r.bottom>innerHeight?[a.n+' off the screen']:[],...seen.slice(i+1).filter(b=>a.r.left<b.r.right-1&&b.r.left<a.r.right-1&&a.r.top<b.r.bottom-1&&b.r.top<a.r.bottom-1).map(b=>a.n+' over '+b.n)]);});
 const look=async(when:string)=>{expect(await clashes(),when+', shut').toEqual([]);await page.locator('[data-pt=sound]').click();await expect(page.locator('.pt-sound')).toBeVisible();expect(await clashes(),when+', open').toEqual([]);
  for(const s of await page.locator('.pt-sound input').all()){const b=(await s.boundingBox())!;expect(b.height).toBeGreaterThanOrEqual(44);expect(b.width).toBeGreaterThanOrEqual(60);}};
 let shift=await open(page,undefined,{width,height});await expect(shift).toHaveAttribute('data-driving','true');await look('at the wheel');await page.waitForTimeout(3000);expect(await clashes()).toEqual([]);
 for(const [phase,go] of [['build','bolt'],['build','fit'],['show','close']] as const){const done=phase==='show',state={...crewed,phase,placed:done?all:go==='bolt'?['A1']:[],installed:done?all:[],bolts:done?0:4,handover:done,active:go==='bolt'?'A1':null};
  await page.locator('.pt-head button').first().click();await expect(page.locator('.pit-team')).toHaveCount(0);await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify(state)]);shift=await open(page,undefined,{width,height});await expect(shift.locator('.pt-actions [data-pt='+go+']')).toBeVisible({timeout:45_000});await look(phase+' '+go);
  if(go==='fit'){await shift.locator('.pt-actions [data-pt=fit]').click();await page.waitForTimeout(1500);expect(await clashes(),'crew busy, open').toEqual([]);}}
});
for(const [name,size] of [['a phone held sideways',{width:844,height:390}],['an upright phone',{width:390,height:844}],['a small upright phone',{width:360,height:640}]] as const)test('Pit Team tilt and side-shift buttons fit and work on '+name,async({page})=>{
 const shift=await open(page,{...crewed,phase:'strike-delivery',placed:all,installed:all,bolts:0,handover:true},size),mast=()=>shift.evaluate(e=>(e as HTMLElement).dataset.mast!.split(',').map(Number));
 const boxes=await shift.evaluate(e=>[...e.querySelectorAll('.pt-levers button,.pt-stick,.pt-mid button,.pt-top p:not([hidden]),.pt-head button')].map(b=>{const r=b.getBoundingClientRect();return {n:b.getAttribute('aria-label')??b.textContent??'',lever:!!b.closest('.pt-levers'),l:r.left,t:r.top,r:r.right,b:r.bottom};}));
 for(const b of boxes){expect(b.l,b.n).toBeGreaterThanOrEqual(0);expect(b.r,b.n).toBeLessThanOrEqual(size.width);expect(b.b,b.n).toBeLessThanOrEqual(size.height);if(b.lever)expect(Math.min(b.r-b.l,b.b-b.t),b.n).toBeGreaterThanOrEqual(44);}
 for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))if(a.lever||b.lever)expect(a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b,a.n+' over '+b.n).toBe(false);
 for(let v=0;v<4;v++){await page.locator('[data-pt=view]').click();const clash=await shift.evaluate(e=>{const p=e.querySelector('.pt-step')!.getBoundingClientRect();return [...e.querySelectorAll('.pt-head button')].filter(b=>{const r=b.getBoundingClientRect();return p.left<r.right&&r.left<p.right&&p.top<r.bottom&&r.top<p.bottom;}).map(b=>b.textContent);});expect(clash,'prompt under a header button, view '+v).toEqual([]);}
 const press=async(act:string)=>{const b=(await page.locator('[data-pt-hold='+act+']').boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await gameTime(page,.7);await page.mouse.up();await gameTime(page,.12);return mast();};
 await press('up');let m=await press('tilt-back');expect(m[0]).toBeGreaterThan(.03);await expect(shift.locator('.pt-gauge')).toContainText('TILT BACK');const held=await mast();await page.waitForTimeout(500);expect(await mast()).toEqual(held);
 m=await press('tilt-forward');expect(m[0]).toBeLessThan(held[0]-.03);m=await press('shift-left');expect(m[1]).toBeGreaterThan(.05);await expect(shift.locator('.pt-gauge')).toContainText('SHIFT L');m=await press('shift-right');m=await press('shift-right');expect(m[1]).toBeLessThan(-.03);
});
test('Pit Team keys T, G, Z and C tilt and side-shift the same way as the buttons',async({page})=>{
 const shift=await open(page,{...crewed,phase:'strike-delivery',placed:all,installed:all,bolts:0,handover:true},{width:1440,height:900}),mast=()=>shift.evaluate(e=>(e as HTMLElement).dataset.mast!.split(',').map(Number)),press=async(k:string,seconds=.7)=>{await page.keyboard.down(k);await gameTime(page,seconds);await page.keyboard.up(k);await gameTime(page,.12);return mast();};
 await press('r');const back=await press('t');expect(back[0]).toBeGreaterThan(.03);expect((await press('g',1.4))[0]).toBeLessThan(0);expect((await press('z'))[1]).toBeGreaterThan(.05);expect((await press('c',1.4))[1]).toBeLessThan(0);
});
type Cab={carrying:boolean;part?:string;fork?:string;stillage?:string;seen:string[];hits:string[]};
/** Every point of the job the cab can see, against every button and caption,
 * checked by the page itself as each picture is drawn, ten times a second at
 * most: asked from outside, a slow computer gives one answer every six pictures. */
const watchCab=(page:Page)=>page.locator('.pit-team').evaluate(e=>{
 const all:Cab[]=[];(window as unknown as {__cab:Cab[]}).__cab=all;let last=0;
 const look=():Cab=>{
 const task=((e as HTMLElement).dataset.task??'').split(' ').filter(Boolean).map(t=>{const [n,x,y]=t.split(':');return {n,x:+x,y:+y};}),over=[...e.querySelectorAll('.pt-levers button,.pt-stick,.pt-mid button,.pt-gauge,.pt-top p,.pt-head button')].map(b=>({n:b.getAttribute('aria-label')??b.textContent??'',r:b.getBoundingClientRect()})).filter(b=>b.r.width);
 const d=(e as HTMLElement).dataset;return {carrying:d.carrying==='true',part:d.part,fork:d.fork,stillage:d.stillage,seen:task.map(t=>t.n),hits:task.flatMap(t=>over.filter(b=>t.x>b.r.left-3&&t.x<b.r.right+3&&t.y>b.r.top-3&&t.y<b.r.bottom+3).map(b=>t.n+' under '+b.n))};
 };
 const every=(now:number)=>{if(!e.isConnected)return;if(now-last>=100){last=now;all.push(look());}requestAnimationFrame(every);};requestAnimationFrame(every);
});
for(const [name,size] of [['desktop',{width:1440,height:900}],['a phone held sideways',{width:844,height:390}],['an upright phone',{width:390,height:844}]] as const)test('Pit Team cab view keeps forks, channels and stock clear of every control on '+name,async({page})=>{
 const shift=await open(page,undefined,size);await page.locator('[data-pt=view]').click();await expect(shift.locator('[data-pt=view]')).toContainText('CAB');
 // Checked all the while the machine is lining up: facing the dolly, from 7 m out until the tips are well in.
 const hits=new Set<string>(),seen=new Set<string>(),loaded=new Set<string>(),m=new ForkliftMotion(0,0,0);let looks=0,carried=0;
 await watchCab(page);await driveLeg(page);
 for(const c of await page.evaluate(()=>(window as unknown as {__cab:Cab[]}).__cab)){
  if(!c.fork)continue;
  // On the forks, the stock itself stays clear all the way to where it is put down.
  if(c.carrying){if(c.seen.includes('stock'))carried++;c.hits.filter(h=>h.startsWith('stock')).forEach(h=>loaded.add(h));continue;}
  const [x,z,heading,fork]=c.fork.split(',').map(Number),[sx,sz,sy,yaw]=c.stillage!.split(',').map(Number);Object.assign(m.pose,{x,z,heading,fork});const e=m.entry({x:sx,z:sz,y:sy,yaw});
  if(c.part!=='fetch'||Math.abs(e.across)>1||Math.abs(e.yaw)>.3||e.along<0||e.along>7||e.inserted>.35)continue;
  looks++;c.seen.forEach(n=>seen.add(n));c.hits.forEach(h=>hits.add(h));
 }
 expect(looks).toBeGreaterThan(15);expect([...seen].sort()).toEqual(['channel','stock','tine','tip']);expect([...hits]).toEqual([]);
 expect(carried).toBeGreaterThan(15);expect([...loaded],'loaded travel').toEqual([]);
});
test('Pit Team left in the middle of a drive carries on from the same spot',async({page})=>{
 const shift=await open(page),read=()=>shift.evaluate(e=>{const d=(e as HTMLElement).dataset;return {fork:d.fork!.split(',').map(Number),stillage:d.stillage!.split(',').map(Number),truck:d.truck};});
 await expect(shift).toHaveAttribute('data-truck','ready',{timeout:60000});await page.keyboard.down('r');await page.waitForTimeout(900);await page.keyboard.up('r');await page.keyboard.down('s');await page.waitForTimeout(1500);await page.keyboard.up('s');await page.waitForTimeout(900);const was=await read();expect(was.fork[3]).toBeGreaterThan(.35);
 // Out through the button, and straight back in: the lorry does not arrive twice.
 await page.locator('[data-pt=exit]').click();await page.locator('[data-logistics-job="pit-stillage"]').click();await expect(shift).toHaveAttribute('data-rendered','true',{timeout:30000});let now=await read();
 expect(now.truck).toBe('ready');for(const i of [0,1,2,3])expect(now.fork[i]).toBeCloseTo(was.fork[i],1);for(const i of [0,1,2,3])expect(now.stillage[i]).toBeCloseTo(was.stillage[i],2);
 // And after the game itself is closed.
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();await expect(shift).toHaveAttribute('data-rendered','true',{timeout:30000});now=await read();expect(now.truck).toBe('ready');for(const i of [0,1,2,3])expect(now.fork[i]).toBeCloseTo(was.fork[i],1);
 await driveLeg(page);await expect(shift).toHaveAttribute('data-phase','pair');await expect(shift).toHaveAttribute('data-truck','away');
});
