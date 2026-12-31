import * as T from 'three';

/** Setting a canvas's size wipes it, even to the size it already has. A job is told its new size after its frame is
 * drawn, so unless something draws again the player is shown one empty frame: every time the phone is turned.
 *
 * This is the one place that puts it right, for any job. After `keepPicture(renderer)`:
 * - a size that has not changed does nothing at all;
 * - a size that has changed wipes the canvas, and the job's own last picture is drawn again before anybody sees it,
 *   with its own camera, and with every part of it where the job splits the screen;
 * - that happens once a frame at most. A second new size in the same frame waits for the next one.
 * A job that moves things only while it draws (somebody's step aside) hands over its own way of drawing.
 * A job that draws straight after changing size, as an Auto quality step does, is drawn once, as ever. */
interface Shot{scene:T.Object3D;camera:T.Camera;part:Part|null;}
/** One part of a split screen, on a picture `of` this size, and where its camera stood: one camera may take several. */
interface Part{view:T.Vector4;cut:T.Vector4;of:T.Vector2;fills:boolean;at:T.Vector3;turn:T.Quaternion;fov:number;}
/** The same all through one frame. */
const frameTime=():number=>Number(document.timeline?.currentTime??performance.now());

const kept=new WeakSet<T.WebGLRenderer>();
export function keepPicture(renderer:T.WebGLRenderer,own?:()=>void,frame:()=>number=frameTime):void{
 if(kept.has(renderer))return;kept.add(renderer);
 const canvas=renderer.domElement,setSize=renderer.setSize.bind(renderer),render=renderer.render.bind(renderer),size=new T.Vector2(),view=new T.Vector4(),cut=new T.Vector4();
 let shots:Shot[]=[],drawnAt=NaN,redrawnAt=NaN,wiped=false,asked=false,waiting:[number,number,boolean?]|null=null;
 const redraw=()=>{
  asked=false;if(!wiped||!canvas.isConnected)return;redrawnAt=frame();wiped=false;renderer.getSize(size);if(own){own();return;}
  // The shadows are still there: only the picture was lost.
  const shadows=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
  // A job that splits all of it goes by its own page, which has turned before the canvas has: its parts tell how big that was.
  const parts=shots.flatMap(s=>s.part?[s.part]:[]),all=parts.length===shots.length?new T.Vector2(Math.max(...parts.map(p=>p.view.x+p.view.z)),Math.max(...parts.map(p=>p.view.y+p.view.w))):null;
  const fit=(v:T.Vector4,of:T.Vector2)=>{const x=size.x/of.x,y=size.y/of.y;return new T.Vector4(v.x*x,v.y*y,v.z*x,v.w*y);};
  for(const {scene,camera,part} of shots){
   if(!part){render(scene,camera);continue;}
   const at=camera.position.clone(),turn=camera.quaternion.clone(),lens=camera instanceof T.PerspectiveCamera?camera:null,fov=lens?.fov??0,aspect=lens?.aspect??1,of=all??part.of,box=fit(part.view,of);
   camera.position.copy(part.at);camera.quaternion.copy(part.turn);if(lens){lens.fov=part.fov;if(part.fills)lens.aspect=box.z/box.w;lens.updateProjectionMatrix();}
   renderer.setViewport(box);renderer.setScissor(fit(part.cut,of));renderer.setScissorTest(true);render(scene,camera);
   camera.position.copy(at);camera.quaternion.copy(turn);if(lens){lens.fov=fov;lens.aspect=aspect;lens.updateProjectionMatrix();}
  }
  if(shots.some(s=>s.part)){renderer.setScissorTest(false);renderer.setViewport(0,0,size.x,size.y);}
  renderer.shadowMap.autoUpdate=shadows;
 };
 const change=(w:number,h:number,style?:boolean)=>{waiting=null;setSize(w,h,style);wiped=true;if(shots.length&&!asked){asked=true;queueMicrotask(redraw);}};
 renderer.setSize=(w,h,style)=>{
  const ratio=renderer.getPixelRatio();renderer.getSize(size);
  if(size.x===w&&size.y===h&&canvas.width===Math.floor(w*ratio)&&canvas.height===Math.floor(h*ratio)){
   waiting=null;if(style!==false){canvas.style.width=w+'px';canvas.style.height=h+'px';}renderer.setViewport(0,0,w,h);return;
  }
  if(shots.length&&redrawnAt===frame()){if(!waiting)requestAnimationFrame(()=>{if(waiting)change(...waiting);});waiting=[w,h,style];return;}
  change(w,h,style);
 };
 renderer.render=(scene,camera)=>{
  render(scene,camera);if(renderer.getRenderTarget())return;
  const now=frame(),split=renderer.getScissorTest();if(now!==drawnAt||!split&&renderer.autoClear)shots=[];drawnAt=now;wiped=false;let part:Part|null=null;
  if(split){renderer.getSize(size);renderer.getViewport(view);renderer.getScissor(cut);const lens=camera instanceof T.PerspectiveCamera?camera:null;
   part={view:view.clone(),cut:cut.clone(),of:size.clone(),fills:!!lens&&Math.abs(lens.aspect/(view.z/view.w)-1)<.01,at:camera.position.clone(),turn:camera.quaternion.clone(),fov:lens?.fov??0};}
  shots.push({scene,camera,part});
 };
}
