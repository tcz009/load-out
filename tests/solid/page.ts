/** A small stand-in web page, so a whole job can run in Vitest: real scene
 * classes, real buttons, real models and real clock steps. Only drawing, sound
 * and pictures are missing. Test code only: nothing here is ever built in. */
import {existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import type * as THREE from 'three';

const PUBLIC=join(resolve(fileURLToPath(new URL('../..',import.meta.url))),'public');
type Handler=((e:any)=>void)|{handleEvent(e:any):void};
type Rule=(e:El)=>boolean;
const VOID=/^(input|br|img|hr|meta|link|source|path|circle|rect|line|polyline|polygon|ellipse)$/;
const camel=(s:string)=>s.replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase()),kebab=(s:string)=>s.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const plain=(s:string)=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');
/** One piece of a selector: tag, #id, .class, [attribute] and :not(). */
function simple(s:string):Rule{
 const rules:Rule[]=[];let rest=s;
 while(rest){
  let m:RegExpExecArray|null;
  if(m=/^:not\(([^()]*(?:\([^)]*\))?[^()]*)\)/.exec(rest)){const inner=selector(m[1]!);rules.push(e=>!inner(e));}
  else if(m=/^:(disabled|enabled|checked|first-child|last-child|focus|scope|root)/.exec(rest)){const k=m[1]!;rules.push(e=>k==='disabled'?e.disabled:k==='enabled'?!e.disabled:k==='checked'?e.checked:k==='first-child'?e.parent?.children[0]===e:k==='last-child'?e.parent?.children.at(-1)===e:false);}
  else if(m=/^\[([\w-]+)(?:([~^$*|]?=)["']?([^"'\]]*)["']?)?\]/.exec(rest)){const [,k,op,v]=m;rules.push(e=>{const a=e.getAttribute(k!);if(a===null)return false;if(!op)return true;return op==='='?a===v:op==='^='?a.startsWith(v!):op==='$='?a.endsWith(v!):op==='*='?a.includes(v!):a.split(/\s+/).includes(v!);});}
  else if(m=/^#([\w-]+)/.exec(rest)){const v=m[1]!;rules.push(e=>e.getAttribute('id')===v);}
  else if(m=/^\.([\w-]+)/.exec(rest)){const v=m[1]!;rules.push(e=>e.classList.contains(v));}
  else if(m=/^(\*|[\w-]+)/.exec(rest)){const v=m[1]!.toLowerCase();if(v!=='*')rules.push(e=>e.localName===v);}
  else throw new Error('Selector not understood: '+s);
  rest=rest.slice(m![0].length);
 }
 return e=>rules.every(r=>r(e));
}
const known=new Map<string,Rule>();
function selector(s:string):Rule{
 let r=known.get(s);if(r)return r;
 const options=s.split(/,(?![^[(]*[\])])/).map(one=>{
  const parts=one.trim().replace(/\s*>\s*/g,' > ').split(/\s+(?![^[]*\])/).filter(p=>p!==':scope');const last=simple(parts.at(-1)!);
  return (e:El)=>{if(!last(e))return false;let at:El|null=e.parent;
   for(let i=parts.length-2;i>=0;i--){let direct=false;if(parts[i]==='>'){direct=true;i--;if(i<0)return true;}const want=simple(parts[i]!);if(direct){if(!at||!want(at))return false;at=at.parent;}else{while(at&&!want(at))at=at.parent;if(!at)return false;at=at.parent;}}
   return true;};
 });
 r=e=>options.some(o=>o(e));known.set(s,r);return r;
}
const pen=():unknown=>new Proxy({},{get:(_,k)=>{const n=String(k);
 if(/Gradient$|createPattern/.test(n))return ()=>({addColorStop(){}});
 if(/ImageData$/.test(n))return (w=1,h=1,c=0,d=0)=>({data:new Uint8ClampedArray(4*Math.max(1,Math.trunc(c||w))*Math.max(1,Math.trunc(d||h))),width:w,height:h});
 if(n==='measureText')return (t:string)=>({width:String(t).length*10});if(n==='canvas')return {width:1,height:1};return ()=>undefined;},set:()=>true});
export class El{
 [k:string]:any;
 parent:El|null=null;/** Elements and pieces of text. */childNodes:El[]=[];private attrs=new Map<string,string>();private handlers=new Map<string,Set<Handler>>();private text='';
 width=300;height=150;scrollTop=0;scrollLeft=0;nodeType=1;complete=true;
 readonly localName:string;readonly style:any=new Proxy({setProperty(){},removeProperty(){},getPropertyValue:()=>''} as any,{get:(t,k)=>k in t?t[k]:'',set:(t,k,v)=>{t[k]=v;return true;}});
 readonly dataset:any=new Proxy({},{get:(_,k)=>this.attrs.get('data-'+kebab(String(k))),set:(_,k,v)=>{this.attrs.set('data-'+kebab(String(k)),String(v));return true;},has:(_,k)=>this.attrs.has('data-'+kebab(String(k))),deleteProperty:(_,k)=>{this.attrs.delete('data-'+kebab(String(k)));return true;},ownKeys:()=>[...this.attrs.keys()].filter(k=>k.startsWith('data-')).map(k=>camel(k.slice(5))),getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true})});
 readonly classList={contains:(c:string)=>this.className.split(/\s+/).includes(c),add:(...c:string[])=>{for(const x of c)if(!this.classList.contains(x))this.className=(this.className+' '+x).trim();},remove:(...c:string[])=>{this.className=this.className.split(/\s+/).filter(x=>!c.includes(x)).join(' ');},toggle:(c:string,on=!this.classList.contains(c))=>{if(on)this.classList.add(c);else this.classList.remove(c);return on;}};
 constructor(tag:string){this.localName=tag.toLowerCase();}
 get ownerDocument(){return (globalThis as any).document;}get tagName(){return this.localName.toUpperCase();}get parentElement(){return this.parent;}get parentNode(){return this.parent;}get children(){return this.childNodes.filter(c=>c.localName!=='#text');}get firstChild(){return this.childNodes[0]??null;}get lastChild():El|null{return this.childNodes.at(-1)??null;}get options(){return this.querySelectorAll('option');}get selectedIndex(){return Math.max(0,this.options.findIndex(o=>o.value===this.value));}set selectedIndex(i:number){this.value=this.options[i]?.value??'';}get firstElementChild(){return this.children[0]??null;}get lastElementChild():El|null{return this.children.at(-1)??null;}get childElementCount(){return this.children.length;}
 get nextElementSibling():El|null{const c=this.parent?.children;return c?c[c.indexOf(this)+1]??null:null;}get previousElementSibling():El|null{const c=this.parent?.children;return c?c[c.indexOf(this)-1]??null:null;}
 get isConnected():boolean{let e:El|null=this;while(e){if(e.localName==='body')return true;e=e.parent;}return false;}
 get className(){return this.attrs.get('class')??'';}set className(v:string){this.attrs.set('class',v);}
 get id(){return this.attrs.get('id')??'';}set id(v:string){this.attrs.set('id',v);}
 private flag(k:string,v:boolean){if(v)this.attrs.set(k,'');else this.attrs.delete(k);}
 get hidden(){return this.attrs.has('hidden');}set hidden(v:boolean){this.flag('hidden',v);}
 get disabled(){return this.attrs.has('disabled');}set disabled(v:boolean){this.flag('disabled',v);}
 get checked(){return this.attrs.has('checked');}set checked(v:boolean){this.flag('checked',v);}
 get value(){if(this.localName==='select'&&!this.attrs.has('value')){const o=this.querySelector('option[selected]')??this.querySelector('option');return o?.getAttribute('value')??'';}return this.attrs.get('value')??'';}set value(v:string){this.attrs.set('value',String(v));}
 get clientWidth(){return this.localName==='button'?80:390;}get clientHeight(){return this.localName==='button'?44:844;}get offsetWidth(){return this.clientWidth;}get offsetHeight(){return this.clientHeight;}get scrollHeight(){return this.clientHeight;}get scrollWidth(){return this.clientWidth;}get offsetParent(){return this.parent;}
 getBoundingClientRect(){const w=this.clientWidth,h=this.clientHeight;return {x:0,y:0,left:0,top:0,width:w,height:h,right:w,bottom:h,toJSON(){}};}
 getClientRects(){return [this.getBoundingClientRect()];}
 getAttribute(k:string){return this.attrs.get(k)??null;}setAttribute(k:string,v:string){this.attrs.set(k,String(v));}setAttributeNS(_:unknown,k:string,v:string){this.setAttribute(k,v);}removeAttribute(k:string){this.attrs.delete(k);}hasAttribute(k:string){return this.attrs.has(k);}toggleAttribute(k:string,on=!this.attrs.has(k)){this.flag(k,on);return on;}getAttributeNames(){return [...this.attrs.keys()];}
 get textContent():string{return this.localName==='#text'?this.text:this.childNodes.map(c=>c.textContent).join('');}set textContent(v:string){const t=v==null?'':String(v);if(this.localName==='#text'){this.text=t;return;}this.clear();if(t){this.html=t;this.append(t);this.html=t;}}get nodeValue(){return this.textContent;}get data(){return this.textContent;}set data(v:string){this.textContent=v;}get innerText(){return this.textContent;}set innerText(v:string){this.textContent=v;}
 private html='';private clear(){for(const c of this.childNodes)c.parent=null;this.childNodes=[];this.html='';}
 get innerHTML(){return this.html;}set innerHTML(v:string){this.clear();this.parse(String(v));this.html=String(v);}get outerHTML(){return '<'+this.localName+'>'+this.innerHTML;}
 private parse(html:string){
  const open:El[]=[this],re=/<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;let m:RegExpExecArray|null;
  while(m=re.exec(html)){const at=open.at(-1)!;
   if(m[5]!==undefined){if(m[5].trim()){const t=new El('#text');t.text=plain(m[5]);t.parent=at;at.childNodes.push(t);}}
   else if(m[1]){for(let i=open.length-1;i>0;i--)if(open[i]!.localName===m[1].toLowerCase()){open.length=i;break;}}
   else if(m[2]){const e=new El(m[2]);for(const a of (m[3]??'').matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))e.attrs.set(a[1]!.toLowerCase(),plain(a[2]??a[3]??a[4]??''));e.parent=at;at.childNodes.push(e);if(!m[4]&&!VOID.test(e.localName))open.push(e);}
  }
 }
 private take(n:El|string){if(typeof n==='string'||n==null){const t=new El('#text');t.text=String(n);return t;}n.remove();return n;}
 append(...n:(El|string)[]){for(const x of n){const e=this.take(x);e.parent=this;this.childNodes.push(e);}}appendChild(n:El){this.append(n);return n;}
 prepend(...n:(El|string)[]){const e=n.map(x=>this.take(x));for(const x of e)x.parent=this;this.childNodes.unshift(...e);}
 insertBefore(n:El,ref:El|null){const e=this.take(n);e.parent=this;const i=ref?this.childNodes.indexOf(ref):-1;if(i<0)this.childNodes.push(e);else this.childNodes.splice(i,0,e);return n;}
 before(...n:(El|string)[]){for(const x of n)this.parent?.insertBefore(this.take(x),this);}after(...n:(El|string)[]){const next=this.nextElementSibling;for(const x of n)this.parent?.insertBefore(this.take(x),next);}
 replaceChildren(...n:(El|string)[]){this.clear();this.append(...n);}replaceWith(...n:(El|string)[]){this.before(...n);this.remove();}
 insertAdjacentHTML(where:string,html:string){const t=new El('div');t.innerHTML=html;this.insertAdjacent(where,t.childNodes.slice());}insertAdjacentElement(where:string,e:El){this.insertAdjacent(where,[e]);return e;}
 private insertAdjacent(where:string,n:El[]){if(where==='beforeend')this.append(...n);else if(where==='afterbegin')this.prepend(...n);else if(where==='beforebegin')this.before(...n);else this.after(...n);}
 remove(){const p=this.parent;if(p){p.childNodes.splice(p.childNodes.indexOf(this),1);this.parent=null;}}removeChild(e:El){e.remove();return e;}
 contains(e:El|null){while(e){if(e===this)return true;e=e.parent;}return false;}
 matches(s:string){return selector(s)(this);}closest(s:string):El|null{const r=selector(s);let e:El|null=this;while(e&&!r(e))e=e.parent;return e;}
 querySelectorAll(s:string):El[]{const r=selector(s),out:El[]=[],visit=(e:El)=>{for(const c of e.children){if(r(c))out.push(c);visit(c);}};visit(this);return out;}
 querySelector(s:string):El|null{return this.querySelectorAll(s)[0]??null;}getElementsByTagName(t:string){return this.querySelectorAll(t);}getElementById(id:string){return this.querySelector('#'+id);}
 addEventListener(k:string,h:Handler,o?:any){let s=this.handlers.get(k);if(!s)this.handlers.set(k,s=new Set());s.add(h);o?.signal?.addEventListener?.('abort',()=>s!.delete(h));if(k==='load'&&this.localName==='img')this.maybe();}
 removeEventListener(k:string,h:Handler){this.handlers.get(k)?.delete(h);}
 dispatchEvent(e:any){e.target??=this;let at:El|null=this,stop=false;e.preventDefault??=()=>{e.defaultPrevented=true;};e.stopPropagation=()=>{stop=true;};e.stopImmediatePropagation=()=>{stop=true;};
  while(at&&!stop){e.currentTarget=at;for(const h of [...at.handlers.get(e.type)??[]])if(typeof h==='function')h.call(at,e);else h.handleEvent(e);at['on'+e.type]?.(e);if(e.bubbles===false)break;at=at.parent;}return !e.defaultPrevented;}
 click(){if(!this.disabled)this.dispatchEvent({type:'click',bubbles:true,button:0,detail:1,clientX:0,clientY:0});}
 focus(){}blur(){}scrollIntoView(){}scrollTo(){}setPointerCapture(){}releasePointerCapture(){}hasPointerCapture(){return false;}animate(){return {finished:Promise.resolve(),cancel(){},finish(){},addEventListener(){}};}showModal(){this.setAttribute('open','');}close(){this.removeAttribute('open');}play(){return Promise.resolve();}pause(){}load(){}cloneNode(){const e=new El(this.localName);for(const [k,v] of this.attrs)e.attrs.set(k,v);e.innerHTML=this.html;return e;}
 getContext(kind:string){return /^web/.test(kind)?null:this.ctx??=pen();}toDataURL(){return 'data:,';}toBlob(cb:(b:unknown)=>void){cb(null);}getRootNode(){return (globalThis as any).document;}
 private source='';get src(){return this.source;}set src(v:string){this.source=v;this.maybe();}
 private maybe(){if(this.localName==='img'&&this.source)queueMicrotask(()=>{for(const h of [...this.handlers.get('load')??[]])if(typeof h==='function')h.call(this,{type:'load',target:this});this.onload?.({type:'load',target:this});});}
}
/** A model file as shipped, minus its pictures, which Node cannot decode. */
const glbs=new Map<string,Uint8Array>();
function withoutPictures(file:string):Uint8Array{
 let out=glbs.get(file);if(out)return out;const b=readFileSync(file),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n).toString());
 // The pictures stay in name only, so a paint that has one still has one.
 for(const [i] of (g.images??[]).entries())g.images[i]={uri:'picture.png'};for(const t of g.textures??[]){t.source??=0;delete t.extensions;}
 const without=(l?:string[])=>l?.filter(n=>!/^(EXT_texture|KHR_texture_basisu)/.test(n));if(g.extensionsUsed)g.extensionsUsed=without(g.extensionsUsed);if(g.extensionsRequired)g.extensionsRequired=without(g.extensionsRequired);
 let json=Buffer.from(JSON.stringify(g));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const rest=b.subarray(20+n),head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+json.length+rest.length,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);
 out=new Uint8Array(Buffer.concat([head,json,rest]));glbs.set(file,out);return out;
}
type Seen=(scene:THREE.Scene,camera:THREE.Camera)=>void;
/** Called with every picture a job would have drawn. */
export const screen={seen:null as Seen|null};
export class NoRenderer{
 shadowMap:any={};info={render:{calls:0,triangles:0,frame:0,points:0,lines:0},memory:{geometries:0,textures:0},programs:[],autoReset:true,reset(){}};capabilities={maxTextureSize:4096,getMaxAnisotropy:()=>1,isWebGL2:true,precision:'highp'};extensions={has:()=>false,get:()=>null};state={reset(){},buffers:{}};xr={enabled:false,addEventListener(){},isPresenting:false};properties={get:()=>({})};
 domElement:any;autoClear=true;private ratio=1;private target:unknown=null;
 constructor(o?:{canvas?:El}){this.domElement=o?.canvas??new El('canvas');}
 render(scene:THREE.Scene,camera:THREE.Camera){this.info.render.frame++;if(!(scene as any).isScene)return;scene.updateMatrixWorld();if(!camera.parent)camera.updateMatrixWorld();if(!this.target)screen.seen?.(scene,camera);}
 setPixelRatio(n:number){this.ratio=n;}getPixelRatio(){return this.ratio;}setSize(){}setDrawingBufferSize(){}getSize(v:any){return v.set(390,844);}getDrawingBufferSize(v:any){return v.set(390,844);}setViewport(){}setScissor(){}setScissorTest(){}setClearColor(){}getClearColor(c:any){return c;}setClearAlpha(){}getClearAlpha(){return 1;}clear(){}clearDepth(){}clearColor(){}compile(){return new Set();}async compileAsync(){}getContext(){return {getExtension:()=>null,getParameter:()=>'',isContextLost:()=>false,canvas:this.domElement,finish(){},getError:()=>0};}setRenderTarget(t:unknown){this.target=t;}getRenderTarget(){return this.target;}readRenderTargetPixels(){}initTexture(){}dispose(){}forceContextLoss(){}forceContextRestore(){}setAnimationLoop(f:((t:number)=>void)|null){clock.loop=f;}resetState(){}copyFramebufferToTexture(){}getViewport(v:any){return v;}getScissor(v:any){return v;}
}
/** The page's own clock: nothing happens between steps, so runs repeat exactly. */
export const clock={now:1000,frames:new Map<number,(t:number)=>void>(),timers:new Map<number,{at:number;fn:()=>void;every:number}>(),id:0,loop:null as ((t:number)=>void)|null,
 step(seconds:number){clock.now+=seconds*1000;for(const [id,t] of [...clock.timers])if(t.at<=clock.now&&clock.timers.has(id)){if(t.every)t.at=clock.now+t.every;else clock.timers.delete(id);t.fn();}const f=[...clock.frames.values()];clock.frames.clear();for(const g of f)g(clock.now);clock.loop?.(clock.now);}};
const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,String(v)),removeItem:(k:string)=>void m.delete(k),clear:()=>m.clear(),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}};};
export let host:El;
let installed=false;
export function openPage(){
 const g=globalThis as any;
 if(!installed){installed=true;
  const root=new El('html'),body=new El('body'),head=new El('head');root.append(head,body);
  const doc:any=new El('document');Object.assign(doc,{documentElement:root,body,head,hidden:false,visibilityState:'visible',activeElement:body,baseURI:'http://game.test/',readyState:'complete',fonts:{ready:Promise.resolve(),load:async()=>[]},createElement:(t:string)=>new El(t),createElementNS:(_:string,t:string)=>new El(t),createTextNode:(t:string)=>{const e=new El('#text');e.textContent=t;return e;},createDocumentFragment:()=>new El('fragment'),hasFocus:()=>true,exitPointerLock(){}});doc.append(root);
  const win:any=new El('window');
  Object.assign(win,{document:doc,innerWidth:390,innerHeight:844,devicePixelRatio:1,location:{href:'http://game.test/',search:'',hash:'',pathname:'/',origin:'http://game.test',reload(){}},history:{replaceState(){},pushState(){}},getComputedStyle:()=>new Proxy({},{get:(_,k)=>k==='getPropertyValue'?()=>'':''}),matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}),localStorage:store(),sessionStorage:store(),scrollTo(){}});
  class Observer{observe(){}unobserve(){}disconnect(){}takeRecords(){return [];}}
  const set=(k:string,v:unknown)=>Object.defineProperty(g,k,{value:v,configurable:true,writable:true});
  for(const k of ['document','localStorage','sessionStorage','matchMedia','location','history','getComputedStyle','innerWidth','innerHeight','devicePixelRatio'])set(k,win[k]);
  set('window',win);set('self',g);set('ResizeObserver',Observer);set('IntersectionObserver',Observer);set('MutationObserver',Observer);
  set('HTMLElement',El);set('Element',El);set('HTMLCanvasElement',El);set('HTMLButtonElement',El);set('HTMLInputElement',El);set('HTMLSelectElement',El);set('HTMLImageElement',El);set('Node',El);set('SVGElement',class{});set('Image',class extends El{constructor(){super('img');}});
  set('Path2D',class{addPath(){}moveTo(){}lineTo(){}closePath(){}arc(){}rect(){}ellipse(){}quadraticCurveTo(){}bezierCurveTo(){}});set('navigator',{userAgent:'test',language:'en-GB',onLine:true,maxTouchPoints:5,hardwareConcurrency:4,vibrate(){return true;},getGamepads:()=>[]});
  const add=(fn:()=>void,ms:number,every:number)=>{clock.timers.set(++clock.id,{at:clock.now+(ms||0),fn,every});return clock.id;},raf=(f:(t:number)=>void)=>{clock.frames.set(++clock.id,f);return clock.id;};
  for(const o of [g,win]){const put=(k:string,v:unknown)=>Object.defineProperty(o,k,{value:v,configurable:true,writable:true});
   put('requestAnimationFrame',raf);put('cancelAnimationFrame',(i:number)=>clock.frames.delete(i));put('setTimeout',(f:()=>void,ms=0)=>add(f,ms,0));put('clearTimeout',(i:number)=>clock.timers.delete(i));put('setInterval',(f:()=>void,ms=0)=>add(f,ms,Math.max(1,ms)));put('clearInterval',(i:number)=>clock.timers.delete(i));put('performance',{now:()=>clock.now,mark(){},measure(){},getEntriesByType:()=>[],timeOrigin:0});}
  const file=(u:string)=>join(PUBLIC,decodeURIComponent(u.replace(/^https?:\/\/[^/]+/,'').replace(/[?#].*/,'')).replace(/^\/?(\.\/)?/,''));
  set('fetch',async(input:any)=>{const u=typeof input==='string'?input:input.url??String(input),f=file(u);if(!existsSync(f))return new Response('missing',{status:404});return new Response((/\.glb$/.test(f)?withoutPictures(f):readFileSync(f)) as never,{status:200});});
  for(const k of ['ProgressEvent','Event','CustomEvent','PointerEvent','KeyboardEvent','MouseEvent'])set(k,class{constructor(readonly type:string,o:object={}){Object.assign(this,o);}});
  const Req=globalThis.Request;set('Request',class extends Req{constructor(u:any,o?:any){super(typeof u==='string'&&!/^[a-z]+:/.test(u)?'http://game.test/'+u.replace(/^\.?\//,''):u,o);}});
 }
 const d=(globalThis as any).document;d.body.replaceChildren();(globalThis as any).localStorage.clear();(globalThis as any).sessionStorage.clear();clock.frames.clear();clock.timers.clear();clock.loop=null;
 host=new El('div');d.body.append(host);return host;
}
/** Sound that plays nothing, but answers every question a job asks. */
export function quiet():any{
 const loop={stop(){},setVolume(){},setRate(){},fade(){}},known:Record<string,unknown>={getSettings:()=>new Proxy({},{get:()=>1}),getMusicCue:()=>'menu',getVoicePlaybackState:()=>({playing:false,caption:'',id:null,time:0,duration:0}),startYardLoop:()=>loop,getState:()=>({}),isUnlocked:()=>true};
 return new Proxy(known,{get:(t,k)=>k==='then'?undefined:k in t?t[k as string]:()=>Promise.resolve(true),set:(t,k,v)=>{t[k as string]=v;return true;}});
}
/** Lets real file loading finish without moving the game's clock. */
export async function settle(done:()=>boolean=()=>false,rounds=400){for(let i=0;i<rounds&&!done();i++)await new Promise<void>(r=>setImmediate(r));}
/** Reflections are only a picture. */
class NoReflections{fromScene(){return {texture:null,dispose(){}};}fromEquirectangular(){return this.fromScene();}fromCubemap(){return this.fromScene();}compileEquirectangularShader(){}compileCubemapShader(){}dispose(){}}
(globalThis as any).__noRenderer=NoRenderer;(globalThis as any).__noReflections=NoReflections;
