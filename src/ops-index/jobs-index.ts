/**
 * Read-only Operations Manual index. Projected from the actual game registries;
 * text-only descriptions of private UI rules are kept in one explicit map.
 * No saved player data is read, written or transmitted by this module.
 */
import { WORKSHOP_GROUPS, LED_JOBS } from '../ui/workshop-menu';
import { CAREER_LEVELS, CAREER_CHAPTERS } from '../game/levels/career';
import { chapterBossSpec } from '../game/levels/chapter-bosses';
import { SPLIT_LOAD_LEVELS } from '../game/levels/split-load';
import { NIGHTMARE_LEVELS } from '../game/levels/nightmare';
import { DISPATCH_JOBS } from '../game/levels/dispatch-jobs';
import { FESTIVAL_SCENARIOS } from '../game/levels/festival';
import { LIGHTING_RIG } from '../game/levels/lighting-rig';
import { SCENIC_SHIFT } from '../game/levels/scenic-shift';
import { RANKS, LIVERIES, CREW_KITS, ACHIEVEMENTS } from '../game/progression';
import { VEHICLES, vehicleDef } from '../game/vehicles';
import { locationDef } from '../game/locations';
import type { LevelDef } from '../game/types';
import { FORKLIFTS, FORKLIFT_LEVELS } from '../forklift/forklift-data';
import { TELE_CHALLENGES } from '../telehandler/job';
import { SHIFTS as EMPTY_SHIFTS } from '../empties/empties-state';
import { TICKETS, STAGES, courseFor } from '../plant/training';
import { SITE_SHIFTS } from '../site-access/site-progression';
import { BARRIER_FAMILIES, barrierKey } from '../barrier/barrier-progression';
import { LOGISTICS_JOBS } from '../barrier/logistics-plan';
import { ROUTE_CONTRACTS } from '../flooring/route-plan';
import { CONTRACTS } from '../crew-contracts/contracts';
import { SPOT_ROUTINES } from '../followspot/followspot-routines';
import { LED_CONTRACTS } from '../led/led-contracts';
import { NYE_VARIANTS, POD_COUNT, TRUCK_COUNT } from '../nye/nye-state';
import { PONTOON_VARIANTS } from '../pontoon/pontoon-state';
import { DRONE_CONTRACTS } from '../drone/drone-state';
import { ACTS, VENUES, manifestCases } from '../touring/tour-day';
import { TOURING_TRANSPORT_KIT } from '../touring/touring-transport-kit';
import { FIELD_LAYOUT } from '../festival/festival-layout';
import { STADIUM_STAGES,STADIUM_STOCK } from '../stadium/stadium-changeover-state';
import { DEPARTMENTS, CORE_DEPARTMENTS, creativeCareer } from '../venues/creative-career';
import { CREATIVE_CONTRACTS, EXHIBITION_CONTRACTS } from '../venues/creative-contracts';
import { FAMILIES,CREATIVE_BY_ID } from '../venues/creative-plan';
import { CREW_RATES } from '../venues/creative-logistics';
import { LEVELS as TRUSS_LEVELS } from '../truss/levels';
import { TRUSS_MODES } from '../truss/modes';
import { ACHIEVEMENTS as TRUSS_ACHIEVEMENTS } from '../truss/progress';
import { tetrisMilestoneStars } from '../game/tetris-milestones';
import { ROOM_PRESETS, hasClubStarter, roomCeilingM } from '../truss/room-blueprint';

export interface JobIndexRecord {
 readonly id:string;
 readonly title:string;
 readonly category:string;
 readonly description:string;
 readonly source:string;
 readonly status:string;
 readonly related?:readonly string[];
 readonly action?:string;
 readonly credits?:string;
 readonly url?:string;
}
const LOAD='Career load', QUAL='Crew qualifications', BLUE='Blueprint Studio', ECON='Event economy';
const NO='No explicit game-credit payout.';
const STARS='1–3 shared load stars on successful completion; best stars retained, not added per replay. No game credits.';
const LOCAL='1–3 local shift stars; independent of main career rank. No game credits.';
const TRAIN='Department completion flag; no explicit game-credit payout.';
const EVENT='Variable game credits: qualifying career net profit after the full show and return; Practice earns 0.';
const parent=(action:string)=>'workshop:'+action;
const job=(id:string,title:string,category:string,description:string,source:string,status='Playable',credits=NO,action?:string,related?:readonly string[]):JobIndexRecord=>({id,title,category,description,source,status,credits,...(action?{action}:{}),...(related?.length?{related}:{})});
const categoryFor=(action:string)=>WORKSHOP_GROUPS.find(g=>g.jobs.some(j=>j.action===action))?.title??'Show production';
const via=(action:string,id:string,title:string,description:string,source:string,credits=NO,status='Playable',related:readonly string[]=[])=>job(id,title,categoryFor(action),description,source,status,credits,action,[parent(action),...related]);

/** Additional facts not represented in the menu: explicitly source-located. */
const hub:Record<string,readonly [string,string,string,string?]> = {
 'open-stadium-exterior':['src/stadium-exterior/exterior-plan.ts','Fictional station-to-arena board. Ten tagged yard/flatbed/stadium runs, visible banksman readiness before manual virtual lifts, fan and delivery-bike crossing markers, crew assist after two manual deliveries, 40 virtual panels, match the arrival and egress drawing then return all stock. Active state and local best score saved. Not a real venue map or crowd plan.',NO],
 'open-empties':['src/empties/empties-state.ts','Three rooms with per-shift autosave; complete the previous room to unlock the next. Best floor area, moves, medals and replay count saved.',LOCAL],
 'open-dispatch-picker':['src/game/levels/dispatch-jobs.ts; src/game/dispatch-receiving.ts','Pick a touring load, finish truck packing, then receive and check its exact manifest. Delivery receipt is saved; checked stock can transfer to Blueprint Studio.',STARS],
 'open-lighting-rig':['src/game/levels/lighting-rig.ts','Bonus truck load, in Tea Break; no countdown. Uses the normal loading record and stars.',STARS],
 'open-scenic-shift':['src/game/levels/scenic-shift.ts','Bonus scenic truck load, in Tea Break; no countdown. Uses the normal loading record and stars.',STARS],
 'open-plant-yard':['src/plant/training.ts','Six fictional game tickets; Practice, Assessment and advanced Contract. Working at height assessment unlocks scissor and cherry picker training. Best errors and plays saved. Not real qualifications.','Game-only ticket and local score; no game credits.'],
 'open-forklift-frenzy':['src/forklift/forklift-data.ts; src/forklift/forklift-frenzy.ts','Separate forklift ladder with its own stars, best results and vehicle progression. Successful shift marks Forklift qualified.',LOCAL+' Forklift qualification.'],
 'open-telehandler':['src/telehandler/job.ts; src/telehandler/side-job.ts','Five selectable game scenarios; completion records best time and plays; marks Telehandler.',TRAIN+' Best time, completions.'],
 'open-site-access':['src/site-access/site-progression.ts','Three local graded shifts, each cleared to open the next. Site access qualification.',LOCAL+' Site access qualification.'],
 'open-chippy-crew':['src/site-access/site-progression.ts','Pop-up get-in, then Night Strike. Results in the site-shift store.',LOCAL],
 'open-flooring-crew':['src/flooring/flooring-crew.ts; src/flooring/route-plan.ts','Basic pedestrian floor and trackway; two advanced route puzzles, with saved best panel counts and sequential advanced unlock.',TRAIN+' Advanced best panel counts.'],
 'open-barrier-shift':['src/barrier/barrier-shift.ts; src/barrier/logistics-plan.ts','Five families of three levels, plus separate paired-crew delivery/drawing logistics. Completion/unlock flags, logistics active-state saves.',TRAIN+' Local completion flags.'],
 'open-seating-crew':['src/seating/seating-crew.ts','Conference completion unlocks grandstand and VIP. Saves conference flag and Seating qualification.',TRAIN],
 'open-power-crew':['src/power/power-crew.ts','Virtual stage supply build; completing all flags marks Power qualified.',TRAIN],
 'open-advanced-site':['src/crew-contracts/contracts.ts','Seating and power tracks; each grade opens after the preceding grade in the same track. Saves local stars and best moves.',LOCAL+' Relevant department qualification.'],
 'open-exhibition-crew':['src/venues/venue-job.ts; src/venues/creative-plan.ts','Fixed-seed indoor exhibition build: numbered bays, place the required kit and open the exhibition. Marks Exhibition qualified at opening; the separately managed Exhibition Contracts / Own Your Event are the settlement path.',TRAIN],
 'open-exhibition-contracts':['src/venues/creative-contracts.ts; src/venues/creative-results.ts','Three separate graded expo contracts. Meet the brief and complete the prior contract to unlock the next. Successful full strike also records the Exhibition qualification.',EVENT],
 'open-rig-prep':['src/rig-prep/rig-prep.ts','Identify and close all lifting-kit cases. Marks Rigging qualified.',TRAIN],
 'open-advanced-rigging':['src/crew-contracts/contracts.ts','Three graded manifest decisions; next grade unlocks with previous result.',LOCAL+' Rigging qualification.'],
 'open-truss-master':['src/truss/levels.ts; src/truss/modes.ts; src/truss/progress.ts','Truss blueprints and nine modes, separate stars/achievements. Blueprint Studio and room presets save designs; completion marks Truss construction.',LOCAL+' Sandbox designs earn no stars.'],
 'open-cable-crew':['src/cable/cable-crew.ts','Route fictional cable, fit ramps and power on. Completes Cable qualification.',TRAIN],
 'open-patch-crew':['src/patch-crew/patch-crew.ts','Match virtual patch leads to the plan. Completing all steps marks Patch qualified.',TRAIN],
 'open-soundcheck':['src/soundcheck/soundcheck.ts','Check the wireless kit and crew talkgroups. Completion marks Soundcheck qualified.',TRAIN],
 'open-show-control':['src/show-control/show-control.ts','Fit and connect virtual rack equipment, then power on. Completes Show control qualification.',TRAIN],
 'open-advanced-production':['src/crew-contracts/contracts.ts','Cable, Patch, Soundcheck and Show control tracks with three independent grades each. Best moves, stars and plays saved.',LOCAL+' Relevant department qualification.'],
 'open-followspot':['src/followspot/followspot-routines.ts; src/followspot/followspot-job.ts','Four performances. Next routine opens after a pass; tracking, brightness and required extra cue score each need 60%. Best tracking/intensity saved.',TRAIN+' Local percentages, no shared stars.'],
 'open-field-to-festival':['src/festival/festival-layout.ts; src/festival/field-to-festival.ts',Object.values(FIELD_LAYOUT).flat().length+' build checkpoints from site preparation to the live two-stage reveal. Checkpoint and hardware flag saved. No explicit payout or career stars.',NO],
 'open-nye-crew':['src/nye/nye-state.ts','Three London Eye lighting preview shifts, individually saved, with crew assist and full return/dispatch. Completed history survives replay.',NO,'Preview'],
 'open-drone-crew':['src/drone/drone-state.ts','Entertainment light-show preview: allocate six tagged cases, cue visuals, strike and dispatch. Best local score, active selected contract and completed history saved.',NO,'Preview'],
 'open-pontoon-crew':['src/pontoon/pontoon-state.ts','Three fictional riverside jobs with six floating modules, kit, show and return; saved variant state and completion history across replays.',NO,'Preview'],
 'open-stadium-changeover':['src/stadium/stadium-changeover-state.ts; docs/STADIUM-SUMMER-CHANGEOVER.md','Five linked configurations, four pitch-protection checkpoints (Terram and white flooring with forklift delivery/collection), '+STADIUM_STOCK.length+' fictional tagged stock batches plus two protection batches, exact moves and restoration to football. Each stage grade and active progress persist.','Local grade (0–100); no game-credit payout.'],
 'open-tour-day':['src/touring/tour-day.ts; src/touring/touring-day-recipe.json','Playable development preview: build the morning rig, headliner backline, artist vans and changeovers, live faults, strike and dispatch to the next venue. Active tour saves.',NO,'Preview'],
 'open-venue-takeover':['src/venues/venue-plan.ts; src/venues/venue-job.ts','Generated stadium, arena, field, park and exhibition layouts. Complete placement/GO for the generated event; does not automatically pay a full career receipt.',NO],
 'open-own-event':['src/venues/creative-career.ts; src/venues/creative-show.ts; src/venues/creative-results.ts','Free Practice or qualifying Career venue. Design, hire, install, run the show, resolve faults, strike and settle. Saved local projects and receipts.',EVENT,'Sandbox'],
 'open-vehicle-showroom':['src/showroom/vehicle-showroom.ts','Inspect the game fleet and vehicle parts. No job or leaderboard.',NO,'Reference'],
 'open-kit-showroom':['src/showroom/kit-showroom.ts; src/truss/kit-bench.ts','Inspect game equipment models and component details; not a hire invoice.',NO,'Reference'],
 'open-led-technician':['src/led/led-technician.ts; src/led/led-contracts.ts','Eight-cabinet wall and signal rig, optional fault recovery; three graded advanced contracts in the wall menu. Completion marks LED qualified.',TRAIN],
 'open-led-ground-stack':['src/led/led-technician.ts','Build ground-supported wall, match signal and reveal. Marks LED qualified.',TRAIN],
 'open-led-flown':['src/led/led-technician.ts','Build simulated flown wall and power-up. Marks LED qualified; game only.',TRAIN],
};
const workshop=[...WORKSHOP_GROUPS.flatMap(g=>g.jobs.map(j=>({g:g.title,j}))),...LED_JOBS.map(j=>({g:'Show production',j}))].map(({g,j})=>{
 const [source,detail,reward,status]=hub[j.action]??['src/ui/workshop-menu.ts','Open the listed Workshop destination.',NO];
 return job(parent(j.action),j.title,g,j.description+'. '+detail,source,status??'Playable',reward,j.action);
});
const tetrisMilestones=Array.from({length:101},(_,n)=>n).filter(n=>n>0&&tetrisMilestoneStars(n)>tetrisMilestoneStars(n-1)).map(n=>n+' = '+tetrisMilestoneStars(n)+'★').join(', ');
const modeRows=[
 job('mode:career','Career',LOAD,CAREER_LEVELS.length+' sequential loading jobs. Clear each with at least one star to unlock the next. Best score, time, stars and plays saved.','src/game/levels/career.ts; src/game/progression.ts','Playable',STARS,'nav-career'),
 job('mode:tea','Tea Break',LOAD,'Home → Tea Break → unlocked career load. No countdown; par still matters for the third star.','src/ui/app.ts; src/game/session.ts','Playable',STARS,'nav-home',['mode:career']),
 job('mode:getout','Get Out',LOAD,'Home → Get Out → unlocked career job. Finish before its countdown expires.','src/ui/app.ts; src/game/session.ts','Playable',STARS,'nav-home',['mode:career']),
 job('mode:perfect','Perfect Load',LOAD,'Home → Perfect Load. Only unlocked jobs with optional bonus manifests appear. Required stock, then bonus stock to reach utilisation target.','src/ui/app.ts; src/game/session.ts','Playable',STARS,'nav-home',['mode:career']),
 job('mode:tetris','Truck Tetris',LOAD,'Home → Truck Tetris. Endless three-slot queue; ends when no incoming piece fits. Best score and item count saved.','src/game/tetris.ts; src/game/tetris-milestones.ts; src/game/progression.ts','Playable','Shared best-run milestones: '+tetrisMilestones+'. No game credits.','nav-home'),
 job('mode:festival','Festival Chaos',LOAD,'Home → Festival Chaos. Clear job 059 to unlock. Run linked career trucks; each result saved, scenario clear achievement.','src/game/levels/festival.ts; src/ui/app.ts','Playable',STARS,'nav-home',['career:L059']),
 job('mode:daily','Daily Shift',LOAD,'Home → Daily Shift. UTC-seeded puzzle, unlimited replay; best daily stars/score and streak recorded.','src/game/levels/daily.ts; src/game/progression.ts','Playable',STARS,'nav-home'),
 job('mode:nightmare','Nightmare Shift',LOAD,'Home → Nightmare Shift → choose harder authored load. Separate manifests with surprise cargo, wrong-truck and other twists.','src/game/levels/nightmare.ts; src/ui/app.ts','Playable',STARS,'nav-home'),
 job('mode:split','Split Load',LOAD,'Career → Split Load. Clear career job 060, then the preceding split job for each subsequent unlock. Two vehicles, one manifest.','src/game/levels/split-load.ts; src/ui/app.ts','Playable',STARS,'nav-career',['career:L060']),
];
const loadingDetail=(l:LevelDef)=>l.client+' · '+l.brief+' '+l.manifest.reduce((n,m)=>n+m.count,0)+' required pieces · '+(l.vehicleIds??[l.vehicleId]).map(id=>vehicleDef(id).short).join(' + ')+' · '+locationDef(l.location).name+' · par '+l.parTime+'s'+(l.optionalManifest?.length?' · Perfect Load target '+l.perfectTarget+'%.':'.');
const loads=[
 ...CAREER_LEVELS.map((l,i)=>job('career:'+l.id,l.id+' · '+l.title,LOAD,loadingDetail(l)+(chapterBossSpec(l)?' Chapter boss: '+chapterBossSpec(l)!.twist.replaceAll('_',' ')+'.':'')+' Career '+(i?'unlock: finish '+CAREER_LEVELS[i-1].id+'.':'starts unlocked.'),'src/game/levels/career.ts','Playable',STARS,'nav-career',['mode:career',...(i?['career:'+CAREER_LEVELS[i-1].id]:[]),...(l.optionalManifest?.length?['mode:perfect']:[])])),
 ...SPLIT_LOAD_LEVELS.map((l,i)=>job('split:'+l.id,l.id+' · '+l.title,LOAD,loadingDetail(l)+' Unlock: '+(i?'finish '+SPLIT_LOAD_LEVELS[i-1].id:'clear L060')+'.','src/game/levels/split-load.ts','Playable',STARS,'nav-career',['mode:split',i?'split:'+SPLIT_LOAD_LEVELS[i-1].id:'career:L060'])),
 ...NIGHTMARE_LEVELS.map(l=>job('nightmare:'+l.id,l.title,LOAD,loadingDetail(l)+' Home → Nightmare Shift.','src/game/levels/nightmare.ts','Playable',STARS,'nav-home',['mode:nightmare'])),
 ...DISPATCH_JOBS.map(l=>via('open-dispatch-picker','dispatch:'+l.id,l.title,loadingDetail(l)+' After loading, receive checked stock into the same delivery receipt.','src/game/levels/dispatch-jobs.ts; src/game/dispatch-receiving.ts',STARS,'Playable',['blueprint:studio'])),
 ...FESTIVAL_SCENARIOS.map(s=>job('festival:'+s.id,s.name,LOAD,s.tagline+' Trucks: '+s.levelIds.join(' → ')+'. Unlock after L059.','src/game/levels/festival.ts','Playable',STARS,'nav-home',['mode:festival',...s.levelIds.map(id=>'career:'+id)])),
];
const barrierTitles:Record<typeof BARRIER_FAMILIES[number],readonly [string,string,string]> = {
 ped:['Open the Gates','Queue Turnback','Festival Gate Changeover'], mojo:['Front of Stage','Pit Return & Access','Headline Pit Changeover'],
 chapter:['Keep the Crossing Clear','Split Crossing','After-hours Road Crossing'],met:['Secure the Service Lane','Secure Kit Compound','Live Delivery Changeover'],heras:['Fence the Perimeter','Corner Perimeter','Compound Strike']
};
const trackAction=(track:string)=>track==='Seating'||track==='Power'?'open-advanced-site':track==='Rigging'?'open-advanced-rigging':'open-advanced-production';
const departmentAction:Record<typeof DEPARTMENTS[number],string>={
 'Forklift':'open-forklift-frenzy','Truss construction':'open-truss-master','Telehandler':'open-telehandler','Flooring':'open-flooring-crew','Barriers':'open-barrier-shift','Rigging':'open-rig-prep','Cable':'open-cable-crew','LED':'open-led-technician','Power':'open-power-crew','Seating':'open-seating-crew','Soundcheck':'open-soundcheck','Patch':'open-patch-crew','Show control':'open-show-control','Followspot':'open-followspot','Site access':'open-site-access','Exhibition':'open-exhibition-crew',
};
const workshopJobs=[
 ...EMPTY_SHIFTS.map((s,i)=>via('open-empties','empties:'+s.id,s.name,s.brief+' '+s.stock.reduce((n,k)=>n+k.count,0)+' cases; gold floor target '+s.goldFloor+' cells. '+(i?'Complete '+EMPTY_SHIFTS[i-1].name+' first.':'Open immediately.')+' Active room, local stars, best moves and floor usage saved.','src/empties/empties-state.ts',LOCAL,'Playable',i?['empties:'+EMPTY_SHIFTS[i-1].id]:[])),
 ...FORKLIFT_LEVELS.map((l,i)=>via('open-forklift-frenzy','forklift:'+l.id,l.title,l.brief+' Par '+l.parTime+' seconds. '+(i?'Finish '+FORKLIFT_LEVELS[i-1].title+' with at least one forklift star first.':'Starts unlocked.')+' Forklift-specific results, not main load stars.','src/forklift/forklift-data.ts; src/forklift/forklift-frenzy.ts',LOCAL+' Forklift qualification.','Playable',i?['forklift:'+FORKLIFT_LEVELS[i-1].id]:[])),
 ...TELE_CHALLENGES.map(l=>via('open-telehandler','tele:'+l.id,l.title,l.description+' '+l.location+' · par '+l.par+'s. Best time and completions saved.','src/telehandler/job.ts',TRAIN)),
 ...TICKETS.flatMap(t=>STAGES.map((stage,i)=>{const c=courseFor(t.id,stage);return via('open-plant-yard','plant:'+t.id+':'+stage,t.name+' · '+c.title,t.summary+' '+c.goals.length+' game goals. '+(t.pre?'First pass '+TICKETS.find(p=>p.id===t.pre)!.name+' assessment. ':'')+(i?'Complete '+STAGES[i-1]+' first.':'Practice entry.')+' '+(stage==='practice'?'Practice has no error cap.':'Pass with at most '+c.limit+' mistakes.')+' Per-stage results saved.','src/plant/training.ts','Game-only '+(stage==='assessment'?'ticket unlock':'training result')+'; no game credits.','Playable',[...(i?['plant:'+t.id+':'+STAGES[i-1]]:[]),...(t.pre?['plant:'+t.pre+':assessment']:[])]); })),
 ...SITE_SHIFTS.map(s=>via(s.id.startsWith('chippy')?'open-chippy-crew':'open-site-access','site:'+s.id,s.title,s.detail+' '+(s.id==='delivery'?'Complete induction (or existing site qualification) first.':s.id==='clearance'?'Complete delivery first.':s.id==='chippy-strike'?'Complete pop-up get-in first.':'Entry shift.')+' Best local stars saved.','src/site-access/site-progression.ts',LOCAL)),
 ...BARRIER_FAMILIES.flatMap(f=>([1,2,3] as const).map(n=>via('open-barrier-shift','barrier:'+barrierKey(f,n),barrierTitles[f][n-1],['','Training: collect and install the matched piece.','Plan & fit: check layout/orientation and open access.','Full shift: build, inspect, run and return the kit.'][n]+' '+(n>1?'Complete previous '+f+' shift.':'Starts unlocked.')+' Local completion flag saved.','src/barrier/barrier-progression.ts; src/barrier/barrier-shift.ts',TRAIN,'Playable',n>1?['barrier:'+barrierKey(f,(n-1) as 1|2)]:[]))),
 ...LOGISTICS_JOBS.map(j=>via('open-barrier-shift','barrier-logistics:'+j.id,j.title,j.description+' · '+j.slots.length+' drawing slots. '+(j.prerequisite?'Finish '+LOGISTICS_JOBS.find(p=>p.id===j.prerequisite)?.title+' first.':'Available without other logistics completion.')+' Active build/return state saved.','src/barrier/logistics-plan.ts',TRAIN,'Playable',j.prerequisite?['barrier-logistics:'+j.prerequisite]:[])),
 ...([{id:'walkway',title:'Walk This Way',desc:'Eight pedestrian sheets and two ramps.'},{id:'road',title:'The Get-In Road',desc:'Five heavy trackway mats and two ramps.'}] as const).map(r=>via('open-flooring-crew','floor:'+r.id,r.title,r.desc+' Basic floor install and open route.','src/flooring/flooring-crew.ts',TRAIN)),
 ...ROUTE_CONTRACTS.map((r,i)=>via('open-flooring-crew','floor:'+r.id,r.title,r.caption+' · '+r.stock+' game panels, target '+r.gold+' or fewer. '+(i?'Complete previous advanced route.':'Open immediately.')+' Best panel count saved.','src/flooring/route-plan.ts',TRAIN+' Best panel count.','Playable',i?['floor:'+ROUTE_CONTRACTS[i-1].id]:[])),
 ...([{id:'conference',title:'Conference Call',desc:'24 linked folding chairs, six banks.'},{id:'grandstand',title:'Grandstand Build',desc:'Three tiers, seats, stairs and rails.'},{id:'vip',title:'The VIP Lounge',desc:'24 upholstered seats with centre aisle.'}] as const).map((r,i)=>via('open-seating-crew','seat:'+r.id,r.title,r.desc+' '+(i?'Complete Conference Call first.':'Starts unlocked.')+' Conference completion flag saved.','src/seating/seating-crew.ts',TRAIN,'Playable',i?['seat:conference']:[])),
 ...CONTRACTS.map(c=>via(trackAction(c.track),'crew-contract:'+c.id,c.title,c.track+' · '+['Intermediate','Advanced','Expert'][c.level]+'. '+c.brief+' '+c.phases.length+' graded phase(s). '+(c.level?'Previous grade in same department required.':'Entry grade.')+' Best local stars, best moves and plays saved.','src/crew-contracts/contracts.ts',LOCAL+' '+c.track+' qualification.','Playable',c.level?['crew-contract:'+CONTRACTS.find(p=>p.track===c.track&&p.level===c.level-1)!.id]:[])),
 ...SPOT_ROUTINES.map((r,i)=>via('open-followspot','spot:'+i,r,'Follow the moving performer and relevant cue/fader. '+(i?'Pass '+SPOT_ROUTINES[i-1]+' first.':'Entry performance.')+' Local qualifying score ≥60% tracking, intensity and extra cue; best tracking/intensity saved.','src/followspot/followspot-routines.ts; src/followspot/followspot-job.ts',TRAIN,'Playable',i?['spot:'+(i-1)]:[])),
 ...LED_CONTRACTS.map(c=>via('open-led-technician','led:'+c.id,c.title,c.brief+' Select Advanced jobs from LED Technician. '+(c.previous?'Finish previous contract '+LED_CONTRACTS.find(p=>p.id===c.previous)?.title+'.':'Entry contract.')+' Three replay variants; best stars/moves/errors/attempts saved.','src/led/led-contracts.ts',LOCAL+' LED qualification.','Playable',c.previous?['led:'+c.previous]:[])),
 ...NYE_VARIANTS.map(s=>via('open-nye-crew','nye:'+s.id,s.name,s.detail+' '+POD_COUNT+' lighting dollies, '+TRUCK_COUNT+' trucks; save/resume per variant.','src/nye/nye-state.ts',NO,'Preview')),
 ...PONTOON_VARIANTS.map(s=>via('open-pontoon-crew','pontoon:'+s.id,s.name,s.detail+' Save/resume each variant.','src/pontoon/pontoon-state.ts',NO,'Preview')),
 ...Object.entries(DRONE_CONTRACTS).map(([id,s])=>via('open-drone-crew','drone:'+id,s.title,s.detail+' Local score = max(0,100−5 × mistakes) after dispatch; best score and variant state saved.','src/drone/drone-state.ts',NO,'Preview')),
 ...STADIUM_STAGES.map((a,i)=>via('open-stadium-changeover','stadium:'+a.id,a.label,a.brief+' Linked configuration '+(i+1)+' of '+STADIUM_STAGES.length+'. Exact game stock checked; mistakes and assists affect local score.','src/stadium/stadium-changeover-state.ts','Local score; no game-credit payout.','Playable',i?['stadium:'+STADIUM_STAGES[i-1].id]:[])),
 ...ACTS.map(a=>via('open-tour-day','tour-act:'+a.id,a.name,(a.headline?'Headline act; pre-rig before minor acts, then final headline show and full strike.':'Minor artist van; unload, set, changeover, pack and dispatch in show order.')+' '+manifestCases().filter(c=>c.owner===a.id).length+' actual cases on manifest. Part of The Full Shift, not a separate paid job.','src/touring/tour-day.ts; src/touring/touring-day-recipe.json',NO,'Preview')),
 ...Object.entries(FIELD_LAYOUT).map(([id,tasks])=>via('open-field-to-festival','field-build:'+id,id.replaceAll('-',' ')+' · Field to Festival',tasks.length+' linked build checkpoints in the continuous two-stage festival job, not independently paid jobs. Saved checkpoint and hardware flag.','src/festival/festival-layout.ts; src/festival/field-to-festival.ts',NO,'Playable')),
 ...VENUES.map((name,i)=>via('open-tour-day','tour-venue:'+i,name,'Tour venue chapter '+(i+1)+' within The Full Shift; continue through dispatch and next location.','src/touring/tour-day.ts',NO,'Preview')),
 ...[LIGHTING_RIG,SCENIC_SHIFT].map((l,i)=>via(i?'open-scenic-shift':'open-lighting-rig','bonus:'+l.id,l.title,loadingDetail(l)+' Bonus Tea Break job; normal load record.','src/game/levels/'+(i?'scenic-shift':'lighting-rig')+'.ts',STARS)),
];
const blueprint=[
 job('blueprint:drawing-school','Drawing School',BLUE,'Truss Master → Drawing School. Make a drawing with plan views, snapped game pieces, dimensions and parts list; save the design. Not a real construction drawing.','src/truss/drawing-school.ts; src/truss/drawings.ts','Sandbox','No stars or game credits.','open-truss-master',['blueprint:studio']),
 job('blueprint:aftermovie','Room aftermovie',BLUE,'Open a saved valid room layout in Blueprint Studio. Edit event/venue names and shot choices, record the actual game view, download or save locally on supported browsers.','src/venues/afterfilm.ts; src/truss/truss-master.ts','Reference','No payout; local video export.','open-truss-master',['blueprint:studio']),
 job('blueprint:studio','Blueprint Studio',BLUE,'Truss Master → Studio. Build a free design, save/open/import/export locally; editable plans and game preview. Room and site designs are not engineering drawings or signed-off plans.','src/truss/studio.ts; src/truss/progress.ts','Sandbox','No stars or game credits.','open-truss-master',[parent('open-truss-master')]),
 job('blueprint:outdoor','Outdoor Festival Site Blueprint',BLUE,'Truss Master → Studio → Festival site drawing. Draw an outdoor layout using festival and venue assets, save the editable plan.','src/truss/truss-master.ts; src/festival/festival-layout.ts','Sandbox','No stars or game credits.','open-truss-master',['blueprint:studio',parent('open-field-to-festival')]),
 ...TRUSS_MODES.map(m=>job('truss-mode:'+m.id,m.name,BLUE,m.description+' '+m.rules.join(' · ')+'. '+(m.needsLevel?'Pick an unlocked blueprint.':'Open from Truss Master hub.')+' Separate truss records.','src/truss/modes.ts; src/truss/progress.ts',m.starred?'Playable':'Sandbox',m.starred?LOCAL:'No stars or game credits.','open-truss-master',[parent('open-truss-master')])),
 ...TRUSS_LEVELS.map((l,i)=>job('truss-level:'+l.id,l.name,BLUE,l.description+' '+l.pieces.length+' parts · difficulty '+l.difficulty+'/5. '+(i?'Complete '+TRUSS_LEVELS[i-1].name+' with a star to unlock.':'Starts unlocked.')+' Saved mode/blueprint results.','src/truss/levels.ts; src/truss/progress.ts','Playable',LOCAL,'open-truss-master',['truss-mode:build',...(i?['truss-level:'+TRUSS_LEVELS[i-1].id]:[])])),
 ...ROOM_PRESETS.map(r=>job('room:'+r.id,r.label,BLUE,r.description+' Game envelope '+r.grid.width/2+' × '+r.grid.depth/2+' m'+(roomCeilingM(r)?' · ceiling '+roomCeilingM(r)+' m':'')+'. '+(hasClubStarter(r)?'Editable starter production or blank room.':'Start a fresh room layout.')+' Save designs / personalised show film when the browser supports export.','src/truss/room-blueprint.ts; src/truss/studio.ts','Sandbox','No stars or game credits.','open-truss-master',['blueprint:studio'])),
];
const familyNames:Record<typeof FAMILIES[number],string>={park:'Park',field:'Festival field',stadium:'Stadium',arena:'Indoor arena',expo:'Exhibition hall'};
const eventJobs=[
 ...TOURING_TRANSPORT_KIT.map(a=>job('event:transport:'+a.id,a.name,ECON,a.notes+' Native scenic hire stock; linked to festival site and touring loading yard. No driving job or real vehicle rating.','src/touring/touring-transport-kit.ts; src/touring/tour-day-job.ts','Sandbox','Game hire '+a.hireCredits+' cr per item; not earnings.','open-own-event',[parent('open-own-event'),parent('open-tour-day'),parent('open-field-to-festival')])),
 job('event:scaffold-platform','System scaffold stage platform',ECON,'Existing Layher-style rosette game stock grouped as a separate scenic stage platform; exact parts and credits billed, editable in Own Your Event. Not a structural or operational plan.','src/venues/creative-plan.ts; src/festival/festival-kit.ts','Sandbox','Game hire '+CREATIVE_BY_ID['set-scaffold-platform'].price.toLocaleString('en-GB')+' cr for '+CREATIVE_BY_ID['set-scaffold-platform'].parts.length+' pieces, not earnings.','open-own-event',[parent('open-own-event'),parent('open-field-to-festival')]),
 job('event:aftermovie','Own Your Event · director and video export',ECON,'After GO, use My event film to name the event and venue, choose fly-in/orbit/details/custom shots, preview, record 8–12 seconds in portrait or landscape, watch and download on supported browsers.','src/venues/creative-event.ts; src/venues/afterfilm.ts','Reference','No game-credit award for filming.','open-own-event',[parent('open-own-event')]),
 ...FAMILIES.map(f=>job('event:'+f,'Own Your Event · '+familyNames[f],ECON,'Practice open; Career access: '+(f==='park'?'3 shared stars + four core departments.':f==='stadium'?'Park brief settled and two distinct completed venue families, or advanced all-department gate.':'Park brief settled after the core gate, or advanced all-department gate.')+' Hire, build, live cues, strike and settlement.','src/venues/creative-career.ts; src/venues/creative-plan.ts; src/venues/creative-show.ts','Sandbox',EVENT,'open-own-event',[parent('open-own-event'),'economy:career'])),
 ...FAMILIES.map(f=>job('generator:'+f,'Venue Generator · '+familyNames[f],ECON,'Generate a seeded venue layout and build its required event kit. Separate from fully managed Own Your Event projects.','src/venues/venue-plan.ts; src/venues/venue-job.ts','Playable',NO,'open-venue-takeover',[parent('open-venue-takeover')])),
 ...[...CREATIVE_CONTRACTS,...EXHIBITION_CONTRACTS].map(c=>job('event-contract:'+c.id,c.name,ECON,c.client+' · deadline '+c.deadline+' game seconds · starting crew '+c.startingCrew+'/department (cap '+c.crewCap+'). '+(c.expo?'Graded exhibition pathway; previous exhibition brief must be completed.':'Choose in Own Your Event contract panel.')+' Show and return required; saved receipt with score/cost.','src/venues/creative-contracts.ts; src/venues/creative-results.ts','Playable','Budget cap '+c.budget.toLocaleString('en-GB')+'cr; not wages. '+EVENT,c.expo?'open-exhibition-contracts':'open-own-event',[parent(c.expo?'open-exhibition-contracts':'open-own-event'),'economy:career'])),
];
const progression=[
 job('storage:local','Local game saves and progression records',QUAL,'Main load stats and best records: loadout.save.v1; active shift: loadout.active-shift.v1; delivery receipt: loadout.dispatch.receipt.v1. Truss: loadout.truss.v1 / loadout.truss.studio.v1. Workshop grades and job state use independent localStorage records. Own Your Event projects: loadout.own-event.projects.v1; settlement ledger: loadout.event-results.v1. Not a remote payroll server.','src/game/save.ts; src/game/shift-storage.ts; src/game/dispatch-receiving.ts; src/truss/progress.ts; src/venues/creative-plan.ts; src/venues/creative-results.ts','Reference','Local record data; no award for opening it.','nav-crew'),
 ...VEHICLES.map(v=>job('vehicle-unlock:'+v.id,v.name,QUAL,v.tagline+' Career reach '+v.unlockLevel+' to unlock for normal load modes; showroom inspection is separate.','src/game/vehicles.ts; src/game/progression.ts','Progression','Vehicle access; no cash award.','nav-crew',['mode:career',parent('open-vehicle-showroom')])),
 ...FORKLIFTS.map(v=>job('forklift-vehicle:'+v.id,v.name,QUAL,v.blurb+' '+(v.future?'Marked future in fleet data; not a playable forklift job.':v.separateJob?'Separate Telehandler job; see Workshop.':'Unlocks when the first shift requiring this machine opens: '+(FORKLIFT_LEVELS.find(l=>l.forkliftId===v.id)?.title??'not in current ladder')+'.'),'src/forklift/forklift-data.ts','Reference','Vehicle reference; no cash award.',v.separateJob?'open-telehandler':'open-forklift-frenzy',[parent(v.separateJob?'open-telehandler':'open-forklift-frenzy')])),
 ...TRUSS_ACHIEVEMENTS.map(a=>job('truss-achievement:'+a.id,a.name,BLUE,a.description+' Separate Truss Master achievement.','src/truss/progress.ts','Progression','Badge only.','open-truss-master',[parent('open-truss-master')])),
 job('economy:career','Shared stars and crew qualifications unlock event career',ECON,'3 shared load stars and '+CORE_DEPARTMENTS.join(', ')+' unlock park career. Settle a qualifying park show to open more venues; stadium also needs two venue-family settlements. Advanced gate: 8 load stars and all '+DEPARTMENTS.length+' departments.','src/venues/creative-career.ts','Progression','Budget = '+creativeCareer(0,[]).budget.toLocaleString('en-GB')+'cr + 150cr per shared star (first 300) + 1,200cr per trained department + earned game credits. Budget is not a cash payout.','nav-crew'),
 job('economy:receipt','What does an event earn?',ECON,'The receipt uses actual hire/crew/rush cost, show decisions and score. Family base fees are Park 850cr, Field 1,600cr, Arena 1,750cr, Expo 1,450cr, Stadium 2,800cr. Gross = floor((min(committed cost minus rush delivery cost, family fee × 8) + family fee) × score/100). Net = gross − all costs. Only met-brief career net above zero adds credit; already settled projects cannot pay twice. Practice pays zero.','src/venues/creative-show.ts; src/venues/creative-results.ts','Reference','Variable net credits, not fixed wages. Historic ledger may include one-time legacy family bonuses (park 750cr, field/arena 1,250cr, expo 1,000cr, stadium 1,800cr); new settlement does not award them again.','open-own-event',['economy:career']),
 job('economy:hire','Hire, labour and rush delivery charges',ECON,'Kit hire comes from component/bundle prices; quoted crew costs depend on simulated work time and workers. Rate per worker/time unit: '+Object.entries(CREW_RATES).map(([dept,rate])=>dept+' '+rate+'cr').join(', ')+'. Rush fee = max(25, ceil(item hire value × 25%)). Strike and fault choices can add costs.','src/venues/creative-plan.ts; src/venues/creative-logistics.ts; src/venues/creative-show.ts','Reference','Costs vary by kit, order and operating choices. Contract budget is a spending cap, not pay.','open-own-event',['economy:receipt']),
 job('economy:ledger','Event results and earned credit balance',ECON,'Saved event results include project, family, pieces, cost, plays and optional rating; career settlements retain gross, net, score and met-brief flag. Credit holdings arise from qualifying positive net settlements plus legacy family bonuses. Stored on this device, separate from shared load stars and local shift stars.','src/venues/creative-results.ts; src/venues/creative-career.ts','Reference','No extra award for opening the ledger; current balance depends on saved career results.','nav-crew',['economy:receipt']),
 ...DEPARTMENTS.map(d=>job('qualification:'+d,d+' qualification',QUAL,'Complete the relevant training or supported graded contract to mark this game-only department. Trained departments contribute to event career access/budget.','src/venues/creative-career.ts','Progression','1,200cr to calculated event career budget for each trained department; not paid as spendable wages.','nav-crew',[parent(departmentAction[d]),'economy:career'])),
 ...RANKS.map(r=>job('rank:'+r.index,r.name+' rank',QUAL,r.blurb+' Threshold: '+r.minStars+' shared load stars.','src/game/progression.ts','Progression','Rank unlock; no additional cash payout.','nav-crew',['mode:career'])),
 ...LIVERIES.map(r=>job('livery:'+r.id,r.name+' truck livery',QUAL,r.description+' Unlock: '+r.unlockStars+' shared load stars.','src/game/progression.ts','Progression','Cosmetic unlock; no game credits.','nav-crew',['mode:career'])),
 ...CREW_KITS.map(r=>job('crew-kit:'+r.id,r.name+' crew kit',QUAL,r.description+' Unlock: '+r.unlockStars+' shared load stars.','src/game/progression.ts','Progression','Cosmetic unlock; no game credits.','nav-crew',['mode:career'])),
 ...ACHIEVEMENTS.map(r=>job('achievement:'+r.id,r.name,QUAL,r.description,'src/game/progression.ts','Progression','Achievement badge; no extra game credits.','nav-crew',['mode:career'])),
 ...CAREER_CHAPTERS.map((name,i)=>job('career-chapter:'+i,name,LOAD,'Career chapter '+(i+1)+'. Use sequential loading job unlocks in Career.','src/game/levels/career.ts','Reference',STARS,'nav-career',['mode:career'])),
];
/** Immutable index; UI can filter by category, status or a case-insensitive search. */
export const JOBS_INDEX:readonly JobIndexRecord[]=Object.freeze([...modeRows,...workshop.filter(r=>r.action!=='open-operations-index'),...loads,...workshopJobs,...blueprint,...eventJobs,...progression].map(r=>Object.freeze(r)));
export function searchJobs(query:string,category?:string,status?:string):JobIndexRecord[]{
 const words=query.trim().toLocaleLowerCase('en-GB').split(/\s+/).filter(Boolean);
 return JOBS_INDEX.filter(r=>(!category||category===r.category)&&(!status||status===r.status)&&words.every(w=>[r.id,r.title,r.description,r.category,r.source,r.status,r.credits??'',...(r.related??[])].join(' ').toLocaleLowerCase('en-GB').includes(w)));
}
