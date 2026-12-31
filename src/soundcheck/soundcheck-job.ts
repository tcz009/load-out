import {LampHand,aimAt} from '../plant/lamp-focus';
import {CHANNELS,FixTask,HEARD,KnobTask,LIGHT_NAMES,NAMES,PLACE_OF,SEEN,UP,firstStage,fresh,longEnough,stepsOf,type Channel,type Fault,type Place,type Progress,type Stage,type Step} from './soundcheck-plan';
import {LIGHTS,NEAR_ENOUGH,type LampState} from './soundcheck-lights';
import {GROUND,placeFor,type Work} from './soundcheck-stage';
import type {StageWalk} from '../changeover/stage-walk';
import type {StageSound} from './soundcheck-sound';
/** One soundcheck from the first listen to the last level: what is being heard, where the sound man is, and what their
 * hands are on. The screen draws it and passes on touches; the crew buttons play it through the same moves. */
export type Cue='play'|'wrong'|'look'|'take'|'plug'|'mend'|'hot'|'set'|'desk'|'lit'|'done';
export interface Stagehand{me:StageWalk;work:Work;readonly ready:boolean;/** the hand has got to the clamp */readonly onClamp:boolean;readonly lamps:LampState[];take(on:boolean):void;set(f:ReadonlyMap<Channel,Fault>):void;mend(ch:Channel):void;toDesk(lights:boolean):void}
/** What a finger can do at the desk just now. */
export type Choice={act:'listen';ch:Channel}|{act:'fine'}|{act:'fix'};
/** How near is there. */
const THERE=.42;
export class SoundJob{
 readonly steps:Step[];stage:Stage='ask';/** the line being listened to on its own */solo:Channel|null=null;heard=0;task:KnobTask|null=null;/** the fader of the light being looked at */up=0;/** a light in the hands, and a finger on CLAMP */aim:LampHand|null=null;hold=false;fix:FixTask|null=null;note='';noteTime=0;/** already looked at, and found to be all right */readonly looked=new Set<Place>();time=0;/** the game's own sound is off */silent=false;private asked=false;private slipped=false;private think=0;private want=0;
 constructor(readonly p:Progress,private readonly on:Stagehand,private readonly cue:(c:Cue,job:SoundJob)=>void=()=>{}){this.steps=stepsOf(p.day);on.toDesk(this.step.do==='light');this.enter();}
 get step():Step{return this.steps[Math.min(this.p.step,this.steps.length-1)];}
 /** What is wrong with the line of this step. */
 get fault():Fault|null{const s=this.step;return s.do==='ring'||s.do==='light'?null:s.fault;}
 /** Which light this step is about. */
 get lamp():number|null{return this.step.do==='light'?this.step.lamp:null;}
 private get wrongLight(){const s=this.step;return s.do==='light'&&!this.p.mended?s.fault:null;}
 /** The line of this step. A light has none, and nothing asks it. */
 get ch():Channel{const s=this.step;return s.do==='light'?'drums':s.ch;}
 /** Listened to, or looked at, for long enough to say. */
 get judged(){return (this.stage==='ask'||this.stage==='hunt')&&(!!this.solo||this.lamp!==null)&&this.heard>=longEnough(this.step);}
 /** The very first fault there is: the lesson. */
 private get lesson(){return this.p.day===0&&this.p.step===this.steps.findIndex(s=>s.do==='level'&&!!s.fault);}
 /** Whether what is wrong is written down as well: for the lesson, when they ask, after a wrong try, or with the sound off. */
 get told(){return this.lesson||this.asked||this.slipped||this.silent;}
 get canHint(){return this.lamp===null&&!this.told&&!this.p.done&&(this.judged||this.stage==='out');}
 hint(){if(this.canHint){this.asked=true;this.noteTime=0;}}
 get atDesk(){return this.stage==='ask'||this.stage==='hunt'||this.stage==='set';}
 get walking(){return this.stage==='out'||this.stage==='fetch'||this.stage==='carry'||this.stage==='back';}
 /** One move for the crew: up to the next time somebody has to think. */
 get move(){return this.p.step+(this.stage==='ask'||this.stage==='hunt'?'a':this.stage==='set'?'c':this.p.done?'d':'b');}
 private say(t:string,s=4.5){this.note=t;this.noteTime=s;}
 private enter(){
  const s=this.step;this.looked.clear();this.asked=this.slipped=false;this.solo=null;this.heard=0;this.up=0;this.aim=null;this.hold=false;this.fix=null;this.task=null;this.think=0;const f=new Map<Channel,Fault>();
  // Everything that has not been got to yet is as it was found.
  for(const [i,q] of this.steps.entries())if(q.do!=='ring'&&q.do!=='light'&&q.fault&&(i>this.p.step||i===this.p.step&&!this.p.mended)&&(q.do==='level'||i===this.p.step))f.set(q.ch,q.fault);
  this.on.set(f);this.on.take(false);this.steps.forEach((q,i)=>{if(q.do==='light')Object.assign(this.on.lamps[q.lamp],{level:0,fix:null,aim:null,fault:i>this.p.step||i===this.p.step&&!this.p.mended?q.fault:null});});this.lights();this.go(this.p.done?'set':firstStage(s,this.p.mended));if(this.p.done)this.on.work=null;
 }
 private go(to:Stage){
  this.stage=to;this.think=0;this.want=.06;
  if(to==='set'){const s=this.step;if(s.do==='light')return;this.task=new KnobTask(s.do==='ring'?'ring':'level',this.p.step*1.7+this.p.day+1);this.solo=s.ch;this.on.work={kind:'knob',ch:s.ch,turn:this.task.value};}else this.on.work=to==='ask'&&this.lamp!==null?{kind:'fader',lamp:this.lamp,turn:this.up}:null;
 }
 /** The lights as they stand: the ones already done stay on low, the one in hand as far up as its fader. */
 private lights(){this.steps.forEach((q,i)=>{if(q.do!=='light')return;const l=this.on.lamps[q.lamp],now=i===this.p.step&&!this.p.done;l.level=now?this.up:this.p.step>i?this.lamp===null?.5:.22:0;if(now){l.fix=this.fix;l.aim=this.aim?this.aim.aim:l.aim;}l.clamp=now&&this.aim?this.aim.clamp:l.fault==='aim'?0:1;l.turning=now&&!!this.aim&&(this.hold||this.aim.clamp>0);});}
 private wrong(t:string){this.p.mistakes++;this.slipped=true;this.say(t,5.5);this.cue('wrong',this);}
 choose(c:Choice){
  if(this.stage!=='ask'&&this.stage!=='hunt'||this.p.done)return;const s=this.step;if(s.do==='ring')return;
  if(s.do==='light'){if(c.act==='listen'||!this.judged)return;if(c.act==='fine'){if(this.wrongLight){this.wrong('Look again. That is not right yet.');this.heard=0;return;}this.cue('set',this);this.onward();return;}if(!this.wrongLight){this.wrong('Nothing wrong with that one. On to the next.');this.onward();return;}this.go('out');this.on.me.stop();return;}
  if(c.act==='listen'){if(this.stage==='ask'&&c.ch!==s.ch){this.say('One at a time. '+NAMES[s.ch]+' next.');return;}if(this.solo!==c.ch){this.solo=c.ch;this.heard=0;this.cue('play',this);}return;}
  if(!this.solo||!this.judged)return;
  if(c.act==='fine'){if(this.stage==='hunt')return;if(s.fault){this.wrong('Listen again. That is not right yet.');this.heard=0;return;}this.go('set');this.say('');return;}
  if(this.stage==='hunt'&&this.solo!==s.ch){this.wrong(NAMES[this.solo]+' is fine. It is one of the others.');this.solo=null;this.heard=0;return;}
  if(!s.fault){this.wrong('Nothing wrong with that one. Set the level.');this.go('set');return;}
  this.solo=s.ch;this.go('out');this.on.me.stop();
 }
 /** Where there is something to put a hand to from here. */
 get near():Place|null{
  if(!this.walking)return null;const m=this.on.me,s=this.step,open:Place[]=this.stage==='out'?this.lamp!==null?['lamp']:['source','box']:this.stage==='fetch'?['trunk']:this.stage==='carry'?['source']:['desk'];
  let best:Place|null=null,d=THERE;for(const p of open){const q=placeFor(p,s),n=Math.hypot(q.x-m.x,q.z-m.z);if(n<d){d=n;best=p;}}return best;
 }
 /** Every place worth walking to now. */
 get places():Place[]{return this.stage==='out'?this.lamp!==null?['lamp']:(['source','box'] as const).filter(p=>!this.looked.has(p)):this.stage==='fetch'?['trunk']:this.stage==='carry'?['source']:this.stage==='back'?['desk']:[];}
 touch(p:Place|null=this.near){
  if(!p||p!==this.near)return;const s=this.step;this.on.me.stop();
  if(s.do==='light'){if(p==='desk'){this.cue('desk',this);this.p.mended=true;this.onward();}else this.hands();return;}const f=this.fault!;
  if(p==='desk'){this.p.mended=true;this.cue('desk',this);this.go('set');return;}
  if(p==='trunk'){this.on.take(true);this.cue('take',this);this.go('carry');this.say('That one is good. Swap it for the broken one.');return;}
  if(this.stage==='carry'){this.hands();return;}
  if(p!==PLACE_OF[f]){if(!this.looked.has(p)){this.looked.add(p);this.wrong(p==='box'?'Plugged in where it should be. Try the '+NAMES[s.ch].toLowerCase()+' end.':'All good at this end. Try the stage box.');}return;}
  if(f==='crackle'){this.cue('look',this);this.go('fetch');this.say('The lead is broken inside. Get a good one from the trunk.',6);return;}
  this.hands();
 }
 private hands(){
  const l=this.wrongLight;if(this.lamp!==null){if(l==='aim'){this.aim=new LampHand(LIGHTS[this.lamp]);this.hold=false;this.on.work={kind:'aim',lamp:this.lamp};}else{this.fix=new FixTask(l!,null);this.on.work={kind:'light',lamp:this.lamp,task:this.fix};this.want=this.fix.value;}this.stage='fix';this.think=0;this.cue('look',this);return;}
  this.fix=new FixTask(this.fault!,this.ch);this.on.work={kind:'fix',task:this.fix};this.on.take(false);this.stage='fix';this.want=this.fix.value;this.think=0;this.cue('look',this);}
 /** This step is right: the next, or the end of the day. */
 private onward(){const was=this.lamp;this.p.step++;this.p.mended=false;if(this.p.step>=this.steps.length){this.p.step=this.steps.length-1;this.p.done=true;this.on.work=null;this.solo=null;this.lights();this.cue('done',this);return;}this.enter();if(was!==null&&this.lamp===null)this.cue('lit',this);}
 /** The light in the hands, swung by an angle: + to the right and + further down. */
 swing(pan:number,tilt:number){if(this.stage==='fix'&&this.on.ready)this.aim?.swing(pan,tilt);}
 /** `knob` is where the finger is on the pad, 0 to 1. */
 advance(dt:number,knob:number|null){
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.p.done)return;if(this.solo&&(this.stage==='ask'||this.stage==='hunt'))this.heard+=dt;if(knob!==null)this.want=knob;
  this.lights();  if(!this.on.ready)return;
  if(this.stage==='ask'&&this.on.work?.kind==='fader'){this.up+=Math.max(-1.6*dt,Math.min(1.6*dt,this.want-this.up));this.on.work.turn=this.up;if(this.up>=UP)this.heard+=dt;return;}
  if(this.stage==='fix'&&this.aim){if(this.aim.step(dt,this.hold&&this.on.onClamp,NEAR_ENOUGH,this.time)){this.hold=false;this.lights();this.cue('mend',this);this.mendedLight();}return;}
  if(this.stage==='set'&&this.task&&this.on.work?.kind==='knob'){
   const t=this.task,hots=t.hots;t.step(dt,this.want);this.on.work.turn=t.value;if(t.hots>hots){this.p.mistakes++;this.cue('hot',this);}
   if(t.finished){this.cue('set',this);this.onward();}
  }else if(this.stage==='fix'&&this.fix){
   const f=this.fix,at=f.at;f.step(dt,this.want);if(f.at>at){this.cue(f.finished?'mend':'plug',this);if(!f.finished)this.want=f.value;}
   if(f.finished&&this.lamp!==null)this.mendedLight();else if(f.finished){this.p.mended=true;this.on.mend(this.ch);this.go('back');this.fix=null;this.say('');}
  }
 }
 private mendedLight(){const l=this.on.lamps[this.lamp!];this.p.mended=true;l.fault=null;l.fix=null;this.go('back');this.fix=null;this.aim=null;this.say('');}
 /** The value the pad shows. */
 get value(){return this.task&&this.stage==='set'?this.task.value:this.fix?this.fix.value:this.up;}
 get target(){return this.want;}
 /** The crew at it: the same touches a player makes, with a moment to think. False when there is no way through. */
 crew(dt:number):number|null{
  if(this.p.done)return null;this.think+=dt;const s=this.step;
  if(this.stage==='set')return this.task!.best;if(this.stage==='fix'&&this.aim){const h=this.aim,b=aimAt(h.lamp),most=.42*dt,k=(n:number)=>Math.max(-most,Math.min(most,n));if(this.on.ready&&!h.clamp)this.swing(k(b.pan-h.want.pan),k(b.tilt-h.want.tilt));this.hold=this.on.ready&&(h.clamp>0||h.miss<NEAR_ENOUGH.spot*.6);return null;}
  if(this.stage==='fix')return this.fix!.best;if(s.do==='light'&&this.stage==='ask'){if(this.heard>longEnough(s)+.5)this.choose({act:this.wrongLight?'fix':'fine'});return this.think>.5?1:null;}
  if(this.stage==='ask'&&s.do!=='light'){if(!this.solo){if(this.think>.6)this.choose({act:'listen',ch:s.ch});}else if(this.heard>longEnough(s)+.4)this.choose({act:s.do!=='ring'&&s.fault?'fix':'fine'});return null;}
  if(this.stage==='hunt'&&s.do==='band'){if(!this.solo){if(this.think>3)this.choose({act:'listen',ch:s.ch});}else if(this.heard>longEnough(s)+.4){this.choose(this.solo===s.ch?{act:'fix'}:{act:'listen',ch:s.ch});}return null;}
  const to:Place=this.stage==='out'&&this.fault?PLACE_OF[this.fault]:this.places[0],q=placeFor(to,s),m=this.on.me;if(this.near===to&&!m.busy){this.touch(to);return null;}
  if(!m.route){m.goTo(q,{x:q.x+Math.sin(q.yaw),z:q.z+Math.cos(q.yaw)},GROUND);}return null;
 }
 /** What the ears get: everybody who is playing, how loud, and what is wrong with it. */
 plays():Parameters<StageSound['step']>[1]{
  const out:Parameters<StageSound['step']>[1]={},s=this.step,put=(ch:Channel,loud:number,bad=true)=>{if(ch==='voice'){out.keys={loud:loud*.45};return;}const f=bad&&s.do!=='ring'&&s.do!=='light'&&s.ch===ch&&!this.p.mended?this.fault:null;out[ch]={loud,fault:f,mended:this.fix?.mended??0};};
  if(this.p.done){for(const c of ['drums','bass','guitar','keys'] as const)out[c]={loud:.75};return out;}if(s.do==='light')return out;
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
  if(this.stage==='hunt'&&!this.solo)return 'Everybody is playing. Something is not right.';if(!this.solo)return '';if(!this.judged&&(this.stage==='ask'||this.stage==='hunt'))return 'Listening to the '+NAMES[this.solo].toLowerCase()+'…';
  const s=this.step,bad=s.do!=='ring'&&s.do!=='light'&&s.ch===this.solo&&!this.p.mended?s.fault:null;if(!this.told)return NAMES[this.solo]+': listen, and watch the little screen.';return NAMES[this.solo]+': '+(bad?HEARD[bad].toLowerCase():'clear')+'.';
 }
 guide():string{
  if(this.noteTime>0&&this.note)return this.note;if(this.p.done)return 'Lights and sound are ready. The gates can open.';const s=this.step;if(s.do==='light')return this.lightGuide(s.lamp);const n=NAMES[s.ch].toLowerCase();
  switch(this.stage){
   case 'ask':return this.solo?this.sounds+(this.judged?' Right or wrong?':''):'Tap '+NAMES[s.ch].toUpperCase()+' and listen.';
   case 'hunt':return this.solo?this.sounds:this.sounds+' Tap one to hear it alone.';
   case 'out':return NAMES[s.ch]+(this.told?': '+HEARD[this.fault!].toLowerCase():' not right')+'. Go and look at '+(this.looked.size?this.looked.has('box')?'the '+n:'the stage box':'the '+n+', or the stage box')+'.';
   case 'fetch':return 'Get a good lead from the trunk.';case 'carry':return 'Take the good lead to the '+n+'.';
   case 'fix':return this.fix!.move.say;case 'back':return 'That is better. Back to the desk.';
   default:return s.do==='ring'?'Bring '+n+' up on stage as loud as you can. Back off if it howls.':'Set the '+n+' level. Keep it in the green.';}
 }
 private lightGuide(i:number):string{
  const n='The '+LIGHT_NAMES[i].toLowerCase()+' light',f=this.wrongLight,h=this.aim;
  switch(this.stage){
   case 'ask':return this.judged?n+': is it right?':this.up>=UP?'Look where it lands, and what colour it is.':'Lights first. Bring up the '+LIGHT_NAMES[i].toLowerCase()+' light.';
   case 'out':return SEEN[f!]+'. Go to '+n.toLowerCase()+'.';case 'back':return 'That one is right now. Back to the desk.';
   default:return h?h.miss<=NEAR_ENOUGH.ring?h.clamp?'Keep holding CLAMP.':'On the mark. Hold CLAMP.':'Drag to swing the light on to the white cross.':this.fix!.move.say;}
 }
 /** Another day. */
 static next(p:Progress){return fresh(p.day+1);}
}
