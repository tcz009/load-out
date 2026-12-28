/** Words and markup that are refreshed on a timer, written only when they really change.
 *
 * WebKit (every browser on an iPhone) remembers the exact piece of text a press landed on. If a
 * refresh swaps it for a new copy before the finger lifts, even one with the same words, no click
 * is sent and the press is lost. So: never rewrite what has not changed, and change words inside
 * the text that is already there. */
export function setText(el:Element,words:string):void{
 if(el.textContent===words)return;
 const only=el.firstChild;
 if(only&&only===el.lastChild&&only.nodeType===3)(only as Text).data=words;else el.textContent=words;
}
const written=new WeakMap<Element,string>();
/** The same for markup. Compared with what was last written here, as a browser reads markup back
 * in its own spelling. */
export function setHtml(el:Element,html:string):void{
 if(written.get(el)===html)return;
 written.set(el,html);el.innerHTML=html;
}
