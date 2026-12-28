import {describe,expect,it} from 'vitest';
import {WALK} from '../src/changeover/stage-walk';
import {CableAssist,moveOf} from '../src/cable/cable-assist';
import {CableJob,SLOT_YAW,freshSave,readSave,score,slip,type CableSave,type JobInput} from '../src/cable/cable-job';
import {CableLine} from '../src/cable/cable-line';
import {ENDS,GUESS,PATH,PIECES,PULL,SHIFT,TRUNK,TRUNK_BODY,other,siteSolids,slotSpot,wideWay,type EndId} from '../src/cable/cable-plan';
import {pusherSpot} from '../src/changeover/riser-motion';
import {wrapAngle} from '../src/plant/forklift-motion';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianRoute} from '../src/render/pedestrian-nav';
const DT=1/40,gap=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z),rng=(n:number)=>()=>((n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61))^n>>>14)>>>0;
const rand=(seed:number)=>{const r=rng(seed);return ()=>r()/4294967296;};
/** The job with the trunk parked at one end and its lid up. */
function parked(start:EndId,ramps=false){const s=freshSave();s.phase='work';s.start=start;s.lid=1;s.trunk={x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6};if(ramps)s.pieces=s.pieces.map((p,i)=>({...p,at:'laid' as const,...slotSpot(s.cx,i),yaw:SLOT_YAW,slot:i,open:1}));const j=new CableJob(s),g=j.feed!.ground;j.me.x=g.x+(g.x-s.trunk.x)*.6;j.me.z=g.z+(g.z-s.trunk.z)*.6;for(let i=0;i<40;i++)j.step(DT);return j;}
/** Everything that must be true of every moment, whoever is playing. */
function proper(j:CableJob){
 const me=j.me,m=j.mate.walk;expect(pedestrianClear(me,j.around('me'),PEDESTRIAN_RADIUS-.04),'player in '+j.mode+' at '+me.x.toFixed(2)+','+me.z.toFixed(2)).toBe(true);
 if(j.booked>1){expect(pedestrianClear(m,j.around('mate'),PEDESTRIAN_RADIUS-.04),'mate, '+j.mate.job+' at '+m.x.toFixed(2)+','+m.z.toFixed(2)).toBe(true);expect(gap(me,m),'the two of them').toBeGreaterThan(.42);}
 if(j.line)expect(j.line.through(j.s.cable==='pull'?j.cableSolids():j.site),'cable in '+j.mode).toBeNull();
}
function walk(j:CableJob,way:{x:number;z:number}[],o:{flick?:boolean;most?:number}={}){
 const list=[...way,ENDS[j.far!]];let t=0,back=0,stop=0,flicks=0,peak=0,snags=0;const pulls:number[]=[];
 while(t<(o.most??80)&&j.mode==='pull'){t+=DT;let want={x:0,z:0};if(back>0){back-=DT;const b=j.line!.pts[Math.max(0,j.line!.pts.length-6)],d=gap(b,j.me)||1;want={x:(b.x-j.me.x)/d,z:(b.z-j.me.z)/d};if(j.line!.slack&&back<.6){j.press();flicks++;back=0;}}
  else{while(list.length>1&&gap(list[0],j.me)<.7)list.shift();const d=gap(list[0],j.me)||1;want={x:(list[0].x-j.me.x)/d,z:(list[0].z-j.me.z)/d};if(d<.9&&list.length===1)j.press();if(o.flick&&j.line?.caught&&j.me.speed<.25){stop+=DT;if(stop>1){back=1.4;stop=0;}}}
  j.step(DT,{want});proper(j);if(j.line)peak=Math.max(peak,j.line.strain);if(Math.round(t/DT)%40===0&&j.line)pulls.push(j.line.pull);snags+=j.events.filter(e=>e.cue==='snag').length;j.events=[];}
 return {t,flicks,peak,snags,pulls,home:j.mode!=='pull'};
}
const hug=(j:CableJob,mid:{x:number;z:number}[])=>{const w=j.around('me'),pts=[{x:j.me.x,z:j.me.z},...mid,ENDS[j.far!]],out:{x:number;z:number}[]=[];for(let i=1;i<pts.length;i++)out.push(...pedestrianRoute(pts[i-1],pts[i],w,.3)!.slice(1));return out;};
describe('Cable Crew: the pull',()=>{
 for(const e of ['foh','stage'] as const){
  it('starts at '+e+' and goes home wide with no snag, cable through nothing',()=>{const j=parked(e);j.press();expect(j.mode).toBe('pull');const r=walk(j,wideWay(e,j.s.cx));expect(r.home).toBe(true);expect(r.snags).toBe(0);expect(r.t).toBeGreaterThan(15);expect(r.t).toBeLessThan(36);});
  it('hugging the kit from '+e+' snags, stops you, and a flick frees it',()=>{const mid=e==='foh'?[{x:-4.9,z:20}]:[{x:-4.9,z:20}],stuck=parked(e);stuck.press();const a=walk(stuck,hug(stuck,mid),{most:60});expect(a.snags).toBeGreaterThan(0);expect(a.home).toBe(false);const j=parked(e);j.press();const b=walk(j,hug(j,mid),{flick:true});expect(b.flicks).toBeGreaterThan(0);expect(b.home).toBe(true);});
 }
 it('gets heavier the further it goes',()=>{const j=parked('foh');j.press();const p=walk(j,wideWay('foh',j.s.cx)).pulls;expect(p.at(-3)!).toBeGreaterThan(p[2]*1.8);for(let i=4;i<p.length;i++)expect(p[i]).toBeGreaterThan(p[i-4]*.8);});
 it('comes out of the trunk by exactly what is out on the ground, and stops when it is all out',()=>{const l=new CableLine({x:0,z:0},{x:.2,z:0},6);for(let i=0;i<600;i++)l.step(DT,{x:.2+i*.02,z:0},[]);expect(l.out).toBeLessThanOrEqual(6.01);expect(l.left).toBeLessThan(.3);expect(l.hand.x).toBeLessThan(6.3);let n=0;for(let i=1;i<l.pts.length;i++)n=Math.max(n,gap(l.pts[i-1],l.pts[i]));expect(n).toBeLessThan(PULL.link+.01);});
 it('is heavier with nobody feeding it',()=>{const run=(fed:boolean)=>{const l=new CableLine({x:0,z:0},{x:.2,z:0});for(let i=0;i<120;i++)l.step(DT,{x:.2+i*.03,z:0},[],fed);return l.pull;};expect(run(false)).toBeGreaterThan(run(true)+40);});
 it('never goes through anything, however it is dragged about',()=>{for(let seed=1;seed<=14;seed++){const r=rand(seed*7919),j=parked(seed%2?'foh':'stage',seed%3===0);j.press();expect(j.mode).toBe('pull');let a=r()*7;for(let i=0;i<40*22&&j.mode==='pull';i++){if(i%30===0)a+=(r()-.5)*2.6;if(i%200===199)j.press();if(j.mode!=='pull')break;j.step(DT,{want:{x:Math.sin(a),z:Math.cos(a)}});proper(j);}}},60000);
});
describe('Cable Crew: the whole job',()=>{
 const play=(j:CableJob,most=420,each?:()=>void)=>{const a=new CableAssist();for(let i=0;i<most/DT&&j.s.phase!=='result';i++){const o=a.next(DT,j);expect(o.lost,'crew lost, '+j.mode).toBe(false);if(o.press)j.press();j.step(DT,o.input);proper(j);each?.();j.events=[];}return j;};
 it('the crew do it through the same controls, inside the time, and nobody walks through anything',()=>{let idle=0,most=0;const j=new CableJob({...freshSave(),phase:'push'});play(j,420,()=>{const busy=j.mate.walk.speed>.05||j.mate.feeding||j.mate.low>.2||j.mode==='push'||j.s.lid<1||j.mate.job==='feed';idle=busy?0:idle+DT;most=Math.max(most,idle);});expect(j.s.phase).toBe('result');expect(j.s.time).toBeLessThan(GUESS.gates*.6);expect(score(j.s).stars).toBe(3);expect(j.s.order).toBe('ramps');expect(j.s.pieces.every(p=>p.shut)).toBe(true);expect(most,'the mate standing about').toBeLessThan(2.5);},60000);
 for(const e of ['foh','stage'] as const)it('cable first from '+e+' also works, and is no fault',()=>{const j=parked(e);j.press();expect(walk(j,wideWay(e,j.s.cx)).home).toBe(true);play(j);expect(j.s.order).toBe('cable');expect(j.s.phase).toBe('result');expect(score(j.s).lines).toEqual([]);},60000);
 it('can be taken over at any moment by the crew, and finishes',()=>{for(let k=0;k<8;k++){const r=rand(k*31+5),j=new CableJob({...freshSave(),phase:'push'}),a=new CableAssist();const till=5+k*9;for(let i=0;i<till/DT;i++){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];}let w=r()*7;for(let i=0;i<120;i++){if(i%40===0)w+=r()*3;j.step(DT,{want:{x:Math.sin(w),z:Math.cos(w)},push:{throttle:Math.sin(w),steer:Math.cos(w),side:0}});proper(j);j.events=[];}play(j);expect(j.s.phase,'taken over at '+till+' s').toBe('result');}},120000);
 it('the gates wait until every lid is shut, and it is never a fail',()=>{const j=new CableJob({...freshSave(),phase:'push',time:GUESS.gates-1});let late=false;play(j,420,()=>{late||=j.events.some(e=>e.cue==='late');});expect(late).toBe(true);expect(j.s.phase).toBe('result');const r=score(j.s);expect(r.stars).toBeGreaterThan(0);expect(r.tip).toBeLessThan(GUESS.tip);});
 it('one "next move" is one thing done, not the whole job',()=>{const seen:string[]=[];const j=new CableJob({...freshSave(),phase:'push'});play(j,420,()=>{const m=moveOf(j);if(seen.at(-1)!==m)seen.push(m);});expect(seen).toEqual(['push','piece0','piece1','piece2','piece3','pull','in0','in1','in2','in3','in4']);});
 it('a ramp has to be square and close before it clunks',()=>{const j=parked('stage');j.s.pieces[0].at='slide';j.s.pieces[0].slot=0;const q=slotSpot(j.s.cx,0);Object.assign(j.s.pieces[0],{x:q.x+.5,z:q.z,yaw:SLOT_YAW+.6});j.at=0;j.mode='slide';for(let i=0;i<40;i++)j.step(DT);expect(j.s.pieces[0].at).toBe('slide');for(let i=0;i<200&&j.s.pieces[0].at==='slide';i++){const p=j.s.pieces[0];j.step(DT,{want:{x:Math.sign(q.x-p.x)*Math.min(1,Math.abs(q.x-p.x)*5),z:0},turn:-Math.sign(wrapAngle(p.yaw-SLOT_YAW))} as JobInput);}expect(j.s.pieces[0].at).toBe('laid');});
 it('a cable let go beside the channel is not in',()=>{const j=parked('stage',true);j.press();walk(j,wideWay('stage',j.s.cx));for(let i=0;i<200;i++)j.step(DT);const i=j.nextIn();Object.assign(j.me,j.kneel(i));j.press();for(let k=0;k<200&&(j.mode as string)!=='guide';k++)j.step(DT);expect(j.mode).toBe('guide');expect(Math.abs(j.aside)).toBeGreaterThan(.1);j.press();expect(j.s.pieces[i].in).toBe(false);expect(j.events.some(e=>e.cue==='miss')).toBe(true);});
 it('every way in to the site is clear to walk and the plan adds up',()=>{const w=siteSolids();expect(new Set(w.map(s=>s.id)).size).toBe(w.length);for(const e of Object.values(ENDS))expect(w.every(s=>Math.hypot(s.x-e.x,s.z-e.z)>.9)).toBe(true);expect(slotSpot(0,PIECES-1).z+.51).toBeCloseTo(PATH.z1);expect(SHIFT.booked).toBe(2);expect(other('foh')).toBe('stage');const b=pusherSpot(TRUNK,TRUNK_BODY);expect(pedestrianClear(b,new CableJob(freshSave()).walls())).toBe(true);});
});
describe('Cable Crew: saves',()=>{
 it('opens fresh from nothing, rubbish, and somebody else’s save',()=>{for(const t of [null,'','{','[]','{"v":2}','{"v":1,"phase":"nonsense"}','{"v":1,"phase":"work","start":"moon","trunk":{"x":"a"}}'])expect(['brief','push']).toContain(readSave(t).phase);});
 it('comes back to the same place from any moment, and still finishes',()=>{const j=new CableJob({...freshSave(),phase:'push'}),a=new CableAssist();const saves:string[]=[];for(let i=0;i<300/DT&&j.s.phase!=='result';i++){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];if(i%200===0)saves.push(JSON.stringify(j.s));}
  for(const t of saves){const s:CableSave=readSave(t),k=new CableJob(s),b=new CableAssist();for(let i=0;i<400/DT&&k.s.phase!=='result';i++){const o=b.next(DT,k);if(o.press)k.press();k.step(DT,o.input);k.events=[];}expect(k.s.phase,t.slice(0,120)).toBe('result');expect(k.s.pieces.length).toBe(PIECES);}},120000);
 it('slides round a corner instead of sticking on it',()=>{const w=[{id:'a',x:0,z:1,halfX:.5,halfZ:.5,yaw:0}],q=slip({x:.45,z:.15},{x:0,z:1},w);expect(Math.abs(q.x)).toBeGreaterThan(.2);});
});
describe('Cable Crew: how the two of them move',()=>{
 it('turn like people, never on the spot like a top, all through the job',()=>{const j=new CableJob({...freshSave(),phase:'push'}),a=new CableAssist(),was=[j.me.heading,j.mate.walk.heading],most=[0,0];for(let i=0;i<420/DT&&j.s.phase!=='result';i++){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];[j.me.heading,j.mate.walk.heading].forEach((h,k)=>{const d=Math.abs(Math.atan2(Math.sin(h-was[k]),Math.cos(h-was[k])))/DT;most[k]=Math.max(most[k],d);was[k]=h;});}console.log('fastest turn, rad/s: player '+most[0].toFixed(2)+', mate '+most[1].toFixed(2));expect(Math.max(...most)).toBeLessThan(WALK.turn+.1);},60000);
});
