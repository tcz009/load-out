import {afterEach,expect,it,vi} from 'vitest';
import {ExteriorJob} from '../src/stadium-exterior/exterior-job';
import {StationDrive,bayFor} from '../src/stadium-exterior/station-drive';
import {BATCHES,CHANGES,EXTERIOR_KEY,IN_SEGMENTS,OUT_SEGMENTS,crossingFor,initialExterior,exteriorStep,writeExterior,type Action} from '../src/stadium-exterior/exterior-plan';

// Controller/storage regression only. Hold asset loading and replace DOM surfaces.
vi.mock('../src/stadium-exterior/exterior-scene',()=>({preloadExterior:()=>new Promise(()=>{})}));
afterEach(()=>vi.unstubAllGlobals());
it('keeps the actual tag 10 handoff on Continue, drawing edits, collection and reload',()=>{
 const data=new Map<string,string>();
 let denied=false;
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{if(denied)throw Error('quota');data.set(k,v);},removeItem:(k:string)=>data.delete(k)});
 vi.stubGlobal('window',{addEventListener(){}});
 vi.stubGlobal('cancelAnimationFrame',()=>{});
 let press:(sx:string,id?:string)=>void=()=>{throw Error('Missing controller');};
 const root={
  dataset:{},innerHTML:'',classList:{toggle(){}},querySelector:()=>({scrollTop:0}),querySelectorAll:()=>[],remove(){},
  addEventListener:(kind:string,fn:(e:unknown)=>void)=>{
   if(kind==='click')press=(sx,id)=>fn({target:{closest:(q:string)=>q.includes('data-sx')?{dataset:{sx,id}}:null}});
  }
 };
 vi.stubGlobal('document',{createElement:()=>root});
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
 expect(root.innerHTML).toContain('Continue to drawing');
 denied=true;press('next-first');
 expect(localStorage.getItem(key)).not.toBeNull();
 expect(root.innerHTML).toContain('Continue to drawing');
 denied=false;press('next-first');
 expect(localStorage.getItem(key)).toBeNull();
 const read=()=>JSON.parse(localStorage.getItem(EXTERIOR_KEY)!);
 expect(read().recovery?.drive.racks).toEqual(d.racks);
 job.destroy();job=start();
 expect(root.innerHTML).not.toContain('Continue to drawing');
 const fit=(p:typeof IN_SEGMENTS[number])=>{press('count',String(p.count));press('turn',p.turn);press('fit',p.id);};
 IN_SEGMENTS.forEach(fit);press('advance');
 for(const p of CHANGES){press('remove',p.id);fit(OUT_SEGMENTS.find(q=>q.zone===p.zone&&q.replacement)!);}
 press('advance');
 for(const p of OUT_SEGMENTS)press('remove',p.id);
 job.destroy();job=start();
 expect(read().phase).toBe('return');
 expect(read().recovery.stage).toBe('collect');
 expect(read().recovery.drive.racks).toEqual(d.racks);
 expect(root.innerHTML).toContain('Tag 10');
 expect(root.innerHTML).not.toContain('data-sx="assist-return"');
 press('batch','10');press('return','10');press('assist-return');
 expect(read().returned).toEqual([]);
 job.destroy();
});
