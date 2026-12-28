/** Plays a job it knows nothing about: presses the button that it has pressed
 * least often while the job looked like this, so it gets past wrong choices. */
import type {El,Game} from './run';
/** Buttons that leave, undo, start again or only change the view. */
const NOT=/exit|back|close menu|home|shifts|undo|reset|again|replay|restart|start over|camera|view|sound|voice|music|mute|help|plan$|fly|zoom|look|pause|map|guide|creep|horn|drawing|skip|leave|menu|save|share|settings|retry|photo|how to|pace|speed/i;
const ASSIST=/assist|full auto|auto|let the crew|crew do|do it for me/i;
const key=(b:El)=>[...b.getAttributeNames()].filter(a=>/^data-|^value$/.test(a)).map(a=>a+'='+b.getAttribute(a)).join('&')||b.textContent.trim().slice(0,60);
const shown=(b:El)=>{for(let e:El|null=b;e;e=e.parent)if(e.hidden||e.style.display==='none')return false;return true;};
export function robot(options:{never?:RegExp;every?:number;done?:(g:Game)=>boolean}={}){
 const tried=new Map<string,number>();let next=0,quiet=0,last='';const held=new Set<string>();
 return (g:Game,time:number):boolean|void=>{
  const root=g.root!;if(options.done?.(g)??/^(complete|done|finished|result|results)$/.test(root.dataset.phase??root.dataset.step??root.dataset.task??''))return (quiet+=1)>40;
  if(time<next||root.dataset.busy==='true')return;next=time+(options.every??.5);
  const list=root.querySelectorAll('button').filter(b=>!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&shown(b)),text=(b:El)=>key(b)+' '+b.textContent+' '+(b.getAttribute('aria-label')??'');
  const help=list.find(b=>ASSIST.test(text(b))&&!NOT.test(key(b))&&b.getAttribute('aria-pressed')!=='true');
  if(help&&!held.has(key(help)+root.dataset.phase+root.dataset.task+root.dataset.part)){held.add(key(help)+root.dataset.phase+root.dataset.task+root.dataset.part);help.click();return;}
  const can=list.filter(b=>!NOT.test(text(b))&&!ASSIST.test(text(b))&&!options.never?.test(text(b)));if(!can.length)return;
  const looks=can.map(key).join('|')+'§'+root.textContent.replace(/\d+[.:]\d+/g,'').slice(0,400);if(looks!==last)last=looks;
  let best=can[0]!,n=Infinity;for(const b of can){const t=(tried.get(looks+key(b))??0)-(/main|primary/.test(b.className)?.5:0);if(t<n){n=t;best=b;}}
  tried.set(looks+key(best),(tried.get(looks+key(best))??0)+1);best.click();
 };
}
