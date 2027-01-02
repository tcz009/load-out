import './glass-controls.css';
/** See-through controls. They light up under a thumb and fade again, the buttons round the edge step back while you
 * drive, what to do next shrinks to one line once it has been read, and the three crew buttons fold into one.
 * A job switches it on with one line; nothing it draws itself is changed. Only looks: every button keeps its full size
 * for a thumb, and a warning never fades. */
export const GLASS={/** ms bright for somebody who has just started driving */fresh:6000,/** ms of driving before the edge steps back */quiet:900,/** ms after letting go before it is back */back:700,/** ms it stays after a tap on the picture */tap:3000,/** ms words stay big */read:4500,/** ms the crew buttons stay open untouched */crew:6000} as const;
const HANDS='.pt-stick,.pt-zone,[data-pt-hold],.ff-stick,.ff-drive-zone,[data-ff-hold],.ws-stick,.sp-stick,.sp-spray,.vt-dpad button';
/** The row with Back and VIEW in it, which also gets the Crew button, and the lines that say what to do now. A job whose
 * words and crew buttons stand beside the picture, not on it, leaves them out: only what is on the picture turns to glass. */
export type GlassParts={head?:string;/** the job has no crew buttons to fold */solo?:boolean;words?:readonly string[];/** who has the job is written here, when the pad is a part of a bigger screen */who?:HTMLElement};
/** The screen most driven jobs share. */
export const PIT_GLASS:GlassParts={head:'.pt-head',words:['.pt-step']};
export class GlassControls{
 private timers=new Map<string,number>();private hands=new Set<number|string>();private read:MutationObserver;private turn:MutationObserver;private said='';private readonly who:HTMLElement;private readonly fold=document.createElement('button');
 constructor(private readonly root:HTMLElement,parts:GlassParts,signal:AbortSignal){
  const head=parts.head?root.querySelector(parts.head):null;
  const who=this.who=parts.who??root,d=root.dataset;root.classList.add('glass');Object.assign(d,{glassNew:'true',awake:'true',words:'fresh',crewOpen:'false'});
  Object.assign(this.fold,{type:'button',className:'glass-crew',textContent:'Crew'});this.fold.setAttribute('aria-expanded','false');this.fold.setAttribute('aria-label','Crew help');
  if(head&&!parts.solo)this.place(head.firstElementChild!);
  this.fold.addEventListener('click',()=>this.open(d.crewOpen!=='true'),{signal});
  who.addEventListener('pointerdown',e=>{
   const t=e.target as HTMLElement;if(t.closest(HANDS)){this.hold(e.pointerId);return;}
   if(t.closest('.pt-crew,.crew-bar'))this.open(true);else if(t!==this.fold)this.open(false);
   // A tap anywhere else brings everything back for a look. Not the words when a button is pressed: they would push it out from under the thumb.
   d.awake='true';if(!t.closest('button')){d.words='fresh';this.later('words',GLASS.tap,()=>this.shrink());}this.stop('awake');if(this.hands.size)this.later('awake',GLASS.tap,()=>{if(this.hands.size)d.awake='false';});
  },{signal,capture:true});
  for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,e=>this.loose(e.pointerId),{signal});
  window.addEventListener('keydown',e=>{if(/^(Arrow|Key[WASDRF]$)/.test(e.code)&&!e.repeat&&d.driving!=='false')this.hold(e.code);},{signal});
  window.addEventListener('keyup',e=>this.loose(e.code),{signal});window.addEventListener('blur',()=>{for(const h of [...this.hands])this.loose(h);},{signal});
  const lines=(parts.words??[]).flatMap(w=>[...root.querySelectorAll<HTMLElement>(w)]),now=()=>lines.map(l=>l.textContent).join('|');this.said=now();
  this.read=new MutationObserver(()=>{const says=now();if(says===this.said)return;this.said=says;d.words='fresh';this.later('words',GLASS.read,()=>this.shrink());});for(const l of lines)this.read.observe(l,{childList:true,characterData:true,subtree:true});
  this.later('words',GLASS.read,()=>this.shrink());
  // While the crew have it the buttons stay out: one of them gives you the job back. The job writes who has it on every frame, so only a change counts.
  let had=this.crewHas();this.turn=new MutationObserver(()=>{const has=this.crewHas();if(has===had)return;had=has;if(!has)this.later('crew',GLASS.crew/3,()=>this.open(false));else this.open(true);});this.turn.observe(who,{attributes:true,attributeFilter:['data-turn']});
  signal.addEventListener('abort',()=>{this.read.disconnect();this.turn.disconnect();for(const k of [...this.timers.keys()])this.stop(k);});
 }
 /** Puts the Crew button in after something on screen; a job that draws its screen afresh calls this each time. */
 place(after:Element){this.root.classList.add('glass-folds');after.after(this.fold);this.open(false);}
 private stop(k:string){const t=this.timers.get(k);if(t!==undefined){window.clearTimeout(t);this.timers.delete(k);}}
 private later(k:string,ms:number,f:()=>void){this.stop(k);this.timers.set(k,window.setTimeout(()=>{this.timers.delete(k);f();},ms));}
 private crewHas(){return ['next','whole'].includes(this.who.dataset.turn??'');}
 private shrink(){this.root.dataset.words='small';}
 private hold(h:number|string){
  const d=this.root.dataset;this.hands.add(h);if(d.glassNew==='true'&&!this.timers.has('new'))this.later('new',GLASS.fresh,()=>{d.glassNew='false';});
  this.later('awake',GLASS.quiet,()=>{if(this.hands.size)d.awake='false';});
 }
 private loose(h:number|string){if(!this.hands.delete(h)||this.hands.size)return;this.later('awake',GLASS.back,()=>{this.root.dataset.awake='true';});}
 private open(on:boolean){
  const d=this.root.dataset;if(!on&&this.crewHas())return;d.crewOpen=String(on);this.fold.setAttribute('aria-expanded',String(on));
  if(on)this.later('crew',GLASS.crew,()=>this.open(false));else this.stop('crew');
 }
}
