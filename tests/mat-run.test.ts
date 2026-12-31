import {describe,expect,it} from 'vitest';
import {MatAssist,moveOf} from '../src/flooring/mat-assist';
import {MatJob,freshSave,readSave,score} from '../src/flooring/mat-job';
import {TILES,LOADS,REACH,needs,GUESS} from '../src/flooring/mat-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {WALK} from '../src/changeover/stage-walk';
const DT=1/40;
const start=()=>new MatJob({...freshSave(),phase:'work'});
type Seen={idle:number;near:number;turn:number;log:string[]};
/** Every step of the job, looked at: nobody inside anything, nobody spinning, no wheel on the grass. */
function proper(j:MatJob,seen:Seen){
 const all=[...j.crew.map(h=>h.walk),...j.s.aboard?[]:[j.me]];
 for(const [i,w] of all.entries()){expect(pedestrianClear(w,j.around(i<j.crew.length?j.crew[i]:'me',false),.17),`${i} in something at ${w.x.toFixed(2)},${w.z.toFixed(2)} t=${j.s.time.toFixed(1)}`).toBe(true);for(const v of all.slice(i+1))seen.near=Math.min(seen.near,Math.hypot(w.x-v.x,w.z-v.z));}
 for(const l of j.s.loads)if(l.at==='down')expect(j.stands(l),'a pallet on the grass').toBe(true);
 expect(j.soft(j.motion.pose)).toBeLessThan((j as unknown as {easing:boolean}).easing?.61/* stuck with a wheel on the edge: it may ease over the corner, see CORNER */:.02);
 j.s.tiles.forEach((t,i)=>{if(t)expect(needs(i).every(n=>j.s.tiles[n]>0),'mat '+i+' laid out of order').toBe(true);});
 const held=j.crew.filter(h=>h.job==='carry'||h.job==='lay'||h.job==='clear'&&h.then==='carry').length+(j.hands>=0||j.put&&!j.s.tiles[j.put.tile]?1:0);
 expect(j.s.tiles.filter(Boolean).length+held+j.s.loads.reduce((n,l)=>n+l.left,0),'mats all counted').toBe(TILES);
}
function whole(j:MatJob,limit=500,check=true){
 const a=new MatAssist(),seen:Seen={idle:0,near:9,turn:0,log:[]};let move='';const was=j.crew.map(h=>h.walk.heading);
 while(j.s.phase==='work'&&j.s.time<limit){const o=a.next(DT,j);if(o.lost)throw Error('lost at '+j.s.time.toFixed(1)+' '+moveOf(j)+' '+JSON.stringify(j.motion.pose)+JSON.stringify(j.s.loads));if(o.press)j.press();j.step(DT,o.input);if(process.env.SHOW==='2'&&Math.floor(j.s.time/3)!==Math.floor((j.s.time-DT)/3))seen.log.push('   '+j.s.time.toFixed(0)+' m '+[j.motion.pose.x,j.motion.pose.z,j.motion.pose.heading,j.motion.pose.fork].map(v=>v.toFixed(2))+' '+j.crew.map(h=>h.job+h.tile+'@'+h.walk.x.toFixed(1)+','+h.walk.z.toFixed(1)).join(' ')+' me '+(j.s.aboard?'cab':j.mode+j.me.x.toFixed(1)+','+j.me.z.toFixed(1)));const m=moveOf(j);if(m!==move){move=m;seen.log.push(j.s.time.toFixed(0)+' '+m+' laid '+j.laid);}if(check)proper(j,seen);j.crew.forEach((h,i)=>{seen.turn=Math.max(seen.turn,Math.abs(Math.atan2(Math.sin(h.walk.heading-was[i]),Math.cos(h.walk.heading-was[i])))/DT);was[i]=h.walk.heading;});for(const e of j.events)if(['bump','soft','no','short'].includes(e.cue))seen.log.push('  '+j.s.time.toFixed(0)+' '+e.cue+' '+e.say+(e.cue==='bump'?JSON.stringify([j.motion.pose,j.s.loads,j.motion.cargo.loaded]):''));j.events=[];}
 return seen;
}
describe('Flooring Crew, by hand',()=>{
 it('is played right through with the same controls, in the real order',()=>{
  const j=start(),seen=whole(j);if(process.env.SHOW)console.log(seen.log.join('\n'),j.s.time,seen.near,seen.turn,score(j.s),j.s.mine,j.s.clean);
  expect(j.s.phase).toBe('result');expect(j.laid).toBe(TILES);expect(j.s.loads.every(l=>l.at==='truck'&&l.left===0)).toBe(true);expect(j.s.loads).toHaveLength(LOADS);
  expect(j.s.bumps).toBe(0);expect(seen.near).toBeGreaterThan(.42);expect(seen.turn).toBeLessThan(WALK.turn+.1);expect(j.s.time).toBeLessThan(GUESS.due);expect(seen.log.filter(l=>l.includes('short')).length).toBeLessThan(2);expect(j.s.mine).toBeGreaterThan(2);
  // Everybody off the road before anything drives up it, without walking through one another.
  let t=0;for(;!j.roadClear&&t<7;t+=DT){j.step(DT);proper(j,seen);}expect(j.roadClear,'still on the road').toBe(true);expect(seen.near).toBeGreaterThan(.42);
 });
 it('is saved at any moment and finished from there, by whoever picks it up',()=>{
  const every=process.env.WIDE?11:45,texts:string[]=[],j=start(),a=new MatAssist();while(j.s.phase==='work'&&j.s.time<500){const o=a.next(DT,j);if(o.press)j.press();const was=Math.floor(j.s.time/every);j.step(DT,o.input);j.events=[];if(Math.floor(j.s.time/every)!==was)texts.push(JSON.stringify(j.save()));}
  expect(texts.length).toBeGreaterThan(process.env.WIDE?14:3);
  for(const t of texts){const s=readSave(t);expect(s.phase).toBe('work');const k=new MatJob(s),at=s.time,seen=whole(k,at+500);if(process.env.SHOW&&k.s.phase!=='result')console.log(at,seen.log.join('\n'));expect(k.s.phase,'from '+at.toFixed(0)).toBe('result');}
 },120000);
 it('can be taken over from a player who has left the machine anywhere',()=>{
  for(let seed=1;seed<=(process.env.WIDE?10:3);seed++){
   let r=seed*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,j=start(),a=new MatAssist(),until=15+seed*17;while(j.s.time<until&&j.s.phase==='work'){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
   // Somebody who does not know the controls, for a quarter of a minute.
   let d={throttle:0,steer:0,lift:0},w={x:0,z:0};for(let i=0;i<15/DT;i++){if(i%30===0){d={throttle:rnd()*2-1,steer:rnd()*2-1,lift:rnd()>.7?rnd()*2-1:0};w={x:rnd()*2-1,z:rnd()*2-1};if(rnd()>.8)j.press();}j.step(DT,{drive:d,want:w,hold:rnd()>.5});proper(j,{idle:0,near:9,turn:0,log:[]});}
   const at=j.s.time,seen=whole(j,at+600);if(process.env.SHOW&&j.s.phase!=='result')console.log(seed,at,seen.log.join('\n'));expect(j.s.phase,'seed '+seed).toBe('result');
  }
 },120000);
 it('refuses to put a pallet or a wheel on soft ground',()=>{
  const j=start();const l=j.s.loads[1];l.at='forks';j.motion.restore({pose:{...j.motion.pose,x:0,z:-1.2,heading:0,fork:.5},hold:{x:0,z:REACH,yaw:0},carrying:true,trimmed:false});Object.assign(l,j.motion.carried());const p=j.motion.pose;
  for(let i=0;i<200;i++)j.step(DT,{drive:{throttle:0,steer:0,lift:-1}});expect(j.motion.carrying).toBe(true);expect(j.events.some(e=>e.cue==='no'&&/grass/.test(e.say))).toBe(true);
  for(let i=0;i<200;i++)j.step(DT,{drive:{throttle:1,steer:0,lift:0}});expect(p.z).toBeLessThan(-.6);expect(j.events.some(e=>e.cue==='soft')).toBe(true);
 });
 /** One empty on the forks over another, as the player brings it: `off` metres to one side. */
 const over=(off:number,truck=false)=>{const j=start(),[a,b]=j.s.loads;a.left=b.left=0;j.s.tiles.fill(3);if(!truck)Object.assign(b,{at:'down',x:0,y:0,z:-3,yaw:0});const face=truck?Math.PI/2:0,f={x:Math.sin(face),z:Math.cos(face)};a.at='forks';
  j.motion.restore({pose:{...j.motion.pose,x:b.x-f.x*REACH+off*f.z,z:b.z-f.z*REACH-off*f.x,heading:face,fork:b.y+.15+.1005+.12},hold:{x:0,z:REACH,yaw:0},carrying:true,trimmed:false});Object.assign(a,j.motion.carried());return j;};
 const lever=(j:MatJob,secs:number,d:{throttle?:number;lift?:number})=>{for(let i=0;i<secs/DT;i++)j.step(DT,{drive:{throttle:d.throttle??0,steer:0,lift:d.lift??0}});};
 it('stacks one empty on the other, takes the pair on the forks and puts both back on the truck',()=>{
  const j=over(.04),[a,b]=j.s.loads;lever(j,2,{lift:-1});expect(j.motion.carrying).toBe(false);expect(a.on?.k).toBe(1);expect(a.y).toBeCloseTo(.15,3);expect(a.at).toBe('down');
  // Saved like that, it comes back like that.
  const s=readSave(JSON.stringify(j.save()));expect(s.phase).toBe('work');expect(s.loads[0].on?.k).toBe(1);expect(s.loads[0].y).toBeCloseTo(.15,3);expect(s.loads[0].x).toBeCloseTo(a.x,3);
  lever(j,2.6,{throttle:-1});expect(a.x).toBeCloseTo(.04,2);lever(j,3,{lift:-1});for(let i=0;i<400&&!j.motion.entry(b).engaged;i++)j.step(DT,{drive:{throttle:.5,steer:0,lift:0}});lever(j,.6,{});lever(j,2,{lift:1});
  expect(j.held).toBe(b);expect(a.at).toBe('forks');expect(a.y).toBeCloseTo(b.y+.15,4);expect(j.events.some(e=>/Both up/.test(e.say))).toBe(true);
  const seen=whole(j,500,false);expect(seen).toBeTruthy();expect(j.s.phase).toBe('result');expect(j.s.loads.every(l=>l.at==='truck')).toBe(true);expect(a.on?.k).toBe(1);
 });
 it('an empty can go on top of the one already back on the truck',()=>{const j=over(0,true),[a,b]=j.s.loads;lever(j,3,{lift:-1});expect(j.motion.carrying).toBe(false);expect(a.at).toBe('truck');expect(a.on?.k).toBe(1);expect(a.y).toBeCloseTo(b.y+.15,3);});
 it('will not balance an empty half off the other, or stand anything on a pallet with mats on it',()=>{
  const j=over(.3);lever(j,3,{lift:-1});expect(j.motion.carrying).toBe(true);expect(j.events.some(e=>/Not square on the other empty/.test(e.say))).toBe(true);
  const k=over(0);for(const h of k.crew)h.rest=1e9;k.s.loads[1].left=1;k.s.tiles[TILES-1]=0;lever(k,3,{lift:-1});expect(k.s.loads[0].on).toBeUndefined();expect(k.s.loads[0].y).toBeGreaterThan(.15);
 });
 it('comes up to speed bit by bit as the forks come down, never in one jump',()=>{
  const top=(fork:number)=>{const m=start().motion;m.terrain=null;m.restore({pose:{...m.pose,x:0,z:0,heading:0,fork},hold:{x:0,z:REACH,yaw:0},carrying:false,trimmed:false});for(let i=0;i<200;i++)m.step({throttle:1,steer:0,lift:0},DT,[],[],null);return m.pose.speed;};
  let last=top(.3);expect(last).toBeCloseTo(3,1);for(let f=.35;f<1.6;f+=.05){const v=top(f);expect(v).toBeLessThanOrEqual(last+1e-6);expect(last-v,'jump at '+f.toFixed(2)).toBeLessThan(.25);last=v;}expect(last).toBeCloseTo(.85,1);
 });
 it('a mat put down square goes straight in, a rough one wants a kick, and the key is let go on the green',()=>{
  const j=start();j.s.loads[1]={at:'down',x:-1.1,y:0,z:-2,yaw:0,left:16};j.s.aboard=false;for(const h of j.crew)h.rest=1e9;Object.assign(j.me,{x:0,z:-2});
  const lay=(dx:number,hold:number)=>{const l=j.nearLoad();if(!l)Object.assign(j.me,{x:-.05,z:-2});expect(j.ready()?.act).toBe('take');j.press();const free=j.openTiles(true)[0],t={x:(free%4-1.5)*1.118,z:(Math.floor(free/4)+.5)*1.118};Object.assign(j.me,{x:t.x+dx,z:t.z-.96,heading:0});j.step(DT);expect(j.ready()?.act).toBe('put');j.press();let kicks=0;for(let i=0;i<900&&j.put;i++){const r=j.ready();if(r?.act==='kick'){j.press();kicks++;}j.step(DT,{hold:r?.act==='join'&&i%80<hold/DT});}expect(j.put).toBeNull();Object.assign(j.me,{x:-.05,z:-2});return kicks;};
  expect(lay(.05,.62)).toBe(0);expect(j.s.clean).toBe(1);expect(lay(.3,.62)).toBeGreaterThan(0);expect(j.s.clean).toBe(1);expect(lay(.04,1.4)).toBe(0);expect(j.s.clean).toBe(1);expect(lay(.04,.62)).toBe(0);expect(j.s.clean).toBe(2);expect(j.s.mine).toBe(4);
 });
 it('opens at the start with a broken save, and leaves the first job’s progress alone',()=>{
  for(const t of [null,'','{','[]','{"v":2}','{"v":1,"phase":"work"}','{"v":1,"phase":"work","tiles":[],"loads":[]}',JSON.stringify({...freshSave(),phase:'work',loads:freshSave().loads.map(l=>({...l,left:0}))}),JSON.stringify({...freshSave(),phase:'work',fork:null})])expect(readSave(t).phase).toBe('brief');
 });
 it('takes stars off for crew left standing, bumps and a late road',()=>{const s=freshSave();s.time=200;expect(score(s).stars).toBe(3);expect(score({...s,short:60,bumps:2}).stars).toBe(2);expect(score({...s,short:90,bumps:4,time:GUESS.due+120}).stars).toBe(1);});
});
describe('on foot beside a pallet that is not quite square',()=>{
 const at=(x:number,z:number,yaw=-.035)=>{const j=start();j.s.loads[1]={at:'down',x:1.119,y:0,z:2.27,yaw,left:22};j.s.aboard=false;for(const h of j.crew)h.rest=1e9;Object.assign(j.me,{x,z,heading:0});return j;};
 it('goes round the corner instead of sticking on it',()=>{const j=at(1.903,1.413);for(let i=0;i<4/DT;i++){j.step(DT,{want:{x:0,z:1}});expect(pedestrianClear(j.me,j.around('me'),.17)).toBe(true);}expect(j.me.z).toBeGreaterThan(3.5);});
 it('still stops, and stays put, walking square into the side of it',()=>{const j=at(1.119,1.2);for(let i=0;i<3/DT;i++)j.step(DT,{want:{x:0,z:1}});expect(j.me.z).toBeLessThan(1.6);expect(Math.abs(j.me.x-1.119)).toBeLessThan(.12);});
});
