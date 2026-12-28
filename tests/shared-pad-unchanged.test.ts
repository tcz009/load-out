import {expect,test,vi} from 'vitest';
import {createHash} from 'crypto';
import * as B from '../src/plant/drive-controls';
const digest=(t:string)=>createHash('sha256').update(t).digest('hex').slice(0,16);
/** Taken from the pad as it was before the telehandler gave it a boom lever.
 * If a change to the pad is meant to alter how every machine drives, take them again. */
const BEFORE={pad:'0421ca789f11c461',answers:'08ad4e6cd44e0fcf'};
test('the pad every other machine uses gives the same answers as before the boom lever',()=>{
 expect(digest(B.DRIVE_PAD)).toBe(BEFORE.pad);
 vi.stubGlobal('window',new EventTarget());vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=<T,>(a:T[])=>a[Math.floor(rnd()*a.length)];
 const send=(t:EventTarget,type:string,o:object)=>{const e=new Event(type,{cancelable:true});for(const [k,v] of Object.entries(o))Object.defineProperty(e,k,{value:v,configurable:true});t.dispatchEvent(e);};
 const make=(M:typeof B)=>{
  const log:string[]=[],cls=(n:string)=>({add:(c:string)=>log.push(n+'+'+c),remove:(c:string)=>log.push(n+'-'+c),toggle:(c:string,v:boolean)=>log.push(n+'~'+c+v),contains:(c:string)=>c===n});
  const el=(n:string,extra:object={})=>({classList:cls(n),style:{setProperty:(k:string,v:string)=>log.push(n+k+v),translate:''},dataset:{} as Record<string,string>,setPointerCapture(){},setAttribute(){},getBoundingClientRect:()=>({top:100,height:148,left:20,width:136,right:156,bottom:248}),querySelector:()=>null,closest:(_:string):unknown=>null,tagName:'DIV',...extra});
  const lift=el('pt-lift',{children:[el('u'),el('d')]}),stick:any=el('pt-stick',{children:[]});stick.closest=(q:string)=>q==='.pt-stick'?stick:null;stick.querySelector=()=>el('b');
  const hold=(act:string)=>{const h:any=el(act);h.dataset.ptHold=act;h.closest=(q:string)=>q==='[data-pt-hold]'?h:q==='.pt-lift'&&(act==='up'||act==='down')?lift:null;return h;};
  const holds=Object.fromEntries(['up','down','tilt-back','tilt-forward','shift-left','shift-right'].map(a=>[a,hold(a)])),canvas:any=Object.assign(new EventTarget(),el('canvas')),view=new EventTarget();
  const root:any=Object.assign(new EventTarget(),el('root'),{querySelector:(q:string)=>q==='.pt-lift'?lift:q==='.pt-stick'?stick:null});
  const c=new M.DriveControls(root,view as any,canvas,new AbortController().signal,{driving:()=>true,manual:()=>log.push('manual'),press:(a,v)=>log.push('press'+a+v),escape:()=>log.push('esc'),leaving:()=>log.push('leave')});
  return {c,log,root,targets:{...holds,stick,canvas} as Record<string,any>};
 };
 const b=make(B),answers=createHash('sha256'),body={closest:()=>null,tagName:'BODY'};let n=0;
 for(let i=0;i<20000;i++){
  const r=rnd(),id=1+Math.floor(rnd()*4),x=rnd()*200,y=60+rnd()*220;
  if(r<.3){const t=pick(Object.keys(b.targets)),pointerType=pick(['touch','mouse']);send(b.root,'pointerdown',{target:b.targets[t],pointerId:id,clientX:x,clientY:y,pointerType,button:0});}
  else if(r<.62)send(window,'pointermove',{pointerId:id,clientX:x,clientY:y});
  else if(r<.8)send(window,pick(['pointerup','pointercancel']),{pointerId:id});
  else if(r<.9)send(window,'keydown',{key:pick(['w','s','a','d','r','f','t','g','z','c','e','v']),code:'K'+Math.floor(rnd()*9),target:body,repeat:false});
  else if(r<.98)send(window,'keyup',{key:pick(['w','s','a','d','r','f','t','g','z','c']),code:'K'+Math.floor(rnd()*9),target:body});
  else send(window,'blur',{});
  const p=b.c.read(),l=b.c.look;answers.update([p.throttle,p.steer,p.lift,p.tilt,p.shift,l.yaw,l.pitch,l.zoom].map(v=>((v??0)+0).toFixed(5).replace('-0.00000','0.00000')).join()+p.creep+';');if(p.lift||p.throttle)n++;
 }
 expect(n).toBeGreaterThan(5000);expect(answers.digest('hex').slice(0,16)).toBe(BEFORE.answers);
});
