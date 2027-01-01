import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** The finished 3D crew of both lamp jobs at their work, looked at upright and on its side. The crew do the
 * work themselves; the picture is stopped for each look, so every one shows the moment it is named after. */
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
// A second go would only double a long look: what is missed the first time is the answer.
test.describe.configure({retries:0});
type State=Record<string,string>;
const SIZES=[[390,844],[844,390]] as const,JOBS={
 'lamp-focus':{key:'loadout.scissor-lift.lamp-focus.v1',open:'open-lamp-focus'},
 'roof-lamps':{key:'loadout.cherry-picker.roof-lamps.v1',open:'open-roof-lamps'},
} as const;
/** A job does nothing while its page is hidden: that holds everybody still. */
const still=(page:Page,on:boolean)=>page.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});},on);
async function pictures(page:Page,info:TestInfo,name:string){for(const [width,height] of SIZES){await page.setViewportSize({width,height});await still(page,false);await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));await still(page,true);await info.attach(name+'-'+width+'x'+height,{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});}await page.setViewportSize({width:390,height:844});await still(page,false);}
/** Plays one shift with the crew doing it and stops for a picture the first time each of these is so. */
async function watch(page:Page,info:TestInfo,job:keyof typeof JOBS,shift:1|2|3,moments:Record<string,(d:State)=>boolean>,limit:number,/** pixels the picture is turned by, to see people from the side and nearer */turn=0,/** the player drives it backwards instead, and nobody takes over */reverse=false){
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const {key,open}=JOBS[job];await page.addInitScript(([k,n])=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({v:1,shift:Number(n),phase:'brief',done:0,act:0,pose:null,tally:null,misses:[],aims:{},stars:[2,2,0]}));},[key,String(shift)] as const);
 await boot(page);await openWorkshopJob(page,open);const s=page.locator('.'+job);await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 const pick=s.locator('[data-sl=shift][data-value="'+shift+'"]');if(await s.getAttribute('data-shift')!==String(shift))await pick.click();await expect(s).toHaveAttribute('data-shift',String(shift));await s.locator('[data-sl=start]').click();if(turn){await page.mouse.move(195,420);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(195+turn*i/6,420);await page.mouse.up();/* a phone WebKit has no wheel of its own to turn */await s.locator('canvas').first().evaluate(e=>{for(let i=0;i<3;i++)e.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true}));});}await page.waitForTimeout(1500);if(reverse){await page.keyboard.down('s');await expect.poll(async()=>Number((await s.getAttribute('data-boom'))!.split(',')[3]),{timeout:30000}).toBeLessThan(-.4);await page.waitForTimeout(900);await pictures(page,info,job+shift+'-reverse');await page.keyboard.up('s');expect(errors).toEqual([]);return;}
 await pictures(page,info,job+shift+'-start');
 await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-assist','true');const left=new Set(Object.keys(moments)),begun=Date.now(),end=Date.now()+limit;let d:State={};
 while(Date.now()<end){d=await s.evaluate(e=>({...(e as HTMLElement).dataset}) as State);for(const m of left)if(moments[m](d)){left.delete(m);console.log(job,shift,m,Math.round((Date.now()-begun)/1000)+'s');await pictures(page,info,job+shift+'-'+m);break;}if(d.phase==='result'||!left.size)break;await page.waitForTimeout(60);}
 expect([...left],JSON.stringify(d)).toEqual([]);expect(errors).toEqual([]);
}
const at=(d:State,act:string,from:number,to=1)=>d.focus==='true'&&d.act===act&&Number(d.held)>=from&&Number(d.held)<=to,crew=(d:State)=>(d.crew||'0,0,0').split(',').map(Number);
test('Lamp Focus: the rigger on the lift and Jake with the trunk',async({page},info)=>{test.setTimeout(900000);
 await watch(page,info,'lamp-focus',3,{crossing:d=>crew(d)[2]===1,raised:d=>Number(d.lift.split(',')[3])>2.4&&d.focus!=='true',lamp:d=>d.focus==='true',clamp:d=>Number(d.clamp)>.5},800000);});
test('Roof Lamps: the rigger in the basket, Jake with the trunk, and Colin showing the way',async({page},info)=>{test.setTimeout(1500000);
 await watch(page,info,'roof-lamps',3,{crossing:d=>crew(d)[2]===1,up:d=>d.up==='true'&&d.focus!=='true'&&Number(d.boom.split(',')[6])>.25,unhook:d=>at(d,'free',.05,.5),low:d=>at(d,'free',.75)||at(d,'hang',0,.15),hang:d=>at(d,'hang',.45,.95),plug:d=>at(d,'plug',.5),clamp:d=>at(d,'clamp',.2),check:d=>at(d,'check',.3),
  round:d=>d.done==='1'&&Number(d.guide.split(',')[0])<-7,both:d=>d.done==='2'},1400000);});
test('Roof Lamps: Colin waves the machine in, and the basket seen from inside',async({page},info)=>{test.setTimeout(900000);
 await watch(page,info,'roof-lamps',1,{signal:d=>Math.abs(Number(d.boom.split(',')[3]))>.5,near:d=>Number(d.boom.split(',')[1])<7.5,clamp:d=>at(d,'clamp',.2)},800000,-110);});
test('Roof Lamps: the driver looks back in reverse',async({page},info)=>{test.setTimeout(300000);
 await watch(page,info,'roof-lamps',1,{},0,-110,true);});
