/** Watches for a new size and answers on the next picture. A job that moves its own layout while the browser is still measuring
 *  gets "ResizeObserver loop completed with undelivered notifications", which iPhones report as an error. */
export function onResize(answer:()=>void):ResizeObserver{
 let frame=0;const watch=new ResizeObserver(()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;answer();});}),stop=watch.disconnect.bind(watch);
 // A job that has closed is never resized.
 watch.disconnect=()=>{if(frame)cancelAnimationFrame(frame);frame=0;stop();};return watch;
}
