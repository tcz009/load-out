/** Field to Festival visual blueprint. Game-scale only, not a construction plan.
 * 45 saved checkpoints retained. Each checkpoint owns explicit, individually animated
 * kit placements; the original approved two-stage design is the reference.
 */
import {FIELD_DELIVERY_START,FIELD_DELIVERY_TARGET} from './field-delivery';
export type Vec = readonly [number, number, number];
export type Placement = { id: string; p: Vec; size?: Vec; rotation?: Vec; screen?: { panel: number; cols: number; rows: number } };
export type FieldTaskLayout = { label: string; target: Vec; focus: Vec; camera: Vec; parts: Placement[] };
export const MAIN = { x: 16, z: -22, deck: 1.95, roof: 10.45 };
export const LOUNGE = { x: -24, z: -22, deck: 1.05, roof: 5.6 };
/** Scenic hero composition only; this does not move any equipment or audience.
 * Frame the centre stage and both side towers at landscape/normal phone
 * width, but prefer the central stage at narrow portrait aspect. */
export function headlineHeroShot(aspect:number):{position:Vec;focus:Vec}{
 const a=Math.max(.65,Math.min(2.6,Number.isFinite(aspect)?aspect:1.2));
 const span=25.5+10*Math.max(0,Math.min(1,(a-.88)/.22)),dist=Math.max(24.5,span/(2*Math.tan(23*Math.PI/180)*a)*1.10);
 const focus:Vec=[MAIN.x,5.8,MAIN.z+1.4];
 const side=.18+.14*Math.max(0,Math.min(1,(1.50-a)/.35));
 return {focus,position:[MAIN.x+Math.min(12,dist*side),5.0,focus[2]+dist]};
}
export const SITE_CAMERA: Vec = [65, 60, 78];
export const SITE_FOCUS: Vec = [0, 1.5, 0];
export const DELIVERY_START: Vec = FIELD_DELIVERY_START;
export const DELIVERY_TARGET: Vec = FIELD_DELIVERY_TARGET;
/** Exact panel-length game drawing (not a real site plan). */
export const FIELD_BOUNDS = {west:-43.2,east:45.6,north:-36,south:36} as const;
export const FIELD_ENTRY_X=-6.6;
export const FIELD_SERVICE_GATE_X=41.4;
export const STAGE_HARDWARE_TIN:Vec=[MAIN.x-11.2,0,MAIN.z+7.4];
export const FIELD_HARDWARE_STEP=8;
const layout: Record<string, FieldTaskLayout[]> = {};
function job(group: string, label: string, target: Vec, focus: Vec, camera: Vec): FieldTaskLayout {
  const t = { label, target, focus, camera, parts: [] as Placement[] };
  (layout[group] ??= []).push(t); return t;
}
function put(t: FieldTaskLayout, id: string, x:number,y:number,z:number,size?:Vec,rotation?:Vec) {
  t.parts.push({id,p:[x,y,z],size,rotation}); return t.parts[t.parts.length-1];
}
const M=MAIN,L=LOUNGE;
const mainFocus:Vec=[M.x,3.1,M.z], mainCam:Vec=[42,22,10], loungeFocus:Vec=[L.x,2.0,L.z], loungeCam:Vec=[-9,17,7];
const wideFocus:Vec=[0,1,0], wideCam:Vec=[60,49,64];
const yRot=(y:number):Vec=>[0,y,0];
const plan=job('plan','Confirm site plan',[0,.04,0],wideFocus,wideCam);
const g1=job('ground','Heavy trackway: service road',[39,.05,13],[38,0,5],[54,18,29]);
for(let z=-32;z<=33;z+=2.2)for(const x of [37.5,42])put(g1,'flooring-heavy-trackway-mat',x,.02,z,[4.1,.09,2.18]);
const g2=job('ground','Public walkway',[-6,.05,1],wideFocus,wideCam);
for(let z=-28;z<=33;z+=2.1)put(g2,'flooring-pedestrian-sheet',-7,.02,z,[2.5,.055,2.08]);
const g3=job('ground','Cross-site access mat',[-7,.05,8],wideFocus,wideCam);
for(let x=-36;x<=32;x+=3.35)put(g3,'flooring-pedestrian-sheet',x,.02,7.6,[3.3,.055,2.55]);
const p1=job('perimeter','SteelShield north perimeter',[-6,.08,FIELD_BOUNDS.north],wideFocus,wideCam);
const p2=job('perimeter','Build SteelShield side runs',[FIELD_BOUNDS.west,.08,1],wideFocus,wideCam);
const p3=job('perimeter','Complete south perimeter, entry lanes and security point',[FIELD_ENTRY_X,.08,FIELD_BOUNDS.south],wideFocus,wideCam);
// Native tall green game panels, no stretched mesh. Props stand inside the site.
// Repeated real-sized assets are instanced. The 1.2m and 3.6m gate art fills
// their corresponding nominal visual slots in the south line.
const shield=(t:FieldTaskLayout,x:number,z:number,r=0,id='steelshield-panel-high')=>put(t,id,x,0,z,undefined,yRot(r));
const panelStep=2.4;
for(let i=0;i<37;i++)shield(p1,FIELD_BOUNDS.west+(i+.5)*panelStep,FIELD_BOUNDS.north);
for(let i=0;i<30;i++){
 const z=FIELD_BOUNDS.north+(i+.5)*panelStep;
 shield(p2,FIELD_BOUNDS.west,z,Math.PI/2);shield(p2,FIELD_BOUNDS.east,z,-Math.PI/2);
}
let cursor:number=FIELD_BOUNDS.west;
function southRun(id:string,span:number,count:number){for(let i=0;i<count;i++){shield(p3,cursor+span/2,FIELD_BOUNDS.south,id.includes('gate')?0:Math.PI,id);cursor+=span;}}
southRun('steelshield-panel-high',2.4,15);
southRun('steelshield-pedestrian-gate',1.2,1);
southRun('steelshield-panel-high',2.4,19);
southRun('steelshield-vehicle-gate',3.6,1);
southRun('steelshield-panel-high',2.4,1);
put(p3,'crew-security-cabin',-13,0,32,undefined,yRot(Math.PI/2));
// The same legacy gate checkpoint now includes three separate scenic props.
// They are simply game inventory placements, not a real security plan.
put(p3,'security-crew',-10.35,0,32.2);put(p3,'security-checkin-desk',-10.35,0,33.4);put(p3,'security-radio-case',-9.05,0,33.4);
put(p3,'entry-lineup-gate',-7.1,0,33.15);
put(p3,'entry-lineup-gate',-5.85,0,33.15);
put(p3,'entry-turnstile',-4.6,0,33.15);
put(p3,'room-trestle-table',-12.1,0,29.8);
const unload=job('unload','Drive the service road and deliver scaffold stillage',DELIVERY_TARGET,[41,1,-17],[50,11,-7]);
put(unload,'festival-stillage',DELIVERY_TARGET[0],.10,DELIVERY_TARGET[2]);
const s1=job('stage','Stage hardware tin, foundations and ballast',[M.x-10,.03,M.z+6],mainFocus,mainCam);
const s2=job('stage','System scaffold: standards, ledgers and bracing',[M.x-8,.03,M.z+4],mainFocus,mainCam);
const s3=job('stage','Lay stage decking and stairs',[M.x,2.0,M.z],mainFocus,mainCam);
const s4=job('stage','Raise square-junction truss and tower heads',[M.x-9.6,0,M.z+5.6],mainFocus,[36,20,1]);
const s5=job('stage','Canopy, rear scrim and fascia',[M.x,10.45,M.z],mainFocus,mainCam);
put(s1,'stage-hardware-tin',...STAGE_HARDWARE_TIN);
for(let x=-10;x<=10;x+=2)for(let z=-6;z<=6;z+=2){
  put(s1,'festival-base-jack',M.x+x,0,M.z+z);
  put(s2,'festival-standard-1p5m',M.x+x,.24,M.z+z);
  if(x<10)put(s2,'festival-ledger-2m',M.x+x+1,1.35,M.z+z);
  if(z<6)put(s2,'festival-ledger-2m',M.x+x,1.35,M.z+z+1,undefined,yRot(Math.PI/2));
  if(x<10&&z<6)put(s3,'festival-deck-2x2',M.x+x+1,M.deck,M.z+z+1);
}
for(let x=-10;x<10;x+=2)for(const z of [-6,6])put(s2,'festival-diagonal',M.x+x+1,.13,M.z+z);
for(const x of [-9.6,9.6])for(const z of [-5.6,5.6]){
  put(s1,'festival-ballast',M.x+x+(x<0?-1.2:1.2),0,M.z+z);
  for(let k=0;k<2;k++)put(s4,'festival-truss-4m',M.x+x+.44,M.deck+2.02+k*4,M.z+z,undefined,[0,0,Math.PI/2]);
  put(s4,'festival-square-node',M.x+x,9.72,M.z+z);
  put(s4,'festival-tower-head',M.x+x,10.03,M.z+z);
}
for(const z of [-5.6,0,5.6])for(let x=-8;x<=8;x+=4)put(s4,'festival-truss-4m',M.x+x,M.roof,M.z+z);
for(const x of [-9.6,0,9.6])for(let z=-4;z<=4;z+=4)put(s4,'festival-roof-rafter',M.x+x,M.roof+.12,M.z+z,undefined,yRot(Math.PI/2));
for(let x=-8;x<=8;x+=4)for(const z of [-4.78,-1.58,1.58,4.78])put(s5,'festival-roof-panel',M.x+x,M.roof+1.9-Math.abs(z)*.22,M.z+z,undefined,[z<0?-.216:.216,0,0]);
for(let x=-8;x<=8;x+=4)for(const y of [M.deck+.2,M.deck+3.2,M.deck+6.2])put(s5,'festival-roof-scrim',M.x+x,y,M.z-5.9);
for(const side of [-1,1]){
  for(const z of [-4,0])for(const y of [M.deck+.2,M.deck+3.2,M.deck+6.2])put(s5,'festival-roof-scrim',M.x+side*9.85,y,M.z+z,undefined,yRot(Math.PI/2));
  put(s3,'festival-access-stairs',M.x+side*11.1,0,M.z+4,[1.5,M.deck+.15,2.9],yRot(Math.PI));
  put(s3,'festival-loading-dock',M.x+side*12,0,M.z-4);
  put(s5,'festival-cowshed',M.x+side*12,M.deck,M.z-4);
}
for(let x=-9;x<=9;x+=2)put(s5,'festival-roof-scrim',M.x+x,0,M.z+6.05,[1.98,M.deck,.05]);
const l1=job('lounge','Fit the lounge stage legs',[L.x-5,0,L.z+4],loungeFocus,loungeCam);
const l2=job('lounge','Lounge stage decking',[L.x,1,L.z],loungeFocus,loungeCam);
const l3=job('lounge','Build lounge roof, rig and PA',[L.x,5.6,L.z],loungeFocus,loungeCam);
const l4=job('lounge','Lay the seating banks and central aisle',[L.x,0,L.z+9],loungeFocus,[-11,19,13]);
for(let x=-5;x<=5;x+=2.5)for(let z=-4;z<=4;z+=2)put(l1,'short-deck-leg',L.x+x,0,L.z+z,[.15,L.deck-.12,.15]);
for(const x of [-2.5,2.5])for(const z of [-2,2])put(l2,'low-deck-top',L.x+x,L.deck-.11,L.z+z,[4.98,.12,3.98]);
for(const x of [-4.8,4.8])for(const z of [-3.8,3.8]){
  put(l1,'base-plate',L.x+x,0,L.z+z,[.65,.1,.65]);put(l3,'festival-truss-4m',L.x+x+.18,2.65,L.z+z,[5.1,.34,.34],[0,0,Math.PI/2]);
  put(l3,'festival-square-node',L.x+x,5.1,L.z+z,[.4,.4,.4]);
}
for(const z of [-3.8,3.8])for(const x of [-2.4,2.4])put(l3,'festival-truss-4m',L.x+x,5.3,L.z+z,[4.75,.34,.34]);
for(const x of [-4.8,4.8])put(l3,'festival-truss-4m',L.x+x,5.3,L.z,[7.55,.34,.34],yRot(Math.PI/2));
for(const x of [-2.5,2.5]){put(l3,'festival-roof-panel',L.x+x,L.roof,L.z,[4.96,.10,7.9]);put(l3,'festival-roof-scrim',L.x+x,L.deck,L.z-3.95,[4.96,4.2,.05]);}
for(const side of [-1,1])for(let j=0;j<4;j++)put(l3,'festival-line-array',L.x+side*4.15,4.65-j*.46,L.z+3.65,[.75,.44,.52]);
for(let i=0;i<4;i++)put(l3,'festival-light-profile',L.x-3.6+i*2.4,5.1,L.z+3.5,[.37,.48,.37],[Math.PI,0,0]);
put(l3,'boom-mic-stand',L.x,L.deck,L.z+2.2,[.5,1.38,.45]);
function screen(t:FieldTaskLayout,x:number,y:number,z:number,cols:number,rows:number,size:number){
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const piece=put(t,'festival-led-outdoor',x-(cols-1)*size/2+c*size,y+r*size,z,[size,.98*size,.18]);piece.screen={panel:r*cols+c,cols,rows};}
}
screen(l3,L.x,L.deck+.25,L.z-3.8,4,2,.70);
for(let x=0;x<4;x++)for(let z=0;z<3;z++)put(l4,'flooring-pedestrian-sheet',L.x-3.06+x*2.04,0,L.z+5.65+z*1.96,[2.02,.055,1.94]);
export const LOUNGE_SEATS:Vec[]=[];
for(let i=0;i<24;i++){const row=Math.floor(i/6),c=i%6,side=c<3?-1:1,k=c%3,x=L.x+side*(.68+(k+.5)*.8),z=L.z+5.8+row*.99;put(l4,'seating-folding-chair',x,.06,z,undefined,yRot(Math.PI));LOUNGE_SEATS.push([x,.06,z]);}
const r1=job('production','Assemble main LED wall',[M.x,4,M.z-5.2],mainFocus,mainCam);
screen(r1,M.x,M.deck+.25,M.z-5.2,8,5,1);
const r2=job('production','Side towers and video screens',[M.x+14,4,M.z+2.1],mainFocus,mainCam);
for(const side of [-1,1]){const bx=M.x+side*14;
  for(const x of [bx-2.1,bx+2.1]){
    put(r2,'festival-ballast',x,0,M.z+2.1);
    for(let k=0;k<2;k++)put(r2,'festival-truss-4m',x+.44,2.02+k*4,M.z+2.1,undefined,[0,0,Math.PI/2]);
    put(r2,'festival-square-node',x,7.85,M.z+2.1);
  }
  put(r2,'festival-truss-4m',bx,8.6,M.z+2.1,[4.2,.89,.89]);
  put(r2,'festival-truss-4m',bx,2.55,M.z+2.1,[4.2,.50,.50]);
  screen(r2,bx,3.1,M.z+2.25,4,4,1);
}
const r3=job('production','Fly line arrays and position subs',[M.x,0,M.z+6.4],mainFocus,[29,14,3]);
for(const side of [-1,1]){
  put(r3,'festival-truss-4m',M.x+side*10.8,9.9,M.z+5.6,[2.6,.55,.55]);
  for(let j=0;j<8;j++)put(r3,'festival-line-array',M.x+side*11.3,8.85-j*.44,M.z+5.7,undefined,[-j*.026,0,0]);
  for(let j=0;j<4;j++)put(r3,'festival-subwoofer',M.x+side*(2.8+j*1.28),0,M.z+6.4);
}
const r4=job('production','Lighting, FOH and delay tower',[M.x,0,3],mainFocus,mainCam);
for(let i=0;i<9;i++)put(r4,'festival-light-profile',M.x-8+i*2,M.roof-.1,M.z+5,undefined,[Math.PI,0,0]);
put(r4,'stage-hazer',M.x+7,M.deck+.15,M.z-3);
put(r4,'festival-foh-tower',M.x,0,1.8,[5.4,4.0,4.8]);
put(r4,'festival-delay-tower',M.x+10,0,3.6,[2.2,6.4,2.2]);
const b1=job('backline','Drum riser and hardware',[M.x,M.deck+.16,M.z-2.65],mainFocus,[31,11,1]);
const b2=job('backline','Guitar, bass and amplifiers',[M.x+3.2,M.deck+.16,M.z-.9],mainFocus,[31,11,1]);
const b3=job('backline','Keyboard and stand',[M.x+4.5,M.deck+.16,M.z-.3],mainFocus,[31,11,1]);
const b4=job('backline','Microphones and monitors',[M.x,M.deck+.16,M.z+4.4],mainFocus,[31,11,1]);
put(b1,'band-drum-riser',M.x,M.deck+.16,M.z-2.65);
for(const [id,x,y,z] of [['band-kick',0,0,.20],['band-snare',-.39,0,-.18],['band-floor-tom',.44,0,-.06],['band-rack-tom',-.18,.66,.18],['band-rack-tom',.18,.66,.18],['band-hi-hat',-.71,0,-.19],['band-crash',-.46,0,.49],['band-ride',.75,0,.29],['band-drum-throne',0,0,-.56]] as [string,number,number,number][])put(b1,id,M.x+x,M.deck+.54+y,M.z-2.65+z);
for(const side of [-1,1]){
  const x=M.x+side*3.2;put(b2,side<0?'band-guitar-combo':'band-bass-stack',x,M.deck+.16,M.z-2.8);put(b2,'band-guitar-stand',x,M.deck+.16,M.z-.95);put(b2,side<0?'band-guitar':'band-bass',x,M.deck+.188,M.z-.9);put(b2,'band-pedalboard',x,M.deck+.16,M.z+1.2);
  put(b4,'boom-mic-stand',x,M.deck+.16,M.z+2.75,undefined,yRot(Math.PI));
}
put(b3,'band-keyboard-stand',M.x+4.55,M.deck+.16,M.z-.3);put(b3,'band-keyboard',M.x+4.55,M.deck+1.05,M.z-.3,undefined,yRot(Math.PI));
put(b4,'boom-mic-stand',M.x,M.deck+.16,M.z+4.1,undefined,yRot(Math.PI));
for(const x of [-3.2,0,3.2])put(b4,'band-wedge',M.x+x,M.deck+.16,M.z+4.7,undefined,yRot(Math.PI));
const f1=job('festoon','Place weighted bases',[-8.6,0,13],[-7,1,12],[12,15,32]);
const f2=job('festoon','Raise festoon poles',[-5.4,0,13],[-7,1,12],[12,15,32]);
const f3=job('festoon','Install festoon strings',[-7,2.45,13],[-7,1,12],[12,15,32]);
for(const side of [-1,1])for(let i=0;i<7;i++){const x=-7+side*1.6,z=-3+i*5;put(f1,'festoon-weighted-base',x,0,z);put(f2,'festoon-pole-2p6',x,.15,z);}
for(const side of [-1,1])for(let i=0;i<6;i++)put(f3,'festoon-string-5m',-7+side*1.6,2.23,-.5+i*5,undefined,yRot(Math.PI/2));
for(let i=0;i<7;i++)put(f3,'festoon-string-3m',-7,2.23,-3+i*5,[3.2,.624,.136]);
const t1=job('marquees','Assemble clearspan marquee',[-27,0,18],[-26,2,17],[-6,27,46]);
const t2=job('marquees','Big top and pagodas',[11,0,23],[10,2,23],[34,27,48]);
const t3=job('marquees','Camping field and funfair',[-40,0,2],[-36,5,-10],[-12,23,17]);
for(const z of [-10,-5,0,5,10])for(const x of [-7.5,7.5]){put(t1,'marquee-base',-27+x,0,18+z);put(t1,'marquee-upright',-27+x,.1,18+z);}
for(const z of [-10,-5,0,5,10]){for(const side of [-1,1])put(t1,'marquee-rafter',-27+side*3.75,4.52,18+z,undefined,[0,0,side<0?.341:-.341]);put(t1,'marquee-apex',-27,5.82,18+z);}
for(const z of [-7.5,-2.5,2.5,7.5]){
  for(const x of [-7.5,0,7.5])put(t1,'marquee-eave-beam',-27+x,x===0?5.9:3.22,18+z,undefined,yRot(Math.PI/2));
  for(const side of [-1,1]){put(t1,'marquee-roof-skin',-27+side*3.75,4.75,18+z,undefined,[0,0,side<0?.341:-.341]);put(t1,'marquee-window-wall',-27+side*7.49,.02,18+z,undefined,yRot(Math.PI/2));}
}
for(const x of [-5,0,5]){put(t1,'marquee-solid-wall',-27+x,0,8);put(t1,x===0?'marquee-entrance':'marquee-window-wall',-27+x,0,28);}
for(const z of [8,28])put(t1,'marquee-gable',-27,3.13,z);
put(t2,'festival-big-top',11,0,23,[15.5,8.8,15.5]);put(t2,'festival-pagoda',-16,0,17,[6.0,4.1,6.0]);
for(let r=0;r<3;r++)for(let c=0;c<2;c++)put(t3,'festival-camping-dome',-40+c*3.4,0,[-1.2,2.6,5.5][r],undefined,yRot((r+c)*.22));
for(let c=0;c<2;c++)put(t3,'festival-camping-tunnel',-40+c*4.1,0,10);
// Two separate outdoor funfair models share the old camping checkpoint.
put(t3,'fair-ferris-wheel',-36,0,-24.5,undefined,yRot(Math.PI/2));
put(t3,'fair-dodgems',-35.5,0,-9.25);
const w1=job('welfare','Crew cabins, artist coaches and loading bay',[34,0,13],wideFocus,wideCam);
const w2=job('welfare','Install portable toilets',[-34,0,31],[-27,1,30],[-12,13,43]);
const w3=job('welfare','Shower and changing facilities',[34,0,25],[34,1.2,23],[46,13,39]);
const w4=job('welfare','Set up first aid and accessible welfare',[-14.5,0,25],[-14.5,1.3,26],[-3,9,37]);
put(w1,'crew-office-cabin',33.5,0,7);put(w1,'crew-welfare-cabin',33.5,0,13.8);
// Two independently parked artists' coaches and a separate equipment apron.
// The original stage loading docks, truck road and all 45 checkpoints remain.
put(w1,'touring-sleeper-coach',-1.5,0,-20);
put(w1,'touring-sleeper-double-deck',-12.5,0,-20);
put(w1,'touring-loading-bay',16,0,-32.7,undefined,yRot(Math.PI/2));

for(let i=0;i<8;i++)put(w2,'welfare-portable-wc',-34+i*1.23,0,31);
put(w3,'crew-shower-cabin',33.5,0,20.6);put(w3,'crew-changing-cabin',33.5,0,27.4);
put(w4,'welfare-access-wc',-23.3,0,31);put(w4,'welfare-handwash-station',-21.2,0,31);put(w4,'welfare-water-ibc',-20,0,33);
// Three original, independent scenic medical items within the existing saved checkpoint.
put(w4,'medical-tent',-14.5,0,25);put(w4,'medical-crew',-14.5,0,29.1);put(w4,'medical-ambulance',-9.65,0,25);
const v1=job('food','Food vans arrive',[18,0,33],[19,1.5,32],[36,15,45]);
const v2=job('food','Festival bar',[28,0,22],[26,1.5,22],[38,13,38]);
const v3=job('food','Food village',[25,0,27],[25,1.5,28],[37,16,45]);
put(v1,'festival-burger-van',12,0,32.5,undefined,yRot(Math.PI/2));put(v1,'festival-coffee-van',19,0,32.5,undefined,yRot(Math.PI/2));
put(v2,'festival-bar-marquee',29,0,15.2,[6.5,4.2,6.5],yRot(Math.PI/2));put(v2,'festival-bar-trailer',29,0,30,undefined,yRot(Math.PI/2));
put(v3,'festival-street-food-stall',24,0,24);put(v3,'festival-chips-trailer',25,0,32.5,undefined,yRot(Math.PI/2));
const e1=job('power','Place generator, site distro and main-stage feed',[-6,0,-30],[-6,1,-29.7],[1.5,5.8,-22]);
const e2=job('power','Lay protected cable crossings and lounge feed',[-7,0,-28.9],[-7,0.7,-28.9],[-1.5,5.2,-23]);
put(e1,'power-generator-trailer',-6,0,-31.5,[3.4,1.7,1.71]);put(e1,'power-site-distro',-6,0,-28.9);put(e1,'power-stage-distro',3.3,0,-28.9);
put(e2,'power-stage-distro',-15.3,0,-28.9);put(e2,'power-site-distro',-14,0,8.9);
// Six separate visible fictional game ramp sections on two path crossings.
for(const z of [-28.9,8.9])for(const x of [-8.08,-7,-5.92])put(e2,'power-cable-cover-closed',x,.055,z,[1.08,.15,.65]);
export const PIT_Z=M.z+10.1;
// Four legacy saved checkpoints; each now owns five 1m physical game modules,
// instead of stretching one GLB 4.9m. End pieces cap the visible line, gates
// stay distinct from the eighteen standard straight modules.
for(let i=0;i<4;i++){
 const x=M.x-7.5+i*5;
 const pit=job('mojo','Fit pit barrier run '+(i+1),[x,.04,PIT_Z], [M.x,2.9,M.z+5], [M.x+18,15,M.z+30]);
 if(i===0)put(pit,'pit-end-left',M.x-10.34,0,PIT_Z);
 for(let j=0;j<5;j++){
  const k=i*5+j;
  put(pit,k===0||k===19?'pit-gate-1m':'pit-straight-1m',M.x-9.5+k,0,PIT_Z);
 }
 if(i===3)put(pit,'pit-end-right',M.x+10.34,0,PIT_Z);
}
job('show','Power on and open the show',[M.x,1.6,1],SITE_FOCUS,SITE_CAMERA);
export const FIELD_LAYOUT=layout;
export const FAIR_FIELD_CHECKPOINT=Object.values(FIELD_LAYOUT).flat().findIndex(t=>t.parts.some(p=>p.id==='fair-ferris-wheel'))+1;
export const SECURITY_FIELD_CHECKPOINT=Object.values(FIELD_LAYOUT).flat().findIndex(t=>t.parts.some(p=>p.id==='security-crew'))+1;
export const TOURING_FIELD_CHECKPOINT=Object.values(FIELD_LAYOUT).flat().findIndex(t=>t.parts.some(p=>p.id==='touring-sleeper-coach'))+1;
export const MEDICAL_FIELD_CHECKPOINT=Object.values(FIELD_LAYOUT).flat().findIndex(t=>t.parts.some(p=>p.id==='medical-tent'))+1;
export const ALL_FIELD_PARTS=Object.values(layout).flatMap(tasks=>tasks.flatMap(t=>t.parts));
