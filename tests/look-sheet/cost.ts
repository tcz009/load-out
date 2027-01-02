import type {Page} from '@playwright/test';
/** How long one picture takes, with the card made to finish each run before the clock is read. Time is handed to the job a sixtieth at a time. */
export const watchCost=(p:Page)=>p.addInitScript(()=>{
 const w=window as any,raf=window.requestAnimationFrame.bind(window),now=performance.now.bind(performance),get=HTMLCanvasElement.prototype.getContext;let own:FrameRequestCallback[]|null=null,t=0;const all=new Map<HTMLCanvasElement,WebGL2RenderingContext>();let drawn=0;
 HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,...a:any[]){const c=(get as any).apply(this,a);if(a[0]==='webgl2'&&c&&!all.has(this)){all.set(this,c);const clear=c.clear.bind(c);c.clear=(b:number)=>{drawn++;clear(b);};}return c;} as any;
 window.requestAnimationFrame=f=>own?own.push(f):raf(f);performance.now=()=>own?t:now();
 w.__cost=()=>new Promise(done=>{t=now();own=[];setTimeout(()=>{const gl=[...all].filter(([c])=>c.isConnected&&c.checkVisibility()).sort((a,b)=>b[0].width*b[0].height-a[0].width*a[0].height)[0]?.[1],px=new Uint8Array(4),end=()=>gl?.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px),go=(n:number)=>{end();drawn=0;let seen=0;const a=now();for(let i=0;i<n;i++){const was=drawn;t+=1000/60;const q=own!;own=[];for(const f of q)f(t);if(drawn>was)seen++;}end();return [(now()-a)/Math.max(1,seen),seen];};go(20);const out:number[][]=[];for(let k=0;k<8;k++)out.push(go(30));const q=own!;own=null;for(const f of q)raf(f);out.sort((a,b)=>a[0]-b[0]);done([+out[0][0].toFixed(2),+out[4][0].toFixed(2),out[0][1]]);},60);});
});
