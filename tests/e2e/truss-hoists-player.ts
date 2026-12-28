import type {Page} from '@playwright/test';
import {TrussAssist} from '../../src/hoists/truss-assist';
import {TrussJob} from '../../src/hoists/truss-job';
import {HOOK,SHIFTS,WORK,beginShift,freshSave,stepsOf,type Step} from '../../src/hoists/truss-plan';
export type Beat=Step['do']|'home'|'aim'|'finale';
/** Plays the shift that is open, start to finish, the way a person does: the
 * stick for the trolley, a drag across the picture for pins, hoists, lights and
 * cable, the round buttons for hammer, clip and hold, and one finger on a hoist
 * lever at a time. It reads only what the scene publishes about itself and never
 * presses "Crew does it". */
export async function playShift(page:Page,on:(beat:Beat,n:number)=>Promise<void>=async()=>{},limit=420000){
 const job=page.locator('.truss-hoists'),read=()=>job.evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>),nums=(t:string)=>t?t.split(',').map(Number):[],clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),end=Date.now()+limit;
 let down:string|null=null,box={x:0,y:0,width:0,height:0};const lift=async()=>{if(down){down=null;await page.mouse.up();}};
 const press=async(sel:string,at:(b:typeof box)=>{x:number;y:number})=>{if(down!==sel){await lift();box=(await job.locator(sel).first().boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();down=sel;}const p=at(box);await page.mouse.move(p.x,p.y);};
 const push=async(steer:number,throttle:number)=>{const n=Math.hypot(steer,throttle);if(n<.02){await lift();return;}const m=Math.min(1,n)**(1/1.22)*.915+.085;await press('.pt-stick',b=>({x:b.x+b.width/2+steer/n*m*46,y:b.y+b.height/2-throttle/n*m*46}));};
 const lever=async(sel:string,v:number)=>{const n=Math.abs(v)**(1/1.3)*.88+.12;await press(sel,b=>({x:b.x+b.width/2,y:b.y+b.height/2-Math.sign(v)*Math.min(1.2,n)*b.height*.25}));};
 const drag=async(dx:number,dy:number)=>{await lift();const c=(await job.locator('canvas').boundingBox())!;dx=clamp(dx,-c.width*.4,c.width*.4);dy=clamp(dy,-c.height*.16,c.height*.16);const x=c.x+c.width*.5-dx/2,y=c.y+c.height*.42-dy/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:10});await page.mouse.up();};
 const seen=new Set<string>(),tell=async(b:Beat,n:number)=>{const k=b+n;if(!seen.has(k)){seen.add(k);await lift();await on(b,n);last=Date.now();}};let last=Date.now(),shadow:TrussJob|null=null,key='',brain=new TrussAssist(),still='',since=last;
 try{while(Date.now()<end){
  const s=await read(),now=Date.now(),dt=clamp((now-last)/1000,.001,.1);last=now;if(s.phase==='result'){await lift();await tell('finale',0);return;}
  const id=Number(s.shift) as 1|2|3,done=Number(s.done),step=stepsOf(SHIFTS[id-1])[done],plan=SHIFTS[id-1],mark=[s.push,s.pin,s.hand,s.hoists,s.crew,s.aim].join();if(still!==mark){still=mark;since=now;}else if(now-since>30000)throw new Error('Jammed: '+JSON.stringify(s));
  if(!step||s.do!==step.do){await page.waitForTimeout(40);continue;}const n=stepsOf(plan).slice(0,done).filter(q=>q.do===step.do).length+1,reach=Number(s.reach);
  if(step.do==='lay'){
   if(key!==id+'.'+done){key=id+'.'+done;shadow=new TrussJob({...beginShift({...freshSave(),stars:[3,3,3]},id),phase:'work',step:done});brain=new TrussAssist();}
   const [x,z,heading,speed]=nums(s.push);Object.assign(shadow!.push!.pose,{x,z,heading,speed});const crew=s.crew?s.crew.split('|').map(nums):[];shadow!.walkers.filter(w=>w.during==='lay').forEach((w,i)=>{const c=crew[i],was=w.who as unknown as {z:number};if(c){const v=clamp((c[1]-(was.z??c[1]))/dt,-1.5,1.5);(w as {who:unknown}).who={x:c[0],z:c[1],walking:!!c[2],wait:c[2]?0:1,ahead:(d:number)=>({x:c[0],z:c[1]+(c[2]?v>=0?d:-d:0)}),solid:()=>({id:'person',x:c[0],z:c[1],hx:.28,hz:.28})};}});
   if(s.setting==='true'){await lift();await page.waitForTimeout(60);continue;}if(Math.abs(speed)>.5)await tell('lay',n);const o=brain.next(dt,shadow!);await push(o.steer,o.throttle);
  }else if(step.do==='pin'){
   const [stage,px,py,,swing,blow]=s.pin.split(',').map((v,i)=>i?Number(v):v) as [string,number,number,number,number,number],back=step.corner>1?-1:1;await tell('pin',n);
   if(stage==='aim'){if(Math.hypot(px,py)>plan.pin.hole*.6){await drag(-px/reach*back,py/reach);await page.waitForTimeout(420);}}
   else if(stage==='drive'){const ahead=(swing+plan.pin.beat*.03)%1;if(blow===0&&Math.min(ahead,1-ahead)<plan.pin.sweet*.5){await job.locator('.th-hit').dispatchEvent('pointerdown',{pointerId:7,pointerType:'touch',button:0});await page.waitForTimeout(120);}}
   else if(stage==='clip'){await tell('home',n);const c=(await job.locator('.th-clip').boundingBox())!;await page.mouse.click(c.x+c.width/2,c.y+c.height/2);await page.waitForTimeout(150);}
  }else if(step.do==='hook'||step.do==='lamp'&&!s.aim){
   await tell(step.do,n);const [off]=nums(s.hand);if(Math.abs(off)>HOOK.spot*.6&&down!=='.th-hold'){await drag(-off/reach,0);await page.waitForTimeout(450);}else await press('.th-hold',b=>({x:b.x+b.width/2,y:b.y+b.height/2}));
  }else if(step.do==='lamp'){
   const [miss,grip]=nums(s.hand),[pan,tilt,wp,wt]=nums(s.aim),a=Number(s.fov)*Math.PI/180/(await job.locator('canvas').boundingBox())!.height,f=plan.focus;if(miss<f.ring)await tell('aim',n);
   if(grip===0&&miss>f.spot*.6){if(down==='.th-hold')await lift();await drag((wp-pan)/a,(wt-tilt)/a);await page.waitForTimeout(420);}
   else{await press('.th-hold',b=>({x:b.x+b.width/2,y:b.y+b.height/2}));// the light creeps as it bites: nudge it back with the keys
    const e=wp-pan,g=wt-tilt,k=Math.abs(e)>Math.abs(g)?e>0?'d':'a':g>0?'s':'w';if(Math.max(Math.abs(e),Math.abs(g))>.008){await page.keyboard.down(k);await page.waitForTimeout(40);await page.keyboard.up(k);}}
  }else if(step.do==='cable'){await tell('cable',n);await drag(260,0);}
  else{
   const h=nums(s.hoists),to=(step.do==='float'?WORK:plan.trim)+.012,mean=h.reduce((a,b)=>a+b,0)/h.length,left=to-mean;if(mean>(step.do==='float'?.7:3))await tell(step.do,n);
   if(s.under==='true'||s.coming==='true'){await lift();const c=job.locator('[data-pt=horn]');if(step.do==='fly'&&s.under!=='true'&&await c.isVisible())await c.dispatchEvent('click');await page.waitForTimeout(120);continue;}
   const near=Math.abs(left)<.16,want=h.map(v=>(near?to:mean)-v),i=want.reduce((b,v,k)=>Math.abs(v)>Math.abs(want[b])?k:b,0),own=/data-hoist="(\d)"/.exec(down??''),holding=own&&Math.abs(want[Number(own[1])])>.012?Number(own[1]):-1,pick=holding>=0?holding:Math.abs(want[i])>(near?.024:.06)?i:-1;
   if(pick>=0)await lever('.th-lever [data-hoist="'+pick+'"]',clamp(want[pick]*4,-.8,.8)||.1);else if(!near)await lever('.pt-levers .pt-lift',clamp(left*2.2,-1,1));else await lift();
  }
  await page.waitForTimeout(20);
 }}finally{await lift().catch(()=>{});}
 throw new Error('Out of time: '+JSON.stringify(await read()));
}
