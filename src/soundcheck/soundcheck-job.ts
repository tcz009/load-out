import {CHANNELS,FixTask,HEARD,KnobTask,LISTEN,NAMES,PLACE_OF,firstStage,fresh,stepsOf,type Channel,type Fault,type Place,type Progress,type Stage,type Step} from './soundcheck-plan';
import {GROUND,spotFor,type Work} from './soundcheck-stage';
import type {StageWalk} from '../changeover/stage-walk';
import type {StageSound} from './soundcheck-sound';
/** One soundcheck from the first listen to the last level: what is being heard, where the sound man is, and what their
 * hands are on. The screen draws it and passes on touches; the crew buttons play it through the same moves. */
export type Cue='play'|'wrong'|'look'|'take'|'plug'|'mend'|'hot'|'set'|'desk'|'done';
export interface Stagehand{me:StageWalk;work:Work;readonly ready:boolean;take(on:boolean):void;set(f:ReadonlyMap<Channel,Fault>):void;mend(ch:Channel):void;toDesk():void}
/** What a finger can do at the desk just now. */
export type Choice={act:'listen';ch:Channel}|{act:'fine'}|{act:'fix'};
/** How near is there. */
const THERE=.42;
export class SoundJob{
 readonly steps:Step[];stage:Stage='ask';/** the line being listened to on its own */solo:Channel|null=null;heard=0;task:KnobTask|null=null;fix:FixTask|null=null;note='';noteTime=0;/** already looked at, and found to be all right */readonly looked=new Set<Place>();time=0;/** the game's own sound is off */silent=false;private asked=false;private slipped=false;private think=0;private want=0;
 constructor(readonly p:Progress,private readonly on:Stagehand,private readonly cue:(c:Cue,job:SoundJob)=>void=()=>{}){this.steps=stepsOf(p.day);this.enter();}
 get step():Step{return this.steps[Math.min(this.p.step,this.steps.length-1)];}
 get fault():Fault|null{return this.step.do==='ring'?null:this.step.fault;}
 /** The very first fault there is: the lesson. */
 private get lesson(){return this.p.day===0&&this.p.step===this.steps.findIndex(s=>s.do!=='ring'&&!!s.fault);}
 /** Whether what is wrong is written down as well: for the lesson, when they ask, after a wrong try, or with the sound off. */
 get told(){return this.lesson||this.asked||this.slipped||this.silent;}
 get canHint(){return !this.told&&!this.p.done&&((this.stage==='ask'||this.stage==='hunt')&&!!this.solo&&this.heard>=LISTEN||this.stage==='out');}
 hint(){if(this.canHint){this.asked=true;this.noteTime=0;}}
 get atDesk(){return this.stage==='ask'||this.stage==='hunt'||this.stage==='set';}
 get walking(){return this.stage==='out'||this.stage==='fetch'||this.stage==='carry'||this.stage==='back';}
 /** One move for the crew: up to the next time somebody has to think. */
 get move(){return this.p.step+(this.stage==='ask'||this.stage==='hunt'?'a':this.stage==='set'?'c':this.p.done?'d':'b');}
 private say(t:string,s=4.5){this.note=t;this.noteTime=s;}
 private enter(){
  const s=this.step;this.looked.clear();this.asked=this.slipped=false;this.solo=null;this.heard=0;this.fix=null;this.task=null;this.think=0;const f=new Map<Channel,Fault>();
  // Everything that has not been got to yet is as it was found.
  for(const [i,q] of this.steps.entries())if(q.do!=='ring'&&q.fault&&(i>this.p.step||i===this.p.step&&!this.p.mended)&&(q.do==='level'||i===this.p.step))f.set(q.ch,q.fault);
  this.on.set(f);this.on.take(false);this.go(this.p.done?'set':firstStage(s,this.p.mended));if(this.p.done)this.on.work=null;
 }
 private go(to:Stage){
  this.stage=to;this.think=0;this.want=.06;
  if(to==='set'){const s=this.step;this.task=new KnobTask(s.do==='ring'?'ring':'level',this.p.step*1.7+this.p.day+1);this.solo=s.ch;this.on.work={kind:'knob',ch:s.ch,turn:this.task.value};}else this.on.work=null;
 }
 private wrong(t:string){this.p.mistakes++;this.slipped=true;this.say(t,5.5);this.cue('wrong',this);}
 choose(c:Choice){
  if(this.stage!=='ask'&&this.stage!=='hunt'||this.p.done)return;const s=this.step;if(s.do==='ring')return;
  if(c.act==='listen'){if(this.stage==='ask'&&c.ch!==s.ch){this.say('One at a time. '+NAMES[s.ch]+' next.');return;}if(this.solo!==c.ch){this.solo=c.ch;this.heard=0;this.cue('play',this);}return;}
  if(!this.solo||this.heard<LISTEN)return;
  if(c.act==='fine'){if(this.stage==='hunt')return;if(s.fault){this.wrong('Listen again. That is not right yet.');this.heard=0;return;}this.go('set');this.say('');return;}
  if(this.stage==='hunt'&&this.solo!==s.ch){this.wrong(NAMES[this.solo]+' is fine. It is one of the others.');this.solo=null;this.heard=0;return;}
  if(!s.fault){this.wrong('Nothing wrong with that one. Set the level.');this.go('set');return;}
  this.solo=s.ch;this.go('out');this.on.me.stop();
 }
 /** Where there is something to put a hand to from here. */
 get near():Place|null{
  if(!this.walking)return null;const m=this.on.me,s=this.step,open:Place[]=this.stage==='out'?['source','box']:this.stage==='fetch'?['trunk']:this.stage==='carry'?['source']:['desk'];
  let best:Place|null=null,d=THERE;for(const p of open){const q=spotFor(p,s.ch),n=Math.hypot(q.x-m.x,q.z-m.z);if(n<d){d=n;best=p;}}return best;
 }
 /** Every place worth walking to now. */
 get places():Place[]{return this.stage==='out'?(['source','box'] as const).filter(p=>!this.looked.has(p)):this.stage==='fetch'?['trunk']:this.stage==='carry'?['source']:this.stage==='back'?['desk']:[];}
 touch(p:Place|null=this.near){
  if(!p||p!==this.near)return;const s=this.step,f=this.fault!;this.on.me.stop();
  if(p==='desk'){this.p.mended=true;this.cue('desk',this);this.go('set');return;}
  if(p==='trunk'){this.on.take(true);this.cue('take',this);this.go('carry');this.say('That one is good. Swap it for the broken one.');return;}
  if(this.stage==='carry'){this.hands();return;}
  if(p!==PLACE_OF[f]){if(!this.looked.has(p)){this.looked.add(p);this.wrong(p==='box'?'Plugged in where it should be. Try the '+NAMES[s.ch].toLowerCase()+' end.':'All good at this end. Try the stage box.');}return;}
  if(f==='crackle'){this.cue('look',this);this.go('fetch');this.say('The lead is broken inside. Get a good one from the trunk.',6);return;}
  this.hands();
 }
 private hands(){this.fix=new FixTask(this.fault!,this.step.ch);this.on.work={kind:'fix',task:this.fix};this.on.take(false);this.stage='fix';this.want=this.fix.value;this.think=0;this.cue('look',this);}
 /** `knob` is where the finger is on the pad, 0 to 1. */
 advance(dt:number,knob:number|null){
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.p.done)return;if(this.solo&&(this.stage==='ask'||this.stage==='hunt'))this.heard+=dt;if(knob!==null)this.want=knob;
  if(!this.on.ready)return;
  if(this.stage==='set'&&this.task&&this.on.work?.kind==='knob'){
   const t=this.task,hots=t.hots;t.step(dt,this.want);this.on.work.turn=t.value;if(t.hots>hots){this.p.mistakes++;this.cue('hot',this);}
   if(t.finished){this.cue('set',this);this.p.step++;this.p.mended=false;if(this.p.step>=this.steps.length){this.p.step=this.steps.length-1;this.p.done=true;this.on.work=null;this.solo=null;this.cue('done',this);}else this.enter();}
  }else if(this.stage==='fix'&&this.fix){
   const f=this.fix,at=f.at;f.step(dt,this.want);if(f.at>at){this.cue(f.finished?'mend':'plug',this);if(!f.finished)this.want=f.value;}
   if(f.finished){this.p.mended=true;this.on.mend(this.step.ch);this.go('back');this.fix=null;this.say('');}
  }
 }
 /** The value the pad shows. */
 get value(){return this.task&&this.stage==='set'?this.task.value:this.fix?this.fix.value:0;}
 get target(){return this.want;}
 /** The crew at it: the same touches a player makes, with a moment to think. False when there is no way through. */
 crew(dt:number):number|null{
  if(this.p.done)return null;this.think+=dt;const s=this.step;
  if(this.stage==='set')return this.task!.best;if(this.stage==='fix')return this.fix!.best;
  if(this.stage==='ask'){if(!this.solo){if(this.think>.6)this.choose({act:'listen',ch:s.ch});}else if(this.heard>LISTEN+.4)this.choose({act:s.do!=='ring'&&s.fault?'fix':'fine'});return null;}
  if(this.stage==='hunt'){if(!this.solo){if(this.think>3)this.choose({act:'listen',ch:s.ch});}else if(this.heard>LISTEN+.4){this.choose(this.solo===s.ch?{act:'fix'}:{act:'listen',ch:s.ch});}return null;}
  const to:Place=this.stage==='out'?PLACE_OF[this.fault!]:this.places[0],q=spotFor(to,s.ch),m=this.on.me;if(this.near===to&&!m.busy){this.touch(to);return null;}
  if(!m.route){m.goTo(q,{x:q.x+Math.sin(q.yaw),z:q.z+Math.cos(q.yaw)},GROUND);}return null;
 }
 /** What the ears get: everybody who is playing, how loud, and what is wrong with it. */
 plays():Parameters<StageSound['step']>[1]{
  const out:Parameters<StageSound['step']>[1]={},s=this.step,put=(ch:Channel,loud:number,bad=true)=>{if(ch==='voice'){out.keys={loud:loud*.45};return;}const f=bad&&s.do!=='ring'&&s.ch===ch&&!this.p.mended?this.fault:null;out[ch]={loud,fault:f,mended:this.fix?.mended??0};};
  if(this.p.done){for(const c of ['drums','bass','guitar','keys'] as const)out[c]={loud:.75};return out;}
  const band=s.do==='band';if(this.stage==='set'){const t=this.task!,loud=Math.min(1.35,.12+.88*t.value/Math.max(.2,t.centre));if(band)for(const c of CHANNELS)if(c!=='voice'&&c!==s.ch)put(c,.45);put(s.ch,loud);return out;}
  if(band&&!(this.stage==='hunt'&&this.solo)){for(const c of CHANNELS)if(c!=='voice')put(c,c===s.ch?.95:.5);return out;}
  if(this.solo)put(this.solo,.95);return out;
 }
 /** How hard it is howling. */
 get howl(){const t=this.task;return t&&this.stage==='set'&&t.kind==='ring'?Math.max(0,Math.min(1,(t.off/t.rule.near-1.1)/1.4)):0;}
 /** Who is seen to play. */
 get players():Set<Channel>{const s=new Set<Channel>(Object.keys(this.plays()) as Channel[]);if(this.solo==='voice')s.add('voice');return s;}
 /** In words, what can be heard. */
 get sounds():string{
  if(this.stage==='hunt'&&!this.solo)return 'Everybody is playing. Something is not right.';if(!this.solo)return '';if(this.heard<LISTEN&&(this.stage==='ask'||this.stage==='hunt'))return 'Listening to the '+NAMES[this.solo].toLowerCase()+'…';
  const s=this.step,bad=s.do!=='ring'&&s.ch===this.solo&&!this.p.mended?s.fault:null;if(!this.told)return NAMES[this.solo]+': listen, and watch the little screen.';return NAMES[this.solo]+': '+(bad?HEARD[bad].toLowerCase():'clear')+'.';
 }
 guide():string{
  if(this.noteTime>0&&this.note)return this.note;const s=this.step,n=NAMES[s.ch].toLowerCase();if(this.p.done)return 'Every line is good. The gates can open.';
  switch(this.stage){
   case 'ask':return this.solo?this.sounds+(this.heard<LISTEN?'':' Right or wrong?'):'Tap '+NAMES[s.ch].toUpperCase()+' and listen.';
   case 'hunt':return this.solo?this.sounds:this.sounds+' Tap one to hear it alone.';
   case 'out':return NAMES[s.ch]+(this.told?': '+HEARD[this.fault!].toLowerCase():' not right')+'. Go and look at '+(this.looked.size?this.looked.has('box')?'the '+n:'the stage box':'the '+n+', or the stage box')+'.';
   case 'fetch':return 'Get a good lead from the trunk.';case 'carry':return 'Take the good lead to the '+n+'.';
   case 'fix':return this.fix!.move.say;case 'back':return 'That is better. Back to the desk.';
   default:return s.do==='ring'?'Bring '+n+' up on stage as loud as you can. Back off if it howls.':'Set the '+n+' level. Keep it in the green.';}
 }
 /** Another day. */
 static next(p:Progress){return fresh(p.day+1);}
}
