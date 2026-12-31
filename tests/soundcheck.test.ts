import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {afterAll,afterEach,beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import type {AudioEngine} from '../src/game/audio';
import {CREW_SKINS} from '../src/render/crew-skin';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {handsOf} from '../src/hoists/truss-cast';
import {SoundJob} from '../src/soundcheck/soundcheck-job';
import {GROUND,PLAYERS,SOLIDS,STOOL,SoundStage,V,type SoundArt,type SoundModels} from '../src/soundcheck/soundcheck-stage';
import {CrewTurn} from '../src/plant/crew-turn';
import {CREW_PLACES} from '../src/game/crew-chat';
import {CREW_VOICE_LINES} from '../src/game/crew-speakers';
import {LIGHTS,NEAR_ENOUGH} from '../src/soundcheck/soundcheck-lights';
import {found,miss,aimAt,AIM_LIMIT} from '../src/plant/lamp-focus';
import {CHANNELS,DAY_COUNT,LOOK,FixTask,HANDS,HOLES,KnobTask,LISTEN,PLACE_OF,SAVE_KEY,WRONG_HOLE,firstStage,fresh,holeAt,loadProgress,saveProgress,stepsOf,type Fault} from '../src/soundcheck/soundcheck-plan';
import {BPM,HITS,LOOP,LOOKS,RATE,clean,look,spoilt} from '../src/soundcheck/soundcheck-sound';
const DT=1/60;
describe('the job',()=>{
 it('has every light within reach of its mark, and the ones that point wrong a long way off it',()=>{
  for(const l of LIGHTS){const a=aimAt(l);expect(Math.abs(a.pan)).toBeLessThan(AIM_LIMIT.pan);expect(a.tilt).toBeGreaterThan(AIM_LIMIT.low);expect(a.tilt).toBeLessThan(AIM_LIMIT.high);}
  for(let day=0;day<DAY_COUNT;day++)for(const s of stepsOf(day))if(s.do==='light'&&s.fault==='aim')expect(miss(LIGHTS[s.lamp],found(LIGHTS[s.lamp])),'light '+s.lamp).toBeGreaterThan(NEAR_ENOUGH.ring*2.5);
 });
 it('has every kind of fault every day, never the same one twice running, and something to hear in all of them',()=>{
  for(let day=0;day<DAY_COUNT;day++){const steps=stepsOf(day),faults=steps.flatMap(s=>s.do==='ring'||s.do==='light'||!s.fault?[]:[s.fault]);expect(steps.filter(s=>s.do==='level').map(s=>s.ch)).toEqual(CHANNELS);expect(new Set(faults).size,'day '+day).toBe(4);expect(faults).toHaveLength(7);
   expect(steps.findIndex(s=>s.do!=='light'),'lights first').toBe(4);expect(steps.slice(4).every(s=>s.do!=='light')).toBe(true);expect(steps.filter(s=>s.do==='light'&&s.fault)).toHaveLength(2);expect(steps.some(s=>s.do==='light'&&s.fault==='aim')).toBe(true);
   for(const s of steps)if(s.do!=='ring'&&s.do!=='light'&&s.fault==='thin')expect(s.ch,'only the drums have a mic out there to turn').toBe('drums');for(const s of steps)if(s.do==='band')expect(s.ch).not.toBe('voice');}
  expect(HOLES[WRONG_HOLE]).toBeNull();expect(PLACE_OF.dead).toBe('box');
 });
 it('sets a level four times as fast at crew speed 4, and in as few pictures as that allows on a slow machine',()=>{
  const real=(speed:number,picture:number)=>{vi.stubGlobal('localStorage',{getItem:()=>String(speed),setItem:()=>{}});const turn=new CrewTurn();turn.press('crew-whole');const t=new KnobTask('level',3);let n=0;while(!t.finished&&n<9999){n++;turn.run(picture,d=>{t.step(d,t.best);return !t.finished;});}vi.unstubAllGlobals();expect(t.hots).toBe(0);return {seconds:n*picture,pictures:n};};
  const one=real(1,1/60),four=real(4,1/60),slow=real(1,.3),quick=real(4,.3);process.stderr.write('level: '+one.seconds.toFixed(1)+' s at 1x, '+four.seconds.toFixed(1)+' s at 4x; slow machine '+slow.pictures+' pictures at 1x, '+quick.pictures+' at 4x\n');
  expect(one.seconds/four.seconds).toBeGreaterThan(3.8);expect(slow.pictures/quick.pictures).toBeGreaterThan(3);
 });
 it('is won by good hands, by a slow thumb too, and never by leaving it alone',()=>{
  let all=0;for(const kind of ['level','ring'] as const)for(let seed=1;seed<20;seed+=1.7){
   const t=new KnobTask(kind,seed);let s=0;while(!t.finished&&s<60){t.step(DT,t.best);s+=DT;}expect(t.hots).toBe(0);expect(s).toBeLessThan(HANDS[kind].seconds+2);
   const slow=new KnobTask(kind,seed),seen:number[]=[];let q=0;while(!slow.finished&&q<60){seen.push(slow.best);slow.step(DT,seen[Math.max(0,seen.length-20)]);q+=DT;}expect(slow.finished,kind+seed).toBe(true);all=Math.max(all,q);
   const idle=new KnobTask(kind,seed);for(let i=0;i<60*60;i++)idle.step(DT,idle.value);expect(idle.finished).toBe(false);const loud=new KnobTask(kind,seed);for(let i=0;i<120;i++)loud.step(DT,1);expect(loud.hots).toBe(1);
  }expect(all).toBeLessThan(24);
 });
 it('mends each fault with the hands, and only by doing it',()=>{
  for(const f of ['thin','buzz','crackle','dead'] as const satisfies readonly Fault[])for(const ch of ['drums','keys'] as const){const t=new FixTask(f,ch);expect(t.mended).toBe(0);const idle=new FixTask(f,ch);for(let i=0;i<999;i++)idle.step(DT,idle.value);expect(idle.finished).toBe(false);let s=0;while(!t.finished&&s<30){t.step(DT,t.best);s+=DT;}expect(t.finished,f).toBe(true);expect(t.mended).toBe(1);expect(s).toBeGreaterThan(1);}
  /* past the mark is not right either */const t=new FixTask('thin','drums');for(let i=0;i<600;i++)t.step(DT,1);expect(t.finished).toBe(false);expect(Math.min(...HOLES.slice(1).map((_,i)=>holeAt(i+1)-holeAt(i)))).toBeGreaterThan(.09);
 });
 describe('kept on this phone',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('carries on from the same step, and a finished day starts the next',()=>{
   const kept=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v)});expect(loadProgress()).toEqual(fresh());
   const p={...fresh(1),step:3,mended:true,mistakes:2};saveProgress(p);expect(loadProgress()).toEqual(p);expect(firstStage(stepsOf(1)[6],true)).toBe('set');saveProgress({...p,done:true});expect(loadProgress()).toEqual(fresh(2));
   for(const bad of ['nonsense','{"day":0,"step":99,"mistakes":0}','{"day":-1}'])kept.set(SAVE_KEY,bad),expect(loadProgress().step).toBe(0);
  });
 });
 it('says only lines the crew really have',()=>{for(const id of Object.values(CREW_PLACES.soundcheck.lines))expect(CREW_VOICE_LINES[id],id).toBeTruthy();});
});
/** How much of a sound lies between two pitches, by looking at 1/3 second of it at a time. */
function band(a:Float32Array,from:number,to:number){let sum=0;for(let f=from;f<to;f*=1.1){for(let s=0;s+10000<a.length;s+=40000){let re=0,im=0;for(let i=0;i<10000;i++){const w=2*Math.PI*f*i/RATE,h=.5-.5*Math.cos(2*Math.PI*i/10000);re+=a[s+i]*h*Math.cos(w);im+=a[s+i]*h*Math.sin(w);}sum+=re*re+im*im;}}return Math.sqrt(sum);}
const rms=(a:Float32Array)=>Math.sqrt(a.reduce((n,v)=>n+v*v,0)/a.length),db=(a:number,b:number)=>20*Math.log10(a/b);
describe('the sound of it',()=>{
 const lines=['drums','bass','guitar','keys'] as const;
 it('goes round without a click, in time, with nothing clipped',()=>{
  expect(LOOP).toBeCloseTo(8*60/BPM);for(const ch of lines)for(const f of [null,'thin','buzz','crackle'] as const){const a=f?spoilt(ch,f):clean(ch);let most=0,peak=0;for(let i=1;i<a.length;i++)most=Math.max(most,Math.abs(a[i]-a[i-1]));for(const v of a)peak=Math.max(peak,Math.abs(v));expect(a.length).toBe(Math.round(LOOP*RATE));expect(a.every(Number.isFinite)).toBe(true);expect(peak,ch+f).toBeLessThanOrEqual(1);expect(Math.abs(a[0]-a[a.length-1]),ch+f+' join').toBeLessThanOrEqual(Math.max(.05,most));}
  for(const ch of lines)for(const b of HITS[ch])expect(b).toBeLessThan(8);
 });
 it('makes each fault sound like what it is',()=>{
  const said:string[]=[];for(const ch of lines){const good=clean(ch),thin=spoilt(ch,'thin'),buzz=spoilt(ch,'buzz'),crackle=spoilt(ch,'crackle');
   const body=db(band(thin,60,300)/band(thin,1200,4000),band(good,60,300)/band(good,1200,4000));expect(body,ch+' thin has lost its body').toBeLessThan(-12);expect(db(rms(thin),rms(good)),ch+' and is quiet').toBeLessThan(-8);
   /* between the notes a good line is still; a buzzing one is not */const hum=(a:Float32Array)=>band(a,748,754)/band(a,770,790);expect(hum(buzz),ch+' hums').toBeGreaterThan(hum(good)*2);
   const holes=(a:Float32Array)=>{let n=0;for(let i=0;i<a.length;i+=320)if(rms(a.subarray(i,i+320))<rms(good)*.05&&rms(good.subarray(i,i+320))>rms(good)*.2)n++;return n*.01;};expect(holes(crackle),ch+' drops out').toBeGreaterThan(holes(good));expect(rms(spoilt(ch,'dead'))).toBe(0);
   said.push(ch+' body '+body.toFixed(0)+' dB, quieter by '+db(rms(good),rms(thin)).toFixed(0)+' dB, hum x'+(hum(buzz)/hum(good)).toFixed(1)+', gone '+holes(crackle).toFixed(2)+' s of '+LOOP+', loud '+db(rms(good),1).toFixed(0)+' dB');}process.stderr.write(said.join('\n')+'\n');
 },120000);
});
const glb=async(url:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+url.replace(/^(\.?\/)+/,''),import.meta.url))),'');
const quiet={getCrewPlaybackState:()=>null,getVoiceState:()=>({busy:false,active:false,currentEvent:null}),requestVoice:()=>null,stopVoice(){},playYard:async()=>true} as unknown as AudioEngine;
describe('with the sound off',()=>{
 it('each fault has its own look on the little screens, a long way from a good line and from the other three',()=>{
  /* what an eye gets from a second or so of bars: how tall, how low they fall, and how often they are cut to nothing */const seen=(a:Float32Array)=>{let tall=0,flat=0;const all=[...a].sort((p,q)=>p-q);for(let i=0;i<LOOKS;i++){tall+=a[i]/LOOKS;if(a[i]<.02)flat+=1/LOOKS;}return {tall,low:all[Math.floor(LOOKS*.1)],peak:all[Math.floor(LOOKS*.95)],flat};};
  for(const ch of ['drums','bass','guitar','keys'] as const){const good=seen(look(ch,null)),thin=seen(look(ch,'thin')),buzz=seen(look(ch,'buzz')),crackle=seen(look(ch,'crackle')),dead=seen(look(ch,'dead'));process.stderr.write(ch+' '+[good,thin,buzz,crackle].map(o=>Object.values(o).map(v=>v.toFixed(2)).join('/')).join('  ')+'\n');
   expect(good.peak,ch).toBeGreaterThan(.3);expect(thin.peak,ch+' thin is short').toBeLessThan(good.peak*.4);expect(thin.peak,ch+' but there').toBeGreaterThan(.05);expect(buzz.low,ch+' buzz never falls').toBeGreaterThan(good.low+.25);expect(crackle.flat,ch+' crackle has holes').toBeGreaterThan(good.flat+.12);expect(dead.peak).toBe(0);}
 });
});
describe('the stage and everybody on it',()=>{
 let art:SoundArt,people:SoundModels;
 beforeAll(async()=>{
  const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:64,height:64,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});vi.stubGlobal('document',{createElement:blank,createElementNS:blank});
  vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(url=>glb(url));const {loadSoundcheck}=await import('../src/soundcheck/soundcheck-stage');const l=await loadSoundcheck();art=l.art as SoundArt;people=l.people;expect(Object.keys(CREW_SKINS)).toContain('sound');
 },60000);
 afterAll(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
 const deg=(r:number)=>r*180/Math.PI;
 /** The whole day by the crew, thirty pictures a second, with everything about the bodies written down. */
 function day(n:number,bad=false){const DT=1/30;
  const stage=new SoundStage(art,people,quiet,false),job=new SoundJob(fresh(n),stage,c=>{if(c==='done')stage.finish();}),most:Record<string,number>={},where:Record<string,string>={},see=(k:string,v:number,w:string)=>{if(v>(most[k]??0)){most[k]=v;where[k]=w;}},stages:Record<string,number>={};
  const cam=new T.PerspectiveCamera(50,.5,.1,100);let t=0,yaw=stage.me.heading,x=stage.me.x,z=stage.me.z;const foot:Record<'L'|'R',T.Vector3|null>={L:null,R:null};
  while(t<480&&!(job.p.done&&stage.over)){
   t+=DT;stages[job.stage]=(stages[job.stage]??0)+DT;const knob=job.crew(DT);stage.playing=job.players;stage.at+=DT;if(knob===null&&!job.aim)job.hold=false;job.advance(DT,knob);if(bad&&job.stage==='set')stage.me.heading+=.5;stage.step(DT,{x:0,z:0});stage.draw(DT,cam,800,job.p.done);
   const tag=job.stage+' '+(job.p.step)+(job.fix?' '+job.fix.fault+' '+job.fix.ch+' '+job.fix.value.toFixed(2):job.aim?' aim':'')+' '+t.toFixed(1);
   see('turn',Math.abs(deg(Math.atan2(Math.sin(stage.me.heading-yaw),Math.cos(stage.me.heading-yaw))))/DT,tag);yaw=stage.me.heading;see('pace',Math.hypot(stage.me.x-x,stage.me.z-z)/DT,tag);x=stage.me.x;z=stage.me.z;
   if(!pedestrianClear({x,z},GROUND,stage.work||stage.me.speed<.05?.14:.2))see('inside',1,tag);
   for(const p of [{who:'sound' as const},...PLAYERS]){const sk=stage.bodies[p.who].skin,h=handsOf(sk);if(p.who==='sound'&&!stage.ready)continue;if(t<2)continue;const k=p.who==='sound'?'sound '+(job.fix?job.fix.fault+' '+(job.fix.ch??'light'):job.aim?'aim':job.lamp!==null?'fader':stage.carrying?'carry':'knob'):p.who;for(const i of [0,1]){see(k+' gap '+'RL'[i],h.gap[i],tag);see(k+' bend '+'RL'[i],deg(h.bend[i]),tag);}}
   if(t>2){const d=PLAYERS.find(p=>p.plays.includes('drums'))!,sk=stage.bodies[d.who].skin,on=(n:string)=>sk.root.getObjectByName(n)!.getWorldPosition(V()),want=(sk as unknown as {targets:Record<'L'|'R',{at:T.Vector3}>}).targets;for(const k of ['L','R'] as const)see('drummer boot off '+k,on('foot'+k).distanceTo(want[k].at),tag);
    const hips=on('thighL').add(on('thighR')).multiplyScalar(.5);see('drummer off the stool',Math.abs(hips.y-STOOL.top-.1)+Math.max(0,Math.hypot(hips.x-STOOL.x,hips.z-STOOL.z)-.1),tag);}
   const g=stage.bodies.sound.skin as unknown as {feet:Record<'L'|'R',{down:boolean}>;targets:Record<'L'|'R',{at:T.Vector3}>;phase:number};for(const [i,c] of (['L','R'] as const).entries()){const u=(((g.phase+i*.5)%1)+1)%1,p=g.targets[c].at;if(g.feet[c].down&&u>.12&&u<.38){if(foot[c])see('slide',Math.hypot(p.x-foot[c]!.x,p.z-foot[c]!.z)/DT,tag);foot[c]=p.clone();}else foot[c]=null;}
  }
  stage.dispose();return {t,most,where,stages,job};
 }
 it('gives the answer in words for the lesson, when asked, after a wrong try or with the sound off, and never before',()=>{
  const at=(day:number,line:number)=>{const step=line+4;const stage=new SoundStage(art,people,quiet,true),job=new SoundJob({...fresh(day),step},stage);const hear=(ch:'drums'|'bass'|'guitar'|'keys')=>{job.choose({act:'listen',ch});for(let i=0;i<200;i++)job.advance(DT,null);return job.guide();};return {job,hear,end:()=>stage.dispose()};};
  let o=at(0,0);expect(o.hear('drums')).toContain('thin');expect(o.job.canHint).toBe(false);o.end();o=at(0,1);expect(o.hear('bass')).not.toMatch(/buzz|clear/);expect(o.job.canHint).toBe(true);o.job.hint();expect(o.job.guide()).toContain('buzz');o.end();
  /* a good line keeps quiet the same way, or the button itself would tell */o=at(0,2);expect(o.hear('guitar')).not.toMatch(/clear/);expect(o.job.canHint).toBe(true);o.end();o=at(1,0);expect(o.hear('drums')).not.toMatch(/crackl/);o.job.choose({act:'fine'});expect(o.job.p.mistakes).toBe(1);o.job.noteTime=0;expect(o.hear('drums')).toContain('crackling');o.end();o=at(1,0);o.job.silent=true;expect(o.hear('drums')).toContain('crackling');o.end();
 });
 /** Somebody new to it, with a thumb a third of a second behind, two seconds to read and press, and two wrong tries in the band. */
 function person(n:number){
  let lit=0;const DT=1/40,stage=new SoundStage(art,people,quiet,false),p=fresh(n);let ended=false,t=0;const job=new SoundJob(p,stage,c=>{if(c==='lit')lit=t;if(c==='done'){ended=true;stage.finish();}}),lag:number[]=[];let idle=0,was='';
  while(t<1500&&!(ended&&stage.over)){t+=DT;const s=job.step,key=job.stage+p.step+job.solo;if(key!==was){was=key;idle=0;}idle+=DT;let knob:number|null=null;
   if(job.aim){/* a thumb that swings it over in four seconds or so, then holds */if(idle>1.5){const h=job.aim,b=aimAt(h.lamp),k=(n:number)=>Math.max(-.16*DT,Math.min(.16*DT,n));if(!h.clamp)job.swing(k(b.pan-h.want.pan),k(b.tilt-h.want.tilt));job.hold=h.clamp>0||h.miss<NEAR_ENOUGH.spot;}}
   else if(s.do==='light'&&job.stage==='ask'){if(job.heard>LOOK+1.5)job.choose({act:s.fault&&!p.mended?'fix':'fine'});else if(idle>1.5)knob=1;}
   else if(job.stage==='set'||job.stage==='fix'){lag.push(job.stage==='set'?job.task!.best:job.fix!.best);if(idle>1.5)knob=lag[Math.max(0,lag.length-14)];else lag.length=0;}
   else if(job.stage==='ask'){if(!job.solo){if(idle>2)job.choose({act:'listen',ch:job.ch});}else if(job.heard>LISTEN+2)job.choose({act:job.fault?'fix':'fine'});}
   else if(job.stage==='hunt'){const order=[...CHANNELS.filter(c=>c!=='voice'&&c!==job.ch).slice(0,2),job.ch],i=job.solo?order.indexOf(job.solo):-1;if(!job.solo&&idle>4||i>=0&&i<2&&job.heard>LISTEN+1)job.choose({act:'listen',ch:order[i+1]});else if(i===2&&job.heard>LISTEN+2)job.choose({act:'fix'});}
   else if(!ended){if(idle>1.8||stage.me.route){/* a stick is not as straight as the crew: they stand still one step in five */if(Math.floor(t*2)%5||!stage.me.route)job.crew(DT);else{t+=0;}}}
   stage.playing=job.players;stage.at+=DT;job.advance(DT,knob);if(job.walking&&stage.me.route&&Math.floor(t*2)%5===0){stage.bodies;continue;}stage.step(DT,{x:0,z:0});}
  stage.dispose();return {t,lit,done:p.done,slips:p.mistakes};
 }
 it('takes somebody new under eight minutes a day, about a minute and a half of it on the lights',()=>{for(const n of [0]){const r=person(n);process.stderr.write('by hand, day '+(n+1)+': '+(r.t/60).toFixed(1)+' min, lights '+r.lit.toFixed(0)+' s, slips '+r.slips+'\n');expect(r.done).toBe(true);expect(r.t/60).toBeGreaterThan(5);expect(r.t/60).toBeLessThan(8);expect(r.lit).toBeGreaterThan(40);expect(r.lit).toBeLessThan(110);}},300000);
 it('plays right through every day, hands on what they hold, feet still, and nobody through anything',()=>{
  for(const p of PLAYERS)expect(pedestrianClear(p,GROUND.filter(g=>g.id!==p.who),.12),p.who+' stands clear').toBe(true);
  for(let n=0;n<DAY_COUNT;n++){const r=day(n);process.stderr.write('\nday '+n+' '+r.t.toFixed(0)+' s '+Object.entries(r.stages).map(([k,v])=>k+' '+v.toFixed(0)).join(', ')+'\n'+Object.entries(r.most).map(([k,v])=>'  '+k+' '+v.toFixed(3)+' @'+r.where[k]).join('\n')+'\n');
   expect(r.job.p.done).toBe(true);expect(r.job.p.mistakes).toBe(0);const top=(k:string)=>Math.max(...Object.entries(r.most).filter(([q])=>q.includes(k)).map(q=>q[1]));expect(top(' gap ')).toBeLessThan(.05);expect(top(' bend ')).toBeLessThan(56);expect(top('drummer boot')).toBeLessThan(.03);expect(r.most['drummer off the stool']??0).toBeLessThan(.03);expect(r.most.turn).toBeLessThan(300);expect(r.most.pace).toBeLessThan(2.2);expect(r.most.slide).toBeLessThan(.12);expect(r.most.inside??0).toBe(0);}
 },300000);
});
 void SOLIDS;void V;
