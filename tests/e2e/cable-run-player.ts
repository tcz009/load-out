import {expect,type Page} from '@playwright/test';
import {ENDS,siteSolids,wideWay,type EndId} from '../../src/cable/cable-plan';
/** Plays Cable Crew with the same stick, keys and button as a person. It only
 * reads what the job says about itself, and it is given no short cuts. */
export type Hands='touch'|'keys';
export async function playCable(page:Page,o:{hands:Hands;start:EndId;most:number;/** cable before ramps */cableFirst?:boolean;/** another way to walk the cable, such as too tight round a corner */way?:{x:number;z:number}[];shot?:(name:string)=>Promise<void>}){
 const way=o.way??wideWay(o.start,-4.2),far=ENDS[o.start==='foh'?'stage':'foh'],begin=Date.now();
 await page.evaluate(([hands,way,far,start,cableFirst,kit])=>{
  const root=document.querySelector<HTMLElement>('.cable-run')!,d=root.dataset,w=window as unknown as {__cable:{stop:boolean;errors:string[]}};w.__cable={stop:false,errors:[]};
  const nums=(s?:string)=>(s??'').split(',').map(Number),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),keys=new Set<string>();
  const key=(k:string,on:boolean)=>{if(keys.has(k)===on)return;on?keys.add(k):keys.delete(k);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k,code:k===' '?'Space':'Key'+k.toUpperCase(),bubbles:true}));};
  const pe=(t:EventTarget,type:string,id:number,x:number,y:number)=>t.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:id===1,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));
  // The stick: up is away from the camera, right is right.
  let thumb:{x:number;y:number}|null=null;const stick=(x:number,y:number)=>{/* A reading that is not there yet: hold still for a frame. */if(!Number.isFinite(x+y))x=y=0;const n=Math.hypot(x,y);if(hands==='keys'){const m=Math.max(Math.abs(x),Math.abs(y))*.45;key('w',m>.02&&y>m);key('s',m>.02&&-y>m);key('d',m>.02&&x>m);key('a',m>.02&&-x>m);return;}
   if(n<.08){if(thumb){pe(window,'pointerup',1,thumb.x,thumb.y);thumb=null;}return;}const pad=root.querySelector<HTMLElement>('.pt-stick')!;if(!thumb){const r=pad.getBoundingClientRect();thumb={x:r.left+r.width/2,y:r.top+r.height/2};pe(pad,'pointerdown',1,thumb.x,thumb.y);}const k=Math.min(1,n)/n;pe(window,'pointermove',1,thumb.x+x*k*46,thumb.y-y*k*46);};
  const trim=(v:number)=>{for(const [side,k,on] of [['shift-left','z',v>.3],['shift-right','c',v<-.3]] as const){if(hands==='keys'){key(k,on);continue;}const b=root.querySelector<HTMLElement>('[data-pt-hold='+side+']')!;if(on===(b.dataset.down==='1'))continue;b.dataset.down=on?'1':'0';const r=b.getBoundingClientRect();pe(on?b:window,on?'pointerdown':'pointerup',side==='shift-left'?3:4,r.left+9,r.top+9);}};
  let held=false,last=0;const button=(on:boolean)=>{if(on===held)return;held=on;if(hands==='keys'){key(' ',on);return;}const b=root.querySelector<HTMLElement>('.co-act')!,r=b.getBoundingClientRect();pe(b,on?'pointerdown':'pointerup',2,r.left+r.width/2,r.top+r.height/2);};
  /** Walks towards a place in the world, through the camera. */
  const head=(x:number,z:number,slow=1)=>{const [mx,mz]=nums(d.me),y=Number(d.yaw),dx=x-mx,dz=z-mz,n=Math.hypot(dx,dz);if(n<.05){stick(0,0);return n;}const f=(dx*Math.sin(y)+dz*Math.cos(y))/n,r=(-dx*Math.cos(y)+dz*Math.sin(y))/n,k=Math.min(1,n*1.6+.25)*slow;stick(r*k,f*k);return n;};
  /* To front of house it goes down between the mats and the bins. */const lane=start.z<10?[{x:3.4,z:22},{x:3.2,z:13},{x:1,z:5}]:[];type Box={x:number;z:number;hx:number;hz:number;yaw:number};let planned=0;
  /** The shortest way over the grass on half metre squares, keeping an arm's length off everything. */
  const around=(a:{x:number;z:number},b:{x:number;z:number},boxes:Box[])=>{const G=.4,key=(i:number,k:number)=>i+','+k,near=(x:number,z:number,r:number)=>boxes.some(o=>{const c=Math.cos(o.yaw),n=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z;return Math.abs(dx*c-dz*n)<o.hx+r&&Math.abs(dx*n+dz*c)<o.hz+r;}),ok=(x:number,z:number)=>!near(x,z,.42)||Math.hypot(x-b.x,z-b.z)<.8&&!near(x,z,.25)||Math.hypot(x-a.x,z-a.z)<.7;
   let end='';const s0=[Math.round(a.x/G),Math.round(a.z/G)],e=/* The middle of the pallet is not somewhere to stand: beside it will do. */[Math.round(b.x/G),Math.round(b.z/G)],inside=!ok(Math.round(b.x/G)*G,Math.round(b.z/G)*G),from=new Map<string,string>([[key(s0[0],s0[1]),'']]),q=[s0];for(let h=0;h<q.length&&h<9000;h++){const [i,k]=q[h];if(i===e[0]&&k===e[1]||inside&&!near(i*G,k*G,.3)&&Math.hypot(i*G-b.x,k*G-b.z)<1.15){end=key(i,k);break;}for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const m=key(i+u,k+v);if(from.has(m)||!ok((i+u)*G,(k+v)*G))continue;from.set(m,key(i,k));q.push([i+u,k+v]);}}
   const out=[b];for(let c=inside?end:from.get(key(e[0],e[1]));c;c=from.get(c)){const [i,k]=c.split(',').map(Number);out.unshift({x:i*G,z:k*G});}return out.length>1?out.slice(1):out;};
  let legs=way.slice(),back=0,route:{x:number;z:number}[]=[],was='';
  const loop=(now:number)=>{
   if(w.__cable.stop||!root.isConnected||d.phase==='result'){stick(0,0);trim(0);button(false);return;}requestAnimationFrame(loop);const act=root.querySelector<HTMLElement>('.co-act')!,verb=act.hidden?'':act.querySelector('b')!.textContent!,mode=d.mode!,[mx,mz]=nums(d.me);if(mode!==was){was=mode;route=[];}
   // One clean press at a time, let go in between.
   const press=()=>{stick(0,0);trim(0);if(!held&&now-last>450){button(true);last=now;}};if(held&&mode!=='lid'&&!(mode==='walk'&&verb==='PRESS')&&now-last>120){button(false);last=now;}
   if(mode==='push'){const [x,z,h]=nums(d.trunk);while(lane.length&&Math.hypot(lane[0].x-x,lane[0].z-z)<1)lane.shift();const tx=lane[0]?.x??start.x+.3,tz=lane[0]?.z??start.z,off=wrap(Math.atan2(tx-x,tz-z)-h),n=Math.hypot(tx-x,tz-z);if(d.grip!=='true')return;if(!lane.length&&(n<.8||verb==='PARK IT'&&n<1.1)){stick(0,0);if(verb==='PARK IT')press();return;}/* + steer is to the right, and heading goes down as it turns right. */const s=-Math.max(-1,Math.min(1,off*1.8));/* Gone past it: straight back, like anybody would. */if(n<2.2&&Math.abs(off)>1.2){if(hands==='keys'){key('w',false);key('a',false);key('d',false);key('s',true);}else stick(0,-.7);return;}if(hands==='keys'){key('w',Math.abs(off)<.7);key('d',off<-.12);key('a',off>.12);key('s',false);}else stick(s,Math.abs(off)<.7?.95:.1);return;}
   if(mode==='pull'){const pull=Number(d.pull);if(d.caught&&pull>.96&&back<=0)back=now+2500;if(back>now){const y=Number(d.yaw);stick(Math.sin(y)*0,-1);if(verb==='FLICK IT'&&pull<.28){press();back=0;}return;}back=0;while(legs.length&&Math.hypot(legs[0].x-mx,legs[0].z-mz)<1)legs.shift();const g=legs[0]??far;if(verb==='LAY IT DOWN'&&Math.hypot(far.x-mx,far.z-mz)<.95){press();return;}head(g.x,g.z);return;}
   if(mode==='slide'){const [dx,dz,dy]=nums(d.miss),y=Number(d.yaw),n=Math.hypot(dx,dz);trim(Math.abs(dy)>.12?Math.sign(dy):0);if(n<.03){stick(0,0);return;}const k=Math.max(.4,Math.min(1,n*3))/n;stick((-dx*Math.cos(y)+dz*Math.sin(y))*k,(dx*Math.sin(y)+dz*Math.cos(y))*k);return;}
   if(mode==='guide'){const a=Number(d.aside),y=Number(d.yaw);if(Math.abs(a)<.06){press();return;}const k=-Math.sign(a)*Math.max(.4,Math.min(1,Math.abs(a)*4));stick(-k*Math.cos(y),k*Math.sin(y));return;}
   if(mode==='lid'){stick(0,0);button(true);return;}
   if(mode==='tidy'||mode==='none'||d.working==='true'){stick(0,0);return;}
   // On foot: go where the marker is, and press when the button says something useful.
   const wanted=cableFirst&&d.cable==='trunk'?['TAKE THE END']:d.pieces!.split(' ').some(p=>!p.startsWith('laid'))?mode==='carry'?['PUT IT DOWN']:['PICK IT UP']:d.cable==='trunk'?['TAKE THE END']:['LIFT IT IN','PRESS'];if(wanted.includes(verb)){press();return;}
   const [gx,gz]=cableFirst&&d.cable==='trunk'?nums(d.ground):nums(d.goal);if(gz===undefined||!Number.isFinite(gz))return stick(0,0);
   /* Round the kit and the ramps, the way anybody can see to go. */
   const last0=route[route.length-1];if(!last0||Math.hypot(last0.x-gx,last0.z-gz)>.6||now-planned>1500){planned=now;const row=nums(d.row),t=nums(d.trunk);route=around({x:mx,z:mz},{x:gx,z:gz},[...kit,{x:t[0],z:t[1],hx:.33,hz:.62,yaw:t[2]},{x:nums(d.mate)[0],z:nums(d.mate)[1],hx:.1,hz:.1,yaw:0},...(d.pieces!.includes('laid')?[{x:row[0],z:(row[1]+row[2])/2,hx:.3,hz:2.1,yaw:0}]:[])]);}
   while(route.length>1&&Math.hypot(route[0].x-mx,route[0].z-mz)<.35)route.shift();head(route[0].x,route[0].z);
  };requestAnimationFrame(loop);
 },[o.hands,way,far,ENDS[o.start],!!o.cableFirst,siteSolids().map(({x,z,hx,hz,yaw})=>({x,z,hx,hz,yaw:yaw??0}))] as const);
 const s=page.locator('.cable-run'),seen=new Set<string>();
 while(Date.now()-begin<o.most){const m=await s.evaluate(e=>({mode:e.dataset.mode!,phase:e.dataset.phase!,pull:Number(e.dataset.pull),left:Number(e.dataset.left)}));const name=m.phase==='result'?'gates':m.mode==='pull'?m.left<14?'pull-far':'pull':m.mode;if(!seen.has(name)&&(name!=='pull'||m.left<30)){seen.add(name);await o.shot?.(name);}if(m.phase==='result')return;await page.waitForTimeout(200);}
 const end=await s.evaluate(e=>JSON.stringify(e.dataset));await page.evaluate(()=>{(window as unknown as {__cable:{stop:boolean}}).__cable.stop=true;});expect(end,'the job was not finished in time').toBe('');
}
