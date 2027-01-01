import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';

/** The first Met shift by touch at normal speed: off the side of the stillage,
 * carried in, one put back with Undo, set out again and round the corner. The
 * sampler only watches: a barrier or a person that jumps or snaps round between
 * two frames fails. Limb and bar clearances are measured with the real models in
 * tests/barrier-crew-moves.test.ts. */
test('beginner Met: off the stillage, actual Undo return, corner and completed shift',async({page},info)=>{
 test.setTimeout(360000);await page.emulateMedia({reducedMotion:'no-preference'});
 const errors:string[]=[],http:string[]=[],media:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());if(/gaffer\.barrier\.met_(intro|done)\.mp3/.test(r.url()))media.push(r.status()+' '+r.url());});
 await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady===true,undefined,{timeout:90_000});
 await expect(page.locator('#screen-home')).toBeVisible();await page.locator('[data-action="nav-workshop"]').first().tap();
 await page.locator('#screen-workshop [data-action="workshop-group"][data-group="site"]').tap();await page.locator('#screen-workshop [data-action="open-barrier-shift"]').tap();
 const hub=page.locator('.bc-hub'),card=hub.locator('[data-job=met]'),shift=hub.locator('.bc-shift');await card.tap();await expect(shift).toHaveAttribute('data-job','met');await expect(shift).toHaveAttribute('data-stock-count','4');await expect(shift).toHaveAttribute('data-crew-count','1');
 await page.waitForFunction(()=>{const j=(window as any).__loadout?.barrierShift?.active;return j?.met?.barriers?.length===4;});
 // Stacked as the photos show: every one upside down and leaning, none on the floor.
 const stacked=()=>page.evaluate(()=>(window as any).__loadout.barrierShift.active.met.barriers.map((b:any)=>[b.position.x,b.position.y,b.position.z,b.rotation.x,b.rotation.y].map((n:number)=>+n.toFixed(4))));
 const start=await stacked();expect(start.every((b:number[])=>b[3]>Math.PI/2)).toBe(true);
 await page.evaluate(()=>{
  const proof:any={moves:[],voice:[]};(window as any).__metMotion=proof;let move:any=null,last:any=null;const wrap=(x:number)=>Math.abs(Math.atan2(Math.sin(x),Math.cos(x)));
  const sample=()=>{
   const w=window as any,j=w.__loadout?.barrierShift?.active,m=j?.move;if(proof.stop)return;
   const v=w.__loadout?.audio?.getVoiceState?.();if(v?.active&&!v.textOnly&&!proof.voice.includes(v.currentEvent))proof.voice.push(v.currentEvent);
   if(m?.run&&move?.ref!==m){move={ref:m,row:{index:m.index,reverse:m.reverse,frames:0,held:0,turn:0,tilt:0,body:0,jump:0}};proof.moves.push(move.row);last=null;}
   if(m?.run){const b=m.panel,a=j.crew.actors[0].root,now={t:m.t,p:b.position.clone(),q:b.quaternion.clone(),yaw:a.rotation.y},r=move.row;r.frames++;
    if(j.root.dataset.soloGripActive==='true')r.held++;
    // Only between two ordinary frames; a stalled computer is not a jump.
    if(last&&now.t-last.t<=.06){r.turn=Math.max(r.turn,last.q.angleTo(now.q));r.body=Math.max(r.body,wrap(now.yaw-last.yaw));r.jump=Math.max(r.jump,last.p.distanceTo(now.p));}last=now;}
   requestAnimationFrame(sample);
  };requestAnimationFrame(sample);
 });
 await shift.locator('[data-bc=camera]').tap();await page.screenshot({path:info.outputPath('01-full-stillage.png')});
 const fit=async(i:number,label:string,mid=false)=>{await shift.locator('[data-bc=pick]').tap();await shift.locator('[data-bc=fit]').tap();await expect(shift).toHaveAttribute('data-solo-kit','met');
  if(mid)for(const stage of ['Slide it off the side','Carry piece']){await page.waitForFunction(s=>{const e=document.querySelector<HTMLElement>('.bc-shift');return e?.dataset.crewAction===s&&e.dataset.soloGripActive==='true'&&(s!=='Carry piece'||Number(e.dataset.crewTravel)>38&&Number(e.dataset.crewTravel)<90);},stage,{timeout:40000});await page.screenshot({path:info.outputPath(label+'-'+stage.toLowerCase().replaceAll(' ','-')+'.png')});}
  await expect(shift).toHaveAttribute('data-placed',String(i),{timeout:55000});expect(Number(await shift.getAttribute('data-solo-grip-samples'))).toBeGreaterThan(0);expect(Number(await shift.getAttribute('data-solo-grip-max-error'))).toBeLessThan(.01);expect(Number(await shift.getAttribute('data-solo-min-body-clearance'))).toBeGreaterThan(.3);await expect(shift).toHaveAttribute('data-pedestrian-violations','0');};
 // The last one opens the job and hides Undo, so the first goes back on the stillage.
 await fit(1,'02-first',true);await shift.locator('[data-bc=undo]').tap();await expect(shift).toHaveAttribute('data-placed','0',{timeout:55000});expect(await stacked()).toEqual(start);
 await fit(1,'03-again');await fit(2,'04-second');await fit(3,'05-third');await fit(4,'06-corner',true);await expect(shift).toHaveAttribute('data-phase','open');await expect(shift).toContainText('BAY READY');
 await page.waitForFunction(()=>(window as any).__metMotion.voice.includes('gaffer.barrier.met_done'),undefined,{timeout:8000});await shift.locator('[data-bc=camera]').tap();await page.screenshot({path:info.outputPath('07-completed-site.png')});
 const proof=await page.evaluate(()=>{const p=(window as any).__metMotion;p.stop=true;return {moves:p.moves,voice:p.voice};});writeFileSync(info.outputPath('met-motion.json'),JSON.stringify({proof,media,errors,http},null,2));
 expect(proof.moves).toHaveLength(6);expect(proof.moves.every((m:any)=>m.held>8)).toBe(true);expect(proof.moves.filter((m:any)=>m.reverse)).toHaveLength(1);
 expect(proof.moves.every((m:any)=>Math.max(m.turn,m.body)<.65&&m.jump<.5),JSON.stringify(proof.moves)).toBe(true);
 await shift.locator('[data-bc=exit]').tap();await expect(card).toContainText('COMPLETE');await expect(hub.locator('[data-job=met-2]')).toBeEnabled();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.barrier-shifts.v1')||'[]'))).toEqual(['met']);
 expect(errors).toEqual([]);expect(http).toEqual([]);expect(media.some(u=>u.includes('met_intro'))).toBe(true);expect(media.some(u=>u.includes('met_done'))).toBe(true);
});
