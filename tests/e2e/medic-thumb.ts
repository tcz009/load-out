import {expect,type Page} from '@playwright/test';
/** Plays Nia's piece with the same stick and button a player has: pushed towards where she is wanted, and held when it says hold. */
export async function playMedic(page:Page,o:{crew?:boolean;each?:(phase:string)=>Promise<void>}={}){
 const job=page.getByTestId('medic-job'),read=()=>job.evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>),faults=new Set<string>(),seen:string[]=[];
 await expect(job).toHaveAttribute('data-rendered','true',{timeout:90000});if(o.crew)await job.locator('[data-pt=crew-whole]').click();
 let down:''|'stick'|'act'='',stuck=0,last=[0,0],home=[0,0];const up=async()=>{if(down)await page.mouse.up();down='';},end=Date.now()+240000;
 for(;;){
  const d=await read(),phase=d.phase;if(d.faults)faults.add(phase+': '+d.faults);if(seen.at(-1)!==phase){seen.push(phase);if(o.each)await o.each(phase);}
  if(phase==='done')break;expect(Date.now(),'still at '+phase+' '+JSON.stringify(d)).toBeLessThan(end);if(o.crew){await page.waitForTimeout(60);continue;}
  const b=await job.locator('.md-act').boundingBox({timeout:5000}).catch(()=>null);
  if(b){if(down!=='act'){await up();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();down='act';}await page.waitForTimeout(50);continue;}
  if(down==='act'||!d.goal){await up();if(!d.goal){await page.waitForTimeout(50);continue;}}
  const [x,z]=d.me.split(',').map(Number),[gx,gz]=d.goal.split(',').map(Number),yaw=Number(d.yaw),l=Math.hypot(gx-x,gz-z)||1;stuck=Math.hypot(x-last[0],z-last[1])<.005?stuck+1:0;last=[x,z];const side=stuck>12?1:0,wx=(gx-x)/l+side*(gz-z)/l,wz=(gz-z)/l-side*(gx-x)/l,n=Math.sin(yaw),c=Math.cos(yaw);
  if(down!=='stick'){const s=await job.locator('.pt-stick').boundingBox();if(!s)continue;home=[s.x+s.width/2,s.y+s.height/2];await page.mouse.move(home[0],home[1]);await page.mouse.down();down='stick';}
  await page.mouse.move(home[0]+(-wx*c+wz*n)*44,home[1]-(wx*n+wz*c)*44);await page.waitForTimeout(40);
 }
 await up();expect([...faults]).toEqual([]);return seen;
}
