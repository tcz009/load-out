import {afterEach,expect,it,vi} from 'vitest';
import {ExteriorJob} from '../src/stadium-exterior/exterior-job';
import {StationDrive,bayFor} from '../src/stadium-exterior/station-drive';
import {BATCHES,CHANGES,EXTERIOR_KEY,IN_SEGMENTS,OUT_SEGMENTS,crossingFor,initialExterior,exteriorStep,writeExterior,type Action} from '../src/stadium-exterior/exterior-plan';

// Controller/storage regression only. Hold asset loading and replace DOM surfaces.
vi.mock('../src/stadium-exterior/exterior-scene',()=>({preloadExterior:()=>new Promise(()=>{})}));
// What is written on the page, kept as plain words. That only changes are written has its own test: steady-text.
vi.mock('../src/ui/steady-text',()=>({
 setText:(el:{textContent:string},words:string)=>{el.textContent=words;},
 setHtml:(el:{innerHTML:string},html:string)=>{el.innerHTML=html;},
 setList:(el:{innerHTML:string},pieces:readonly (readonly [string,string])[])=>{el.innerHTML=pieces.map(([,html])=>html).join('');},
}));
afterEach(()=>vi.unstubAllGlobals());
it('keeps the actual tag 10 handoff on Continue, drawing edits, collection and reload',()=>{
 const data=new Map<string,string>();
 let denied=false;
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{if(denied)throw Error('quota');data.set(k,v);},removeItem:(k:string)=>data.delete(k)});
 vi.stubGlobal('window',{addEventListener(){}});
 vi.stubGlobal('cancelAnimationFrame',()=>{});
 let press:(sx:string,id?:string)=>void=()=>{throw Error('Missing controller');};
 // The page is laid out once and its parts stay: each is found again by its name. A new job starts with new ones.
 const parts=new Map<string,ReturnType<typeof blank>>(),blank=()=>({style:{},dataset:{},scrollTop:0,hidden:true,textContent:'',innerHTML:'',querySelector:()=>null});
 const part=(k:string)=>{if(!parts.has(k))parts.set(k,blank());return parts.get(k)!;},panel=()=>part('.sx-panel').innerHTML;
 const root={
  dataset:{},innerHTML:'',classList:{toggle(){}},querySelector:part,querySelectorAll:()=>[],remove(){},
  addEventListener:(kind:string,fn:(e:unknown)=>void)=>{
   if(kind==='click')press=(sx,id)=>fn({target:{closest:(q:string)=>q.includes('data-sx')?{dataset:{sx,id}}:null}});
  }
 };
 vi.stubGlobal('document',{createElement:(kind:string)=>{
  if(kind!=='template'){parts.clear();return root;}
  const cut={innerHTML:'',content:{get children(){return cut.innerHTML?[{dataset:{},className:'card',outerHTML:cut.innerHTML}]:[];}}};return cut;
 }});
 const start=()=>new ExteriorJob({append(){}} as unknown as HTMLElement,{play(){}} as unknown as ConstructorParameters<typeof ExteriorJob>[1],()=>{});
 let s=initialExterior();
 const act=(a:Action)=>{s=exteriorStep(s,a).state;};
 for(const batch of BATCHES){
  const pair={batch,bay:batch};
  act({type:'spot'});act({type:'load',...pair});act({type:'travel',...pair});
  if(crossingFor(batch))act({type:'hold'});
  act({type:'spot'});act({type:'deliver',...pair});
 }
 writeExterior(s);
 const d=new StationDrive(s);
 for(const b of BATCHES)d.racks[b]=bayFor(b);
 d.racks['03'].x+=.34;
 d.activeTag='10';d.done=true;d.arenaReady=true;
 Object.assign(d.forklift.pose,{x:d.cargo.x,z:d.cargo.z-3.7});
 const key='loadout.stadium-first-delivery.v1';
 localStorage.setItem(key,JSON.stringify(d.snapshot(s)));
 let job=start();
 expect(panel()).toContain('Continue to drawing');
 denied=true;press('next-first');
 expect(localStorage.getItem(key)).not.toBeNull();
 expect(panel()).toContain('Continue to drawing');
 denied=false;press('next-first');
 expect(localStorage.getItem(key)).toBeNull();
 const read=()=>JSON.parse(localStorage.getItem(EXTERIOR_KEY)!);
 expect(read().recovery?.drive.racks).toEqual(d.racks);
 job.destroy();job=start();
 expect(panel()).not.toContain('Continue to drawing');
 const fit=(p:typeof IN_SEGMENTS[number])=>{press('count',String(p.count));press('turn',p.turn);press('fit',p.id);};
 IN_SEGMENTS.forEach(fit);press('advance');
 for(const p of CHANGES){press('remove',p.id);fit(OUT_SEGMENTS.find(q=>q.zone===p.zone&&q.replacement)!);}
 press('advance');
 for(const p of OUT_SEGMENTS)press('remove',p.id);
 job.destroy();job=start();
 expect(read().phase).toBe('return');
 expect(read().recovery.stage).toBe('collect');
 expect(read().recovery.drive.racks).toEqual(d.racks);
 expect(panel()).toContain('Tag 10');
 expect(panel()).not.toContain('data-sx="assist-return"');
 press('batch','10');press('return','10');press('assist-return');
 expect(read().returned).toEqual([]);
 job.destroy();
});
