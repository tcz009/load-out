/** The riverside by the big wheel: every place, kit count and job order in one file.
 *
 * FIRST BASIS, 27 December 2026. The flame units, wheeled carriers, mats,
 * radio headsets, extinguishers and van follow Tommy's own account of the shift.
 * FACT, Tommy, 31 December 2026: every light stands on the wheel's bank, and the
 * public watch from across the river. So all the lights, flames, cable, vans and
 * crew are here on one bank, either end of the wheel; over the water is only the crowd.
 * Everything marked GUESS waits for Tommy's site photographs: change it here
 * and the scene, crew routes, counts and saved progress all follow.
 *
 * A stylised riverside at game scale with fictional kit. It is not a site plan
 * and holds no real effects, electrical or crowd information. */
/** Which end of the wheel's bank. Each end has its own pair of crew and its own van. */
export type End='west'|'east';
export type Crew='site'|'pyro';
export type Kit='fence'|'dolly'|'cable'|'ramp'|'mat'|'extinguisher'|'flame';
export type Point=readonly [number,number];
export type Task=Readonly<{
 id:string;kit:Kit;crew:Crew;end:End;group:string;
 /** What the player reads on the mark. */
 label:string;x:number;z:number;
 /** Which way the kit faces once it is down. */
 yaw:number;
 /** 'match': this exact number goes here. 'any': the crew take marks as you pick them. */
 pick:'match'|'any';
}>;

/** Flat ground the crew work on, from the clock tower to past the last van, and where
 * the other bank starts. */
export const GROUND={west:-21.9,east:35.8,back:-8.6,edge:4.2,far:21} as const;
/** The public, over the river: a crowd line along the water with everybody behind it,
 * looking at the wheel. Nobody works there. GUESS: how many deep. */
export const PUBLIC={line:22.15,front:22.95,row:.95,pitch:1.12,barrier:2.3,barriers:15} as const;

/** A van backed up with its ramp down. `tail` is where the deck ends; kit rolls out along `out`.
 * GUESS: a lighting van at each end, the pyro van between the wheel and the east one. */
export type Van=Readonly<{id:string;model:'luton'|'transit';end:End;crew:Crew;x:number;z:number;out:1|-1;scale:number;first:number;columns:readonly number[];pitch:number;name:string}>;
export const VANS:readonly Van[]=[
 {id:'west-lights',model:'luton',end:'west',crew:'site',x:-12.6,z:-4.75,out:1,scale:.5,first:.55,columns:[-.45,.45],pitch:1.02,name:'LIGHTING VAN'},
 {id:'east-lights',model:'luton',end:'east',crew:'site',x:26.5,z:-4.75,out:-1,scale:.5,first:.55,columns:[-.45,.45],pitch:1.02,name:'LIGHTING VAN'},
 {id:'pyro',model:'transit',end:'east',crew:'pyro',x:12.6,z:-4.75,out:-1,scale:.5,first:.3,columns:[-.6,0,.6],pitch:.44,name:'PYRO VAN'},
];
/** Deck height under a van of scale 1; its ramp reaches this far out on the ground. */
export const DECK=1.1, RAMP=2.35;

/** Where loaded and empty-handed crew walk, so they pass each other. */
export const LANES:Record<'west-lights'|'east-lights'|'pyro',Readonly<{out:number;back:number}>>={
 'west-lights':{out:-1.35,back:-2.5},'east-lights':{out:-1.35,back:-2.5},pyro:{out:1.5,back:.92},
};
/** Where each pair stands between jobs, and well clear while the show runs. */
export const WAIT:Record<End|'pyro',readonly Point[]>={west:[[-10.7,-2.75],[-11.7,-2.9]],east:[[24.6,-2.75],[25.6,-2.9]],pyro:[[10.5,-3.25],[11.35,-3.35],[12.2,-3.25],[13.05,-3.35]]};
export const CLEAR:Record<End|'pyro',readonly Point[]>={west:[[-9.2,-5.3],[-8.3,-5.6]],east:[[23.1,-5.3],[22.2,-5.6]],pyro:[[9.2,-5.2],[8.3,-5.5],[7.4,-5.2],[6.5,-5.5]]};
/** The show desk, behind the flame line and between the feet of the wheel. GUESS. */
export const CONSOLE={x:-2,z:-3.55} as const;

/** Supply boxes: one by the wheel and one further along, at each end. GUESS. */
export const FEED_X=8.1,FEED_FAR=20.9,FEED_Z=-3.3;
/** Premade lighting dollies, all on the wheel's bank. GUESS: six either side of the wheel, even spacing. */
const DOLLY_X=[8.7,10.9,13.1,15.3,17.5,19.7],DOLLY_Z=2.75;
/** The long light rig from Tommy's site photo: one truss on a wheeled frame, five
 * big moving lights in a row along the river railing, and fence round the land side.
 * It is already up when the shift starts, so nobody has to move it. GUESS: which
 * stretch of the bank. Past the last dolly it is clear of every crew lane, run and van. */
export const RIG={x:25,z:2.7,length:4.5,lights:5,fence:{front:.8,panels:2}} as const;
/** The order numbers come off each van, mixed so the number on the kit has to be read. */
const MIX3=[2,0,1],MIX5=[2,0,4,1,3];
const two=(n:number)=>String(n).padStart(2,'0');
const ENDS=['west','east'] as const,sign=(end:End)=>end==='west'?-1:1;
/** 01 to 12 from left to right, in threes. */
const dollies=():Task[]=>[0,1,2,3].flatMap(k=>MIX3.map((m):Task=>{const i=k*3+m,end=ENDS[Math.floor(i/6)],n=i<6?5-i:i-6;
 return {id:'dolly-'+two(i+1),kit:'dolly',crew:'site',end,group:'lights-'+'abcd'[k],label:two(i+1),x:sign(end)*DOLLY_X[n],z:DOLLY_Z,yaw:0,pick:'match'};}));
/** Fence line along the back, with a gate for each crew. GUESS: the day crew have done
 * the rest, and the last three panels each side of both gates are yours. The west end
 * of it runs into the clock tower. */
export const FENCE={z:-7.7,gates:{west:0,east:21.8},pitch:3.1,gate:3.2,mine:3,tower:-18.9} as const;
const fences=():Task[]=>ENDS.flatMap(end=>[-1,1].map((s,k):Task=>({id:'fence-'+end+'-'+'ab'[k],kit:'fence',crew:'site',end,group:end,label:'AB'[k],x:FENCE.gates[end]+s*(FENCE.gate/2+FENCE.pitch*1.5),z:FENCE.z,yaw:0,pick:'any'})));
/** Two runs at each end, along the back of the dollies: one out from the wheel, one in
 * from the far supply box, and they meet in the middle. GUESS. */
const RUN_Z=1.75,feedX=(t:Pick<Task,'end'|'label'>)=>sign(t.end)*(t.label==='A'?FEED_X:FEED_FAR),runEnd=(t:Pick<Task,'end'|'label'>)=>sign(t.end)*DOLLY_X[t.label==='A'?2:3];
const cables=():Task[]=>ENDS.flatMap(end=>(['A','B'] as const).map((label):Task=>({id:'cable-'+end+'-'+label.toLowerCase(),kit:'cable',crew:'site',end,group:end,label,x:(feedX({end,label})+runEnd({end,label}))/2,z:RUN_Z,yaw:0,pick:'any'})));
/** Cable protectors where the crew lane crosses a run. */
const ramps=():Task[]=>ENDS.flatMap(end=>(['A','B'] as const).map((label):Task=>({id:'ramp-'+end+'-'+label.toLowerCase(),kit:'ramp',crew:'site',end,group:end,label,x:feedX({end,label}),z:-1.95,yaw:Math.PI/2,pick:'any'})));
/** The power feed for one run: from its supply box, across the lane, along the dollies. */
export function cablePath(t:Task):Point[]{const x=feedX(t),last=runEnd(t);return [[x,FEED_Z],[x,RUN_Z-.7],[x+Math.sign(last-x)*.7,RUN_Z],[last,RUN_Z]];}

/** Fifteen flame units, as on Tommy's shift. GUESS: one line in front of the big wheel. */
export const FLAMES=15,FLAME_PITCH=1.02;
const flameX=(i:number)=>(i-(FLAMES-1)/2)*FLAME_PITCH;
const third=(i:number)=>'pyro-'+'abc'[Math.floor(i/5)];
const flames=():Task[]=>[0,1,2].flatMap(k=>MIX5.map((m):Task=>{const i=k*5+m;return {id:'flame-'+two(i+1),kit:'flame',crew:'pyro',end:'east',group:third(i),label:two(i+1),x:flameX(i),z:2.75,yaw:0,pick:'match'};}));
const mats=():Task[]=>[0,1,2].map(k=>({id:'mat-'+'abc'[k],kit:'mat',crew:'pyro',end:'east',group:'pyro',label:'M'+(k+1),x:flameX(k*5+2),z:2.75,yaw:0,pick:'any'}));
const extinguishers=():Task[]=>[0,1,2].map(k=>({id:'extinguisher-'+'abc'[k],kit:'extinguisher',crew:'pyro',end:'east',group:'pyro',label:'E'+(k+1),x:[-7.7,-4.3,7.95][k],z:.25,yaw:0,pick:'any'}));

/** Where carried kit waits by its van. */
export function homeOf(t:Task):Point{
 const k='abc'.indexOf(t.id.at(-1)!);
 return t.kit==='mat'?[7,-3.95-k*.4]:t.kit==='extinguisher'?[5.9-k*.34,-3.6]:[t.x+(t.id.startsWith('ramp-west-b')?1:Math.sign(t.x))*.95,-3.7];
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
 {id:'power',title:'Light up the riverside',brief:'Every dolly has its run. Check them all before the Pyro Crew start.',caption:'Go on then, let’s see them.',cues:['CHECK THE LIGHTS'],look:'show'},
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
export const vanFor=(t:Task):Van=>VANS.find(v=>v.end===t.end&&v.crew===t.crew)!;
/** Load place in the van: the first off stands nearest the doors. */
export function vanSlot(t:Task):{across:number;deep:number}{
 const v=vanFor(t),mine=TASKS[t.kit].filter(o=>vanFor(o)===v),i=mine.indexOf(t),c=v.columns.length;
 return {across:v.columns[i%c],deep:v.first+Math.floor(i/c)*v.pitch};
}
