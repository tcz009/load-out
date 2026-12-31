import type {CDPSession,Page} from '@playwright/test';
import {ChairHand} from '../../src/chairs/chair-assist';
import {ChairJob,type Aim,type Hall} from '../../src/chairs/chair-job';
/** Eyes and one finger. The page tells what each new picture shows as it is
 * drawn: the job's own plain hall, nothing more. The same head as "Crew does
 * it" decides what to do next, and every move of it is then made with a real
 * finger on the real stick, button and picture, or with real keys. It never
 * presses "Crew does it", and only one finger is ever down. */
export type Told={hall:Hall;aim:Aim|null;held:number;speed:number;turn:'you'|'crew';rigs:{to:string;tipping:string;speed:number;swing:number;back:boolean;over:boolean}[];face:number;grip:number;assist:boolean};
export type Seen=Told&{data:Record<string,string>};
type InPage={__ccSeen:(s:Seen)=>void};type Root=HTMLElement&{job:()=>Told};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),SEL='.chair-clear-up ';
export class Player{
 /** Game seconds from one look to the next. */
 span=.05;private last:Seen|null=null;private wake:(()=>void)|null=null;private clock=-1;at={x:0,y:0};on='';private keys=new Set<string>();/** touches sent, for the record */touches=0;
 private constructor(readonly page:Page,private cdp:CDPSession|null){}
 static async sit(page:Page){
  const p=new Player(page,page.context().browser()?.browserType().name()==='chromium'?await page.context().newCDPSession(page):null);await page.exposeFunction('__ccSeen',(s:Seen)=>{p.last=s;p.wake?.();});
  await page.evaluate(()=>{const w=window as unknown as InPage;let at='';const see=()=>{const r=document.querySelector<HTMLElement>('.chair-clear-up') as Root|null;if(r){const j=r.job(),k=j.hall.tally.time+r.dataset.phase!+r.dataset.card;if(k!==at){at=k;w.__ccSeen({...j,data:{...r.dataset} as Record<string,string>});}}requestAnimationFrame(see);};requestAnimationFrame(see);});return p;
 }
 async look():Promise<Seen>{
  if(!this.last)await new Promise<void>((ok,no)=>{const t=setTimeout(()=>no(new Error('No new picture for 40 seconds')),40000);this.wake=()=>{clearTimeout(t);ok();};});const s=this.last!;this.last=null;this.wake=null;
  const c=s.hall.tally.time;if(this.clock>=0)this.span+=(clamp(c-this.clock,0,1)-this.span)*.25;this.clock=c;return s;
 }
 private point(type:'touchStart'|'touchMove'|'touchEnd',x:number,y:number):Promise<unknown>{this.at={x,y};this.touches++;
  if(this.cdp)return this.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  return type==='touchMove'?this.page.mouse.move(x,y):type==='touchStart'?this.page.mouse.move(x,y).then(()=>this.page.mouse.down()):this.page.mouse.up();}
 async down(on:string,x:number,y:number){if(this.on)await this.lift();this.on=on;await this.point('touchStart',x,y);}
 async move(x:number,y:number){if(Math.hypot(x-this.at.x,y-this.at.y)>.6)await this.point('touchMove',x,y);}
 async lift(){if(!this.on)return;this.on='';await this.point('touchEnd',this.at.x,this.at.y);}
 async box(sel:string){/* a look, never a wait: what was offered may be gone again by now */const b=await this.page.evaluate(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return r.width?{x:r.x,y:r.y,width:r.width,height:r.height}:null;},SEL+sel);return b?{...b,cx:b.x+b.width/2,cy:b.y+b.height/2}:null;}
 async hold(keys:readonly string[]){for(const k of [...this.keys])if(!keys.includes(k)){this.keys.delete(k);await this.page.keyboard.up(k);}for(const k of keys)if(!this.keys.has(k)){this.keys.add(k);await this.page.keyboard.down(k);}}
 async leave(){await this.lift().catch(()=>{});await this.hold([]).catch(()=>{});await this.cdp?.detach().catch(()=>{});}
}
export type Beat=string;
/** Plays the open shift from wherever it is to its last picture. */
export async function playShift(page:Page,o:{limit:number;keys?:boolean;until?:(s:Seen)=>boolean;on?:(beat:Beat,s:Seen)=>Promise<void>;/** on foot they only ever walk at the yellow pointer */pointer?:boolean}):Promise<Seen>{
 const p=await Player.sit(page),brain=new ChairHand(),end=Date.now()+o.limit,seen=new Set<string>();let s=await p.look(),was=s.hall.tally.time,rest=0,stick={x:0,y:0};
 /** Where everybody was, every ten seconds of the job: the last of it goes into the message if this fails. */
 const trail:string[]=[],mark=()=>{const h=s.hall,n=(v:number)=>v.toFixed(1);if(Math.floor(h.tally.time/10)*10<=Number(trail.at(-1)?.split(' ')[0]??-1))return;trail.push([Math.floor(h.tally.time/10)*10,h.stage,s.turn,'me',n(h.me.x),n(h.me.z),h.push||'-','mover',n(h.trolley.x),n(h.trolley.z),...h.crew.flatMap((c,i)=>['crew'+i,n(c.x),n(c.z),c.push?'push':c.hand?'chair':'-','mover',n(c.cart.x),n(c.cart.z)]),'floor',h.chairs.filter(c=>c.at==='floor').length,h.stacks.map(k=>k.slot+':'+k.items.length).join(',')].join(' '));};
 const tell=async(b:Beat)=>{if(seen.has(b)||!o.on)return;seen.add(b);await o.on(b,s);};
 try{
  while(s.data.phase==='work'){
   mark();
   if(Date.now()>end)throw new Error('Out of time at '+JSON.stringify({stage:s.hall.stage,time:s.hall.tally.time,me:s.hall.me,push:s.hall.push,at:s.hall.trolley,offer:s.data.offer,span:p.span,lost:brain.lost}));if(o.until?.(s))break;
   await tell(s.hall.stage);if(s.aim&&(s.hall.stacks.find(k=>k.slot===s.aim!.to)?.items.length??0)>=2)await tell('aim');if(s.hall.push==='trolley')await tell(s.hall.stacks.some(k=>k.slot==='trolley-0')?s.rigs[0].tipping?'tipping':'loaded':'pushing');
   const j=new ChairJob(s.hall),me={...s.hall.me};Object.assign(j.h.me,me);Object.assign(j,{aim:s.aim,held:s.held,turn:s.turn});j.rigs.forEach((r,i)=>Object.assign(r,s.rigs[i]));const dt=clamp(s.hall.tally.time-was,.001,.5);was=s.hall.tally.time;
   const face=s.face,think=brain.next(dt,j),[lx,lz]=(s.data.lead??'').split(',').map(Number),led=o.pointer&&!s.aim&&!s.hall.push&&!s.data.offer&&s.data.lead?{x:lx-me.x,z:lz-me.z}:null,i=led?{x:led.x/(Math.hypot(led.x,led.z)||1),z:led.z/(Math.hypot(led.x,led.z)||1),act:false,letGo:false}:think,right=i.x*Math.cos(face)-i.z*Math.sin(face),up=-i.x*Math.sin(face)-i.z*Math.cos(face);
   if(o.keys){
    if(i.letGo){await p.hold([]);await page.keyboard.press('h');}
    else if(s.aim&&s.aim.drop<0){const e=j.off(),d=Math.hypot(e.x,e.z);await p.hold([]);if(rest>0)rest--;else if(d<.045||d<.16&&p.span>.09){await page.keyboard.press(' ',{delay:60});rest=2;}else{rest=2;const kx=e.x*Math.cos(face)-e.z*Math.sin(face),ky=-e.x*Math.sin(face)-e.z*Math.cos(face),k=Math.abs(kx)>Math.abs(ky)?kx>0?'a':'d':ky>0?'s':'w';await page.keyboard.press(k,{delay:clamp(Math.max(Math.abs(kx),Math.abs(ky))/.5*1000*.85,20,500)});}}
    else if(i.act)await p.hold([' ']);
    else{const m=Math.hypot(right,up);await p.hold(m<.12?[]:[...right>m*.38?['d']:right<-m*.38?['a']:[],...up>m*.38?['w']:up<-m*.38?['s']:[]]);}
   }else if(i.letGo){await p.lift();const b=await p.box('[data-pt=horn]');if(b){await p.down('horn',b.cx,b.cy);await p.lift();}}
   else if(s.aim){
    // The finger goes down anywhere on the picture, draws the chair over, and lets go.
    const v=page.viewportSize()!;if(s.aim.drop>=0)await p.lift();else if(p.on!=='chair'){await p.lift();await p.down('chair',v.width*.5,v.height*.56);await p.move(v.width*.5+2,v.height*.56);rest=2;}
    // Look again only once the last move is on the picture: letting go on an old look drops it mid-swing.
    else if(rest>0)rest--;
    else{const e=j.off(),d=Math.hypot(e.x,e.z);if(d<.036)await p.lift();else{rest=2;const c=Math.cos(s.face),n=Math.sin(s.face),x=-(e.x*c-e.z*n)/s.grip,y=(-e.x*n-e.z*c)/s.grip,k=clamp(70/Math.max(1,Math.hypot(x,y)),0,.8);await p.move(p.at.x+x*k,p.at.y+y*k);}}
   }else if(i.act){if(p.on!=='button'){await p.lift();const b=await p.box('.sl-clamp:not(.idle)');if(b)await p.down('button',b.cx,b.cy);}}
   else{
    const m=Math.hypot(right,up),most=clamp(.5/Math.max(.05,p.span)/2.8,.3,1),k=Math.min(m,most);
    if(m<.03)await p.lift();else{if(p.on!=='stick'){await p.lift();const b=await p.box('.pt-stick');if(!b){s=await p.look();continue;}await p.down('stick',b.cx,b.cy);stick={x:b.cx,y:b.cy};}const r=46*(.085+.915*k**(1/1.22));await p.move(stick.x+right/m*r,stick.y-up/m*r);}
   }
   s=await p.look();
  }
  return s;
 }catch(e){throw new Error((e instanceof Error?e.message:String(e))+'\nLast two minutes:\n'+trail.slice(-12).join('\n'));
 }finally{await p.leave();}
}
