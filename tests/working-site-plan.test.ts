import {describe,it,expect,vi} from 'vitest';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,SITE_DRAWING_CLOSED,initialSite,siteJobs,primaryAutoSiteJob,nextReturnDockOwner,PRIMARY_IDLE_POINT,HELPER_IDLE_POINT,siteDistance,sitePickup,siteDrop,sitePickupAs,siteDropAs,siteCrewStep,siteStageEmpty,siteCanShow,siteOpen,sitePublic,siteClose,siteCableStep,siteDestination,siteRoute,primaryInnerRoute,helperRoute,siteDriveAllowed,helperYieldPoint,TRUCK_DOCK,TRUCK_ORDER,TRUCK_BATCHES,TOP_STACKS,BOTTOM_STACKS,truckRank,truckBatchFor,truckPickupPad,YARD_PADS,yardIndex,emptyCollectionPad,readSite,saveSite,type SitePad,type VehicleRole,type WorkingState} from '../src/barrier/working-site-plan';
const arrive=(s:WorkingState,p:SitePad,role:VehicleRole='primary')=>{const v=role==='primary'?s:s.helper;v.position={...p.center};v.heading=p.heading;};
const pick=(s:WorkingState,i:number,role:VehicleRole='primary')=>{const j=siteJobs(s).find(j=>j.i===i)!;expect(j).toBeTruthy();arrive(s,j.pad,role);expect(sitePickupAs(s,i,role)).toBe(true);};
const drop=(s:WorkingState,role:VehicleRole='primary')=>{const d=siteDestination(s,role)!;expect(d).toBeTruthy();arrive(s,d,role);expect(siteDropAs(s,role)).toBe(true);};
const fit=(s:WorkingState,i:number)=>{for(const t of SITE_LOADS[i].slots)expect(siteCrewStep(s,i,t.id)).toBe(true);};
describe('fictional complete working site',()=>{
 it('stocks 93 closed sections and 13 carriers across two rigid batches',()=>{expect(SITE_SLOTS).toHaveLength(93);expect(SITE_DRAWING_CLOSED).toBe(true);expect(SITE_LOADS.filter(x=>!x.gate).map(x=>x.slots.length)).toEqual(Array(10).fill(9));expect(SITE_LOADS.filter(x=>x.gate).map(x=>x.slots.length)).toEqual([1,1,1]);expect(TRUCK_BATCHES.map(b=>b.length)).toEqual([7,6]);expect(new Set(TRUCK_ORDER).size).toBe(13);for(const [batch,b] of TRUCK_BATCHES.entries())for(const [rank,i] of b.entries()){expect(truckBatchFor(i)).toBe(batch);expect(truckRank(i)).toBe(rank);}expect(TOP_STACKS).toHaveLength(4);expect(BOTTOM_STACKS).toHaveLength(4);expect(YARD_PADS).toHaveLength(13);});
 it('allows parallel crew and two independent drivers through full build, open and strike',()=>{const s=initialSite();expect(siteOpen(s)).toBe(false);expect(sitePickup(s,0)).toBe(false);for(const [order,i] of TRUCK_ORDER.entries()){pick(s,i);if(order>0)fit(s,TRUCK_ORDER[order-1]);drop(s);expect(sitePublic(s)).toBe(false);}fit(s,TRUCK_ORDER.at(-1)!);expect(s.fitted).toHaveLength(93);expect(siteCanShow(s)).toBe(false);for(let i=0;i<10;i++)expect(siteStageEmpty(s,i)).toBe(true);
 pick(s,0);arrive(s,emptyCollectionPad(0),'helper');expect(sitePickupAs(s,0,'helper')).toBe(false);
 pick(s,1,'helper');expect(yardIndex(s,0)).toBe(0);expect(yardIndex(s,1)).toBe(1);expect(s.carried).toBe(0);expect(s.helper.carried).toBe(1);drop(s,'helper');drop(s);
 for(let i=2;i<13;i++){const r=i%2?'helper':'primary';pick(s,i,r);drop(s,r);}expect(siteOpen(s)).toBe(false);siteCableStep(s,1);const id=s.fitted[0];s.fitted[0]=s.fitted[1];expect(siteCanShow(s)).toBe(false);s.fitted[0]=id;expect(siteOpen(s)).toBe(true);expect(sitePublic(s)).toBe(true);expect(siteClose(s)).toBe(true);expect(sitePublic(s)).toBe(false);
 while(s.loads.some(x=>x==='yard')){const j=siteJobs(s).find(j=>j.action==='bring')!;pick(s,j.i,'helper');drop(s,'helper');fit(s,j.i);}
 expect(siteJobs(s).filter(j=>j.action==='out').every(j=>truckBatchFor(j.i)===0)).toBe(true);
 while(s.loads.some(x=>x!=='returned')){const j=siteJobs(s).find(j=>j.action==='out')!;expect(j).toBeTruthy();pick(s,j.i);drop(s);}
 expect(s.phase).toBe('strike');siteCableStep(s,1);expect(s.phase).toBe('complete');expect(s.fitted).toEqual([]);expect(s.loads.every(x=>x==='returned')).toBe(true);});
 it('assigns the primary an independent staged empty whenever truck work is not ready',()=>{
 const s=initialSite();s.position={x:-22,z:-12};s.loads[0]='empty';s.loads[3]='empty';siteStageEmpty(s,0);siteStageEmpty(s,3);
 expect(primaryAutoSiteJob(s,3,()=>false)?.i).toBe(0);
 expect(primaryAutoSiteJob(s,0,()=>false)?.i).toBe(3);
 expect(primaryAutoSiteJob(s,3,()=>true)?.action).toBe('load');
 s.loads[3]='delivered';expect(primaryAutoSiteJob(s,0,()=>false)).toBeNull();
 pick(s,0,'helper');expect(primaryAutoSiteJob(s,null,()=>false)).toBeNull();
 s.loads[3]='empty';expect(primaryAutoSiteJob(s,null,()=>false)?.i).toBe(3);
 pick(s,3);expect(siteDestination(s)).not.toEqual(siteDestination(s,'helper'));
 drop(s);drop(s,'helper');expect(s.yardOrder).toEqual([0,3]);
 });
 it('shares strike returns while preserving priority for a loaded truck job',()=>{
 const s=initialSite();s.phase='strike';s.loads.fill('yard');s.yardOrder=SITE_LOADS.map((_,i)=>i);
 expect(primaryAutoSiteJob(s,null,()=>true)?.action).toBe('bring');
 s.loads[2]='full';expect(primaryAutoSiteJob(s,null,()=>true)?.action).toBe('out');
 });
 it('serializes both drivers at the rigid while independent loaded pickups can proceed',()=>{
 const s=initialSite();s.phase='strike';s.loads.fill('full');s.yardOrder=SITE_LOADS.map((_,i)=>i);
 pick(s,1);pick(s,4,'helper');expect(s.carried).toBe(1);expect(s.helper.carried).toBe(4);
 const owner=nextReturnDockOwner(s,null,0,true)!;expect(owner).not.toBeNull();
 const waiting=owner==='primary'?'helper':'primary';expect(nextReturnDockOwner(s,owner,0,true)).toBe(owner);
 drop(s,owner);expect(nextReturnDockOwner(s,owner,0,true)).toBe(owner);
 const vehicle=owner==='primary'?s:s.helper;vehicle.position={x:-26,z:27};
 expect(nextReturnDockOwner(s,owner,0,true)).toBe(waiting);
 expect(nextReturnDockOwner(s,null,0,false)).toBeNull();
 drop(s,waiting);expect(s.loads[1]).toBe('returned');expect(s.loads[4]).toBe('returned');
 });
 it('parks idle drivers outside the shared dock and the marked game through lanes',()=>{
 expect(siteDriveAllowed(PRIMARY_IDLE_POINT)).toBe(true);expect(siteDriveAllowed(HELPER_IDLE_POINT)).toBe(true);
 expect(siteDistance(PRIMARY_IDLE_POINT,{x:PRIMARY_IDLE_POINT.x,z:27})).toBeGreaterThan(2.35);
 expect(siteDistance(PRIMARY_IDLE_POINT,TRUCK_DOCK.center)).toBeGreaterThan(6.5);
 expect(YARD_PADS.every(p=>siteDistance(HELPER_IDLE_POINT,p.center)>2.35)).toBe(true);
 });
 it('reserves unique slots, checks upper support and prevents pull from underneath',()=>{const s=initialSite();s.loads.fill('empty');for(let i=0;i<10;i++)siteStageEmpty(s,i);for(let i=0;i<4;i++){pick(s,i);drop(s);}pick(s,4);for(let i=5;i<9;i++){pick(s,i,'helper');drop(s,'helper');}expect(siteJobs(s).some(j=>j.i===9)).toBe(false);drop(s);pick(s,9,'helper');drop(s,'helper');s.phase='strike';expect(siteJobs(s).filter(j=>j.action==='bring').map(j=>j.i)).toEqual([5,6,7,8,9]);});
 it('routes both actors between truck, all drop/collection and yard bays along game roads',()=>{const pads=[TRUCK_DOCK,...TRUCK_ORDER.map(truckPickupPad),...SITE_LOADS.map(l=>l.pad),...SITE_LOADS.map((_,i)=>emptyCollectionPad(i)),...YARD_PADS];for(const r of [siteRoute,primaryInnerRoute,helperRoute])for(const a of pads)for(const b of pads){const route=r(a.center,b);for(let i=1;i<route.length;i++)for(let j=0;j<=20;j++){const f=j/20;if(!siteDriveAllowed({x:route[i-1].x+(route[i].x-route[i-1].x)*f,z:route[i-1].z+(route[i].z-route[i-1].z)*f}))throw Error(JSON.stringify({r:r.name,a,b,i,j,route}));}}expect(siteDriveAllowed({x:0,z:0})).toBe(false);});
 it('lives in a new save namespace and restores independent vehicle state',()=>{const store=new Map<string,string>([['loadout.mojo-working-site.v1','old']]);vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)});try{const s=initialSite();pick(s,0,'helper');saveSite(s);expect(readSite()).toEqual(s);expect(SITE_KEY).not.toBe('loadout.mojo-working-site.v1');expect(store.get('loadout.mojo-working-site.v1')).toBe('old');s.carried=0;saveSite(s);expect(readSite()).toEqual(initialSite());}finally{vi.unstubAllGlobals();}});
});

describe('dual driver crossing yield',()=>{
 it('finds a road retreat at the recorded truck-lane crossing without crossing the other vehicle',()=>{const helper={x:-26,z:21.92},primary={x:-28.329,z:22.5};const end=helperYieldPoint(helper,primary,Math.PI/2)!;expect(end).toBeTruthy();expect(Math.hypot(end.x-primary.x,end.z-primary.z)).toBeGreaterThan(5);for(let i=1;i<=100;i++){const p={x:helper.x+(end.x-helper.x)*i/100,z:helper.z+(end.z-helper.z)*i/100};expect(siteDriveAllowed(p)).toBe(true);expect(Math.hypot(p.x-primary.x,p.z-primary.z)).toBeGreaterThan(2.35);}});
 it('does not invent an escape through occupied crew space',()=>{expect(helperYieldPoint({x:-26,z:21.92},{x:-28.329,z:22.5},Math.PI/2,()=>false)).toBeNull();});
});
