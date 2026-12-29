import './skip-ending.css';
/** "Skip" while somebody is turning up at the end of a job. It never takes the keyboard, so a held key cannot press it. */
export class SkipEnding{
 private readonly button=document.createElement('button');
 constructor(host:HTMLElement,onSkip:()=>void){this.button.type='button';this.button.className='end-skip';this.button.textContent='Skip ›';this.button.setAttribute('aria-label','Skip the ending');this.button.hidden=true;this.button.addEventListener('click',onSkip);host.append(this.button);}
 set shown(on:boolean){if(this.button.hidden===on)this.button.hidden=!on;}
}
