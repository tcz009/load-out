import {describe,expect,it} from 'vitest';
import {setHtml,setText} from '../src/ui/steady-text';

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
