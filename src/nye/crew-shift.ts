import type {AudioEngine} from '../game/audio';
import {CrewTurn} from '../plant/crew-turn';
/** What a shift with a comms panel and a show desk tells its crew when they have the job. */
export type CrewShift={
 /** The step and how far into it: when this changes, one move is done. */move():string;
 /** Nothing left to do, or something that must play out first. */state():'done'|'wait'|'desk'|'button'|'kit';
 /** The show is on: it runs at its own speed and is never cut short. */showing():boolean;
 /** Seconds since Jim said go; below zero, or null, is too soon. */go():number|null;
 cue():void;/** Take this one piece, or everything open. */kit(all:boolean):void;/** Someone is still on their way. */moving():boolean;
 render():void;root:HTMLElement;audio:AudioEngine;
};
/** The three crew buttons for the pyro shifts. The crew press the comms and the desk
 * just as the player would: after the last line is finished, and on Jim's go. */
export class CrewShiftTurn{
 readonly turn=new CrewTurn();private rest=0;private watched=0;
 constructor(private readonly s:CrewShift,signal:AbortSignal){
  s.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-pt^="crew-"]');if(!b||b.disabled||s.state()==='done')return;const changed=this.turn.press(b.dataset.pt!);this.draw();if(changed)s.render();},{signal});
  // Any of the driving keys takes the job back, as a hand on the stick does.
  window.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^(arrow(up|down|left|right)|[wasd])$/i.test(e.key))this.mine();},{signal});
 }
 get on(){return this.turn.on;}
 /** The player has it again, at once. */
 mine(){if(!this.turn.on)return;this.turn.off();this.draw();this.s.render();}
 draw(){this.turn.draw(this.s.root,this.s.state()==='kit'&&this.s.moving());}
 /** The scene's clock: crew speed while the crew are the only ones at work, never while a show is running. */
 run(dt:number,step:(dt:number)=>void,/** something is in the player's own hands */held:()=>boolean){
  if(this.s.showing()){this.work(dt);step(dt);}else this.turn.run(dt,d=>{this.work(d);step(d);},()=>!held()&&!this.s.showing()&&this.s.moving());
  this.draw();
 }
 private talking(){try{return !!this.s.audio.getVoiceState().currentEvent;}catch{return false;}}
 private work(dt:number){
  if(!this.turn.on)return;const s=this.s,k=s.state();this.rest-=dt;this.watched=s.showing()&&k==='button'?this.watched+dt:0;if(k==='wait')return;
  if(k==='done'||this.turn.over(s.move())){this.turn.off();s.render();return;}
  if(k==='desk'){const go=s.go();if(go!==null&&go>=.02)s.cue();return;}
  if(k==='kit'){s.kit(this.turn.whole);return;}
  if(s.showing()&&this.watched<9)return;
  // On the comms: let the last word finish and everyone get where they are going, but never wait for ever.
  if(this.rest>-20&&(this.rest>0||s.moving()||this.talking()))return;this.rest=1.2;s.cue();
 }
}
