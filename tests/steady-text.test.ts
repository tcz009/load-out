import {describe,expect,it} from 'vitest';
import {setHtml,setList,setText} from '../src/ui/steady-text';

/** Just enough of an element to count what is done to it. */
function fake(words:string|null){
 const text=(data:string)=>({nodeType:3,data});let kids:any[]=words===null?[]:[text(words)],html='';const log:string[]=[];
 return {log,get kids(){return kids;},get firstChild(){return kids[0]??null;},get lastChild(){return kids.at(-1)??null;},
  get textContent(){return kids.map(k=>k.data).join('');},set textContent(v:string){log.push('swap');kids=[text(v)];},
  get innerHTML(){return html;},set innerHTML(v:string){log.push('html');html=v.replace(/&(?!amp;)/g,'&amp;');},add(k:any){kids.push(k);}};
}
describe('words refreshed under a finger',()=>{
 it('leaves unchanged words alone',()=>{const el=fake('Close show');const before=el.firstChild;setText(el as any,'Close show');expect(el.firstChild).toBe(before);expect(el.log).toEqual([]);});
 it('changes words inside the same piece of text, so a press on it survives',()=>{const el=fake('1×');const before=el.firstChild;setText(el as any,'2×');expect(el.textContent).toBe('2×');expect(el.firstChild).toBe(before);expect(el.log).toEqual([]);});
 it('fills an empty element, and replaces mixed contents',()=>{const empty=fake(null);setText(empty as any,'Go');expect(empty.textContent).toBe('Go');const mixed=fake('a');mixed.add({nodeType:1,data:'b'});setText(mixed as any,'c');expect(mixed.textContent).toBe('c');expect(mixed.kids).toHaveLength(1);});
 it('writes markup once, even when the browser spells it differently',()=>{const el=fake(null);setHtml(el as any,'Drawing & stock');setHtml(el as any,'Drawing & stock');expect(el.innerHTML).toBe('Drawing &amp; stock');expect(el.log).toEqual(['html']);setHtml(el as any,'Else');expect(el.log).toEqual(['html','html']);});
});
/** A list with real order, whose pieces are told apart by the object itself. */
function box(){
 let kids:any[]=[];const el:any={ownerDocument:{createElement:()=>{const t:any={content:{}};Object.defineProperty(t,'innerHTML',{set(v:string){t.content.firstElementChild={words:v,get nextElementSibling(){return kids[kids.indexOf(this)+1]??null;},remove(){kids=kids.filter(k=>k!==this);}};}});return t;}},
  get firstElementChild(){return kids[0]??null;},replaceChildren(){kids=[];},insertBefore(n:any,at:any){moved.push(n.words);kids=kids.filter(k=>k!==n);kids.splice(at?kids.indexOf(at):kids.length,0,n);}};
 const moved:string[]=[];return {el,moved,get kids(){return kids;},get words(){return kids.map(k=>k.words).join(' ');}};
}
describe('a block whose pieces come and go',()=>{
 it('leaves the others alone when one goes, changes or comes',()=>{const b=box();setList(b.el,[['a','A'],['b','B'],['c','C']]);const [,,c]=b.kids;b.moved.length=0;
  setList(b.el,[['b','B2'],['c','C']]);expect(b.words).toBe('B2 C');expect(b.kids[1]).toBe(c);expect(b.moved).toEqual(['B2']);
  setList(b.el,[['x','X'],['b','B2'],['c','C'],['d','D']]);expect(b.words).toBe('X B2 C D');expect(b.kids[2]).toBe(c);expect(b.moved).toEqual(['B2','X','D']);});
 it('writes nothing at all when nothing has changed, and can be emptied',()=>{const b=box();setList(b.el,[['a','A']]);b.moved.length=0;setList(b.el,[['a','A']]);expect(b.moved).toEqual([]);setList(b.el,[]);expect(b.words).toBe('');});
});
