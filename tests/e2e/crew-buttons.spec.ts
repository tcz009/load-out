import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Every job with the three crew buttons goes in this list, and gets the same check. */
type Job={name:string;open:string;root:string;/** from the Workshop button to the job itself */into?(page:Page):Promise<unknown>;before?(page:Page):Promise<unknown>;start(s:Locator):Promise<unknown>;/** a key that takes the controls */key:string;/** the longest one move may take the crew at 3x, in seconds */move:number};
const JOBS:Job[]=[
 {name:'Roof Lamps',open:'open-roof-lamps',root:'.roof-lamps',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Lamp Focus',open:'open-lamp-focus',root:'.lamp-focus',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Truss and Hoists',open:'open-truss-hoists',root:'.truss-hoists',start:s=>s.locator('.th-kit button',{hasText:'2 × 3 m · 2 hoists'}).click(),key:'s',move:120},
 {name:'Band Changeover',open:'open-changeover',root:'.changeover',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Cable Crew',open:'open-cable-crew',root:'.cable-run',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Chair Clear-up',open:'open-chair-clear-up',root:'.chair-clear-up',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Pit Team',open:'open-barrier-shift',root:'.pit-team',into:p=>p.locator('[data-logistics-job="pit-stillage"]').click(),start:async()=>{},key:'s',move:120},
];
const BAR=['next','whole','speed'].map(k=>'.crew-bar [data-pt=crew-'+k+']:visible'),NEAR=['.pt-stick','.pt-lift','.pt-trim','.co-act','.sl-clamp','.pt-mid [data-pt=creep]','.pt-mid [data-pt=horn]','.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-head [data-pt=sound]','.pt-step','.pt-voice','.pt-actions button','.bl-controls button','.bl-brief'];
/** In the page: how long the button stayed dead after the crew let go. */
const watch=(s:Locator)=>s.evaluate(root=>{const w=window as unknown as {__lag:number|null},r=root as HTMLElement;w.__lag=null;let seen=false,at=0;const look=()=>{if(r.dataset.turn!=='you')seen=true;else if(seen){at||=performance.now();const b=r.querySelector<HTMLButtonElement>('[data-pt=crew-next]');if(b&&!b.disabled){w.__lag=performance.now()-at;return;}}requestAnimationFrame(look);};look();});
const clear=async(page:Page,s:Locator,w:number,h:number)=>{
 await page.setViewportSize({width:w,height:h});await page.waitForTimeout(400);const at:{q:string;x:number;y:number;width:number;height:number}[]=[];
 for(const q of [...BAR,...NEAR]){const e=s.locator(q).first();if(await e.isVisible())at.push({q,...(await e.boundingBox())!});}
 for(const q of BAR){const a=at.find(b=>b.q===q)!;expect(a,q+' shows at '+w+'x'+h).toBeTruthy();expect(Math.min(a.width,a.height),q+' size').toBeGreaterThanOrEqual(43.5);expect(a.x>=0&&a.y>=0&&a.x+a.width<=w&&a.y+a.height<=h,q+' on screen').toBe(true);
  for(const c of at)if(c!==a)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5,q+' lies on '+c.q+' at '+w+'x'+h).toBe(true);}
};
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
for(const job of JOBS)test(job.name+': next move, whole job and crew speed',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await job.before?.(page);await boot(page);await openWorkshopJob(page,job.open);await job.into?.(page);
 const s=page.locator(job.root),next=s.locator(BAR[0]),whole=s.locator(BAR[1]),speed=s.locator(BAR[2]);await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await job.start(s);await expect(next).toBeEnabled();
 for(const [w,h] of [[390,844],[844,390]]){await clear(page,s,w,h);await page.screenshot({path:info.outputPath('crew-'+w+'.png')});}
 await expect(speed).toContainText('1×');await speed.click();await speed.click();await expect(speed).toContainText('3×');
 // One move: the crew take it, do it, and give it straight back, with the button live at once.
 await watch(s);await next.click();await expect(s).toHaveAttribute('data-turn','next');await expect(next).toBeDisabled();await expect(next).toContainText('On it');
 await expect(s).toHaveAttribute('data-turn','you',{timeout:job.move*1000});await expect(next).toBeEnabled({timeout:1000});await expect.poll(()=>page.evaluate(()=>(window as unknown as {__lag:number|null}).__lag)).toBeLessThan(250);await expect(whole).toHaveAttribute('aria-pressed','false');
 // The whole job: they carry on until a control is touched, and then it is yours at once.
 await whole.click();await expect(s).toHaveAttribute('data-turn','whole');await expect(whole).toHaveAttribute('aria-pressed','true');await page.waitForTimeout(1500);await expect(s).toHaveAttribute('data-turn','whole');
 await page.keyboard.press(job.key);await expect(s).toHaveAttribute('data-turn','you');await expect(next).toBeEnabled({timeout:1000});expect(errors).toEqual([]);
});

/** The crew take the first shift from start to finish at 3x. Nothing may stall, hit anything or need the player. */
type Shift=Pick<Job,'name'|'open'|'root'|'start'|'into'|'before'>&{speed:string;whole:string;stage:string;end:string;ready:string;knocks:(saved:string)=>number;key:string;minutes:number};
const tally=(...names:string[])=>(text:string)=>{const t=JSON.parse(text).tally as Record<string,number>;return names.reduce((n,k)=>n+(t[k]??0),0);},byName=(n:string)=>JOBS.find(j=>j.name===n)!;
const mistakes=(text:string)=>JSON.parse(text).mistakes as number;
const PT={speed:'[data-pt=crew-speed]:visible',whole:'[data-pt=crew-whole]:visible',stage:'data-phase',end:'result',ready:'data-rendered'};
const SHIFTS:Shift[]=[
 {...byName('Roof Lamps'),...PT,key:'loadout.cherry-picker.roof-lamps.v1',knocks:tally('bumps','touches','cuts'),minutes:8},
 {...byName('Lamp Focus'),...PT,key:'loadout.scissor-lift.lamp-focus.v1',knocks:tally('bumps','cuts','raised'),minutes:8},
 {...byName('Truss and Hoists'),...PT,key:'loadout.truss-hoists.v1',knocks:tally('bumps','touches','cuts','under'),minutes:8},
 {...byName('Band Changeover'),...PT,key:'loadout.band-changeover.v1',knocks:tally('bumps'),minutes:8},
 {...byName('Pit Team'),...PT,end:'complete',key:'loadout.barrier-logistics.v1.pit-stillage',knocks:mistakes,minutes:14},
 {name:'Toilet Compound',open:'open-toilet-compound',root:'.tc-job',start:s=>s.locator('.tc-shift').first().click(),speed:'[data-rv=crew-speed]',whole:'[data-rv=crew-whole]',stage:'data-stage',end:'complete',ready:'data-ready',key:'loadout-toilet-compound-v1',knocks:t=>{const o=JSON.parse(t);return o.bang+o.knocks+o.over;},minutes:14},
];
/** End of shift photo: a clean picture of the site comes up, fits both ways round, saves, and goes away again. */
const photo=async(page:Page,s:Locator,info:{outputPath(name:string):string})=>{
 const b=s.locator('[data-shift-photo]:visible');await b.click({timeout:30000});const box=page.locator('dialog.shift-photo'),img=box.locator('img'),save=box.locator('[data-do=save]');await expect(save).toBeEnabled({timeout:15000});
 await expect.poll(()=>img.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(300);
 /* a real picture, not a blank one: plenty of different colours in it */expect(await img.evaluate(e=>{const c=document.createElement('canvas');c.width=c.height=48;const x=c.getContext('2d')!;x.drawImage(e as HTMLImageElement,0,0,48,40);const d=x.getImageData(0,0,48,40).data,set=new Set<number>();for(let i=0;i<d.length;i+=4)set.add((d[i]>>4)<<8|(d[i+1]>>4)<<4|d[i+2]>>4);return set.size;})).toBeGreaterThan(25);
 const was=page.viewportSize()!;for(const [width,height] of [[390,844],[844,390]]){await page.setViewportSize({width,height});for(const e of [img,save,box.locator('[data-do=back]')]){const r=(await e.boundingBox())!;expect(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,'photo fits '+width+'x'+height).toBe(true);}await page.screenshot({path:info.outputPath('photo-'+width+'.png')});}await page.setViewportSize(was);
 const got=page.waitForEvent('download');await save.click();const file=await got;expect(file.suggestedFilename()).toMatch(/^LOAD-OUT-.+\.jpg$/);await file.saveAs(info.outputPath('photo.jpg'));await box.locator('[data-do=back]').click();await expect(box).toHaveCount(0);await expect(b).toBeVisible();
};
for(const job of SHIFTS)test('A whole shift by the crew at 3x: '+job.name,async({page},info)=>{
 test.setTimeout((job.minutes+2)*60000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await job.before?.(page);await boot(page);await openWorkshopJob(page,job.open);await job.into?.(page);
 const s=page.locator(job.root);await expect(s).toHaveAttribute(job.ready,'true',{timeout:60000});await job.start(s);await s.locator(job.speed).click();await s.locator(job.speed).click();await expect(s.locator(job.speed)).toContainText('3×');await s.locator(job.whole).click();
 const from=Date.now(),where=()=>s.evaluate(e=>JSON.stringify({...(e as HTMLElement).dataset}).slice(0,600)).catch(()=>'gone'),log=setInterval(()=>{void where().then(t=>console.log(job.name+' '+Math.round((Date.now()-from)/1000)+' s: '+t));},45000);/* it ends when the shift does, or at once if the crew ever give the job back */await page.waitForFunction(([r,a,e])=>{const s=document.querySelector(r);return !!s&&(s.getAttribute(a)===e||s.getAttribute('data-turn')==='you');},[job.root,job.stage,job.end] as const,{timeout:job.minutes*60000,polling:500}).catch(async e=>{throw Error(job.name+' never finished: '+await where()+' '+e);}).finally(()=>clearInterval(log));const told=await s.locator('.pt-step:visible,.bl-brief:visible').first().textContent({timeout:1000}).catch(()=>'');await expect(s,'the crew gave up at: '+told+' '+await s.evaluate(e=>JSON.stringify({...(e as HTMLElement).dataset}).slice(0,600))).toHaveAttribute(job.stage,job.end,{timeout:3000});await page.screenshot({path:info.outputPath('shift-end.png')});
 await photo(page,s,info);
 const saved=await page.evaluate(k=>localStorage.getItem(k),job.key);expect(saved,'the shift is saved').toBeTruthy();const knocks=job.knocks(saved!);console.log(job.name+' at 3x: '+Math.round((Date.now()-from)/1000)+' s, '+knocks+' knocks');expect(knocks).toBe(0);expect(errors).toEqual([]);
});
