/** Turning the phone lets go of everything. A stick measures from where the
 * thumb went down, and that place means something else once the picture has
 * turned: a light being pushed would run backwards. So when the page gets wider
 * or narrower, each finger that is down is ended with the same `pointercancel`
 * the phone itself sends, which every control in the game already knows, and is
 * then ignored until it has been lifted. A change of height alone (the address
 * bar sliding away) does nothing. A mouse is left alone. */
type Held={from:EventTarget;by:EventTarget|null;kind:string;first:boolean};
const REST=['pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture'] as const,TAP=500;
export function letGoOnTurn(win:Window&typeof globalThis=window){
 const doc=win.document,held=new Map<number,Held>(),spent=new Set<number>(),first={capture:true} as const;let wide=doc.documentElement.clientWidth,lifted=-Infinity;
 // Only listened to while a spent finger is still on the glass.
 const ignore=(e:Event)=>{const id=(e as PointerEvent).pointerId;if(!spent.has(id))return;e.stopImmediatePropagation();if(e.type!=='pointerup'&&e.type!=='pointercancel')return;lifted=e.type==='pointerup'?win.performance.now():-Infinity;forget(id);};
 // Lifting it is not a tap on whatever has moved under it.
 const tap=(e:MouseEvent)=>{win.removeEventListener('click',tap,first);if(e.detail>0&&win.performance.now()-lifted<TAP){e.preventDefault();e.stopImmediatePropagation();}lifted=-Infinity;};
 const forget=(id:number)=>{if(!spent.delete(id))return;if(!spent.size)for(const k of REST)win.removeEventListener(k,ignore,first);if(lifted>0)win.addEventListener('click',tap,first);};
 const holder=(id:number,h:Held)=>{const has=(t:Element|null)=>!!t?.isConnected&&!!t.hasPointerCapture?.(id);if(has(h.by as Element|null))return h.by!;for(let t=h.from as Element|null;t;t=t.parentElement)if(has(t))return t;return (h.from as Element).isConnected?h.from:doc.documentElement;};
 const letGo=()=>{
  const now=[...held];held.clear();
  for(const [id,h] of now){const at=holder(id,h);at.dispatchEvent(new win.PointerEvent('pointercancel',{bubbles:true,cancelable:false,composed:true,pointerId:id,pointerType:h.kind,isPrimary:h.first}));
   if(!spent.size)for(const k of REST)win.addEventListener(k,ignore,first);spent.add(id);}
 };
 win.addEventListener('pointerdown',e=>{lifted=-Infinity;if(e.pointerType==='mouse')return;forget(e.pointerId);held.set(e.pointerId,{from:e.target??doc.documentElement,by:null,kind:e.pointerType,first:e.isPrimary});},first);
 win.addEventListener('gotpointercapture',e=>{const h=held.get(e.pointerId);if(h)h.by=e.target;},first);
 for(const k of ['pointerup','pointercancel'] as const)win.addEventListener(k,e=>{held.delete(e.pointerId);},first);
 win.addEventListener('resize',()=>{const now=doc.documentElement.clientWidth;if(now===wide)return;wide=now;letGo();});
 win.addEventListener('orientationchange',letGo);
}
