/** The camera shutter for whichever job is on screen. A job calls `ready` just before it draws; a photo asked for
 * is then copied a microtask later, when the finished picture is still on the canvas, so no job has to keep it there. */
let live:WeakRef<HTMLCanvasElement>|null=null,waiting:((c:HTMLCanvasElement)=>void)[]=[];
export const shutter={
 ready(canvas:HTMLCanvasElement):void{
  if(live?.deref()!==canvas)live=new WeakRef(canvas);if(!waiting.length)return;const asked=waiting;waiting=[];
  queueMicrotask(()=>{const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d')!.drawImage(canvas,0,0);for(const done of asked)done(c);});
 },
 /** A photo has been asked for, and the picture about to be drawn is the one. A job that
  * only draws when something moves has to draw now. */
 get asked():boolean{return waiting.length>0;},
 /** A copy of the next picture drawn, or null when no job is on screen. */
 photo():Promise<HTMLCanvasElement>|null{return live?.deref()?.isConnected?new Promise(done=>{waiting.push(done);}):null;},
};
