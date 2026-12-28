import {test,type CDPSession,type Page} from '@playwright/test';
import {LET_GO,type Held} from './forklift-driver';
import {driveSeat,type Seat,type Seen} from './forklift-leg';
/** `screen`: only what is drawn on the display, the stick and the LIFT and LOWER
 * buttons. `keys`: only W A S D, R and F. `mixed`: the stick, with R and F. */
export type HandsOn='mixed'|'screen'|'keys';
type Shown=Seen&{at:string;n:number;felt:number};
type InPage={__watch?:(root:string|null)=>void;__shown:(s:Shown)=>void};
type Eyes={last:Shown|null;wake:(()=>void)|null};
/** Pictures arriving from the page, newest first come: one watcher for each page. */
const watched=new WeakMap<Page,Eyes>();
/** The player's eyes and hands on a machine in the browser. Every input is a
 * real key or a real press and drag on the controls. What makes it work on a
 * machine that draws three pictures a second is only in how it waits:
 *  - the page tells what each new picture shows as it is drawn. Asking for it
 *    costs five or six pictures an answer, two seconds at three a second;
 *  - inputs that belong together are given together, not one per picture;
 *  - how long an input takes to be felt is measured in the game's own time. */
export class Hands{
 /** Game seconds from one look to the next, and from a look to its input being felt. */
 span=.05;delay=0;
 private held:Held=LET_GO;private keys=new Set<string>();private sent:Promise<unknown>[]=[];private wrong:unknown=null;private clock='';private heard=0;private asked=-1;private stick={x:0,y:0};private lifting=0;private levers:{x:number;y:number}[]=[];
 private constructor(private page:Page,private on:HandsOn,private cdp:CDPSession|null,private eyes:Eyes){}
 /** Takes the controls of the machine in the job at `selector`. */
 static async on(page:Page,selector:string,on:HandsOn){
  // Playwright's own drag asks a Chromium page four questions for every move of a held
  // pointer, one picture each. Its DevTools line gives the same real pointer in one.
  const cdp=on!=='keys'&&page.context().browser()?.browserType().name()==='chromium'?await page.context().newCDPSession(page):null;
  let eyes=watched.get(page);if(!eyes){const mine:Eyes=eyes={last:null,wake:null};watched.set(page,mine);await page.exposeFunction('__shown',(s:Shown)=>{mine.last=s;mine.wake?.();});}
  const h=new Hands(page,on,cdp,eyes),middle=async(q:string)=>{const b=(await page.locator(selector+' '+q).boundingBox())!;return {x:b.x+b.width/2,y:b.y+b.height/2};};eyes.last=null;
  if(on==='screen')h.levers=[await middle('[data-pt-hold=up]'),await middle('[data-pt-hold=down]')];
  if(on!=='keys'){h.stick=await middle('.pt-stick');await h.point('mouseMoved',h.stick.x,h.stick.y,false);await h.point('mousePressed',h.stick.x,h.stick.y);}
  await page.evaluate(q=>{const w=window as unknown as InPage;
   if(!w.__watch){let sel:string|null=null,on=false,at='',n=0,felt=0;const root=()=>sel?document.querySelector<HTMLElement>(sel):null;
    for(const k of ['keydown','keyup','pointermove','pointerdown','pointerup'])window.addEventListener(k,()=>{n++;felt=Number(root()?.dataset.clock??0);},{capture:true,passive:true});
    const see=()=>{const h=root();if(!h){on=false;return;}const d=h.dataset;if(d.clock!==undefined&&d.clock!==at){at=d.clock;w.__shown({at,clock:Number(at),n,felt,data:{...d} as Record<string,string>,step:h.querySelector('.pt-step')?.textContent??'',driving:!(h.querySelector('.pt-drive') as HTMLElement|null)?.hidden});}requestAnimationFrame(see);};
    w.__watch=q=>{sel=q;at='';if(q&&!on){on=true;requestAnimationFrame(see);}};}
   w.__watch(q);},selector);
  return h;
 }
 private point(type:'mouseMoved'|'mousePressed'|'mouseReleased',x:number,y:number,down=true):Promise<unknown>{
  if(this.cdp)return this.cdp.send('Input.dispatchMouseEvent',{type,x,y,button:down?'left':'none',buttons:down&&type!=='mouseReleased'?1:0,clickCount:type==='mouseMoved'?0:1});
  return type==='mouseMoved'?this.page.mouse.move(x,y):type==='mousePressed'?this.page.mouse.down():this.page.mouse.up();
 }
 private key(k:string,on:boolean){if(on===this.keys.has(k))return [];if(on)this.keys.add(k);else this.keys.delete(k);return [on?this.page.keyboard.down(k):this.page.keyboard.up(k)];}
 /** The next picture the game has drawn, and everything readable on it. */
 async look():Promise<Seen>{
  const e=this.eyes;if(!e.last)await new Promise<void>((done,no)=>{const t=setTimeout(()=>no(new Error('No new picture for 30 seconds')),30000);e.wake=()=>{clearTimeout(t);done();};});
  const s=e.last!;e.last=null;e.wake=null;
  if(this.wrong)throw this.wrong;
  if(this.clock!==''&&s.clock>=Number(this.clock)){const gap=s.clock-Number(this.clock);this.span+=(gap-this.span)*.3;
   if(this.asked>=0){if(s.n>this.heard){this.delay+=(Math.max(0,s.felt-this.asked)-this.delay)*.3;this.asked=-1;}else if(s.clock-this.asked>this.delay)this.delay=s.clock-this.asked;}}
  this.clock=s.at;this.heard=s.n;return s;
 }
 /** Holds this from now on. Gives only what has changed, all of it at once. */
 async hold(h:Held){
  const out:Promise<unknown>[]=[];
  if(this.on!=='screen')out.push(...this.key('r',h.lift>0),...this.key('f',h.lift<0));
  else if(Math.sign(h.lift)!==this.lifting){this.lifting=Math.sign(h.lift);let {x,y}=this.stick;
   if(this.lifting)({x,y}=this.levers[this.lifting>0?0:1]);
   out.push(this.point('mouseReleased',x,y),this.point('mouseMoved',x,y,false),this.point('mousePressed',x,y));}
  if(this.on==='keys')out.push(...this.key('d',h.steer>0),...this.key('a',h.steer<0),...this.key('w',h.throttle>0),...this.key('s',h.throttle<0));
  else if(!this.lifting&&(h.steer!==this.held.steer||h.throttle!==this.held.throttle)){
   const steer=Math.max(-.97,Math.min(.97,h.steer)),room=Math.sqrt(1-steer*steer),throttle=Math.max(-room,Math.min(room,h.throttle)),k=Math.hypot(steer,throttle),n=k<.02?0:.085+.915*Math.min(1,k)**(1/1.22),r=k?46*n/k:0;
   out.push(this.point('mouseMoved',this.stick.x+steer*r,this.stick.y-throttle*r));}
  this.held=h;if(!out.length)return;
  if(this.asked<0)this.asked=Number(this.clock);
  this.sent.push(Promise.all(out).catch(e=>{this.wrong??=e;}));if(this.sent.length>2)await this.sent.shift();
 }
 /** Lets go of everything, for certain, and looks away. */
 async letGo(){
  await Promise.all([...this.keys].flatMap(k=>this.key(k,false)));if(this.on!=='keys')await this.point('mouseReleased',this.stick.x,this.stick.y);await Promise.all(this.sent.splice(0));await this.cdp?.detach().catch(()=>{});await this.page.evaluate(()=>(window as unknown as InPage).__watch?.(null)).catch(()=>{});this.held=LET_GO;
 }
}
/** Into the test report, or the log when a film is being recorded. */
const note=(description:string,type='backed off')=>{try{test.info().annotations.push({type,description});}catch{console.log(type+': '+description);}};
/** Drives the machine the player sits in, in the job at `selector`, until `read` says they are out of the seat. */
export async function driveForklift(page:Page,selector:string,on:HandsOn,read:(s:Seen)=>Seat|null,say:(s:Seen)=>string):Promise<string[]>{
 const hands=await Hands.on(page,selector,on);try{return await driveSeat(hands,on==='keys',read,say,note);}finally{note('looked every '+hands.span.toFixed(2)+' s, felt '+hands.delay.toFixed(2)+' s later','pace');await hands.letGo();}
}
