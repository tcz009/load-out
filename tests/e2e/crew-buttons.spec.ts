import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Every job with the three crew buttons goes in this list, and gets the same check. */
type Job={name:string;open:string;root:string;start(s:Locator):Promise<unknown>;/** a key that takes the controls */key:string;/** the longest one move may take the crew at 3x, in seconds */move:number};
const JOBS:Job[]=[
 {name:'Roof Lamps',open:'open-roof-lamps',root:'.roof-lamps',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Lamp Focus',open:'open-lamp-focus',root:'.lamp-focus',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Truss and Hoists',open:'open-truss-hoists',root:'.truss-hoists',start:s=>s.locator('.th-kit button',{hasText:'2 × 3 m · 2 hoists'}).click(),key:'s',move:120},
 {name:'Band Changeover',open:'open-changeover',root:'.changeover',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Cable Crew',open:'open-cable-crew',root:'.cable-run',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Chair Clear-up',open:'open-chair-clear-up',root:'.chair-clear-up',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
];
const BAR=['next','whole','speed'].map(k=>'.crew-bar [data-pt=crew-'+k+']'),NEAR=['.pt-stick','.pt-lift','.pt-trim','.co-act','.sl-clamp','.pt-mid [data-pt=creep]','.pt-mid [data-pt=horn]','.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-head [data-pt=sound]','.pt-step','.pt-voice'];
/** In the page: how long the button stayed dead after the crew let go. */
const watch=(s:Locator)=>s.evaluate(root=>{const w=window as unknown as {__lag:number|null},r=root as HTMLElement;w.__lag=null;let seen=false,at=0;const look=()=>{if(r.dataset.assist==='true')seen=true;else if(seen){at||=performance.now();const b=r.querySelector<HTMLButtonElement>('[data-pt=crew-next]');if(b&&!b.disabled){w.__lag=performance.now()-at;return;}}requestAnimationFrame(look);};look();});
const clear=async(page:Page,s:Locator,w:number,h:number)=>{
 await page.setViewportSize({width:w,height:h});await page.waitForTimeout(400);const at:{q:string;x:number;y:number;width:number;height:number}[]=[];
 for(const q of [...BAR,...NEAR]){const e=s.locator(q).first();if(await e.isVisible())at.push({q,...(await e.boundingBox())!});}
 for(const q of BAR){const a=at.find(b=>b.q===q)!;expect(a,q+' shows at '+w+'x'+h).toBeTruthy();expect(Math.min(a.width,a.height),q+' size').toBeGreaterThanOrEqual(43.5);expect(a.x>=0&&a.y>=0&&a.x+a.width<=w&&a.y+a.height<=h,q+' on screen').toBe(true);
  for(const c of at)if(c!==a)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5,q+' lies on '+c.q+' at '+w+'x'+h).toBe(true);}
};
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
for(const job of JOBS)test(job.name+': next move, whole job and crew speed',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,job.open);
 const s=page.locator(job.root),next=s.locator(BAR[0]),whole=s.locator(BAR[1]),speed=s.locator(BAR[2]);await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await job.start(s);await expect(next).toBeEnabled();
 for(const [w,h] of [[390,844],[844,390]]){await clear(page,s,w,h);await page.screenshot({path:info.outputPath('crew-'+w+'.png')});}
 await expect(speed).toContainText('1×');await speed.click();await speed.click();await expect(speed).toContainText('3×');
 // One move: the crew take it, do it, and give it straight back, with the button live at once.
 await watch(s);await next.click();await expect(s).toHaveAttribute('data-assist','true');await expect(next).toBeDisabled();await expect(next).toContainText('On it');
 await expect(s).toHaveAttribute('data-assist','false',{timeout:job.move*1000});await expect(next).toBeEnabled({timeout:1000});await expect.poll(()=>page.evaluate(()=>(window as unknown as {__lag:number|null}).__lag)).toBeLessThan(250);await expect(whole).toHaveAttribute('aria-pressed','false');
 // The whole job: they carry on until a control is touched, and then it is yours at once.
 await whole.click();await expect(s).toHaveAttribute('data-assist','true');await expect(whole).toHaveAttribute('aria-pressed','true');await page.waitForTimeout(1500);await expect(s).toHaveAttribute('data-assist','true');
 await page.keyboard.press(job.key);await expect(s).toHaveAttribute('data-assist','false');await expect(next).toBeEnabled({timeout:1000});expect(errors).toEqual([]);
});
