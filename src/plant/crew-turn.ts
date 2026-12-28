import './crew-turn.css';
import {crewBar,crewSpeed,nextCrewSpeed} from '../ui/crew-bar';
import {DRIVE_PAD} from './drive-controls';
/** The driving pad for a job with the three crew buttons: the old single button gives them its place. */
const OLD=/<button[^>]*data-pt="assist".*?<\/button>/;
export const crewPad=(pad=DRIVE_PAD)=>pad.replace(OLD,'');
export const CREW_ROW='<div class="pt-crew"></div>';
/** The longest step the crew are ever moved in one go, however fast they work, so
 * nobody and nothing is carried through something solid at 2x or 3x. */
export const CREW_STEP=1/40;
/** Who has the job: the player, the crew for one move, or the crew for all of it. */
export class CrewTurn{
 private turn:''|'next'|'whole'='';private from:string|null=null;private drawn='';
 get on(){return this.turn!=='';}
 get whole(){return this.turn==='whole';}
 /** The speed only counts while the crew have it. */
 get pace(){return this.on?crewSpeed():1;}
 off(){this.turn='';this.from=null;}
 /** One of the crew buttons, or B. True when who has the job has changed; null when it was not a crew button. */
 press(k:string):boolean|null{
  if(k==='crew-speed'){nextCrewSpeed();return false;}
  if(k==='crew-next'){if(this.on)return false;this.turn='next';this.from=null;return true;}
  if(k==='crew-whole'||k==='assist'){if(this.whole){this.off();return true;}const fresh=!this.on;this.turn='whole';return fresh;}
  return null;
 }
 /** `move` names what the crew are about to do. When one move was asked for and
  * that is over, the job is handed back before the next one starts. */
 over(move:string):boolean{
  if(this.turn!=='next')return false;if(this.from===null){this.from=move;return false;}
  if(this.from===move)return false;this.off();return true;
 }
 /** Runs `seconds` of real time in small steps, quicker while the crew have it.
  * The moment they let go, what is left of the time runs at normal speed. */
 run(seconds:number,step:(dt:number)=>boolean|void){
  let left=seconds;while(left>1e-4){const pace=this.pace,d=Math.min(CREW_STEP,left*pace);if(step(d)===false)return;left-=d/pace;}
 }
 /** Puts the buttons on screen, only when they have changed, keeping the keyboard's place. */
 draw(root:HTMLElement){
  const at=root.querySelector<HTMLElement>('.pt-crew');if(!at)return;const html=crewBar({moving:this.turn==='next',whole:this.whole,ready:true,attr:'data-pt'});if(html===this.drawn)return;
  const had=document.activeElement instanceof HTMLElement&&at.contains(document.activeElement)?document.activeElement.dataset.pt:null;this.drawn=html;at.innerHTML=html;
  if(had){const b=at.querySelector<HTMLButtonElement>('[data-pt="'+had+'"]');(b?.disabled?at.querySelector<HTMLButtonElement>('[data-pt="crew-whole"]'):b)?.focus({preventScroll:true});}
 }
}
