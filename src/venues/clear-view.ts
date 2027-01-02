import type {PerspectiveCamera} from 'three';
/** The part of a job's picture with no controls on it, in view pixels; all of it where nothing stands in the way. */
export function clearOf(view:HTMLElement){const [x,y,w,h]=view.dataset.clear?.split(',').map(Number)??[];return w>0&&h>0?{x,y,w,h}:{x:0,y:0,w:Math.max(1,view.clientWidth),h:Math.max(1,view.clientHeight)};}
/** The shot goes in the clear part, full size; round it, under the controls, there is more of the same picture. */
export function frameTo(camera:PerspectiveCamera,view:HTMLElement){
 if(view.dataset.clear){const c=clearOf(view);camera.setViewOffset(c.w,c.h,-c.x,-c.y,Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));}
 else{camera.clearViewOffset();camera.aspect=Math.max(1,view.clientWidth)/Math.max(1,view.clientHeight);camera.updateProjectionMatrix();}
}
/** Tells a scene when its picture has a new size, and when only the controls on it have moved: then nothing is wiped. */
export function watchView(view:HTMLElement,sized:()=>void,moved:()=>void):{disconnect():void}{
 const size=new ResizeObserver(sized);size.observe(view);view.addEventListener('clearview',moved);
 return {disconnect(){size.disconnect();view.removeEventListener('clearview',moved);}};
}
