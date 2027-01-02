import type {PerspectiveCamera} from 'three';
/** The part of a job's picture with no controls on it, in view pixels; all of it where nothing stands in the way. */
export function clearOf(view:HTMLElement){const [x,y,w,h]=view.dataset.clear?.split(',').map(Number)??[];return w>0&&h>0?{x,y,w,h}:{x:0,y:0,w:Math.max(1,view.clientWidth),h:Math.max(1,view.clientHeight)};}
/** The shot goes in the clear part, full size; round it, under the controls, there is more of the same picture. A camera
 * that stands still asks for the `least` shape it was set up for, so a tall part never cuts off its sides. */
export function frameTo(camera:PerspectiveCamera,view:HTMLElement,least=0){
 const c=clearOf(view),h=least?Math.min(c.h,c.w/least):c.h;if(view.dataset.clear||h<c.h){c.y+=(c.h-h)/2;c.h=h;camera.setViewOffset(c.w,c.h,-c.x,-c.y,Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));}
 else{camera.clearViewOffset();camera.aspect=Math.max(1,view.clientWidth)/Math.max(1,view.clientHeight);camera.updateProjectionMatrix();}
}
/** Tells a scene when its picture has a new size, and when only the controls on it have moved: then nothing is wiped. A new
 * size waits for the next frame, when the page is no longer being measured, and the controls say where they stand first
 * (`viewsize`): a turned phone is never drawn with the shot where it stood before. */
export function watchView(view:HTMLElement,sized:()=>void,moved:()=>void):{disconnect():void}{
 let raf=0;const size=new ResizeObserver(()=>{raf||=requestAnimationFrame(()=>{raf=0;view.dispatchEvent(new Event('viewsize'));sized();});});size.observe(view);view.addEventListener('clearview',moved);
 return {disconnect(){size.disconnect();cancelAnimationFrame(raf);view.removeEventListener('clearview',moved);}};
}
