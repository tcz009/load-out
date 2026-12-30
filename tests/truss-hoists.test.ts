import {describe,expect,it} from 'vitest';
import {HOIST,HoistRig,settle} from '../src/hoists/hoist-motion';
import {TrussAssist} from '../src/hoists/truss-assist';
import {BLOW,PinHand,STARTED,SlideHand} from '../src/hoists/truss-hands';
import {FLOAT,HEAD,STILL,TrussJob,type JobEvent,type JobInput} from '../src/hoists/truss-job';
import {BEAMS,BLOCK_SIZE,HALL,HOOK,REST,SHIFTS,WORK,beginShift,emptyTally,freshSave,jointAt,kitList,lampAt,overhead,readSave,runEnd,runLength,TIMBER,dollyAt,score,solidsOf,stepsOf,timbers,toDo,trolleyStart,underRun,unlocked,type TrussSave} from '../src/hoists/truss-plan';
import {PUSH,PushMotion,docked,setDown} from '../src/hoists/truss-push';
import {aimAt,landing} from '../src/plant/lamp-focus';
import {overlaps} from '../src/plant/forklift-motion';
const input=(i:Partial<JobInput>={}):JobInput=>({...STILL,...i});
const at=(id:1|2|3,step=0):TrussSave=>{const s={...beginShift({...freshSave(),stars:[3,3,3]},id),phase:'work' as const,step},p=SHIFTS[id-1],past=stepsOf(p).slice(0,step);s.hookMiss=past.filter(q=>q.do==='hook').map(()=>.01);s.lamps=past.flatMap(q=>q.do==='lamp'?[{x:p.lamps[q.lamp].x,aim:aimAt(lampAt(p,q.lamp)),miss:.01}]:[]);return s;};
const stepOf=(id:1|2|3,k:string)=>stepsOf(SHIFTS[id-1]).findIndex(s=>s.do===k);
describe('the three drawings',()=>{
 it('has the owner\'s run sizes and hoist counts',()=>{expect(SHIFTS.map(kitList)).toEqual([{long:2,short:0,hoists:2},{long:5,short:1,hoists:3},{long:8,short:0,hoists:4}]);expect(SHIFTS.map(runLength)).toEqual([6,16,24]);});
 it('hangs every hoist under a beam, clear of the joints and the lights',()=>{for(const s of SHIFTS)for(const x of s.hoists){expect(BEAMS.xs).toContain(x);for(let j=0;j<s.lengths.length-1;j++)expect(Math.abs(x-jointAt(s,j)),s.id+' '+x).toBeGreaterThan(.3);for(const l of s.lamps)expect(Math.abs(x-l.x)).toBeGreaterThan(.4);expect(x-s.x0).toBeGreaterThan(.4);expect(runEnd(s)-x).toBeGreaterThan(.4);}});
 it('keeps the order: laid, pinned, hoists on, floated, lights on while it is low, then flown',()=>{expect(stepsOf(SHIFTS[0]).map(s=>s.do)).toEqual(['rig','rig','park','lay','lay','pin','pin','pin','pin','hook','hook','float','fly']);for(const s of SHIFTS){const k=stepsOf(s).map(q=>q.do),n=(a:string)=>k.indexOf(a as never);expect(n('float')).toBeGreaterThan(k.lastIndexOf('hook'));expect(k.lastIndexOf('fly')).toBe(k.length-1);if(s.lamps.length){expect(n('lamp')).toBeGreaterThan(n('float'));expect(k.lastIndexOf('lamp')).toBeLessThan(n('fly'));}}});
 it('says what is to be done in plain words, in the order it is done',()=>{expect(toDo(SHIFTS[0])).toHaveLength(5);for(const s of SHIFTS){const t=toDo(s);expect(t[1]).toContain(String(s.lay.length));expect(t.some(q=>q.includes('lights'))).toBe(s.lamps.length>0);expect(t.at(-1)).toContain('roof');expect(s.brief+t.join(' ')).not.toMatch(/float|\bfly\b/i);}});
 it('stands nothing on the floor inside anything else, or in a walkway',()=>{/* the run, on its own timbers */const low=(id:string)=>id.startsWith('length')||id.startsWith('timber');for(const s of SHIFTS){const f=solidsOf(s,s.lengths.map((_,i)=>i)).filter(q=>!q.id.startsWith('wall'));for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(!(low(f[i].id)&&low(f[j].id)))expect(overlaps({...f[i],yaw:f[i].yaw??0},{...f[j],yaw:f[j].yaw??0}),s.id+' '+f[i].id+' '+f[j].id).toBe(false);
  for(const w of s.walks)for(const q of f)if(!low(q.id))for(let u=0;u<=1;u+=.02)expect(Math.abs(w.path.from.x-q.x)<q.hx+.28&&Math.abs(w.path.from.z+(w.path.to.z-w.path.from.z)*u-q.z)<q.hz+.28,s.id+' '+q.id).toBe(false);
  for(const b of s.blocks){const z=BLOCK_SIZE[b.kind];expect(b.x-z.hx>HALL.x0&&b.x+z.hx<HALL.x1&&b.z-z.hz>HALL.z0&&b.z+z.hz<HALL.z1,s.id+' '+b.kind+' '+b.x).toBe(true);}for(const i of s.lay)expect(new PushMotion(s.lengths[i],trolleyStart(s,i)).clear(solidsOf(s,[]),.05),s.id+' trolley '+i).toBe(true);}});
 it('points every light at its cross while low, and further out once it is up',()=>{for(const s of SHIFTS)s.lamps.forEach((l,i)=>{const a=aimAt(lampAt(s,i));expect(a.tilt).toBeGreaterThan(.45);const high=landing(lampAt(s,i,l.x,s.trim),a);expect(high.z).toBeLessThan(-4);expect(high.z).toBeGreaterThan(HALL.z0+.6);});});
});
describe('pins and clips',()=>{
 const rule=SHIFTS[0].pin,go=(h:PinHand,s:number,i:Partial<JobInput>={})=>{const out:string[]=[];for(let t=0;t<s;t+=1/60)out.push(...h.step(1/60,input(i)));return out;};
 const top=(h:PinHand)=>{for(let i=0;i<400&&(h.blow>0||Math.min(h.swing,1-h.swing)>.02);i++)h.step(1/60,input());};
 it('goes in only when it is held on the hole',()=>{const h=new PinHand(rule,0);expect(go(h,3)).toEqual([]);expect(h.stage).toBe('aim');h.step(1/60,input({drag:{x:-h.at.x,y:-h.at.y}}));expect(go(h,2)).toContain('set');expect(h.depth).toBe(STARTED);});
 it('refuses its clip while it is half driven, and shows how far it is in',()=>{const h=new PinHand(rule,0,STARTED);top(h);expect(h.step(1/60,input({tap:true}))).toEqual(['good']);expect(h.depth).toBeCloseTo(STARTED+BLOW.good);expect(h.stage).toBe('drive');expect(h.step(1/60,input({clip:true}))).toEqual(['refused']);expect(h.step(1/60,input({clip:true}))).toEqual([]);expect(h.stage).toBe('drive');top(h);expect(h.step(1/60,input({tap:true}))).toEqual(['good','home']);expect(h.depth).toBe(1);go(h,.5);expect(h.step(1/60,input({clip:true}))).toEqual(['clipped']);});
 it('is worth less the further the blow is from the top of the swing',()=>{const hit=(swing:number)=>{const h=new PinHand(rule,0,STARTED);h.swing=swing;h.step(1e-9,input({tap:true}));return h.depth-STARTED;};expect(hit(.02)).toBeCloseTo(BLOW.good);expect(hit(.98)).toBeCloseTo(BLOW.good);expect(hit(.18)).toBeCloseTo(BLOW.fair);expect(hit(.5)).toBeCloseTo(BLOW.glance);});
 it('counts one blow however fast the button is pressed',()=>{const h=new PinHand(rule,0,STARTED);top(h);go(h,BLOW.time*.8,{tap:true});expect(h.depth).toBeCloseTo(STARTED+BLOW.good);});
 it('asks for more in every shift',()=>{for(let i=1;i<3;i++){expect(SHIFTS[i].pin.sweet).toBeLessThan(SHIFTS[i-1].pin.sweet);expect(SHIFTS[i].pin.beat).toBeGreaterThan(SHIFTS[i-1].pin.beat);}});
 it('slides to a mark and only holds when it is there',()=>{const h=new SlideHand(.6,0,-1,1);for(let i=0;i<120;i++)expect(h.step(1/60,0,true)).toBe(false);expect(h.grip).toBe(0);h.step(1/60,-.6,false);for(let i=0;i<90;i++)h.step(1/60,0,false);expect(h.miss).toBeLessThan(HOOK.spot);let n=0;for(let i=0;i<120;i++)if(h.step(1/60,0,true))n++;expect(n).toBe(1);});
});
describe('hoists',()=>{
 const rig=(id:1|2|3,rates?:number[],hooks?:number[])=>{const s=SHIFTS[id-1];return new HoistRig(s.x0,runEnd(s),s.hoists,rates??s.rates,s.slack,BEAMS.y-1.15,hooks);};
 const go=(r:HoistRig,s:number,all:number,levers:number[]=[],held=false,solids=overhead(SHIFTS[0]))=>{for(let t=0;t<s;t+=1/60)r.step(1/60,levers,all,false,held,solids);};
 it('lies on its blocks with the chains slack, then takes up one chain at a time',()=>{const r=rig(1);expect(r.y).toBeCloseTo(REST,2);expect([r.taut(0),r.taut(1)]).toEqual([false,false]);go(r,.65,1);expect(r.taut(0)).toBe(true);expect(r.taut(1)).toBe(false);expect(r.height(r.x0)).toBeGreaterThan(r.height(r.x1));go(r,3,1);expect(r.taut(1)).toBe(true);expect(r.down).toBe(false);expect(r.events.map(e=>e.kind+e.id)).toEqual(['taut0','taut1']);});
 it('drifts out of level because the motors differ, and one lever trims it back',()=>{const r=rig(1,undefined,[1,1]);go(r,6,1);const lean=r.tilt;expect(lean).toBeLessThan(-.12);go(r,1,0);const need=(r.hoists[0].hook-r.hoists[1].hook);go(r,need/(HOIST.up*r.hoists[1].rate)+.2,0,[0,1]);go(r,.6,0);expect(Math.abs(r.tilt)).toBeLessThan(Math.abs(lean)*.35);});
 it('leaves a middle motor slack when it lags behind, and carries on that motor when it runs ahead',()=>{const q=settle(-8,8,[{x:-7,hook:3},{x:0,hook:2.8},{x:7,hook:3}],REST,{y:3,slope:0});expect(q.y).toBeCloseTo(3,1);expect(q.y-2.8).toBeGreaterThan(.1);const up=settle(-8,8,[{x:-7,hook:3},{x:0,hook:3.4},{x:7,hook:3}],REST,{y:3,slope:0});expect(up.y).toBeGreaterThan(3.3);});
 it('settles to one answer wherever it starts from',()=>{for(const hooks of [[1,1.2,1.1,1.3],[.1,2,.1,.1],[0,0,0,0],[3,1,1,3]]){const h=hooks.map((hook,i)=>({x:-10.5+i*7,hook})),a=settle(-12,12,h,REST,{y:0,slope:0}),b=settle(-12,12,h,REST,{y:6,slope:.1});expect(a.y).toBeCloseTo(b.y,3);expect(a.slope).toBeCloseTo(b.slope,3);expect(Math.min(a.y-12*a.slope,a.y+12*a.slope)).toBeGreaterThan(REST-.03);}});
 it('stops against the pipework, says so once, and can always come down',()=>{const s=SHIFTS[0],r=rig(1,[1,1],[3.5,3.5]);go(r,12,1);const pipe=overhead(s)[0];expect(r.height(pipe.x)+.338).toBeLessThanOrEqual(pipe.y0!+.001);expect(r.events.filter(e=>e.kind==='touch')).toHaveLength(1);const y=r.y;go(r,2,-1);expect(r.y).toBeLessThan(y-.3);});
 it('goes no higher than the motors can climb to the beam',()=>{const r=rig(1,[1,1],[6,6]);go(r,20,1,[],false,[]);expect(r.hoists.every(h=>h.hook<=BEAMS.y-1.15)).toBe(true);});
 it('stops every motor at once when it is held',()=>{const r=rig(3,undefined,[3,3,3,3]);go(r,2,1);expect(r.moving).toBe(true);go(r,.4,1,[],true);expect(r.moving).toBe(false);const y=r.y;go(r,2,1,[1,1,1,1],true);expect(r.y).toBeCloseTo(y,2);});
 it('works in proportion to the lever',()=>{const run=(l:number)=>{const r=rig(1,[1,1],[3,3]);go(r,1.5,l);return r.hoists[0].speed;};expect(run(1)).toBeCloseTo(HOIST.up,2);expect(run(.5)).toBeCloseTo(HOIST.up/2,2);expect(run(-.5)).toBeCloseTo(-HOIST.lower/2,2);});
});
describe('pushing a length in',()=>{
 it('turns its nose to the side the stick is pushed, and stops at a case',()=>{const p=new PushMotion(3,{x:0,z:0,heading:0});for(let i=0;i<60;i++)p.step(1/60,{throttle:1,steer:1},[]);expect(p.pose.heading).toBeLessThan(-.3);expect(p.pose.z).toBeGreaterThan(.3);const q=new PushMotion(3,{x:0,z:0,heading:0});for(let i=0;i<300;i++)q.step(1/60,{throttle:1,steer:0},[{id:'case',x:0,z:4,hx:.5,hz:.5}]);expect(q.events).toHaveLength(1);expect(q.pose.z+1.5).toBeLessThanOrEqual(3.501);expect(q.pose.rolled).toBeGreaterThan(1);});
 it('docks slow and square, not fast or skew, and is set down gently',()=>{const p={x:3,z:.1,heading:-Math.PI/2,speed:.3,turn:0,rolled:0};expect(docked(p,3)).toBe(true);expect(docked({...p,heading:Math.PI/2},3)).toBe(true);expect(docked({...p,speed:PUSH.forward},3)).toBe(false);expect(docked({...p,heading:-1.3},3)).toBe(false);expect(docked({...p,z:.4},3)).toBe(false);expect(setDown(1)).toBeCloseTo(REST);expect(setDown(.3)).toBeGreaterThan(setDown(0));for(let u=.3;u<1;u+=.05)expect(setDown(u+.05)).toBeLessThan(setDown(u));});
});
describe('a shift by its rules',()=>{
 const run=(j:TrussJob,s:number,i:Partial<JobInput>)=>{for(let t=0;t<s;t+=1/40)j.update(1/40,input(i));};
 it('does nothing out of order: no lifting while there are pins to drive, no lights before it is floated',()=>{const j=new TrussJob(at(1,5));expect(j.step?.do).toBe('pin');run(j,3,{all:1,levers:[1,1],hold:true});expect(j.save.step).toBe(5);expect(j.rig.y).toBeCloseTo(REST,2);const k=new TrussJob(at(2,stepOf(2,'float')));run(k,3,{hold:true,drag:{x:.01,y:0}});expect(k.step?.do).toBe('float');expect(k.save.lamps).toEqual([]);});
 it('will not count the float until it is still, level and at working height',()=>{const s=at(1,stepOf(1,'float'));s.hooks=[WORK+.4,WORK+.4];const j=new TrussJob(s);run(j,3,{});expect(j.step?.do).toBe('float');const l=at(1,stepOf(1,'float'));l.hooks=[WORK+.09,WORK-.08];const k=new TrussJob(l);run(k,3,{});expect(k.step?.do).toBe('float');expect(Math.abs(k.rig.tilt)).toBeGreaterThan(FLOAT.level);const g=at(1,stepOf(1,'float'));g.hooks=[WORK,WORK];const h=new TrussJob(g);run(h,2,{});expect(h.step?.do).toBe('fly');});
 it('lets the crew work beside it while it is stopped at working height',()=>{expect(WORK).toBeLessThan(HEAD);const s=at(2,stepOf(2,'lamp'));s.hooks=[WORK,WORK,WORK];const j=new TrussJob(s);for(const w of j.walkers)Object.defineProperty(w.who,'z',{value:0});expect(j.walkers.some(w=>underRun(j.plan,w.who))).toBe(true);run(j,2,{});expect(j.under).toBe(false);expect(j.stopped).toBe(false);expect(j.save.tally.under).toBe(0);});
 it('stops everything while somebody is under it, and counts it only if it was moving',()=>{const s=at(2,stepOf(2,'fly'));s.hooks=[3,3,3];const j=new TrussJob(s),w=j.walkers[0].who,seen:JobEvent[]=[];let stood=0,row=0;for(let i=0;i<40*14;i++){j.update(1/40,input({all:.4}));seen.push(...j.events);j.events=[];if(j.stopped){expect(underRun(j.plan,w,.1)).toBe(true);stood++;if(++row>20)expect(j.rig.moving).toBe(false);}else row=0;}expect(stood).toBeGreaterThan(10);expect(j.save.tally.under).toBeGreaterThan(0);expect(j.save.tally.under).toBe(seen.filter(e=>e.kind==='under').length);
  const t=at(2,stepOf(2,'fly'));t.hooks=[3,3,3];const k=new TrussJob(t);let under=false;for(let i=0;i<40*14;i++){k.update(1/40,input({all:k.coming||k.under?0:.3}));under||=k.under;}expect(under).toBe(true);expect(k.save.tally.under).toBe(0);});
 it('holds people back for a while when they are called to',()=>{const s=at(2,stepOf(2,'fly'));s.hooks=[3,3,3];const j=new TrussJob(s);j.update(1/40,input({call:true}));expect(j.events.some(e=>e.kind==='called')).toBe(true);expect(j.canCall).toBe(false);for(let i=0;i<40*6;i++){j.update(1/40,input());expect(j.under).toBe(false);}run(j,8,{});expect(j.canCall).toBe(true);});
 it('keeps a half-driven pin half driven when the job is left and opened again',()=>{const j=new TrussJob({...at(1,5),pin:.62}),again=new TrussJob(readSave(JSON.stringify({...j.save,stars:[1,0,0]})));expect(again.pin!.stage).toBe('drive');expect(again.pinDepth(0)).toBeCloseTo(.62);expect(again.clipped(0)).toBe(false);});
});
describe('score and save',()=>{
 const clean={hooks:[.01,.02],lamps:[],height:.02,level:.03};
 it('gives three stars for clean work and takes points for each mistake',()=>{const s=SHIFTS[1];expect(score(s,{...clean,lamps:[.02,.03,.01]},emptyTally())).toMatchObject({total:100,stars:3,lines:[]});expect(score(s,clean,{...emptyTally(),under:1}).stars).toBe(2);const bad=score(s,{hooks:[.12,.1,.1],lamps:[.2,.2,.2],height:.12,level:.12},{raised:2,bumps:4,cuts:2,glances:9,refused:3,under:2,touches:1,tilts:2,time:9});expect(bad.stars).toBe(1);expect(bad.lines).toHaveLength(14);expect(bad.total).toBeGreaterThanOrEqual(0);});
 it('opens shifts in order',()=>{const s=freshSave();expect([1,2,3].map(n=>unlocked(s,n))).toEqual([true,false,false]);s.stars=[1,0,0];expect(unlocked(s,2)).toBe(true);expect(beginShift(s,2)).toMatchObject({shift:2,phase:'brief',step:0,stars:[1,0,0]});});
 it('reads back what it wrote and starts afresh on nonsense',()=>{const s={...at(2,stepOf(2,'lamp')+1),hooks:[WORK,WORK,WORK]};expect(readSave(JSON.stringify(s))).toEqual(s);for(const t of [null,'','{','{}','[]',JSON.stringify({...s,step:99}),JSON.stringify({...s,hooks:[1]}),JSON.stringify({...s,lamps:[]}),JSON.stringify({...s,phase:'result'}),JSON.stringify({...s,tally:{}})])expect(readSave(t)).toMatchObject({step:0,phase:'brief'});expect(readSave(JSON.stringify({...s,step:99})).stars).toEqual([3,3,3]);expect(readSave(JSON.stringify({...s,shift:3,stars:[1,0,0]})).shift).toBe(1);});
});
describe('crew does it',()=>{
 for(const s of SHIFTS)it('finishes shift '+s.id+' by the same controls, clean',()=>{
  const j=new TrussJob(at(s.id)),a=new TrussAssist(),bad:string[]=[],when:Record<string,number>={};
  for(let i=0;i<40*600&&j.working;i++){const dt=1/40;j.update(dt,a.next(dt,j));for(const e of j.events){if(['bump','cut','under','touch','tilt'].includes(e.kind)||e.kind==='pin'&&(e.what==='glance'||e.what==='refused'))bad.push(JSON.stringify(e)+' '+j.step?.do);if(e.kind==='step')when[e.done.do]=Math.round(j.time);}j.events=[];}
  expect(j.save.phase,'stuck at '+JSON.stringify([j.step,j.push?.pose,j.rig.hoists.map(h=>h.hook),when])).toBe('result');expect(bad).toEqual([]);expect(j.result(),JSON.stringify(when)).toMatchObject({stars:3});expect(j.result().total).toBeGreaterThan(93);
 },90000);
 // Places the browser player really got stuck in on a slow machine: nose against the hoists or the run. The trolley has to come back out.
 for(const [id,x,z,heading] of [[1,1.355,.336,-2.454],[1,1.461,-.025,-2.564],[2,1.993,-.405,-1.545],[2,5.152,-1.511,-2.123],[3,6.903,1.206,-2.154],[3,12.209,-.294,-2.307]] as const)it('gets the trolley out again when it is taken over jammed, shift '+id+' at '+x,()=>{
  const j=new TrussJob(at(id,3)),a=new TrussAssist();Object.assign(j.push!.pose,{x,z,heading});
  // Found before the timbers were solid: the nearest place to it that is not inside something.
  /* somewhere it could have been pushed to: a hand's width round it, not dropped in between two timbers */const free=()=>j.push!.clear(j.solids.map(o=>({...o,hx:o.hx+.1,hz:o.hz+.1})));for(let d=0;d<1.2&&!free();d+=.04)for(let a=0;a<16&&!free();a++)Object.assign(j.push!.pose,{x:x+d*Math.cos(a*Math.PI/8),z:z+d*Math.sin(a*Math.PI/8)});expect(j.push!.clear(j.solids)).toBe(true);let t=0;for(;t<90&&j.save.step===3;t+=1/40)j.update(1/40,a.next(1/40,j));expect(j.save.step,JSON.stringify(j.push?.pose)).toBe(4);expect(j.save.tally.bumps).toBeLessThan(4);
 });
 // Barged about at random for half a minute, then handed over wherever that ends. Same numbers every time.
 for(const s of SHIFTS)it('takes over from careless pushing, shift '+s.id,()=>{
  const lost:string[]=[];for(let seed=1;seed<=8;seed++){
   let n=seed*7919;const rnd=()=>(n=(n*16807)%2147483647)/2147483647,j=new TrussJob(at(s.id,3)),a=new TrussAssist();
   for(let k=0;k<30&&j.save.step===3;k++){const throttle=rnd()<.65?.4+.6*rnd():-.4-.6*rnd(),steer=rnd()*2-1;for(let i=0;i<40&&j.save.step===3;i++)j.update(1/40,input({throttle,steer}));}
   const from=JSON.stringify(j.push?.pose);let t=0;for(;t<120&&j.save.step===3;t+=1/40)j.update(1/40,a.next(1/40,j));if(j.save.step===3)lost.push(seed+' from '+from+' to '+JSON.stringify(j.push?.pose));}
  expect(lost).toEqual([]);},60000);
 // The hand gives its whole stroke to the first small step of each picture; a slow phone draws few of them.
 for(const fps of [60,30,12,3.5])it('runs out as much cable as the stroke is long, never faster than it can go, at '+fps+' pictures a second',()=>{
  const j=new TrussJob(at(3,stepOf(3,'cable'))),from=j.cable!.at,stroke=5,frames=Math.max(1,Math.round(.4*fps));let quickest=0;
  for(let f=0;f<Math.ceil(2.4*fps);f++){let left=1/fps,first=true;while(left>1e-6){const dt=Math.min(1/40,left),was=j.cable!.at;j.update(dt,input({drag:{x:first&&f<frames?stroke/frames:0,y:0}}));quickest=Math.max(quickest,(j.cable!.at-was)/dt);left-=dt;first=false;}}
  expect(j.cable!.at-from).toBeCloseTo(stroke,1);/* the hand is a soft spring: a hair over while it catches up */expect(quickest).toBeLessThan(4.1);
 });
});

describe('nothing rolls through the timbers',()=>{
 // The trolley's own frame, and the length on it only while it is lower than a timber is high.
 const wheels=(j:TrussJob,length:number)=>{const len=j.plan.lengths[length],a=j.push!.pose,out=Math.max(0,Math.min(1,(j.setting-.3)/.45));return dollyAt(len).map(o=>({x:a.x+Math.sin(a.heading)*o,z:a.z+Math.cos(a.heading)*o+out*out*2.4,hx:.25,hz:.31,yaw:a.heading}));};
 for(const s of SHIFTS)it('wheeled in, set down and pulled clear, shift '+s.id,()=>{
  const j=new TrussJob(at(s.id,3)),a=new TrussAssist(),bad:string[]=[];let laid=0;
  for(let i=0;i<40*200&&j.step?.do==='lay';i++){j.update(1/40,a.next(1/40,j));const now=j.step;if(now?.do!=='lay')break;laid=now.length;
   for(const t of timbers(s,j.laid,now.length,j.setting))for(const w of wheels(j,now.length))if(overlaps(w,{x:t.x,z:t.z,hx:TIMBER.long,hz:TIMBER.thick,yaw:t.yaw}))bad.push([now.length,t.length,j.setting.toFixed(2),t.x.toFixed(2),t.z.toFixed(2)].join(' '));}
  expect(laid).toBeGreaterThan(0);expect([...new Set(bad)]).toEqual([]);});
 for(const s of SHIFTS)it('the waiting ones and the laid ones stop it, and stand clear of the hoists and the walkways, shift '+s.id,()=>{
  const laid=new TrussJob(at(s.id,3)).laid,solid=solidsOf(s,laid),wood=solid.filter(o=>o.id.startsWith('timber'));expect(wood).toHaveLength(s.lengths.length*2);
  for(const t of wood){for(const o of solid)if(o.id.startsWith('motor')||o.id==='control'||o.id.startsWith('case'))expect(overlaps({...t,yaw:t.yaw??0},{...o,yaw:o.yaw??0}),t.id+' '+o.id).toBe(false);for(const w of s.walks)expect(Math.abs(w.path.from.x-t.x)>.45||w.during==='fly',t.id+' on a walkway at '+w.path.from.x).toBe(true);}
  for(let i=0;i<wood.length;i++)for(let k=i+1;k<wood.length;k++)expect(overlaps({...wood[i],yaw:wood[i].yaw??0},{...wood[k],yaw:wood[k].yaw??0}),wood[i].id+' on '+wood[k].id+' '+wood[k].x).toBe(false);
  const w=wood.find(o=>!laid.includes(Number(o.id.slice(7))))!,m=new PushMotion(1,{x:w.x,z:w.z+1.6,heading:Math.PI});for(let i=0;i<120;i++)m.step(1/40,{throttle:.6,steer:0},[w]);expect(m.events.map(e=>e.id)).toContain(w.id);expect(m.clear([w])).toBe(true);});
 it('a length comes down on its timbers, not before they are there',()=>{for(let u=0;u<=1;u+=.01)for(const s of SHIFTS){const i=s.lay[0],there=timbers(s,[],i,u).filter(t=>t.length===i).every(t=>t.z>-.01);if(setDown(u)<REST+.12)expect(there,'at '+u).toBe(true);}});
});
