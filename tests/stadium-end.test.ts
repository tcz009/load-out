import {describe,expect,it} from 'vitest';
import {EndAssist,moveOf} from '../src/stadium/end-assist';
import {EndJob,SHAPE,freshSave,readSave,score,type EndSave} from '../src/stadium/end-job';
import {GUESS,LORRIES,LORRY_LOADS,PIECES,STILLAGES,STRIP,ROW_Z,slotX,stepOf} from '../src/stadium/end-plan';
import {boxes,standing} from '../src/plant/traffic';
import {axle,overlaps} from '../src/plant/forklift-motion';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {WALK} from '../src/changeover/stage-walk';
const DT=1/40,start=()=>new EndJob({...freshSave(),phase:'work'});
type Seen={near:number;turn:number;moving:number[];log:string[];order:number};
const fresh=():Seen=>({near:9,turn:0,moving:[],log:[],order:0});
/** Pieces: on the stand, in hands or on one stillage. Never lost, never two of one. */
function counted(j:EndJob){
 const n=PIECES.map((_,i)=>j.s.stand[i]?1:0) as number[];for(const l of j.s.stillages)for(const p of l.pieces)n[p]++;for(const p of j.pairs)if(p.piece>=0&&!j.s.stand[p.piece])n[p.piece]++;
 expect(n.every(v=>v===1),'stock '+n.join('')+' t='+j.s.time.toFixed(1)).toBe(true);
}
/** Nobody and nothing inside anybody or anything. */
function proper(j:EndJob,seen:Seen){
 counted(j);const t=' t='+j.s.time.toFixed(1),forks=[...j.machines.filter(m=>m.job!=='away').map(m=>({who:m.who,b:boxes(standing(m.motion.pose,m.motion.carrying),SHAPE,-.01)})),{who:'you',b:boxes(standing(j.motion.pose,j.motion.carrying),SHAPE,-.01)}];
 forks.forEach((a,i)=>{for(const b of forks.slice(i+1))expect(a.b.some(p=>b.b.some(q=>overlaps(p,q))),a.who+' in '+b.who+t).toBe(false);});
 const people=j.people();
 for(const [i,w] of people.entries()){const pair=j.pairs.find(p=>p.who.includes(w)),lifting=!!pair&&['take','carry','put'].includes(pair.job);
  if(!lifting)expect(pedestrianClear(w,j.around(w,undefined,-.01),.15),'somebody in something at '+w.x.toFixed(2)+','+w.z.toFixed(2)+' '+(pair?.job??'loader')+' '+j.around(w,undefined,-.01).filter(o=>!pedestrianClear(w,[o],.15)).map(o=>o.id+JSON.stringify(o))+t).toBe(true);
  for(const v of people.slice(i+1)){const d=Math.hypot(w.x-v.x,w.z-v.z);if(d<seen.near){seen.near=d;if(d<.45&&process.env.SHOW)console.log('NEAR',d.toFixed(2),t,[w,v].map(k=>{const n=j.pairs.findIndex(p=>p.who.includes(k));return n+(n<0?'loader':j.pairs[n].job+j.pairs[n].t.toFixed(2)+'/'+j.pairs[n].who.indexOf(k))+' '+k.x.toFixed(2)+','+k.z.toFixed(2);}).join(' | '));}}
  for(const f of forks)expect(f.b.some(b=>overlaps(b,{x:w.x,z:w.z,hx:.12,hz:.12,yaw:0})),f.who+' on somebody'+t).toBe(false);}
}
function whole(j:EndJob,limit=900,check=true){
 const a=new EndAssist(),seen=fresh(),all=()=>j.pairs.flatMap(p=>p.who),was=all().map(w=>w.heading);let move='',n=0;const began=Date.now();
 while(j.s.phase==='work'&&j.s.time<limit){
  if(Date.now()-began>45000)throw Error('SLOW at '+j.s.time.toFixed(1)+' '+moveOf(j)+' '+JSON.stringify(axle(j.motion.pose))+' '+j.motion.pose.heading.toFixed(2)+' '+seen.log.slice(-6).join('/'));
  const o=a.next(DT,j);if(o.lost)throw Error('lost at '+JSON.stringify({me:[j.me.x,j.me.z],aboard:j.s.aboard,mode:j.mode,clear:j.around(j.me).filter(b=>!pedestrianClear(j.me,[b])),steps:j.steps().map(q=>j.avoid(j.me).filter(b=>!pedestrianClear(q,[b])).map(b=>b.id+b.x.toFixed(1)+','+b.z.toFixed(1)))})+j.s.time.toFixed(1)+' '+moveOf(j)+JSON.stringify(j.motion.pose));if(o.press)j.press();j.step(DT,o.input);
  const m=moveOf(j);if(m!==move){move=m;seen.log.push(j.s.time.toFixed(0)+' '+m+' left '+j.left+' out '+j.out);}for(const e of j.events)if(['bump','short'].includes(e.cue))seen.log.push('  '+j.s.time.toFixed(0)+' '+e.cue+' '+e.say);j.events=[];
  all().forEach((w,i)=>{seen.turn=Math.max(seen.turn,Math.abs(Math.atan2(Math.sin(w.heading-was[i]),Math.cos(w.heading-was[i])))/DT);const d=Math.abs(Math.atan2(Math.sin(w.heading-was[i]),Math.cos(w.heading-was[i])))/DT;if(d>WALK.turn+.1&&process.env.SHOW)console.log('TURN',j.s.time.toFixed(2),i,d.toFixed(1),j.pairs[i>>1].job,j.pairs[i>>1].t.toFixed(2),was[i].toFixed(2),w.heading.toFixed(2));was[i]=w.heading;});
  if(check&&++n%4===0){proper(j,seen);if(n%40===0)seen.moving.push(j.machines.filter(k=>Math.abs(k.motion.pose.speed)>.05).length+(Math.abs(j.motion.pose.speed)>.05?1:0));}
 }
 if(process.env.SHOW&&j.s.phase!=='result')console.log('STUCK you',j.motion.pose.x.toFixed(1),j.motion.pose.z.toFixed(1),j.motion.pose.heading.toFixed(1),moveOf(j),j.plan?.by,j.plan?.held.toFixed(0),'|',j.machines.map(m=>[m.who,m.job,m.motion.pose.x.toFixed(1),m.motion.pose.z.toFixed(1),m.drive?.by,m.drive?.held.toFixed(0),m.target,m.to].join(' ')).join(' | '),'|',j.pairs.map(p=>p.job+p.piece+'@'+p.who.map(w=>w.x.toFixed(1)+','+w.z.toFixed(1)).join('/')).join(' '),'|',j.s.stillages.map(l=>l.kind+l.at+l.pieces.length+(l.strapped?'t':'')+(l.sorted?'s':'')+'@'+l.x.toFixed(1)+','+l.z.toFixed(1)).join(' '),'lorry',j.s.lorry,j.away);
 if(process.env.SHOW&&j.s.phase!=='result'&&j.plan){const d=j.plan,hit=(q:any,l:readonly (readonly any[])[])=>l.flatMap((o,i)=>o.some(v=>boxes(v,SHAPE,.14).some(b=>boxes(q,SHAPE,.14).some(c=>overlaps(b,c))))?[i+':'+o.length]:[]).join();let n=0;for(let i=d.own+1;i<d.marks.length&&n<3;i++){const q=d.marks[i],c=hit(q,j.claims(j)),w=hit(q,j.queue(null)),f=j.openFor(null)(q);if(c||!f){n++;console.log('STUCK next',d.at,d.own,i,d.marks.length,JSON.stringify(q),'claims',c,'wants',w,'free',f,d.steps.map(s=>s.kind+(s.kind==='drive'?(s.reverse?'R':'F')+s.path.length:'')).join(),j.motion.pose.x.toFixed(2),j.motion.pose.z.toFixed(2));}}}
 if(process.env.SHOW)console.log(seen.log.join('\n'),j.s.time.toFixed(0),'nearest',seen.near.toFixed(2),'turn',seen.turn.toFixed(2),'moving',(seen.moving.reduce((p,q)=>p+q,0)/Math.max(1,seen.moving.length)).toFixed(1),JSON.stringify(score(j.s)));
 return seen;
}
describe('Stadium changeover, the end with no crane',()=>{
 it('is taken down, sorted and sent out with the same controls, every piece counted',()=>{
  const j=start(),seen=whole(j);expect(j.s.phase).toBe('result');expect(j.left).toBe(0);expect(j.s.stillages.every(l=>(l.at==='lorry'||l.at==='gone')&&l.strapped&&l.sorted)).toBe(true);
  expect(j.s.stillages.reduce((n,l)=>n+l.pieces.length,0)).toBe(PIECES.length);for(let k=0;k<LORRIES;k++)expect(j.s.stillages.filter(l=>l.lorry===k)).toHaveLength(LORRY_LOADS);
  expect(j.s.bumps).toBe(0);expect(j.bumpLog).toEqual([]);expect(seen.near).toBeGreaterThan(.42);expect(seen.turn).toBeLessThan(WALK.turn+.1);
  expect(j.s.time).toBeLessThan(GUESS.due);expect(j.s.mine).toBeGreaterThanOrEqual(GUESS.hands);expect(j.s.runs).toBeGreaterThan(2);expect(j.s.time).toBeLessThan(500);
  // Six on the floor, and most of them on the move at any moment.
  expect(j.machines.length+1).toBe(6);expect(seen.moving.reduce((a,b)=>a+b,0)/seen.moving.length).toBeGreaterThan(3);
 },120000);
 it('comes down in the order of the one table, all along the stand',()=>{
  const j=start(),a=new EndAssist(),came:number[]=[];let was=[...j.s.stand];while(j.left&&j.s.time<600){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.s.stand.forEach((on,i)=>{if(was[i]&&!on)came.push(i);});was=[...j.s.stand];}
  expect(came).toHaveLength(PIECES.length-12);for(const bay of [0,1])for(const col of [0,1,2]){const o=came.filter(i=>PIECES[i].bay===bay&&PIECES[i].col===col).map(i=>stepOf(PIECES[i]));expect(o).toEqual([...o].sort((p,q)=>p-q));}
  for(const p of PIECES)expect(STRIP[stepOf(p)]).toEqual({kind:p.kind,row:p.row});
 },120000);
 it('is saved at any moment and finished from there',()=>{
  const every=process.env.WIDE?13:70,texts:string[]=[],j=start(),a=new EndAssist();while(j.s.phase==='work'&&j.s.time<900){const o=a.next(DT,j);if(o.press)j.press();const w=Math.floor(j.s.time/every);j.step(DT,o.input);if(Math.floor(j.s.time/every)!==w)texts.push(JSON.stringify(j.save()));}
  expect(texts.length).toBeGreaterThan(5);
  for(const t of texts){const s=readSave(t),at=s.time;expect(s.phase,'reads at '+at).toBe('work');const k=new EndJob(s);counted(k);const seen=whole(k,at+900,false);if(process.env.SHOW&&k.s.phase!=='result')console.log(at,seen.log.join('\n'));expect(k.s.phase,'from '+at.toFixed(0)).toBe('result');expect(k.bumpLog).toEqual([]);}
 },400000);
 it('can be taken over from a player who has left things anywhere',()=>{
  for(let seed=1;seed<=(process.env.WIDE?12:4);seed++){
   let r=seed*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,j=start(),a=new EndAssist(),until=20+seed*(process.env.WIDE?37:95);while(j.s.time<until&&j.s.phase==='work'){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
   a.drop(j);let d={throttle:0,steer:0,lift:0},w={x:0,z:0};const seen=fresh();for(let i=0;i<20/DT;i++){if(i%30===0){d={throttle:rnd()*2-1,steer:rnd()*2-1,lift:rnd()>.7?rnd()*2-1:0};w={x:rnd()*2-1,z:rnd()*2-1};if(rnd()>.8)j.press();}j.step(DT,{drive:d,want:w});if(i%4===0)proper(j,seen);}
   const at=j.s.time,s=whole(j,at+900,false);if(process.env.SHOW&&j.s.phase!=='result')console.log(seed,at,s.log.join('\n'));expect(j.s.phase,'seed '+seed).toBe('result');
  }
 },400000);
 it('never gets going on a player parked across a lane, and carries on when they move',()=>{
  const j=start();j.s.aboard=true;Object.assign(j.motion.pose,{x:0,z:-19.7,heading:Math.PI/2});const at={...j.motion.pose};for(let i=0;i<60/DT;i++){j.step(DT,{});if(i%4===0)proper(j,fresh());}
  expect(j.motion.pose.x).toBe(at.x);expect(j.events.some(e=>e.cue==='horn'&&/lane/.test(e.say))).toBe(true);expect(j.bumpLog).toEqual([]);expect(whole(j,1000,false)&&j.s.phase).toBe('result');
 },120000);
 it('rolls back out of the way when it has stopped right behind a player who is trying to come out',()=>{
  // Nosed in at the stand, and only coming out once somebody is stood across the way.
  let met=0;for(const x of [-4.77,-1.6,1.6]){
   const j=start();j.s.aboard=true;Object.assign(j.motion.pose,{x,z:-4.36,heading:0});let shoved=0,out=false,hard=0;
   for(let i=0;i<240/DT&&!out;i++){const p=j.motion.pose,behind=j.machines.some(m=>Math.abs(m.motion.pose.x-p.x)<2.6&&p.z-m.motion.pose.z<4.2&&p.z>m.motion.pose.z&&Math.abs(m.motion.pose.speed)<.05);
    if(behind||shoved){shoved+=DT;j.step(DT,{drive:{throttle:-1,steer:0,lift:0}});if(j.motion.bump==='the other forklift')hard+=DT;}else j.step(DT,{});
    if(i%4===0)proper(j,fresh());out=p.z<-6.4;if(shoved>45)break;}
   if(process.env.SHOW)console.log('SHOVE',x,shoved.toFixed(1),hard.toFixed(1),out,j.bumpLog);
   if(hard>.5){met++;expect(out,'still shut in at '+x+' after '+shoved.toFixed(0)+' s').toBe(true);}expect(j.bumpLog).toEqual([]);
  }
  expect(met).toBeGreaterThan(0);
 },120000);
 it('will not take one that is not strapped, or put it in the wrong row',()=>{
  const j=start(),l=j.s.stillages[0];for(const p of j.pairs)p.rest=1e9;j.s.aboard=true;l.at='forks';l.strapped=true;l.pieces=PIECES.flatMap((p,i)=>p.kind==='seats'&&i<6?[i]:[]);for(const i of l.pieces)j.s.stand[i]=false;
  const wrong=STILLAGES.findIndex(k=>k!=='seats');expect(j.drop(l,{x:slotX(wrong),z:ROW_Z,yaw:0})).toMatch(/row/);expect(j.drop(l,{x:slotX(0),z:ROW_Z,yaw:.3})).toMatch(/Straighten/);expect(j.drop(l,{x:0,z:-7.3,yaw:0})).toMatch(/lanes/);
  l.at='floor';l.strapped=false;l.sorted=false;expect(j.ready4run()).not.toContain(0);
 });
 it('starts again on a save that does not add up, and keeps the best score',()=>{
  const good=():EndSave=>({...freshSave({stars:2,tip:20}),phase:'work'});for(const t of [null,'','{','[]','{"v":2}','{"v":1,"phase":"work"}',JSON.stringify({...good(),fork:null}),JSON.stringify({...good(),stand:[true]})])expect(readSave(t).phase).toBe('brief');
  const twice=good();twice.stillages[1].pieces=[PIECES.findIndex(p=>p.kind==='seats'&&p.row===1)];const s=readSave(JSON.stringify(twice));expect(s.phase).toBe('brief');expect(s.stars).toBe(2);const lost=good();lost.stand[lost.stand.indexOf(true)]=false;expect(readSave(JSON.stringify(lost)).phase).toBe('brief');expect(readSave(JSON.stringify(good())).phase).toBe('work');
 });
 it('takes stars off for crew left standing, bumps and a late finish',()=>{const s=freshSave();s.time=400;expect(score(s).stars).toBe(3);expect(score({...s,bumps:3}).stars).toBe(2);expect(score({...s,bumps:6,short:90,time:GUESS.due+200}).stars).toBe(1);});
});
