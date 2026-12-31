import {BARRIER_FAMILIES} from '../barrier/barrier-progression';
import {LOGISTICS_JOBS} from '../barrier/logistics-plan';
import {ARTIC_JOBS} from '../barrier/artic-unload-state';
/** One menu register for the playable crew jobs. Existing action IDs remain stable. */
export type WorkshopGroupId='logistics'|'site'|'rigging'|'production'|'events'|'showrooms';
export type MenuIcon='home'|'career'|'workshop'|'crew'|'settings'|'truck'|'site'|'rigging'|'production'|'events'|'showrooms'|'led'|'play'|'power'|'forklift'|'sound'|'seat'|'barrier'|'cable';
export type MenuJob={action:string;title:string;eyebrow:string;description:string;icon:MenuIcon;image?:string};
export type WorkshopGroup={id:WorkshopGroupId;title:string;caption:string;icon:MenuIcon;accent:string;jobs:MenuJob[]};
const job=(action:string,title:string,eyebrow:string,description:string,icon:MenuIcon,image?:string):MenuJob=>({action,title,eyebrow,description,icon,image});
export const WORKSHOP_GROUPS:WorkshopGroup[]=[
 {id:'logistics',title:'Load-in & vehicles',caption:'Truck deliveries, forklifts and heavy lifting',icon:'truck',accent:'#ffcb58',jobs:[
  job('open-empties','Empties','BACKSTAGE CASE STORAGE','Three graded rooms · rotate, stack, keep access and first-out cases clear','truck'),
  job('open-dispatch-picker','Touring Deliveries','TOURING LOAD-IN','12 truck manifests · receive the exact stock','truck'),
  job('open-lighting-rig','After Hours: Lighting Rig','BONUS LOAD','Luton box van · truss, ladders and DJ kit','rigging'),
  job('open-scenic-shift','Scenic Shift: The Get-In','BONUS LOAD','Luton box van · set flats, stage weights and touring subs','truck'),
  job('open-plant-yard','Plant Training Yard','CAREER TICKETS','Six game-only tickets · training, assessments and advanced shifts','forklift'),
  job('open-lamp-focus','Lamp Focus: Scissor Lift','LIGHTS-UP DAY','Drive the scissor lift, go up to each lamp, swing it on to its mark and clamp it','rigging','site-scissor-lift'),
  job('open-roof-lamps','Roof Lamps: Cherry Picker','FESTIVAL ROOF','Drive the cherry picker in, work the basket up to the stage roof and fix the front lamps by hand','rigging','v3-boom-lift'),
  job('open-plant-drop','Plant Drop: Forklift Pair','SITE SERVICES','Low-loader in · straps, ramps, gas change, two loads and all three machines home','forklift'),
  job('open-forklift-frenzy','Flatbed Challenge','FORKLIFT FRENZY','15 shifts · indoor yards and rough terrain','forklift'),
  job('open-telehandler','Telehandler Crew','TELEHANDLER','Six driving and lift shifts · includes FOH and stage barrier handover','forklift'),
 ]},
 {id:'site',title:'Site & venue crew',caption:'Prepare the site before the show',icon:'site',accent:'#9be0b1',jobs:[
  job('open-stadium-exterior','Station to Stadium','EXTERIOR SITE CREW','Ten tagged flatbed runs · paired game drawings · arrival and egress · full return','barrier','review-ped-barrier'),
  job('open-signal-round','Signal Check','SITE CREW · RADIO GAME','Two crew raise the aerial, check the signal and pack it away','sound'),
  job('open-sort-cage-round','Sort It Out','SITE CREW · RECYCLING','Wheel the card cage over, empty it into the right bay and take it back','site'),
  job('open-yellow-folding','Folding Kit','SITE CREW · DISPLAY WORKSHOP','Set out a folding bay on its two feet, check it and pack it away','barrier'),
  job('open-red-can-round','Red Can Round','SITE CREW · GENERATOR SERVICE','Fetch the red can, top up the generator and put the can back','power'),
  job('open-water-round','Water Round','SITE CREW · WATER SERVICE','Fill the water bowser and a road barrier, then put the hose away','site'),
  job('open-fizzy-pop-run','Fizzy Pop Run','SITE CREW RESTOCK','Drive the forklift · four pallets of pop from the lorry, across the site to two bars','forklift'),
  job('open-car-park','Car Park Open','SITE & SECURITY CREW','Put the cones out · work the barrier · wave the cars in and out','site'),
  job('open-site-access','Site Access Crew','LOAD-IN & ACCESS','Three shifts · site set-up, deliveries and recovery','site','site-utility-cart'),
  job('open-chippy-crew','Chippy Crew','RETAIL FIT-OUT','Build and strike a shopping-centre kiosk','site','review-chapter-8'),
  job('open-flooring-crew','Flooring Crew','PITCH & GROUND','Drive the mats in, keep the crew fed, then get down and lay a road over the grass','site','flooring-heavy-trackway-mat'),
  job('open-barrier-shift','Barrier Crew','CROWD PROTECTION',(BARRIER_FAMILIES.length*3)+' training shifts + '+(LOGISTICS_JOBS.length+ARTIC_JOBS.length+1)+' logistics jobs · build, unload and return','barrier','mojo-front-barrier'),
  job('open-seating-crew','Seating Crew','AUDIENCE SETUP','Conference seating, grandstands and VIP','seat','seating-folding-chair'),
  job('open-chair-clear-up','Chair Clear-up','AFTER THE EVENT','Clear the seats, stack the chairs square by hand, steer the trolley round to the bay, sweep up and lock up','seat'),
  job('open-power-crew','Power Crew','DISTRIBUTION','Generator, cable covers, separate feeds and power-up','power','power-generator-trailer'),
  job('open-advanced-site','Advanced Site Contracts','SIX GRADED JOBS','Seating layout and virtual power allocation','site'),
  job('open-exhibition-crew','Exhibition Crew','INDOOR VENUE','Build shell-scheme and drape stands, AV and displays','site','expo-shell-panel'),
  job('open-exhibition-contracts','Exhibition Contracts','THREE GRADED SHIFTS','Small stand, open island and deadline-driven multi-tenant expo','site','expo-shell-panel'),
 ]},
 {id:'rigging',title:'Rigging & Blueprint',caption:'Learn the kit, build truss and plan your rig',icon:'rigging',accent:'#c3aaff',jobs:[
  job('open-truss-hoists','Truss and Hoists','HANDS-ON RIGGING','Wheel the truss in, pin and clip it, hang the lights and fly it level','rigging','rig-chain-motor'),
  job('open-rig-prep','Rigging Prep','LIFTING KIT','Pack slings, hardware and motor accessories','rigging','rig-chain-sling'),
  job('open-advanced-rigging','Advanced Rigging Contracts','THREE GRADED JOBS','Manifest checks, mixed stock and short shipments','rigging'),
  job('open-truss-master','Truss Master','BLUEPRINT STUDIO','Build the rig · raised stage, career and Studio','rigging','festival-truss-4m'),
 ]},
 {id:'production',title:'Show production',caption:'LED, sound, cable, lighting and control',icon:'production',accent:'#7dcaff',jobs:[
  job('open-cable-crew','Cable Crew','CABLE RUN','Push the trunk, pull the cable by hand and ramp the crossing before the gates','cable'),
  job('open-patch-crew','Patch Crew','TECHNICAL CREW','Route audio, lighting and video leads','cable','signal-xlr-lead'),
  job('open-soundcheck','Soundcheck & Comms','AUDIO & COMMS','Wireless kit, in-ears and crew radio checks','sound','comms-overear-headset'),
  job('open-show-control','Show Control','CONTROL & RACKS','Fit and link audio, lighting and video racks','production','foh-lighting-desk'),
  job('open-advanced-production','Advanced Production Contracts','TWELVE GRADED JOBS','Cable routes, signal mapping, comms and cue calling','production'),
  job('open-followspot','Followspot Operator','LIGHTING','Four performances · tracking, duet handoff and blackout','production','light-followspot'),
 ]},
 {id:'events',title:'Build an event',caption:'Put all the departments together in 3D',icon:'events',accent:'#ffd269',jobs:[
  job('open-field-to-festival','Field to Festival','FLAGSHIP JOB','From empty field to a live two-stage show','events'),
  job('open-nye-riverside','NYE Pyro Crew','NEW YEAR’S EVE','Riverside lights, fifteen flames and Jim on the comms','events'),
  job('open-stadium-pyro','Stadium Pyro Crew','MATCH NIGHT','Packed football ground, fifteen flames and a van to load','events'),
  job('open-toilet-compound','Toilet Compound','FORKLIFT & FENCING','Bring the toilets in on the forks, then fence, water and green cloth','events'),
  job('open-rubbish-round','Rubbish Round','CLEANERS & DUSTBIN LORRY','Swap the bags while the show’s on, wheel the big bins up and work the lorry’s lift','events'),
  job('open-nye-crew','Big Wheelie NYE','LIGHTING CAREER','Three shifts · 32 pods · midnight lighting and load-outs','events'),
  job('open-drone-crew','Drone Show Crew','ENTERTAINMENT CAREER','Three shifts · case allocation · cue calling · night show','events'),
  job('open-pontoon-crew','Pontoon Crew','RIVERSIDE CAREER','Three shifts · floating platform · riverside show · strike','events'),
  job('open-changeover','Band Changeover: Stage Crew','SHOW DAY','Clear one act, roll the risers on to their marks, plug up the next and beat the running order','events','band-boom-mic'),
  job('open-stadium-changeover','Stadium Summer Changeover','FIVE LINKED SHIFTS','Protect pitch · concert, baseball, trucks, athletics and football restoration','events','seating-grandstand-tip-up-seat'),
  job('open-tour-day','The Full Shift','TOURING CAREER','Full Shift or Festival Story · Muddy Bottom & Squirrel Park','events'),
  job('open-venue-takeover','Venue Generator','EVENT TAKEOVER','Stadiums, parks, fields, indoor arenas and exhibitions','events'),
  job('open-own-event','Own Your Event','CREATIVE MODE','Choose a site · hire kit · build and power up your own event','play'),
 ]},
 {id:'showrooms',title:'Fleet & kit showrooms',caption:'Inspect the equipment and vehicles in 3D',icon:'showrooms',accent:'#ffad6e',jobs:[
  job('open-vehicle-showroom','Fleet Showroom','VEHICLE LIBRARY','Inspect the fleet · liveries, mast and boom','truck'),
  job('open-kit-showroom','Kit Showroom','EQUIPMENT INVENTORY','Truck kit, Blueprint models and component details','showrooms'),
 ]},
];
export const LED_JOBS:MenuJob[]=[
 job('open-led-technician','LED Technician','01 · PANEL BUILD','Wall build · three advanced LED contracts','led','led-cabinet-500'),
 job('open-led-ground-stack','Ground Stack','02 · GROUND SUPPORTED','Base rails · rear supports · cabinet build','led','led-stack-foot'),
 job('open-led-flown','Flown Wall','03 · SUSPENDED','Motors · flying bars · cabinet build and power-up','led','led-flying-bar-1000'),
];
/** How a long department is read on screen. A job not named here joins the first
 * heading, so a new job can never go missing from its menu. */
const SECTIONS:Partial<Record<WorkshopGroupId,{title:string;actions:string[]}[]>>={
 site:[
  {title:'Full crews',actions:['open-barrier-shift','open-stadium-exterior','open-site-access','open-flooring-crew','open-seating-crew','open-power-crew','open-exhibition-crew','open-chippy-crew']},
  {title:'Quick rounds',actions:['open-fizzy-pop-run','open-red-can-round','open-water-round','open-sort-cage-round','open-signal-round','open-yellow-folding','open-car-park']},
  {title:'Graded contracts',actions:['open-advanced-site','open-exhibition-contracts']},
 ],
 events:[
  {title:'Show nights',actions:['open-field-to-festival','open-nye-riverside','open-nye-crew','open-drone-crew','open-pontoon-crew']},
  {title:'Changeovers and tours',actions:['open-stadium-changeover','open-tour-day']},
  {title:'Make your own',actions:['open-own-event','open-venue-takeover']},
 ],
};
export function jobSections(group:WorkshopGroup):{title:string;jobs:MenuJob[]}[]{
 const plan=SECTIONS[group.id];if(!plan)return [{title:'',jobs:group.jobs}];
 const named=new Set(plan.flatMap(s=>s.actions)),find=(a:string)=>group.jobs.filter(j=>j.action===a);
 return plan.map((s,i)=>({title:s.title,jobs:[...s.actions.flatMap(find),...(i?[]:group.jobs.filter(j=>!named.has(j.action)))]}));
}
export function groupForAction(action:string):WorkshopGroupId|undefined{return (action==='resume-delivery'||action==='resume-delivery-workshop')?'logistics':LED_JOBS.some(j=>j.action===action)?'production':WORKSHOP_GROUPS.find(g=>g.jobs.some(j=>j.action===action))?.id;}
const paths:Record<MenuIcon,string>={
 home:'<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
 career:'<path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/>',
 workshop:'<path d="M14 6a5 5 0 0 0-6 6L3 17a3 3 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>',
 crew:'<circle cx="12" cy="7" r="3.5"/><path d="M4 21v-3a8 8 0 0 1 16 0v3M8 17h8"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 2 4 0 .7 3 2 .9 2.8-1.4 2 3.5-2.2 2.1v2.7l2.2 2.1-2 3.5-2.8-1.4-2 .9-.7 3h-4l-.7-3-2-.9-2.8 1.4-2-3.5 2.2-2.1v-2.7L2.5 8l2-3.5 2.8 1.4 2-.9z"/>',
 truck:'<path d="M2 5h12v12H2zM14 10h5l3 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
 site:'<path d="M2 20h20M5 20V8h14v12M3 8h18L12 3zM9 20v-7h6v7"/>',
 rigging:'<path d="M4 21V4h16v17M4 8h16M4 4l8 4 8-4M4 12l5 4-5 5M20 12l-5 4 5 5"/>',
 production:'<path d="m3 4 8 3 3 5-7 7-5-3V8zM14 12l6-3M16 14l5 1M12 17l2 5"/>',
 events:'<path d="M2 20h20M4 20V7l8-4 8 4v13M4 8h16M7 12h10v5H7z"/>',
 showrooms:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
 led:'<rect x="3" y="4" width="18" height="14" rx="1"/><path d="M9 4v14M15 4v14M3 11h18M8 21h8"/>',
 play:'<path d="m8 4 13 8-13 8z"/>',
 power:'<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
 forklift:'<path d="M3 18V8h8v10M11 13h4V3M15 18h7M15 15h5M4 8V4h6v4"/><circle cx="5" cy="19" r="2"/><circle cx="13" cy="19" r="2"/>',
 sound:'<path d="M6 17V6l14-3v12M6 17c-4-3-6 1-3 3 2 1 3-1 3-3M20 15c-4-3-6 1-3 3 2 1 3-1 3-3"/>',
 seat:'<path d="M5 3h12v11H5zM4 14h16v4H4zM6 18v4M18 18v4"/>',
 barrier:'<path d="M3 5h18v12H3zM7 5v12M12 5v12M17 5v12M5 17v5M19 17v5"/>',
 cable:'<path d="M4 4v6a4 4 0 0 0 4 4h8a4 4 0 0 1 0 8H8M2 3h5M3 3V1M6 3V1"/>',
};
export function menuIcon(icon:MenuIcon){return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[icon]+'</svg>';}
