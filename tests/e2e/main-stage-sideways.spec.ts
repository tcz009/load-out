import {expect,test,type Page} from '@playwright/test';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,initialSite} from '../../src/barrier/working-site-plan';
import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK} from '../../src/barrier/stage-ped-plan';
/** Everything drawn over the site, and how much of the picture is left free. */
const layout=(page:Page)=>page.evaluate(()=>{
 const box=(e:Element)=>{const r=e.getBoundingClientRect();return {name:e.getAttribute('data-ws')??(e.className||e.id),x:r.x,y:r.y,r:r.right,b:r.bottom};},shown=(e:Element)=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!=='hidden'&&c.display!=='none';};
 const root=document.querySelector('.ws-shift')!,controls=[...root.querySelectorAll('button,select,.ws-stick,.ws-map')].filter(shown).map(box),words=[...root.querySelectorAll('.ws-floor>p,.ws-target,.ws-radio,.ws-fly-hint'),document.querySelector('#gaffer-subtitle')!].filter(shown).map(box),view=box(root.querySelector('.ws-view')!),floor=root.querySelector('.ws-floor')!;
 const over=[...controls,...words,...(getComputedStyle(floor).backgroundColor==='rgba(0, 0, 0, 0)'?[]:[box(floor)])];let free=0,all=0;for(let x=2;x<innerWidth;x+=6)for(let y=2;y<innerHeight;y+=6){all++;if(x>view.x&&x<view.r&&y>view.y&&y<view.b&&!over.some(o=>x>=o.x&&x<=o.r&&y>=o.y&&y<=o.b))free++;}
 return {controls,words,free:free/all,width:innerWidth,height:innerHeight};
});
test('Main Stage held sideways: the site stays in view and the spoken line covers no button',async({page},info)=>{
 test.setTimeout(240000);await page.setViewportSize({width:844,height:390});
 const state=initialSite();state.phase='strike';state.handover=true;state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);state.loads=SITE_LOADS.map(()=>'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedInstalled=[];state.stagePedStack='site';
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const s=page.locator('.ws-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 // The longest line the Gaffer says here, his name on it as in the game, held there: a real line that ends meanwhile would take it off the screen.
 await page.evaluate(()=>{
  const e=document.querySelector<HTMLElement>('#gaffer-subtitle')!,who=e.querySelector<HTMLElement>('.audio-subtitle-speaker')!,text=e.querySelector('.audio-subtitle-text')!,line="Show's done. Get the fittings back in the tin, barriers in the stillage, then back on the wagon.";
  const hold=()=>{if(e.dataset.visible!=='true')e.dataset.visible='true';if(who.hidden)who.hidden=false;if(who.textContent!=='THE GAFFER')who.textContent='THE GAFFER';if(text.textContent!==line)text.textContent=line;};
  hold();new MutationObserver(hold).observe(e,{attributes:true,childList:true,characterData:true,subtree:true});
 });
 for(const [width,height] of [[844,390],[667,375],[932,430]])for(const auto of [false,true]){
  await page.setViewportSize({width,height});if((await s.getAttribute('data-auto')==='true')!==auto)await s.locator('[data-ws=auto]').click();await page.waitForTimeout(650);
  const l=await layout(page),at=`${width}x${height} ${auto?'Full Auto':'by hand'}`;await info.attach('main-stage-sideways-'+at.replace(/ /g,'-'),{body:await page.screenshot(),contentType:'image/png'});console.log('SIDEWAYS',at,'free',l.free.toFixed(2),JSON.stringify(l.words));
  expect(l.words.some(w=>w.name.includes('subtitle')),at).toBe(true);
  if(!auto)expect(await s.locator('.ws-actions select').evaluate(e=>getComputedStyle(e).appearance),at+': the list is drawn by the game').toBe('none');
  // A button that is off is dim, never see-through: on bright ground its words would go.
  if(!auto)expect(await s.locator('.ws-actions button:disabled').evaluateAll(b=>b.map(e=>getComputedStyle(e).opacity).filter(o=>o!=='1')),at+': buttons that are off').toEqual([]);
  const hit=(a:typeof l.words[number],b:typeof a)=>a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1;
  expect(l.controls.filter(c=>c.x<-1||c.y<-1||c.r>l.width+1||c.b>l.height+1).map(c=>c.name),at+': off the screen').toEqual([]);
  expect(l.words.flatMap(w=>l.controls.filter(c=>hit(w,c)).map(c=>w.name+' over '+c.name)),at).toEqual([]);
  expect(l.words.flatMap((w,i)=>l.words.slice(i+1).filter(v=>hit(w,v)).map(v=>w.name+' over '+v.name)),at).toEqual([]);
  expect(l.controls.flatMap((w,i)=>l.controls.slice(i+1).filter(v=>hit(w,v)).map(v=>w.name+' over '+v.name)),at).toEqual([]);
  expect(l.free,at+': picture left free').toBeGreaterThan(auto?.75:.6);
 }
});
/** Tommy, 1 January: the words and buttons covered the job. Upright, the site fills the phone as it does sideways. */
test('Main Stage held upright: the site fills the phone and the controls stand small on it',async({page},info)=>{
 test.setTimeout(240000);await page.setViewportSize({width:390,height:844});await seedBarrierPrerequisites(page,'working-site');await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const s=page.locator('.ws-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 const views=s.locator('[data-ws=views]');
 for(const [width,height] of [[320,568],[375,667],[390,844]])for(const auto of [false,true]){
  await page.setViewportSize({width,height});if((await s.getAttribute('data-auto')==='true')!==auto)await s.locator('[data-ws=auto]').click();await page.waitForTimeout(650);
  const l=await layout(page),at=`${width}x${height} ${auto?'Full Auto':'by hand'}`;await info.attach('main-stage-upright-'+at.replace(/ /g,'-'),{body:await page.screenshot(),contentType:'image/png'});
  const hit=(a:typeof l.words[number],b:typeof a)=>a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1;
  expect(l.controls.filter(c=>c.x<-1||c.y<-1||c.r>l.width+1||c.b>l.height+1).map(c=>c.name),at+': off the screen').toEqual([]);
  expect(l.words.flatMap(w=>l.controls.filter(c=>hit(w,c)).map(c=>w.name+' over '+c.name)),at).toEqual([]);
  expect(l.controls.flatMap((w,i)=>l.controls.slice(i+1).filter(v=>hit(w,v)).map(v=>w.name+' over '+v.name)),at).toEqual([]);
  expect(l.controls.filter(c=>!['ws-map','ws-stick'].some(n=>c.name.includes(n))&&c.b-c.y<41).map(c=>c.name),at+': too small for a thumb').toEqual([]);
  expect(l.free,at+': picture left free').toBeGreaterThan(auto?.7:height<600?.34:.5);
 }
 await s.locator('.job-guide-button').click();await expect(page.locator('.job-guide')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('.job-guide')).toBeHidden();
 // The views open from one button, and choosing one puts them away again.
 await views.click();await expect(s.locator('.ws-camera [data-ws=crewcam]')).toBeVisible();await s.locator('.ws-camera [data-ws=crewcam]').click();await expect(s.locator('.ws-camera [data-ws=crewcam]')).toBeHidden();await expect(views).toBeVisible();
});
