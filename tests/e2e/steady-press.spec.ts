import {test,expect,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK,STAGE_PED_SECTIONS} from '../../src/barrier/stage-ped-plan';
import {SITE_LOADS,SITE_SLOTS,SITE_KEY,initialSite} from '../../src/barrier/working-site-plan';

/** A finger stays down for longer than one refresh of the job's words. WebKit sends no click if
 * the text it landed on was swapped for a new copy in the meantime, even one with the same words. */
async function slowPress(page:Page,target:Locator,refreshes:()=>Promise<void>){
 await expect(target).toBeEnabled();await target.scrollIntoViewIfNeeded();
 const b=(await target.boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
 await page.mouse.down();await refreshes();await page.mouse.up();
}
/** Long enough for several refreshes on any machine: twelve drawn frames and a second. */
const refreshed=(page:Page)=>async()=>{await page.evaluate(async()=>{for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);});await page.waitForTimeout(1000);};
/** Buttons whose contents were swapped although the words stayed the same. Checked in both browsers,
 * because Chromium still sends the click and would hide the fault. */
async function needlessSwaps(page:Page,root:Locator,wait:()=>Promise<void>){
 await root.evaluate(r=>{const w=window as any,words=new Map<Element,string>();w.__swaps=[];r.querySelectorAll('button').forEach(b=>words.set(b,b.innerHTML));
  w.__swapWatch=new MutationObserver(list=>{for(const m of list){const b=(m.target as Element).closest?.('button');if(!b||!words.has(b))continue;if(words.get(b)===b.innerHTML)w.__swaps.push(b.textContent);words.set(b,b.innerHTML);}});
  w.__swapWatch.observe(r,{childList:true,subtree:true});});
 await wait();
 return page.evaluate(()=>{const w=window as any;w.__swapWatch.disconnect();return [...new Set(w.__swaps as string[])];});
}

test('Main Stage: a press that outlasts a refresh still counts',async({page})=>{
 test.setTimeout(180000);
 const state=initialSite();state.phase='show';state.handover=true;state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedStack='site';state.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id);state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);
 state.loads=SITE_LOADS.map(()=>'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);
 await seedBarrierPrerequisites(page,'working-site');
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const shift=page.locator('.ws-shift'),button=(k:string)=>shift.locator(`[data-ws="${k}"]`);
 await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(shift).toHaveAttribute('data-phase','show');
 const shown=async()=>Number(await shift.getAttribute('data-show-elapsed'));
 // The words are refreshed every 0.22 s of show time.
 const wait=async()=>{const from=await shown();await expect.poll(shown,{timeout:60000}).toBeGreaterThan(from+.7);};
 await expect(button('crewcam')).toHaveText('Crew');
 // Upright the views sit behind one button.
 if(await button('views').isVisible())await button('views').click();
 await slowPress(page,button('crewcam'),wait);await expect(button('crewcam')).toHaveText('Chase');
 expect(await needlessSwaps(page,shift,wait)).toEqual([]);
 await slowPress(page,button('strike'),wait);await expect(shift).toHaveAttribute('data-egress-state',/clearing|sweeping/);
});

const JOBS=[
 {name:'Red Can Round',open:'open-red-can-round',root:'.red-can-shift',press:'[data-rc=action]',after:'Crew working…'},
 {name:'Signal Check',open:'open-signal-round',root:'.signal-round-shift',press:'[data-sg=action]',after:'Crew working…'},
 {name:'Sort It Out',open:'open-sort-cage-round',root:'.sort-cage-round-shift',press:'[data-sc=action]',after:'Crew working…'},
 {name:'Folding display',open:'open-yellow-folding',root:'.yellow-folding-shift',press:'[data-yf=action]',after:'Crew working…'},
 {name:'Water Round',open:'open-water-round',root:'.water-round-shift',press:'[data-wr=action]',after:'Crew working…'},
 {name:'Restock',open:'open-fizzy-pop-run',root:'.restock-shift',press:'[data-rs=view]',after:/^(?!CHASE).* VIEW$/},
 {name:'Car Park',open:'open-car-park',root:'.car-park-shift',press:'[data-cp=view]',after:/^(?!FOLLOW).* VIEW$/},
];
for(const job of JOBS)test(job.name+': a press that outlasts a refresh still counts',async({page})=>{
 test.setTimeout(150000);await boot(page);await openWorkshopJob(page,job.open);
 const root=page.locator(job.root),button=root.locator(job.press);await expect(root).toBeVisible({timeout:60000});await expect(button).toBeEnabled({timeout:60000});
 expect(await needlessSwaps(page,root,refreshed(page))).toEqual([]);
 await slowPress(page,button,refreshed(page));await expect(button).toHaveText(job.after);
});
