import {expect,type Page} from '@playwright/test';
import {install,type Hands,type Order} from './mat-run-player';
import {nextTask,planDrive,roll} from '../../src/stadium/end-assist';
import {EndJob,SAVE_KEY,readSave} from '../../src/stadium/end-job';
import {AHEAD,CARGO,LANE_A,LORRY,LOW,PARK,ROW_Z,SPOT_Z,TRAVEL,bedSlot,slotX,spotX,stackSpot} from '../../src/stadium/end-plan';
import {LORRY_FRONT} from '../../src/stadium/end-routes';
import {axle,forward,wrapAngle,type Pt} from '../../src/plant/forklift-motion';
import {pedestrianClear,pedestrianRoute} from '../../src/render/pedestrian-nav';
/** Plays the end with no crane with the same stick, lever, keys and button as a
 * person: looks at what the screen says, decides, and its thumbs do it. */
export async function playEnd(page:Page,o:{hands:Hands;most:number;shot?:(name:string)=>Promise<void>}){
 const s=page.locator('.end-run'),begin=Date.now(),said=new Set<string>(),tell=!!process.env.END_LOG,shot=async(n:string)=>{if(!said.has(n)){said.add(n);await o.shot?.(n);}};await page.evaluate(install,[o.hands,'.end-run'] as const);
 const run=async(order:Order,ms=60000)=>{const t=Date.now(),r=await page.evaluate(([a,b])=>(window as unknown as {__mat:(o:Order,ms:number)=>Promise<string>}).__mat(a,b),[order,ms] as const);if(tell){const d=await s.evaluate(e=>({...(e as HTMLElement).dataset}));console.log(d.time,order.do+('verb' in order?' '+order.verb:'top' in order?' '+order.top.toFixed(2):'path' in order?' to '+order.path[order.path.length-1].x.toFixed(2)+','+order.path[order.path.length-1].z.toFixed(2)+('reverse' in order&&order.reverse?' back':''):''),r,((Date.now()-t)/1000).toFixed(1)+'s','fork '+d.fork,'me '+d.me,'load '+d.load,d.task,d.mode,d.ready,'left '+d.left,'out '+d.out,'bumps '+d.bumps,await s.locator('.pt-step').textContent());}return r;};
 /** The job as it stands, from its own save and what it says on screen. */
 const look=async()=>{const [text,d]=await s.evaluate((e,k)=>[localStorage.getItem(k)!,{...(e as HTMLElement).dataset}] as const,SAVE_KEY),kept=readSave(text),j=new EndJob(kept),n=(t?:string)=>(t??'').split(',').map(Number),[x,z,heading,fork]=n(d.fork);if(d.phase==='work'&&JSON.parse(text).phase==='work')expect(kept.phase,'a save that will not read back: '+text).toBe('work');
  d.loads!.split(' ').forEach((t,i)=>{const [a,b]=t.split('@'),[lx,ly,lz,yaw]=n(b),[at,,flags]=a.split(':');Object.assign(j.s.stillages[i],{at,x:lx,y:ly,z:lz,yaw,strapped:flags[0]==='1',sorted:flags[1]==='1'});});
  const mine=d.loads!.includes('forks:'),held=j.motion.carrying;if(!mine&&held||mine&&!held){const k=j.motion.save();j.motion.restore({...k,carrying:mine});}Object.assign(j.motion.pose,{x,z,heading,fork});j.s.aboard=d.aboard==='true';j.fancy=Number(/^(?:fetch|out)(\d+)$/.exec(d.task!)?.[1]??-1);const [mx,mz,mh]=n(d.me);Object.assign(j.me,{x:mx,z:mz,heading:mh});
  d.pairs!.split(' ').forEach((t,i)=>t.split('@')[2].split('/').forEach((w,k)=>{const [px,pz]=n(w);if(i||k)Object.assign(j.pairs[i].who[k],{x:px,z:pz});}));d.machines!.split(' ').forEach((t,i)=>{const [a,b]=t.split('@'),[px,pz,ph,pf]=n(b);j.machines[i].job=a.split(':')[0] as 'idle';Object.assign(j.machines[i].motion.pose,{x:px,z:pz,heading:ph,fork:pf});});return {j,d};};
 const straight=async(by:number,speed=1)=>{const {j}=await look(),a=axle(j.motion.pose),f=forward(j.motion.pose.heading);return run({do:'drive',path:Array.from({length:9},(_,i)=>({x:a.x+f.x*by*i/8,z:a.z+f.z*by*i/8})),reverse:by<0,speed},12000);};
 const go=async(to:{x:number;z:number;h:number})=>{for(let t=0;t<9;t++){const {j}=await look(),p=j.motion.pose,a=axle(p);if(Math.hypot(a.x-to.x,a.z-to.z)<.42&&Math.abs(wrapAngle(p.heading-to.h))<.17)return true;const way=planDrive(j,to,false,t%2===1);if(!way){await run({do:'wait',ms:900});continue;}for(const w of way)if(w.kind==='drive'&&(await run({do:'drive',path:[...w.path],reverse:!!w.reverse,speed:2.2},40000))!=='ok'){const out=roll((await look()).j);if(out?.kind==='drive')await run({do:'drive',path:[...out.path],reverse:!!out.reverse,speed:.8},9000);await run({do:'wait',ms:1500});break;}}return false;};
 const into=async(mark:Pt,h:number,speed=.8)=>{const {j}=await look(),a=axle(j.motion.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z;return run({do:'drive',path:Array.from({length:13},(_,i)=>({x:mark.x-f.x*d*(1-i/12),z:mark.z-f.z*d*(1-i/12)})),reverse:d<0,speed},20000);};
 const walk=async(until:string,find:(j:EndJob)=>{p:Pt;face:number}|null)=>{for(let t=0;t<5;t++){const {j}=await look(),q=find(j);if(!q)return false;const way=pedestrianRoute(j.me,q.p,j.around(j.me));if(!way){await run({do:'wait',ms:500});continue;}if(await run({do:'walk',path:way.slice(1),face:q.face,until},6000)==='ok'&&(await s.locator('.co-act b').textContent())===until)return true;}return false;};
 while(Date.now()-begin<o.most){
  const {j,d}=await look();if(d.phase!=='work')break;const cab=d.aboard==='true',t=nextTask(j),l=j.s.stillages[t.k],p=j.motion.pose;
  if(!cab){
   if(d.mode==='carry'){await shot('carry');const [,,rest]=d.pairs!.split(' ')[0].split('@')[0].split(':'),q=j.s.stillages[Number(rest)],index=Number(d.pairs!.split(' ')[0].split('@')[0].split(':')[3]),goal={x:q.x,z:q.z+stackSpot(q.kind,index).z},path=(d.path?d.path.split(' ').map(v=>{const [x,z]=v.split(',').map(Number);return {x,z};}):[]).slice(0,-1);
    await run({do:'walk',of:'load',path:[...path,goal],face:99,until:''},12000);if((await s.getAttribute('data-ready'))==='set')await run({do:'press',verb:'SET IT DOWN'},2500);else await run({do:'wait',ms:500});continue;}
   if(d.mode!=='walk'){await run({do:'wait',ms:250});if(d.mode==='lift')await shot('lift');if(d.mode==='set')await shot('set');if(d.mode==='strap')await shot('strap');continue;}
   if(t.do==='hand'||t.do==='wait'&&Number(d.left)>0){const i=Number(d.next);if(i>=0&&await walk('LIFT',k=>{const c=[...k.hold2(i)].filter(q=>pedestrianClear(q,k.around(k.me))).sort((a,b)=>Math.hypot(a.x-k.me.x,a.z-k.me.z)-Math.hypot(b.x-k.me.x,b.z-k.me.z))[0];return c?{p:c,face:0}:null;}))await run({do:'press',verb:'LIFT'},2000);else await run({do:'wait',ms:400});continue;}
   if(t.do==='wait'){await run({do:'wait',ms:500});continue;}
   if(await walk('GET IN',k=>{const q=k.steps().filter(c=>pedestrianClear(c,k.around(k.me,undefined,0))).sort((a,b)=>Math.hypot(a.x-k.me.x,a.z-k.me.z)-Math.hypot(b.x-k.me.x,b.z-k.me.z))[0];return q?{p:q,face:Math.atan2(p.x-q.x,p.z-q.z)}:null;})){await run({do:'press',verb:'GET IN'},2500);await shot('cab');}continue;}
  if(t.do==='hand'||t.do==='wait'){if(d.ready==='down'){await run({do:'press',verb:'GET DOWN'},2500);continue;}if(p.fork>.4)await run({do:'fork',top:.2},9000);if(j.target()&&j.motion.entry(j.target()!).inserted>-.2)await straight(-2.2);await go({x:PARK.x,z:PARK.z,h:0});await run({do:'wait',ms:500});continue;}
  if(t.do==='fetch'||t.do==='out'){
   const h=t.do==='fetch'?wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI):wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI+Math.PI),f=forward(h);if(j.target()&&j.target()!==l&&j.motion.entry(j.target()!).inserted>-.1)await straight(-1.8);if(p.fork>.35)await run({do:'fork',top:LOW},9000);
   if(!await go({x:l.x-f.x*(AHEAD+3.5),z:l.z-f.z*(AHEAD+3.5),h}))continue;await run({do:'fork',top:LOW},6000);await into({x:l.x-f.x*AHEAD,z:l.z-f.z*AHEAD},h);await shot(t.do);await run({do:'lift',until:'forks'},5000);if((await s.getAttribute('data-loads'))!.includes('forks:')){await run({do:'fork',top:TRAVEL},5000);await straight(-1.9);}else await straight(-1.6);continue;}
  if(t.do==='row'||t.do==='spot'){
   const n=Number(d.dock!.split(',')[0]),free=j.freeSpot(),row=t.do==='row',x=row?slotX(n):spotX(free),h=row?Math.PI:0,z=row?ROW_Z:SPOT_Z;if((row?n:free)<0){await run({do:'wait',ms:400});continue;}
   if(d.back==='true')await shot('reverse');if(!await go({x,z:row?LANE_A+.2:LANE_A,h}))continue;await shot('nose-in');await into({x,z:z+(row?AHEAD:-AHEAD)},h);await shot('sign');await run({do:'lift',until:'down'},9000);await shot(t.do);await straight(-2);continue;}
  // On to the lorry: square up, forks up, over the bed and down.
  if(d.lorry!=='here0.00'){await run({do:'wait',ms:600});continue;}const bed=Number(d.dock!.split(',')[1]);if(bed<0){await run({do:'wait',ms:400});continue;}
  const b=bedSlot(bed),hold=Math.max(0,j.motion.save().hold.z-AHEAD-.78),front=LORRY_FRONT+hold+.25;if(!await go({x:b.x,z:front,h:Math.PI}))continue;await run({do:'fork',top:LORRY.y+CARGO.slab+.1},12000);await shot('lorry-up');await into({x:b.x,z:b.z+AHEAD+hold},Math.PI);await shot('lorry');await run({do:'lift',until:'down'},9000);await into({x:b.x,z:front},Math.PI);await run({do:'fork',top:LOW},12000);
 }
 expect(await s.getAttribute('data-phase'),'the job was not finished in time: '+await s.evaluate(e=>JSON.stringify((e as HTMLElement).dataset))).toBe('result');
}
