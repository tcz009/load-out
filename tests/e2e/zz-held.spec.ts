import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Proof only, never joined: what still holds a job that has been left. */
for(const which of ['round','round-no-kit','tele-kit','kit-ff'] as const)test('held '+which,async({page,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(240000);
 await page.addInitScript(()=>{(window as any).__own=[];});
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const cdp=await page.context().newCDPSession(page);
 const keep=(field:string,sel:string)=>page.evaluate(({field,sel})=>{const a=(window as any).__loadout,o=(window as any).__own;if(a?.[field]){o.push([field,new WeakRef(a[field])]);if(a[field].renderer)o.push([field+'.renderer',new WeakRef(a[field].renderer)]);}const el=document.querySelector(sel);if(el)o.push([sel,new WeakRef(el)]);},{field,sel});
 let left:string[]=[];
 for(let round=1;round<=3;round++){
 if(which!=='kit-ff'){await openWorkshopJob(page,'open-telehandler');const t=page.locator('.tele-job');await expect(t).toHaveAttribute('data-ready','true',{timeout:45000});await keep('telehandler','.tele-job');await t.locator('[data-tel-scenario]').selectOption('TH006');await t.locator('[data-tel-action=exit]').click();await expect(t).toHaveCount(0);}
 if(which!=='round-no-kit'){await openWorkshopJob(page,'open-kit-showroom');const kit=page.locator('.ks-root');await expect(kit).toBeVisible({timeout:45000});await kit.getByRole('button',{name:/Back/}).click();await expect(kit).toHaveCount(0);}
 if(which!=='tele-kit'){await openWorkshopJob(page,'open-forklift-frenzy');const f=page.locator('.ff-root');await keep('forklift','.ff-root');
  {await f.locator('[data-ff=level][data-index="0"]').click();await expect(f).toHaveAttribute('data-mode','play');await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift?.getDebugState().fleet.forklift?.status),{timeout:45000}).toBe('glb');await f.locator('[data-ff=pause]').click();await f.locator('.ff-pause [data-ff=hub]').click();}
  await f.locator('[data-ff=exit]').click();await expect(f).toHaveCount(0);}
  for(let i=0;i<12;i++){await page.waitForTimeout(1000);await cdp.send('HeapProfiler.collectGarbage');left=await page.evaluate(()=>(window as any).__own.filter((x:any)=>x[1].deref()).map((x:any)=>x[0]));if(!left.length)break;}
  console.log('HELD '+which+' round '+round+' left: '+(left.join(', ')||'nothing'));if(left.length)break;
 }
 console.log('HELD '+which+' left: '+(left.join(', ')||'nothing'));if(!left.length)return;
 const parts:string[]=[];cdp.on('HeapProfiler.addHeapSnapshotChunk',e=>parts.push(e.chunk));await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false});
 const h=JSON.parse(parts.join('')),M=h.snapshot.meta,N=h.nodes,E=h.edges,S=h.strings,nf=M.node_fields.length,ef=M.edge_fields.length,nn=M.node_fields.indexOf('name'),nc=M.node_fields.indexOf('edge_count'),et=M.edge_types[0],count=N.length/nf,first=new Uint32Array(count+1);
 for(let i=0;i<count;i++)first[i+1]=first[i]+N[i*nf+nc];
 const from=new Int32Array(count).fill(-1),by=new Int32Array(count).fill(-1),q=[0];from[0]=0;
 for(let k=0;k<q.length;k++){const n=q[k];for(let e=first[n];e<first[n+1];e++){const o=e*ef;if(et[E[o]]==='weak')continue;const to=E[o+2]/nf;if(from[to]<0){from[to]=n;by[to]=e;q.push(to);}}}
 const want=/^(Detached )?<div class="(ff-root|tele-job)|^(Detached )?HTMLDivElement|^ForkliftFrenzy$|^TelehandlerSideJob$/;let shown=0;
 for(let i=0;i<count&&shown<8;i++){const name=S[N[i*nf+nn]];if(from[i]<0||!(/ff-root|tele-job/.test(name)||/^(ForkliftFrenzy|TelehandlerSideJob)$/.test(name)))continue;if(!want.test(name)&&!/Detached/.test(name))continue;shown++;const way:string[]=[];for(let n=i,g=0;n&&g<40;g++){const o=by[n]*ef,t=et[E[o]],key=t==='element'||t==='hidden'?'['+E[o+1]+']':S[E[o+1]];way.push('.'+key.slice(0,60)+' of '+S[N[from[n]*nf+nn]].slice(0,70));n=from[n];}console.log('HELD '+which+' WAY '+name.slice(0,80)+'\n    '+way.join('\n    '));}
 // The names may be cut short in a small build: say what is detached at all.
 const d=new Map<string,number>();for(let i=0;i<count;i++){const name=S[N[i*nf+nn]];if(from[i]>=0&&/^Detached/.test(name))d.set(name.slice(0,90),(d.get(name.slice(0,90))??0)+1);}console.log('HELD '+which+' DETACHED '+[...d].slice(0,20).map(([a,b])=>b+' x '+a).join(' | '));
});
