import {describe,expect,it} from 'vitest';
import {letGoOnTurn} from '../src/ui/let-go';
/** Just enough of a page: a tree that events go down and up, and a finger that
 * stays with what holds it, the way a browser's does. */
type Ev={type:string;pointerId:number;pointerType:string;isPrimary:boolean;detail:number;target:Node1;prevented:boolean;stop:boolean;preventDefault():void;stopImmediatePropagation():void};
class Node1{
 isConnected=true;holds=new Set<number>();heard:string[]=[];private on:{type:string;f:(e:Ev)=>void;capture:boolean}[]=[];
 constructor(readonly name:string,readonly parentElement:Node1|null){}
 addEventListener(type:string,f:(e:Ev)=>void,o?:{capture?:boolean}){if(!this.on.some(l=>l.type===type&&l.f===f&&l.capture===!!o?.capture))this.on.push({type,f,capture:!!o?.capture});}
 removeEventListener(type:string,f:(e:Ev)=>void,o?:{capture?:boolean}){this.on=this.on.filter(l=>l.type!==type||l.f!==f||l.capture!==!!o?.capture);}
 count(type:string){return this.on.filter(l=>l.type===type).length;}
 hasPointerCapture(id:number){return this.holds.has(id);}
 private run(e:Ev,capture:boolean){for(const l of [...this.on])if(l.type===e.type&&l.capture===capture&&!e.stop)l.f(e);}
 dispatchEvent(e:Ev){e.target=this;const up:Node1[]=[];for(let n:Node1|null=this;n;n=n.parentElement)up.push(n);for(const n of [...up].reverse())n.run(e,true);for(const n of up)n.run(e,false);return !e.prevented;}
}
class Pointer{target!:Node1;detail=0;prevented=false;stop=false;pointerId=1;pointerType='touch';isPrimary=true;constructor(readonly type:string,o:Partial<Ev>={}){Object.assign(this,o);}preventDefault(){this.prevented=true;}stopImmediatePropagation(){this.stop=true;}}
function page(){
 const win=new Node1('window',null),root=new Node1('html',win),pad=new Node1('pad',root),knob=new Node1('knob',pad),other=new Node1('other',root);let clock=1000;
 Object.assign(root,{clientWidth:390});Object.assign(win,{document:{documentElement:root},PointerEvent:Pointer,performance:{now:()=>clock}});letGoOnTurn(win as unknown as Window&typeof globalThis);
 const log:string[]=[];for(const n of [win,pad,knob,other])for(const k of ['pointerdown','pointermove','pointerup','pointercancel','click'])n.addEventListener(k,e=>{log.push(n.name+' '+k.replace('pointer','')+' '+e.pointerId+' '+e.pointerType);});
 const send=(n:Node1,type:string,o:Partial<Ev>={})=>{const e=new Pointer(type,o);n.dispatchEvent(e as unknown as Ev);return e;};
 return {win,root,pad,knob,other,send,take:()=>log.splice(0),turn:(w:number)=>{Object.assign(root,{clientWidth:w});send(win,'resize');},after:(ms:number)=>{clock+=ms;}};
}
describe('turning the phone lets go of everything',()=>{
 for(const [from,to] of [[390,844],[844,390]])it('from '+from+' to '+to+' wide: one cancel to whatever holds the finger, then nothing until it touches again',()=>{
  const p=page();p.turn(from);p.send(p.knob,'pointerdown',{pointerId:7});p.pad.holds.add(7);p.take();
  p.turn(to);expect(p.take()).toEqual(['pad cancel 7 touch','window cancel 7 touch']);
  p.send(p.pad,'pointermove',{pointerId:7});p.send(p.pad,'pointerup',{pointerId:7});expect(p.take()).toEqual([]);
  const click=p.send(p.other,'click',{detail:1});expect(click.prevented).toBe(true);expect(p.take()).toEqual([]);
  p.after(80);p.send(p.pad,'pointerdown',{pointerId:7});p.send(p.pad,'pointermove',{pointerId:7});p.send(p.pad,'pointerup',{pointerId:7});p.send(p.pad,'click',{detail:1});expect(p.take()).toHaveLength(8);
 });
 it('a finger held by something that is not above where it went down goes there',()=>{const p=page();p.send(p.knob,'pointerdown');p.other.holds.add(1);p.send(p.other,'gotpointercapture');p.take();p.turn(844);expect(p.take()[0]).toBe('other cancel 1 touch');});
 it('nobody holds it: where it went down, or the page if that has gone',()=>{const p=page();p.send(p.knob,'pointerdown');p.take();p.turn(844);expect(p.take()[0]).toBe('knob cancel 1 touch');p.send(p.knob,'pointerdown',{pointerId:2});p.knob.isConnected=false;p.take();p.turn(390);expect(p.take()).toEqual(['window cancel 2 touch']);});
 it('height alone does nothing: the address bar sliding away keeps the push',()=>{const p=page();p.send(p.knob,'pointerdown');p.take();p.turn(390);expect(p.take()).toEqual([]);p.send(p.knob,'pointermove');expect(p.take()).toHaveLength(3);});
 it('a mouse is left alone, a pen is not',()=>{const p=page();p.send(p.pad,'pointerdown',{pointerType:'mouse'});p.send(p.pad,'pointerdown',{pointerId:3,pointerType:'pen'});p.take();p.turn(844);expect(p.take()).toEqual(['pad cancel 3 pen','window cancel 3 pen']);p.send(p.pad,'pointermove',{pointerType:'mouse'});expect(p.take()).toHaveLength(2);});
 it('the phone cancels it first: nothing more from here',()=>{const p=page();p.send(p.pad,'pointerdown');p.send(p.pad,'pointercancel');p.take();p.turn(844);expect(p.take()).toEqual([]);});
 it('the phone cancels it afterwards: nobody hears it twice, and a new touch works at once',()=>{const p=page();p.send(p.pad,'pointerdown');p.take();p.turn(844);p.take();p.send(p.pad,'pointercancel');expect(p.take()).toEqual([]);p.send(p.pad,'pointerdown');p.send(p.pad,'pointermove');expect(p.take()).toHaveLength(4);});
 it('a second finger works while the first is still down, and every finger is let go',()=>{
  const p=page();p.send(p.pad,'pointerdown',{pointerId:1});p.send(p.other,'pointerdown',{pointerId:2});p.take();p.turn(844);expect(p.take().filter(l=>/^(pad|other)/.test(l))).toEqual(['pad cancel 1 touch','other cancel 2 touch']);
  p.send(p.other,'pointerdown',{pointerId:5});p.send(p.other,'pointerup',{pointerId:5});p.send(p.other,'click',{detail:1,pointerId:5});expect(p.take()).toHaveLength(6);p.send(p.pad,'pointerup',{pointerId:1});p.send(p.other,'pointerup',{pointerId:2});expect(p.take()).toEqual([]);
 });
 it('a turn told both ways is one letting go',()=>{const p=page();p.send(p.pad,'pointerdown');p.take();p.send(p.win,'orientationchange');p.turn(844);expect(p.take()).toHaveLength(2);});
 it('listens to moves only while a finger that was let go is still on the glass',()=>{const p=page(),was=p.win.count('pointermove');p.send(p.pad,'pointerdown');expect(p.win.count('pointermove')).toBe(was);p.turn(844);expect(p.win.count('pointermove')).toBe(was+1);p.send(p.pad,'pointerup');expect(p.win.count('pointermove')).toBe(was);});
 it('a key press on a button is never taken for the lifted finger',()=>{const p=page();p.send(p.pad,'pointerdown');p.turn(844);p.send(p.pad,'pointerup');p.take();const key=p.send(p.other,'click',{detail:0});expect(key.prevented).toBe(false);expect(p.take()).toHaveLength(2);});
});
