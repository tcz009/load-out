import {expect,test,type Page} from '@playwright/test';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,initialSite} from '../../src/barrier/working-site-plan';
import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK} from '../../src/barrier/stage-ped-plan';
/** Everything drawn over the site, and how much of the picture is left free. */
const layout=(page:Page)=>page.evaluate(()=>{
 const box=(e:Element)=>{const r=e.getBoundingClientRect();return {name:e.getAttribute('data-ws')??(e.className||e.id),x:r.x,y:r.y,r:r.right,b:r.bottom};},shown=(e:Element)=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!=='hidden'&&c.display!=='none';};
 const root=document.querySelector('.ws-shift')!,controls=[...root.querySelectorAll('button,select,.ws-stick,.ws-map')].filter(shown).map(box),words=[...root.querySelectorAll('.ws-floor>p,.ws-target,.ws-radio,.ws-fly-hint'),document.querySelector('#gaffer-subtitle')!].filter(shown).map(box),view=box(root.querySelector('.ws-view')!),floor=root.querySelector('.ws-floor')!;
 const over=[...controls,...words,...(getComputedStyle(floor).backgroundColor==='rgba(0, 0, 0, 0)'?[]:[box(floor)])];let free=0,all=0;for(let x=2;x<innerWidth;x+=6)for(let y=2;y<innerHeight;y+=6){all++;if(x>view.x&&x<view.r&&y>view.y&&y<view.b&&!over.some(o=>x>=o.x&&x<=o.r&&y>=o.y&&y<=o.b))free++;}
 return {controls,words,free:free/all,width:innerWidth,height:innerHeight};
});
test('stills: Main Stage held sideways, before and after',async({page},info)=>{
 test.setTimeout(600000);await page.setViewportSize({width:844,height:390});
 const state=initialSite();state.phase='strike';state.handover=true;state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);state.loads=SITE_LOADS.map(()=>'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedInstalled=[];state.stagePedStack='site';
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const s=page.locator('.ws-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 // The longest line the Gaffer says here, held on the screen, or held off it for the quiet still.
 await page.evaluate(()=>{
  const e=document.querySelector<HTMLElement>('#gaffer-subtitle')!,who=e.querySelector<HTMLElement>('.audio-subtitle-speaker')!,text=e.querySelector('.audio-subtitle-text')!,line="Show's done. Get the fittings back in the tin, barriers in the stillage, then back on the wagon.";
  const hold=()=>{const on=String(document.body.dataset.quiet!=='true');if(e.dataset.visible!==on)e.dataset.visible=on;if(who.hidden)who.hidden=false;if(who.textContent!=='THE GAFFER')who.textContent='THE GAFFER';if(text.textContent!==line)text.textContent=line;};
  hold();const watch=new MutationObserver(hold);watch.observe(e,{attributes:true,childList:true,characterData:true,subtree:true});watch.observe(document.body,{attributes:true,attributeFilter:['data-quiet']});
 });
 for(const when of ['after','before']){
  // Before: the same page without the new sideways rules.
  if(when==='before'){const gone=await page.evaluate(()=>{let n=0;for(const sheet of [...document.styleSheets])for(let k=sheet.cssRules.length-1;k>=0;k--){const r=sheet.cssRules[k];if(r instanceof CSSMediaRule&&/repeat\(6,/.test(r.cssText)&&r.cssText.includes('.ws-camera')){sheet.deleteRule(k);n++;}}return n;});expect(gone).toBeGreaterThan(0);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);}
  for(const [width,height] of [[844,390],[667,375],[932,430]])for(const view of ['driving','crew','auto','quiet']){
   await page.setViewportSize({width,height});const auto=view==='auto',crew=view==='crew';
   if((await s.getAttribute('data-auto')==='true')!==auto)await s.locator('[data-ws=auto]').click({force:true});
   await page.evaluate(crew=>{const b=document.querySelector<HTMLElement>('[data-ws=crewcam]')!;if((b.textContent==='Chase')!==crew)b.click();},crew);
   await page.waitForTimeout(900);await page.evaluate(q=>{document.body.dataset.quiet=q;},String(view==='quiet'));await page.waitForTimeout(300);
   const l=await layout(page);console.log('STILL',when,width+'x'+height,view,'free',l.free.toFixed(2));await info.attach(`${when}-${width}x${height}-${view}`,{body:await page.screenshot(),contentType:'image/png'});
  }
 }
});
