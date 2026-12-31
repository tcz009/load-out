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
const lists=new WeakMap<Element,Map<string,{html:string;node:Element}>>();
/** The same for a block whose pieces come and go. Each piece has a name and is one element. A piece that is still wanted
 * and still the same stays where it is, so a finger on one button does not notice that another one has changed. */
export function setList(el:Element,pieces:readonly (readonly [name:string,html:string])[]):void{
 const before=lists.get(el)??new Map<string,{html:string;node:Element}>(),now=new Map<string,{html:string;node:Element}>(),maker=el.ownerDocument.createElement('template');
 if(!lists.has(el))el.replaceChildren();
 for(const [name,html] of pieces){const old=before.get(name);if(old&&old.html===html)now.set(name,old);else{maker.innerHTML=html;now.set(name,{html,node:maker.content.firstElementChild!});}}
 for(const [name,old] of before)if(now.get(name)!==old)old.node.remove();
 let at=el.firstElementChild;for(const {node} of now.values()){if(node===at)at=at.nextElementSibling;else el.insertBefore(node,at);}
 lists.set(el,now);
}
