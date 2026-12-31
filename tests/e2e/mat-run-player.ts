import {expect,type Page} from '@playwright/test';
import {AHEAD,CARRY,nextTask,planDrive} from '../../src/flooring/mat-assist';
import {MatJob,SAVE_KEY,readSave} from '../../src/flooring/mat-job';
import {F25,axle,forward,wrapAngle,type Pt} from '../../src/plant/forklift-motion';
import {MAT_CARGO,TRUCK,slotOf,tileSpot} from '../../src/flooring/mat-plan';
import {pedestrianClear,pedestrianOutside,pedestrianRoute} from '../../src/render/pedestrian-nav';
/** Plays Flooring Crew with the same stick, lever, keys and button as a person.
 * It looks at what the job has saved and what the screen says, decides what to
 * do next, and then its thumbs do it. It is given no short cuts. */
export type Hands='touch'|'keys';
export type Order={do:'drive';path:Pt[];reverse:boolean;speed:number;brake?:boolean}|{do:'fork';top:number}|{do:'lift';until:'forks'|'down'}|{do:'walk';/** the thing in hand is what has to get there, not the walker */of?:'load';path:Pt[];face:number;/** what the button says once it is near enough */until:string;/** the gap itself: not lined up in a few seconds, just walk at it and drop the mat, as anybody would */gap?:Pt}|{do:'press';verb:string}|{do:'join'}|{do:'wait';ms:number};
/** Thumbs and fingers for any job on the shared driving layout. */
export const install=([hands,job]:readonly [Hands,string])=>{
 const root=document.querySelector<HTMLElement>(job)!,d=root.dataset,w=window as unknown as {__mat:(o:Order,ms:number)=>Promise<string>};
 const nums=(s?:string)=>(s??'').split(',').map(Number),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),keys=new Set<string>();
 const key=(k:string,on:boolean)=>{if(keys.has(k)===on)return;if(on)keys.add(k);else keys.delete(k);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k,code:k===' '?'Space':'Key'+k.toUpperCase(),bubbles:true}));};
 const pe=(t:EventTarget,type:string,id:number,x:number,y:number)=>t.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:id===1,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));
 let thumb:{x:number;y:number}|null=null,frame=0;
 // Keys are all or nothing, so they are tapped in proportion, as fingers do.
 const stick=(x:number,y:number)=>{if(!Number.isFinite(x+y))x=y=0;frame=(frame+1)%6;if(hands==='keys'){const on=(v:number)=>Math.abs(v)>.06&&frame<Math.abs(v)*6.5;key('w',y>0&&on(y));key('s',y<0&&on(y));key('d',x>0&&on(x));key('a',x<0&&on(x));return;}
  if(Math.hypot(x,y)<.03){if(thumb){pe(window,'pointerup',1,thumb.x,thumb.y);thumb=null;}return;}const pad=root.querySelector<HTMLElement>('.pt-stick')!;if(!thumb){const r=pad.getBoundingClientRect();thumb={x:r.left+r.width/2,y:r.top+r.height/2};pe(pad,'pointerdown',1,thumb.x,thumb.y);}pe(window,'pointermove',1,thumb.x+x*46,thumb.y-y*46);};
 let lifting=false;const lever=(v:number)=>{if(hands==='keys'){frame=(frame+1)%4;const on=Math.abs(v)>.04&&frame<Math.abs(v)*4.4;key('r',v>0&&on);key('f',v<0&&on);return;}const el=root.querySelector<HTMLElement>('.pt-lift')!,r=el.getBoundingClientRect(),x=r.left+r.width/2,y=(n:number)=>r.top+r.height/2-n*r.height*.25;if(Math.abs(v)<.04){if(lifting){lifting=false;pe(window,'pointerup',5,x,y(0));}return;}if(!lifting){lifting=true;pe(el.children[v>0?0:1],'pointerdown',5,x,y(v));}pe(window,'pointermove',5,x,y(Math.sign(v)*(.12+.88*Math.min(1,Math.abs(v)))));};
 let held=false;const button=(on:boolean)=>{if(on===held)return;held=on;if(hands==='keys'){key(' ',on);return;}const b=root.querySelector<HTMLElement>('.co-act')!,r=b.getBoundingClientRect();pe(b,on?'pointerdown':'pointerup',2,r.left+r.width/2,r.top+r.height/2);};
 w.__mat=(o,ms)=>new Promise(done=>{
  const t0=performance.now();let i=0,since=0,still=0,hold=-9e9,gave=t0,moved=t0;const knocks=d.bumps;const seen:number[][]=[];const end=(s:string)=>{stick(0,0);lever(0);button(false);done(s);};
  const loop=(now:number)=>{try{turn(now);}catch(e){end('error '+(e as Error).message);}},turn=(now:number)=>{
   if(!root.isConnected||d.phase!=='work')return end('over');if(now-t0>ms)return end('late');const [x,z,h,fork,v]=nums(d.fork),verb=root.querySelector<HTMLElement>('.co-act')!.hidden?'':root.querySelector('.co-act b')!.textContent!;
   if(o.do==='wait'){if(now-t0>o.ms)return end('ok');}
   else if(o.do==='drive'){
    // Look a little way down the line and steer for it, forwards or back.
    const p=o.path,a={x:x+Math.sin(h)*.78,z:z+Math.cos(h)*.78},off=(k:number)=>Math.hypot(p[k].x-a.x,p[k].z-a.z);while(i<p.length-1&&off(i+1)<=off(i))i++;let left=off(i);for(let k=i;k<p.length-1;k++)left+=Math.hypot(p[k+1].x-p[k].x,p[k+1].z-p[k].z);
    const e=p[p.length-1],b=p[p.length-2]??a,l=Math.hypot(e.x-b.x,e.z-b.z)||1,past=((a.x-e.x)*(e.x-b.x)+(a.z-e.z)*(e.z-b.z))/l;if(i>=p.length-2&&past>-.04){stick(0,0);if(Math.abs(v)<.05)return end('ok');requestAnimationFrame(loop);return;}
    // Somebody crossing the way they are going: stop, and let them by.
    if(d.machines&&now-gave<9000){const s=Math.sin(h),c=Math.cos(h),dir=o.reverse?-1:1,near=d.machines.split(' ').some((t,k)=>{const [mx,mz,mh]=nums(t.split('@')[1]),was=seen[k],fast=was?Math.hypot(mx-was[0],mz-was[1])/Math.max(.001,(now-was[2])/1000):0;seen[k]=[mx,mz,now];if(fast<.25)return false;const go=Math.sign((mx-(was?.[0]??mx))*Math.sin(mh)+(mz-(was?.[1]??mz))*Math.cos(mh))||1;return [0,.7,1.4].some(t=>{const px=mx+Math.sin(mh)*go*fast*t-a.x,pz=mz+Math.cos(mh)*go*fast*t-a.z,on=(px*s+pz*c)*dir,off=Math.abs(px*c-pz*s);return on>0&&on<4.6&&off<2.3;});});if(near){hold=now;}
     if(now-hold<450){stick(0,0);since=0;moved=now;requestAnimationFrame(loop);return;}gave=now;}else if(d.machines&&now-gave>12000)gave=now;
    const want=1.1;let g=p[p.length-1],run=off(i);for(let k=i;k<p.length;k++){if(k>i)run+=Math.hypot(p[k].x-p[k-1].x,p[k].z-p[k-1].z);if(run>=want){g=p[k];break;}}if(off(p.length-1)<want){const more=want-off(p.length-1);g={x:e.x+(e.x-b.x)/l*more,z:e.z+(e.z-b.z)/l*more};}
    const s=Math.sin(h),c=Math.cos(h),dx=g.x-a.x,dz=g.z-a.z,side=dx*c-dz*s,dist=dx*dx+dz*dz,steer=clamp(-Math.atan(2*side/Math.max(.2,dist)*1.56)/.62,-1,1),top=o.reverse?1.5:o.speed,go=clamp(Math.min(top,.35+left*.9)-Math.abs(v),-1,1),throttle=clamp(.35+go,0,1);
    stick(steer*(Number(d.sense)||1),(o.reverse?-1:1)*(left<.03?0:Math.max(.12,throttle)));
    if(d.machines&&d.bumps!==knocks)return end('touched');if(Math.abs(v)<.02){since+=1;if(since>25&&now-moved>7000)return end('stuck');}else{since=0;moved=now;}
   }else if(o.do==='fork'){const e=o.top-fork;if(Math.abs(e)<.015){lever(0);return end('ok');}lever(clamp(e*6,-1,1)||0);}
   else if(o.do==='lift'){const on=d.loads!.includes('forks:');if(on===(o.until==='forks'))return end('ok');lever(o.until==='forks'?.6:-.8);}
   else if(o.do==='walk'){if((verb+' '+(root.querySelector('.co-act small')?.textContent??'')).includes(o.until)&&!o.of)return end('ok');const [mx,mz,mh]=nums(o.of?d.load:d.me),y=Number(d.yaw),bold=o.gap&&now-t0>5000&&i===o.path.length-1;if(bold&&verb==='DROP IT')return end('ok');const p=bold?[...o.path.slice(0,-1),o.gap!]:o.path;while(i<p.length-1&&Math.hypot(p[i].x-mx,p[i].z-mz)<.14)i++;let dx=p[i].x-mx,dz=p[i].z-mz,n=Math.hypot(dx,dz),k=clamp(n*1.8+.12,0,1);const last=i===p.length-1;if(last&&n<.09){const t=wrap(o.face-mh);if(o.of||Math.abs(t)<.1){stick(0,0);if(++still>4)return end('ok');requestAnimationFrame(loop);return;}dx=Math.sin(o.face);dz=Math.cos(o.face);n=1;k=.36;}
    if(o.face!==99&&i===p.length-1&&n<.3&&k>.3)k=.3;const f=(dx*Math.sin(y)+dz*Math.cos(y))/n,r=(-dx*Math.cos(y)+dz*Math.sin(y))/n;stick(r*k,f*k);}
   else if(o.do==='press'){if(verb===o.verb&&!since){button(true);since=now;}else if(since&&now-since>90)return end('ok');}
   else if(o.do==='join'){if(d.mode==='kick'){if(verb==='KICK'&&now-since>420){button(!held);since=held?now-340:now;}}else if(d.mode==='join'){if(verb==='HOLD'){if(!held&&now-since>260){button(true);since=now;}else if(held&&Number(d.turn)>.88){button(false);since=now;}}}else return end('ok');}
   requestAnimationFrame(loop);};
  requestAnimationFrame(loop);});
};
/** Where a route on foot sets out from. The screen gives places to the millimetre, so somebody stood hard up against a pallet
 * can read as a hair inside it, and from in there no way is ever found: they stood there until the time ran out. */
export const setOut=(j:MatJob):Pt=>{const solids=j.around('me');return pedestrianClear(j.me,solids)?j.me:pedestrianOutside(j.me,solids)??j.me;};
/** Tries at one step, and time on it, before the player says it is lost. A whole job is six or seven minutes. */
export const TRIES=6,PATIENCE=300000;
export async function playMats(page:Page,o:{hands:Hands;most:number;shot?:(name:string)=>Promise<void>}){
 const s=page.locator('.mat-run'),begin=Date.now(),said=new Set<string>(),shot=async(n:string)=>{if(!said.has(n)){said.add(n);await o.shot?.(n);}};await page.evaluate(install,[o.hands,'.mat-run'] as const);
 const tell=!!process.env.MATS_LOG;
 const run=async(order:Order,ms=120000)=>{const t=Date.now(),r=await page.evaluate(([a,b])=>(window as unknown as {__mat:(o:Order,ms:number)=>Promise<string>}).__mat(a,b),[order,ms] as const);if(tell){const d=await s.evaluate(e=>({...(e as HTMLElement).dataset}));console.log(d.time,order.do+('verb' in order?' '+order.verb:'top' in order?' '+order.top.toFixed(2):'path' in order?' '+order.path.length+('reverse' in order&&order.reverse?' back':'')+' to '+order.path[order.path.length-1].x.toFixed(2)+','+order.path[order.path.length-1].z.toFixed(2):''),r,((Date.now()-t)/1000).toFixed(1)+'s','fork '+d.fork,'me '+d.me,'laid '+d.laid,'bumps '+d.bumps,d.task,d.ready);}return r;};
 /** The job as it stands, from its own save and what it says on screen. */
 const look=async()=>{const [text,d]=await s.evaluate((e,k)=>[localStorage.getItem(k)!,{...(e as HTMLElement).dataset}] as const,SAVE_KEY),j=new MatJob(readSave(text)),n=(t?:string)=>(t??'').split(',').map(Number);const [x,z,h,f]=n(d.fork);Object.assign(j.motion.pose,{x,z,heading:h,fork:f});const [mx,mz,mh]=n(d.me);j.me.x=mx;j.me.z=mz;j.me.heading=mh;d.crew!.split(' ').forEach((t,i)=>{const [cx,cz]=n(t.split('@')[1]);Object.assign(j.crew[i].walk,{x:cx,z:cz});});d.loads!.split(' ').forEach((t,i)=>{const [a,b]=t.split('@'),[lx,ly,lz,yaw]=n(b),[at,left]=a.split(':');Object.assign(j.s.loads[i],{at,left:Number(left),x:lx,y:ly,z:lz,yaw});});return {j,d};};
 const straight=async(by:number)=>{const {j}=await look(),a=axle(j.motion.pose),f=forward(j.motion.pose.heading);await run({do:'drive',path:Array.from({length:9},(_,i)=>({x:a.x+f.x*by*i/8,z:a.z+f.z*by*i/8})),reverse:by<0,speed:1},20000);};
 /** Somewhere to line up. Refused on the way it rocks the other way and looks again; false when it never got there. */
 const go=async(to:{x:number;z:number;h:number}):Promise<boolean>=>{for(let t=0;t<6;t++){const {j}=await look(),p=j.motion.pose,a=axle(p);if(Math.hypot(a.x-to.x,a.z-to.z)<.3&&Math.abs(wrapAngle(p.heading-to.h))<.07)return true;if(t>2&&Math.hypot(a.x-to.x,a.z-to.z)<.6&&Math.abs(wrapAngle(p.heading-to.h))<.2)return true;/* near enough: the last straight takes the rest out */if(t===5)break;const way=planDrive(j,{x:a.x,z:a.z,h:p.heading},to,j.motion.carrying||!!j.held);if(!way){/* no way from right here: rock it, a touch forward and then back, as anybody would */await run({do:'wait',ms:300});if(t)await straight(t%2?.45:-1.4);continue;}for(const w of way)if(w.kind==='drive'&&(await run({do:'drive',path:[...w.path],reverse:!!w.reverse,speed:2.2}))!=='ok'){await straight(w.reverse?.9:-.9);break;}}return false;};
 const into=async(mark:Pt,h:number,speed=.8):Promise<boolean>=>{const {j}=await look(),a=axle(j.motion.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z;return await run({do:'drive',path:Array.from({length:13},(_,i)=>({x:mark.x-f.x*d*(1-i/12),z:mark.z-f.z*d*(1-i/12)})),reverse:false,speed})==='ok';};
 const walk=async(until:string,find:(j:MatJob)=>{p:Pt;face:Pt}|null,gap?:Pt)=>{for(let t=0;t<6;t++){const {j}=await look(),q=find(j);if(!q)return false;const way=pedestrianRoute(setOut(j),q.p,j.around('me'));if(!way){await run({do:'wait',ms:400});continue;}if(await run({do:'walk',path:way.slice(1),face:Math.atan2(q.face.x-q.p.x,q.face.z-q.p.z),until,gap},16000)==='ok')return true;}return false;};
 // Nothing on the job has changed for this long: say where it stands and what the screen asks for, and stop there.
 let step='',from=begin,misses=0;const lost=async(why:string)=>{const {d}=await look(),[x,z,h,f]=d.fork!.split(',').map(Number),hint=await s.evaluate(e=>e.querySelector('.pt-step')?.textContent??'');throw new Error('Flooring player gave up: '+why+'. Step '+d.task+', machine at '+x.toFixed(2)+', '+z.toFixed(2)+', angle '+(h*57.2958).toFixed(1)+' degrees, forks '+f.toFixed(2)+', loads '+d.loads+', hint "'+hint+'"');};
 while(Date.now()-begin<o.most){
  const {j,d}=await look();if(d.phase!=='work')break;const now=[d.task!.split('@')[0],d.laid,d.mode,d.aboard,d.loads!.replace(/@\S+/g,'')].join(' ');if(now!==step){step=now;from=Date.now();misses=0;}else if(misses>=TRIES)await lost(misses+' tries at the same step');else if(Date.now()-from>PATIENCE)await lost(PATIENCE/60000+' minutes on the same step');const p=j.motion.pose,t=nextTask(j),l=j.s.loads[t.k],cab=d.aboard==='true';
  if(!cab&&d.mode!=='walk'){if(d.mode==='carry'){const [x,z]=(d.slot||'').split(',').map(Number);if(!d.slot){await run({do:'wait',ms:300});continue;}await shot('carry');const slot={x,z};if(await walk('bang on',k=>{const i=k.s.tiles.findIndex((_,n)=>Math.hypot(tileSpot(n).x-x,tileSpot(n).z-z)<.05),b=k.before(i,k.me,k.around('me'));return b?{p:b,face:slot}:null;},slot))await run({do:'press',verb:'DROP IT'},2500);continue;}await run({do:'join'},20000);await shot('joined');continue;}
  if(t.do==='hand'||t.do==='none'){
   if(cab){if(d.ready==='down'){await run({do:'press',verb:'GET DOWN'},3000);await shot('down');continue;}if(p.fork>.45)await run({do:'fork',top:.2});else if(t.do==='hand'&&j.motion.entry(l??j.s.loads[0]).inserted>-.2)await straight(-1.2);else await run({do:'wait',ms:500});continue;}
   if(!j.openTiles().length){await run({do:'wait',ms:300});continue;}if(await walk('TAKE ONE',k=>{const at=tileSpot(k.openTiles()[0]??0),o=k.s.loads.filter(q=>k.usable(q)).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0],b=o&&k.beside(o,k.me,at,k.around('me'));return b?{p:b,face:o}:null;}))await run({do:'press',verb:'TAKE ONE'},2000);else await run({do:'wait',ms:300});continue;}
  if(!cab){if(await walk('GET IN',k=>{const q=k.steps().filter(c=>pedestrianClear(c,k.around('me'))).sort((a,b)=>Math.hypot(a.x-k.me.x,a.z-k.me.z)-Math.hypot(b.x-k.me.x,b.z-k.me.z))[0];return q?{p:q,face:k.motion.pose}:null;}))await run({do:'press',verb:'GET IN'},2500);continue;}
  // At the wheel. Out of whatever the forks are in first, and down to travelling height.
  if(t.do==='bring'||t.do==='home'){
   if(l.y>.6&&l.x>TRUCK.x-TRUCK.hx-.9&&t.do==='bring'){await run({do:'fork',top:TRUCK.y+.24});await straight(-1.6);await run({do:'fork',top:CARRY});await shot('loaded');continue;}
   if(t.do==='bring'){const x=-1.118*(j.s.loads.filter(q=>q.at!=='truck'||q.left<22).length%2?1:-1);if(t.spot){await shot('patch');if(p.fork>.42)await run({do:'fork',top:CARRY});if(Math.abs(p.x-t.spot.x)>.15||Math.abs(p.heading)>.07)await go({x:t.spot.x,z:-2.6,h:0});await into({x:t.spot.x,z:t.spot.z-AHEAD},0,1.6);await run({do:'lift',until:'down'},9000);await shot('set');await straight(-1.4);continue;}
    if(p.z<-5.6||Math.abs(p.x-x)>.4){await go({x,z:-3.6,h:0});continue;}if(p.fork<.7)await run({do:'fork',top:.9});await shot('hold');await run({do:'wait',ms:400});continue;}
   const k=[1,0].find(n=>!j.s.loads.some(q=>q.at==='truck'&&Math.abs(q.z-slotOf(n).z)<1.24))??0;if(p.fork>.42&&l.y<.6)await run({do:'fork',top:CARRY});
   // Not lined up is not worth driving in from: back out, look again, and count it.
   if(!await go({x:TRUCK.x-TRUCK.hx-3.9,z:slotOf(k).z,h:Math.PI/2})){misses++;continue;}
   await run({do:'fork',top:TRUCK.y+MAT_CARGO.slab+.1});const home=await into({x:slotOf(k).x-AHEAD,z:slotOf(k).z},Math.PI/2);await shot('home');if(!home||await run({do:'lift',until:'down'},9000)==='late')misses++;await straight(-1.6);await run({do:'fork',top:.16});continue;}
  const h=t.do==='fetch'?Math.PI/2:wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI),f=forward(h);if(j.motion.entry(j.target()??l).inserted>-.1&&j.target()!==l)await straight(-1.4);if(p.fork>.35)await run({do:'fork',top:.16});await go({x:l.x-f.x*(AHEAD+3.1),z:l.z-f.z*(AHEAD+3.1),h});await run({do:'fork',top:Math.max(F25.minTop,l.y+MAT_CARGO.slab-.012)});await into({x:l.x-f.x*AHEAD,z:l.z-f.z*AHEAD},h);await shot(t.do);await run({do:'lift',until:'forks'},5000);
  const after=await look();if(!after.j.held){misses++;await straight(-1.6);}
 }
 expect(await s.getAttribute('data-phase'),'the job was not finished in time: '+await s.evaluate(e=>JSON.stringify((e as HTMLElement).dataset))).toBe('result');
}
