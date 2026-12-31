import type {Locator,Page} from '@playwright/test';
import {wheelieHand} from '../../src/nye/wheelie-hand';
import {FAULT_POD,POD_COUNT,advanceNye,destination,diagnoseNye,faultPod,initialNye,moveNye,repairNye,returnNyeSpare,type NyePhase,type NyeState,type NyeVariant} from '../../src/nye/nye-state';
/** One finger on Big Wheelie's own stick and round button. The page tells where
 * the player is and what the arrow says; every move is made on the real controls. */
export type Told={phase:string;at:Parameters<typeof wheelieHand>[0]&{label:string;to:string}|null;data:Record<string,string>};
export const told=(page:Page):Promise<Told>=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>{const d={...document.querySelector<HTMLElement>('.nye-job')!.dataset} as Record<string,string>;ok({phase:d.phase,at:d.at?JSON.parse(d.at):null,data:d});})));
export async function byHand(page:Page,until:(t:Told)=>boolean,limit:number,seen?:(t:Told)=>Promise<void>|void):Promise<Told>{
 const end=Date.now()+limit;let down=false;const root=page.locator('.nye-job');
 const middle=async(l:Locator)=>{const b=await l.boundingBox({timeout:1500}).catch(()=>null);return b?[b.x+b.width/2,b.y+b.height/2] as const:null;};const stick=(await middle(root.locator('.sp-stick')))!;
 const lift=async()=>{if(down){down=false;await page.mouse.up();}};
 while(true){
  const t=await told(page);if(until(t)){await lift();return t;}if(Date.now()>end){await lift();throw new Error('Out of time: '+JSON.stringify(t));}await seen?.(t);
  if(!t.at){await lift();if(t.data.phase==='show'&&await root.locator('[data-nye-action=end]').count()){await root.locator('[data-nye-action=end]').click({timeout:2000}).catch(()=>{});}else await page.waitForTimeout(60);continue;}
  const i=wheelieHand(t.at,0);
  if(i.spray){await lift();const b=await middle(root.locator('.sp-spray'));if(!b)continue;await page.mouse.move(...b);await page.mouse.down();const held=Date.now();
   if(t.at.hold)while(Date.now()-held<20000&&(await told(page)).at?.hold);else await told(page);await page.mouse.up();await told(page);continue;}
  if(!down){await page.mouse.move(...stick);await page.mouse.down();down=true;}await page.mouse.move(stick[0]+i.steer*44,stick[1]-i.throttle*44);
 }
}
/** A saved shift part way through, made with the job's own rules. `left` is how many are still to do in that part. */
export function saved(v:NyeVariant,phase:NyePhase,left=POD_COUNT):NyeState{
 let s=initialNye(v);const one=()=>{for(let id=0;id<POD_COUNT;id++){const n=moveNye(s,id,destination(s,id),true);if(n.mistakes===s.mistakes&&n.stock!==s.stock){s=n;return true;}}return false;};
 for(let i=0;i<400&&s.phase!==phase;i++)if(!one())s=s.spare==='used'&&s.phase==='pack'?returnNyeSpare(s):faultPod(s)!==null?repairNye(diagnoseNye(s),FAULT_POD):advanceNye(s);
 for(let i=left;i<POD_COUNT;i++)one();return s;
}
const KEY='loadout-nye-crew-v1';
export const put=(page:Page,s:NyeState)=>page.evaluate(([k,x])=>localStorage.setItem(k,x),[KEY+(s.variant?'-'+s.variant:''),JSON.stringify(s)]);
