/** London Eye riverside: every place, kit count and job order in one file.
 *
 * FIRST BASIS, 27 December 2026. The flame units, wheeled carriers, mats,
 * radio headsets, extinguishers and van follow Tommy's own account of the shift.
 * Everything marked GUESS waits for Tommy's site photographs: change it here
 * and the scene, crew routes, counts and saved progress all follow.
 *
 * A stylised riverside at game scale with fictional kit. It is not a site plan
 * and holds no real effects, electrical or crowd information. */
export type Bank='eye'|'far';
export type Crew='site'|'pyro';
export type Kit='fence'|'dolly'|'cable'|'ramp'|'mat'|'extinguisher'|'flame';
export type Point=readonly [number,number];
export type Task=Readonly<{
 id:string;kit:Kit;crew:Crew;bank:Bank;group:string;
 /** What the player reads on the mark. */
 label:string;x:number;z:number;
 /** Which way the kit faces once it is down. */
 yaw:number;
 /** 'match': this exact number goes here. 'any': the crew take marks as you pick them. */
 pick:'match'|'any';
}>;

/** Flat ground the crew work on. The river runs between the two banks. */
export const GROUND={halfX:21,eye:{back:-8.6,edge:4.2},far:{edge:21,back:35.2}} as const;
export const inward=(bank:Bank)=>bank==='eye'?1:-1;
/** Facing the river from this bank. */
export const riverYaw=(bank:Bank)=>bank==='eye'?0:Math.PI;

/** A van backed up with its ramp down. `tail` is where the deck ends; kit rolls out along `out`.
 * GUESS: one lighting van on each bank, pyro van at the other end of the Eye. */
export type Van=Readonly<{id:string;model:'luton'|'transit';bank:Bank;crew:Crew;x:number;z:number;out:1|-1;scale:number;first:number;columns:readonly number[];pitch:number;name:string}>;
export const VANS:readonly Van[]=[
 {id:'eye-lights',model:'luton',bank:'eye',crew:'site',x:-12.6,z:-4.75,out:1,scale:.5,first:.55,columns:[-.45,.45],pitch:1.02,name:'LIGHTING VAN'},
 {id:'far-lights',model:'luton',bank:'far',crew:'site',x:1.4,z:30.2,out:1,scale:.5,first:.55,columns:[-.45,.45],pitch:1.02,name:'LIGHTING VAN'},
 {id:'pyro',model:'transit',bank:'eye',crew:'pyro',x:12.6,z:-4.75,out:-1,scale:.5,first:.3,columns:[-.6,0,.6],pitch:.44,name:'PYRO VAN'},
];
/** Deck height under a van of scale 1; its ramp reaches this far out on the ground. */
export const DECK=1.1, RAMP=2.35;

/** Where loaded and empty-handed crew walk, so they pass each other. */
export const LANES:Record<'eye-lights'|'far-lights'|'pyro',Readonly<{out:number;back:number}>>={
 'eye-lights':{out:-1.35,back:-2.5},'far-lights':{out:26.4,back:27.7},pyro:{out:1.5,back:.92},
};
/** Where each pair stands between jobs, and well clear while the show runs. */
export const WAIT:Record<Bank|'pyro',readonly Point[]>={eye:[[-10.7,-2.75],[-11.7,-2.9]],far:[[5.7,28.9],[6.6,29.3]],pyro:[[10.5,-3.25],[11.35,-3.35],[12.2,-3.25],[13.05,-3.35]]};
export const CLEAR:Record<Bank|'pyro',readonly Point[]>={eye:[[-9.2,-5.3],[-8.3,-5.6]],far:[[7.4,30.6],[8.3,30.9]],pyro:[[9.2,-5.2],[8.3,-5.5],[7.4,-5.2],[6.5,-5.5]]};
export const CONSOLE={x:-6.2,z:30.6} as const;

/** Supply box for each cable run. GUESS. */
export const FEED_X=8.1,FEED_Z={eye:-3.3,far:28.9} as const;
/** Premade lighting dollies, either side of the Eye on both banks. GUESS: three a side, even spacing. */
const DOLLY_X=[8.7,12,15.3];
/** The long light rig from Tommy's site photo: one truss on a wheeled frame, five
 * big moving lights in a row, the river railing behind and fence round the front.
 * It is already up when the shift starts, so nobody has to move it. GUESS: which
 * stretch of the bank. It stands clear of every crew lane, run and van. */
export const RIG={x:-3.6,z:22.35,length:4.5,lights:5,fence:{front:24.35,panels:2}} as const;
/** The order numbers come off each van, mixed so the number on the kit has to be read. */
const MIX3=[2,0,1],MIX5=[2,0,4,1,3];
const two=(n:number)=>String(n).padStart(2,'0');
const side=(x:number)=>x<0?'west':'east';
function dollies():Task[]{
 const out:Task[]=[];
 (['eye','far'] as const).forEach((bank,b)=>[-1,1].forEach((s,k)=>MIX3.forEach(i=>{
  const n=b*6+k*3+(s<0?2-i:i)+1;
  out.push({id:'dolly-'+two(n),kit:'dolly',crew:'site',bank,group:bank+'-'+side(s),label:two(n),x:s*DOLLY_X[i],z:bank==='eye'?2.75:22.45,yaw:riverYaw(bank),pick:'match'});
 })));
 return out;
}
/** Fence line behind each bank, a gap at the gate. GUESS: the day crew have done
 * the rest, and the last three panels each side of the gate are yours. */
export const FENCE={eye:-7.7,far:34.1,pitch:3.1,gate:3.2,mine:3,length:20.2} as const;
const fences=():Task[]=>(['eye','far'] as const).flatMap(bank=>[-1,1].map((s,k):Task=>({id:'fence-'+bank+'-'+side(s),kit:'fence',crew:'site',bank,group:bank,label:'AB'[k],x:s*(FENCE.gate/2+FENCE.pitch*1.5),z:FENCE[bank],yaw:0,pick:'any'})));
/** One run each side of each van, along the back of the dollies. GUESS. */
const cables=():Task[]=>(['eye','far'] as const).flatMap(bank=>[-1,1].map((s,k):Task=>({id:'cable-'+bank+'-'+side(s),kit:'cable',crew:'site',bank,group:bank,label:'AB'[k],x:s*12,z:bank==='eye'?1.75:23.45,yaw:0,pick:'any'})));
/** Cable protectors where the crew lane crosses a run. */
const ramps=():Task[]=>(['eye','far'] as const).flatMap(bank=>[-1,1].map((s,k):Task=>({id:'ramp-'+bank+'-'+side(s),kit:'ramp',crew:'site',bank,group:bank,label:'AB'[k],x:s*FEED_X,z:bank==='eye'?-1.95:27.05,yaw:Math.PI/2,pick:'any'})));
/** The power feed for one run: from its supply box, across the lane, along the dollies. */
export function cablePath(bank:Bank,s:-1|1):Point[]{
 const n=inward(bank),front=bank==='eye'?1.75:23.45;
 return [[s*FEED_X,FEED_Z[bank]],[s*FEED_X,front-n*.7],[s*(FEED_X+.7),front],[s*DOLLY_X[2],front]];
}

/** Fifteen flame units, as on Tommy's shift. GUESS: one line in front of the Eye. */
export const FLAMES=15,FLAME_PITCH=1.02;
const flameX=(i:number)=>(i-(FLAMES-1)/2)*FLAME_PITCH;
const third=(i:number)=>'pyro-'+'abc'[Math.floor(i/5)];
const flames=():Task[]=>[0,1,2].flatMap(k=>MIX5.map((m):Task=>{const i=k*5+m;return {id:'flame-'+two(i+1),kit:'flame',crew:'pyro',bank:'eye',group:third(i),label:two(i+1),x:flameX(i),z:2.75,yaw:0,pick:'match'};}));
const mats=():Task[]=>[0,1,2].map(k=>({id:'mat-'+'abc'[k],kit:'mat',crew:'pyro',bank:'eye',group:'pyro',label:'M'+(k+1),x:flameX(k*5+2),z:2.75,yaw:0,pick:'any'}));
const extinguishers=():Task[]=>[0,1,2].map(k=>({id:'extinguisher-'+'abc'[k],kit:'extinguisher',crew:'pyro',bank:'eye',group:'pyro',label:'E'+(k+1),x:[-7.7,-4.3,7.95][k],z:.25,yaw:0,pick:'any'}));

/** Where carried kit waits by its van. */
export function homeOf(t:Task):Point{
 const k='abc'.indexOf(t.id.at(-1)!);
 return t.kit==='mat'?[7,-3.95-k*.4]:t.kit==='extinguisher'?[5.9-k*.34,-3.6]:[Math.sign(t.x)*9.05,t.bank==='eye'?-3.7:29.4];
}

export const TASKS:Readonly<Record<Kit,readonly Task[]>>={fence:fences(),dolly:dollies(),cable:cables(),ramp:ramps(),mat:mats(),extinguisher:extinguishers(),flame:flames()};
export const ALL_TASKS:readonly Task[]=Object.values(TASKS).flat();

export type Stage=Readonly<{
 id:string;title:string;brief:string;caption:string;
 /** Kit this stage puts out, or brings back. */
 kits?:readonly Kit[];way?:'out'|'back';
 /** Buttons pressed in order instead. */
 cues?:readonly string[];
 /** Jim calls each cue on the comms and the player presses that button on the desk. */
 called?:boolean;
 /** Jim's line on arriving, and after each press. */
 voice?:string;after?:readonly (string|null)[];
 look:'work'|'river'|'show';
}>;
/** GUESS, until Tommy says otherwise: fence, lights, cable, then the Pyro Crew, and
 * the same backwards. Move a line and the job runs in the new order. */
export const STAGES:readonly Stage[]=[
 {id:'fence',title:'Finish the fence line',brief:'The day crew left the last panels either side of each gate. Pick a run.',caption:'Close that fence up, lads. Clips go on last.',kits:['fence'],way:'out',look:'work'},
 {id:'lights',title:'Roll out the lighting dollies',brief:'Read the number on the next dolly and tap its mark by the river.',caption:'They come made up. Match the number and roll it out steady.',kits:['dolly'],way:'out',look:'work'},
 {id:'cable',title:'Run the cable',brief:'One run behind each line of lights, then a ramp where the crew cross.',caption:'Tidy runs along the back, and ramps on the crossings.',kits:['cable','ramp'],way:'out',look:'work'},
 {id:'power',title:'Light up both banks',brief:'Every dolly has its run. Check them all before the Pyro Crew start.',caption:'Go on then, let’s see them.',cues:['CHECK THE LIGHTS'],look:'show'},
 {id:'mats',title:'Pyro Crew: mats and extinguishers',brief:'Mats down first, extinguishers in reach.',caption:'Mats down first, lads. Nice and flat.',voice:'mats',kits:['mat','extinguisher'],way:'out',look:'work'},
 {id:'flames',title:'Wheel out the flame units',brief:'Fifteen units in the van. Match each number to its mark.',caption:'Pyro Crew on site! Fifteen flames, fifteen marks. Let’s have it.',voice:'start',kits:['flame'],way:'out',look:'work'},
 {id:'clear',title:'Everybody clear',brief:'Radio round, walk the crews back, then wait for the supervisor.',caption:'Headsets on. Nobody goes near that line now.',cues:['RADIO CHECK','CREWS STAND CLEAR','SUPERVISOR ALL CLEAR'],after:['radio','clear','standby'],look:'river'},
 {id:'midnight',title:'You’re on the desk',brief:'Jim calls the cues on the comms. Press the one he calls.',caption:'Stand by, cue one... and go!',cues:['1','2','3','4','5'],called:true,after:['cue2','cue3','cue4','cue5',null],look:'show'},
 {id:'show',title:'Happy New Year, London!',brief:'Fifteen flames, twelve lighting dollies and the big wheel.',caption:'Happy New Year! Look at that!',cues:['END OF SHOW'],voice:'newyear',look:'show'},
 {id:'made-safe',title:'Wait for the word',brief:'Nobody moves a unit until the supervisor says so.',caption:'Hold it there. Nobody moves till we get the all clear.',voice:'hold',cues:['SUPERVISOR ALL CLEAR'],look:'river'},
 {id:'flames-in',title:'Flame units back in the van',brief:'Last one out goes in first. Tap the number the van needs next.',caption:'Same fifteen back on. Count them in.',kits:['flame'],way:'back',look:'work'},
 {id:'mats-in',title:'Extinguishers and mats',brief:'Bring the extinguishers back, then roll up the mats.',caption:'Fifteen out, fifteen back. Lovely job, crew.',voice:'wrap',kits:['mat','extinguisher'],way:'back',look:'work'},
 {id:'cable-in',title:'Pull the cable in',brief:'Ramps up first, then coil each run back to the van.',caption:'Power’s off. Ramps up, cable in.',kits:['cable','ramp'],way:'back',look:'work'},
 {id:'lights-in',title:'Lighting dollies back on',brief:'Load them so they come off right next time.',caption:'Lights back on the vans. Read the numbers.',kits:['dolly'],way:'back',look:'work'},
 {id:'fence-in',title:'Drop your fence panels',brief:'Clips off, panels back on the stack.',caption:'Fence last. Then we’re done.',kits:['fence'],way:'back',look:'work'},
 {id:'send',title:'Shut the doors and send them',brief:'All kit is back. Three vans to go.',caption:'All checked. Shut up and send them.',cues:['SEND THE VANS'],look:'river'},
];
/** Tasks of a stage in working order: out in plan order, back the other way round. */
export function stageTasks(s:Stage):readonly Task[]{const list=(s.kits??[]).flatMap(k=>TASKS[k]);return s.way==='back'?[...list].reverse():list;}
export const vanFor=(t:Task):Van=>VANS.find(v=>v.bank===t.bank&&v.crew===t.crew)!;
/** Load place in the van: the first off stands nearest the doors. */
export function vanSlot(t:Task):{across:number;deep:number}{
 const v=vanFor(t),mine=TASKS[t.kit].filter(o=>vanFor(o)===v),i=mine.indexOf(t),c=v.columns.length;
 return {across:v.columns[i%c],deep:v.first+Math.floor(i/c)*v.pitch};
}
