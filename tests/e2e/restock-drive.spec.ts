import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {readRestock} from './restock-driver';
/** The long drive across the site, looked at from the seat and from behind, both ways up. */
for(const [name,width,height] of [['upright',390,844],['sideways',844,390]] as const)test('restock drive, '+name+': the way there and back from the seat and from behind',async({page},info)=>{
 test.setTimeout(1_200_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width,height});await boot(page);await openWorkshopJob(page,'open-fizzy-pop-run');
 const s=page.locator('.restock-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 const view=async(v:string)=>{for(let n=0;n<6&&await s.getAttribute('data-view')!==v;n++)await s.locator('[data-rs=view]').evaluate(b=>(b as HTMLElement).click());await expect(s).toHaveAttribute('data-view',v);await page.waitForTimeout(250);};
 let k=0;const snap=async(tag:string)=>info.attach(name+'-'+String(++k).padStart(2,'0')+'-'+tag+'.jpg',{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});
 // One view for a whole trip, as anybody plays it: that is how the look round when reversing gets its time.
 let trip=0;const eye=(n:number)=>(n%2===0)===(name==='upright')?'cab':'chase';const both=async(tag:string)=>snap(tag+(eye(trip)==='cab'?'-cab':'-behind'));
 await s.locator('[data-rs=action]').click();await expect(s).toHaveAttribute('data-phase','ready',{timeout:120000});await s.locator('[data-rs=action]').click();
 await s.locator('.crew-bar [data-pt=crew-whole]').click();
 // The crew drive; the pictures are taken as it comes by. On a browser that takes long over a picture the
 // machine can be past the next place already: that one is left out, and the job itself still has to finish.
 let taken=0;const past=async(ok:(r:Awaited<ReturnType<typeof readRestock>>)=>boolean,tag:string)=>{let there=false;await expect.poll(async()=>{const r=await readRestock(page);there=r.delivered<=trip+1&&ok(r);return there||r.delivered>trip+(tag.startsWith('back')||tag.endsWith('down')?1:0)||r.phase==='complete';},{timeout:300000,intervals:[120]}).toBe(true);if(there){await both(tag);taken++;}};
 for(let i=0;i<4;i++){
  trip=i;await view(eye(i));
  await past(r=>r.phase==='carry'&&r.delivered===i&&r.pose.z>4,'pallet-'+(i+1)+'-first-bend');await past(r=>r.phase==='carry'&&r.pose.x<-3.2,'pallet-'+(i+1)+'-gate');await past(r=>r.phase==='carry'&&r.pose.x<-9,'pallet-'+(i+1)+'-crossing');
  await past(r=>r.phase==='carry'&&r.pose.speed>.3,'pallet-'+(i+1)+'-nosing-in');await past(r=>r.phase==='clear','pallet-'+(i+1)+'-down');if(i<3)await past(r=>!r.carrying&&r.pose.speed>1&&r.pose.x>-14,'back-'+(i+1));
 }
 await expect(s).toHaveAttribute('data-ending',/thumbs up|staying/,{timeout:300000});await snap('bar-open');expect(taken).toBeGreaterThan(8);expect(errors).toEqual([]);
});
