import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Where one picture's time goes in Plant Drop on this machine. Measuring only: no job checks here. */
export type Way={size?:[number,number];low?:boolean;aa?:boolean;css?:string;modes?:string[]};
export async function probe(page:Page,name:string,{size=[1440,900],low=false,aa=true,css='',modes=['base']}:Way={}){
 await page.addInitScript(({aa})=>{
  const p=(window as any).__p={mode:'base',off:false,calls:0,skipped:0,js:0,pics:[] as number[][]};
  const get=HTMLCanvasElement.prototype.getContext as any;(HTMLCanvasElement.prototype as any).getContext=function(k:string,o:any){return get.call(this,k,aa?o:{...o,antialias:false});};
  const g=WebGL2RenderingContext.prototype as any,bind=g.bindFramebuffer;g.bindFramebuffer=function(t:number,f:unknown){if(t!==0x8CA8)p.off=!!f;return bind.call(this,t,f);};
  for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const was=g[n];g[n]=function(...a:unknown[]){if(p.mode==='nodraw'||p.mode==='noshadow'&&p.off){p.skipped++;return;}p.calls++;return was.apply(this,a);};}
  const raf=window.requestAnimationFrame.bind(window);let at=-1;
  window.requestAnimationFrame=cb=>raf(t=>{const a=performance.now();if(t!==at){at=t;p.pics.push([a,0,p.calls,p.skipped]);}cb(t);const l=p.pics.at(-1)!;l[1]+=performance.now()-a;});
 },{aa});
 await page.setViewportSize({width:size[0],height:size[1]});await boot(page);
 if(low){await page.evaluate(()=>{for(const k of Object.keys(localStorage)){try{const v=JSON.parse(localStorage.getItem(k)!);if(v?.settings&&'quality' in v.settings){v.settings.quality='low';localStorage.setItem(k,JSON.stringify(v));}}catch{/* not a save */}}});await boot(page);}
 if(css)await page.addStyleTag({content:css});
 await openWorkshopJob(page,'open-plant-drop');const s=page.locator('.plant-drop');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await page.waitForTimeout(4000);
 const about=await page.evaluate(()=>{const c=document.querySelector<HTMLCanvasElement>('.plant-drop canvas')!,g=c.getContext('webgl2')!,x=g.getExtension('WEBGL_debug_renderer_info');return {canvas:c.width+'x'+c.height,quality:c.dataset.quality,cores:navigator.hardwareConcurrency,smooth:g.getContextAttributes()?.antialias,by:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''};});
 for(const mode of modes){
  const r=await page.evaluate(async mode=>{const p=(window as any).__p,s=document.querySelector<HTMLElement>('.plant-drop')!;p.mode=mode;await new Promise(d=>setTimeout(d,1500));p.pics.length=0;const c=Number(s.dataset.clock),t=performance.now();await new Promise(d=>setTimeout(d,12000));
   const q=p.pics.slice(),sec=(performance.now()-t)/1000,js=q.map((x:number[])=>x[1]).sort((a:number,b:number)=>a-b),n=q.length;return {pics:(n/sec).toFixed(1),each:(sec*1000/Math.max(1,n)).toFixed(0),js:(js[n>>1]??0).toFixed(0),draws:n>1?Math.round((q[n-1][2]-q[0][2])/(n-1)):0,skipped:n>1?Math.round((q[n-1][3]-q[0][3])/(n-1)):0,speed:((Number(s.dataset.clock)-c)/sec).toFixed(2)};},mode);
  console.log(`PROBE ${name} / ${mode}: ${r.pics} pictures a second, ${r.each} ms each, script ${r.js} ms, ${r.draws} draws (${r.skipped} skipped), game speed ${r.speed} | ${JSON.stringify(about)}`);
 }
}
export {test};
