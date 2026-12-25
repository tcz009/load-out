import {expect,it,vi} from 'vitest';
import {STAGE_PED_SECTIONS,SHOW_PRIMARY_PARK,SHOW_HELPER_PARK,PED_STACK_PICKUP,PED_STACK_DROP,PED_STACK_CLEAR,stagePedSolids,stagePedCrossingsOpen,allStagePedsComplete,stagePedImpliesRigidAway,fixedPedCanFit} from '../src/barrier/stage-ped-plan';
import {siteRoute,helperRoute,primaryInnerRoute,siteDriveAllowed,initialSite,saveSite,readSite,SITE_LOADS,SITE_SLOTS,YARD_PADS,siteDistance,emptyCollectionPad} from '../src/barrier/working-site-plan';
import {pedestrianClear,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {FESTIVAL_ADMISSION_SECS,FESTIVAL_GUESTS,CROWD_CLEAR_SECS,guestPosition,departingGuest,festivalAdmissionStart} from '../src/barrier/working-site-visuals';
it('has continuous stage-side runs and reserved crossings until actual plant parking',()=>{
 const all=STAGE_PED_SECTIONS.map(p=>p.id),fixed=STAGE_PED_SECTIONS.filter(p=>!p.final).map(p=>p.id);
 expect(allStagePedsComplete(all)).toBe(true);expect(stagePedCrossingsOpen(fixed)).toBe(true);
 for(const x of [-34,-24,24]){expect(pedestrianClear({x,z:-13},stagePedSolids(fixed),1)).toBe(true);expect(pedestrianClear({x,z:-13},stagePedSolids(all),1)).toBe(false);}
 for(const side of [0,1]){const parts=STAGE_PED_SECTIONS.filter(p=>p.side===side);for(let i=1;i<parts.length;i++)expect(parts[i].x-parts[i].width/2).toBeCloseTo(parts[i-1].x+parts[i-1].width/2);}
});
it('routes stock delivery and both designated backstage pullouts over existing game road network',()=>{
 for(const [route,from,pad] of [[helperRoute,{x:-26,z:18},PED_STACK_PICKUP],[helperRoute,PED_STACK_PICKUP.center,PED_STACK_DROP],[helperRoute,PED_STACK_DROP.center,SHOW_HELPER_PARK],[primaryInnerRoute,{x:-28,z:29.5},SHOW_PRIMARY_PARK]] as const){
  const points=route(from,pad);
  expect(points.at(-1)).toEqual(pad.center);
  for(let i=1;i<points.length;i++)for(let f=0;f<=1;f+=.05)expect(siteDriveAllowed({x:points[i-1].x+(points[i].x-points[i-1].x)*f,z:points[i-1].z+(points[i].z-points[i-1].z)*f})).toBe(true);
 }
 expect(SHOW_HELPER_PARK.center.x-SHOW_PRIMARY_PARK.center.x).toBeGreaterThan(5);
});
it('all virtual guests stay south of the fitted backstage boundary throughout IN and OUT',()=>{
 const solids=stagePedSolids(STAGE_PED_SECTIONS.map(p=>p.id));
 for(let i=0;i<FESTIVAL_GUESTS;i++){
  let last=guestPosition(i,festivalAdmissionStart(i)+.001);
  for(let t=festivalAdmissionStart(i)+.05;t<=FESTIVAL_ADMISSION_SECS;t+=.05){const now=guestPosition(i,t);expect(pedestrianSegmentClear(last,now,solids,.27),`IN guest ${i} t=${t}`).toBe(true);last=now;}
  for(const admission of [8,FESTIVAL_ADMISSION_SECS]){let prior=departingGuest(i,admission,0);for(let t=.05;t<=CROWD_CLEAR_SECS;t+=.05){const now=departingGuest(i,admission,t);if(now.visible)expect(pedestrianSegmentClear(prior,now,solids,.27),`OUT guest ${i} t=${t}`).toBe(true);prior=now;}}
 }
});
it('persists fitted crossings and a closing-show clock without replaying the rigid or public admission',()=>{
 const store=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)});
 try{const s=initialSite();s.cableProgress=1;s.fitted=SITE_SLOTS.map(p=>p.id);s.loads=SITE_LOADS.map(()=> 'yard');s.yardOrder=SITE_LOADS.map((_,i)=>i);s.position=SHOW_PRIMARY_PARK.center;s.heading=SHOW_PRIMARY_PARK.heading;s.helper.position=SHOW_HELPER_PARK.center;s.helper.heading=SHOW_HELPER_PARK.heading;s.stagePedStack='site';s.stagePedInstalled=[STAGE_PED_SECTIONS.find(p=>p.final)!.id];saveSite(s);expect(stagePedImpliesRigidAway(readSite())).toBe(true);
 s.phase='show';s.handover=true;s.stageEgress={start:25,elapsed:31,clearAt:22};saveSite(s);expect(readSite().stageEgress).toEqual(s.stageEgress);expect(stagePedImpliesRigidAway(readSite())).toBe(false);
 }finally{vi.unstubAllGlobals();}
});

it('reserves active stage-side forklift drops while allowing early outer Ped work',()=>{const fixed=STAGE_PED_SECTIONS.filter(p=>!p.final);const early=fixed.filter(p=>fixedPedCanFit(p,false));expect(early.length).toBeGreaterThan(0);expect(early.length).toBeLessThan(fixed.length);for(const x of [-19.6,19.6])expect(pedestrianClear({x,z:-13},stagePedSolids(early.map(p=>p.id)),2.8)).toBe(true);expect(fixed.every(p=>fixedPedCanFit(p,true))).toBe(true);expect(STAGE_PED_SECTIONS.filter(p=>p.final).every(p=>!fixedPedCanFit(p,true))).toBe(true);});

it('a disabled helper clears the rack drop via a straight game-road pullout, away from the primary empty return',()=>{
 const from=PED_STACK_DROP.center,to=PED_STACK_CLEAR.center,primary=siteRoute(emptyCollectionPad(0).center,YARD_PADS[0]);
 for(let j=0;j<=20;j++){const t=j/20;expect(siteDriveAllowed({x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t})).toBe(true);}
 for(let i=1;i<primary.length;i++)for(let j=0;j<=40;j++){const t=j/40,p={x:primary[i-1].x+(primary[i].x-primary[i-1].x)*t,z:primary[i-1].z+(primary[i].z-primary[i-1].z)*t};expect(siteDistance(p,to)).toBeGreaterThan(2.35);}
});
