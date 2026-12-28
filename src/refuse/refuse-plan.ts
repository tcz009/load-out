import type {PedestrianSolid} from '../render/pedestrian-nav';
/** Rubbish Round: every place, count, setting and step in one file.
 *
 * KNOWN, the owner's own words on 28 December 2026: bins fill up while the show
 * is on; cleaners change the black bags; the bags go in bigger bins; the bigger
 * bins hook on the back of the dustbin lorry, which empties them; the lorry
 * takes it all off site. Everything marked GUESS is ours until they say so.
 *
 * A made-up festival at game scale. Not a site plan and not working guidance. */
export type Point=Readonly<{x:number;z:number}>;
export type Spot=Readonly<{x:number;z:number;yaw:number}>;

// ---- open questions, one setting each ----------------------------------------
/** GUESS: the lorry waits until the public have gone and the roads are open. */
export const LORRY_COMES:'after-roads-open'|'during-show'='after-roads-open';
/** GUESS: the lorry's own crew hook the bins on and work the lever; the cleaners wheel them to it. */
export const HOOKS_BINS:'lorry-crew'|'cleaners'='lorry-crew';

export type StageId='bags'|'reverse'|'bins'|'away';
export type Source='KNOWN'|'GUESS';
/** The order of work, with where each step comes from. */
export const SEQUENCE:readonly Readonly<{stage:StageId;step:string;source:Source}>[]=[
 {stage:'bags',step:'Site bins fill up while the show is on',source:'KNOWN'},
 {stage:'bags',step:'Pull the full black bag out and tie it, put a new one in',source:'KNOWN'},
 {stage:'bags',step:'Carry the full bag to a big bin and drop it in',source:'KNOWN'},
 {stage:'bags',step:'Big bins stand behind the stalls during the show',source:'GUESS'},
 {stage:'reverse',step:'Lorry waits for the public to go and the roads to open',source:'GUESS'},
 {stage:'reverse',step:'Lorry reverses to the bins with a banksman',source:'GUESS'},
 {stage:'bins',step:'Cleaners wheel the big bins to the lorry, one at a time',source:'GUESS'},
 {stage:'bins',step:'The big bin hooks on the back of the lorry',source:'KNOWN'},
 {stage:'bins',step:'The lorry’s own crew hook it on and work the lever',source:'GUESS'},
 {stage:'bins',step:'The lift tips the bin into the lorry and brings it down empty',source:'KNOWN'},
 {stage:'bins',step:'The empty bin goes back where it stood',source:'GUESS'},
 {stage:'away',step:'The lorry takes the rubbish off site',source:'KNOWN'},
];
export type Stage=Readonly<{id:StageId;title:string;brief:string;tap:string;caption:string;voice?:string}>;
export const STAGES:readonly Stage[]=[
 {id:'bags',title:'Swap the bags',brief:'The show’s on and the bins are filling up. Tie the full bag, new one in, full one to the big bin.',tap:'The cleaners are going round the bins, one bag at a time.',caption:'Bins are filling up. Get those bags swapped before they spill.'},
 {id:'reverse',title:'Back the lorry in',brief:'Everybody’s gone and the road’s open. Reverse to the mark and watch your banksman.',tap:'The driver is backing in with the banksman.',caption:'Nice and slow. Keep an eye on your banksman.',voice:'machine.reverse'},
 {id:'bins',title:'Empty the big bins',brief:'Wheel the bin to the hooks, then you’re on the lever: up, tip, shake it out, down.',tap:'Cleaners wheel them up, the lorry crew tip them.',caption:'Wheel it up to the hooks. Mind your toes.'},
 {id:'away',title:'Take it off site',brief:'All in the back. Drive out of the gate.',tap:'The lorry is on its way with the lot.',caption:'That’s the lot. Off you go.'},
];
export const stageAt=(id:string)=>STAGES.findIndex(s=>s.id===id);

// ---- the lorry and the big bin, as made ----------------------------------------
/** Half width without mirrors, ends from its own middle, and where the back wheels turn it. */
export const LORRY={half:1.26,front:4.63,rear:4.56,axle:-1.5,wheelbase:4.55,maxSteer:.62,forward:4.2,reverse:1.7,stand:5.044,/** kerb-side control box */lever:{x:1.95,z:-3.97}} as const;
export const BIG={hx:.71,back:.665,front:.62,/** where its pusher walks, behind its middle */push:.98,/** where a bag goes in from, in front of its middle */drop:1.12,holds:4} as const;
/** Room a bin and its pusher need to turn round in. */
export const TURNING=1.28;
export const BODY=.27;

export type Thing=Readonly<{model:'burger'|'chips'|'coffee'|'bar'|'generator'|'barrier'|'case';x:number;z:number;yaw:number}>;
const HALF:Record<Thing['model'],readonly [number,number]>={burger:[1.52,3.41],coffee:[1.52,3.41],chips:[1.4,2.69],bar:[1.4,2.69],generator:[1.69,.86],barrier:[1.17,.33],case:[.62,.46]};
export type Shift=Readonly<{
 n:1|2|3;title:string;brief:string;
 /** Site litter bins: +z of `yaw` faces whoever is using it. `full` is how full it is at the start. */
 litter:readonly (Spot&Readonly<{full:number}>)[];
 /** Big bins behind the stalls: the hook lip faces +z of `yaw`, and the bags go in from there. */
 big:readonly Spot[];things:readonly Thing[];
 /** Where the lorry stops, and the line it takes from there back out to the road. */
 stop:Spot;road:number;/** -1 it leaves heading west, 1 east */out:-1|1;/** Straight, or round a corner into the bay */corner:boolean;/** How far along the road it starts backing from */run:number;
 /** Next bin waits here while one is on the lift. */queue:Spot;
 /** Where the cleaners stand between jobs, in a line. */idle:Point;/** Side of the lorry its crew wait on, away from the way the bins come: 1 is the kerb side. */side:-1|1;public:number;cleaners:number;seconds:number;
}>;
const PI=Math.PI;
export const CONCOURSE={x:18,z0:-11.3,z1:-3.9} as const;
const stalls:readonly Thing[]=[{model:'burger',x:-13,z:-13.3,yaw:-PI/2},{model:'chips',x:-3,z:-13.3,yaw:-PI/2},{model:'coffee',x:8,z:-13.3,yaw:-PI/2},{model:'coffee',x:-9.4,z:-2,yaw:PI/2},{model:'bar',x:10,z:-2,yaw:PI/2}];
/** Barriers side by side along a line, leaving out any stretch in `gaps`. */
function line(z:number,x0:number,x1:number,gap:readonly [number,number]):Thing[]{
 const out:Thing[]=[];for(let x=gap[0]-1.17;x>x0;x-=2.36)out.push({model:'barrier',x,z,yaw:0});for(let x=gap[1]+1.17;x<x1;x+=2.36)out.push({model:'barrier',x,z,yaw:0});return out;
}
const N=(x:number,full:number)=>({x,z:-11.05,yaw:0,full}),S=(x:number,full:number)=>({x,z:-4.1,yaw:PI,full});
export const SHIFTS:readonly Shift[]=[
 {n:1,title:'Four bins and a lorry',brief:'A small show. Four bags, one big bin, and a straight run back for the lorry.',
  litter:[N(-7.6,.92),S(-4.6,.8),N(2.1,.7),S(6.2,.6)],big:[{x:0,z:2.8,yaw:PI}],
  things:[...stalls,{model:'generator',x:-6.6,z:3.4,yaw:0},{model:'case',x:5.2,z:4.6,yaw:.0},{model:'case',x:5.2,z:5.7,yaw:0},{model:'case',x:-3.6,z:7.4,yaw:0},...line(9.4,-17,17,[-1.7,5.1])],
  stop:{x:-3.4,z:13.2,yaw:-PI/2},road:13.2,out:-1,corner:false,run:11,queue:{x:3.4,z:7.2,yaw:0},side:1,idle:{x:-3.2,z:1.15},public:10,cleaners:3,seconds:210},
 {n:2,title:'Round the corner',brief:'Eight bags and two big bins. The lorry has to come in backwards round a corner.',
  litter:[N(-7.6,.95),S(-4.6,.88),N(2.1,.82),S(6.2,.78),S(-13.7,.7),N(12.6,.64),{x:-1.2,z:-7.5,yaw:0,full:.58},S(13.8,.5)],big:[{x:-4.2,z:2.6,yaw:PI},{x:-.9,z:2.6,yaw:PI}],
  things:[...stalls,{model:'generator',x:-9,z:4,yaw:0},{model:'case',x:-4.6,z:7.6,yaw:0},{model:'case',x:-3.3,z:7.6,yaw:0},{model:'case',x:9.4,z:5.6,yaw:0},{model:'generator',x:10.6,z:9,yaw:PI/2},...line(13.6,-17,18,[2.3,8])],
  stop:{x:5,z:10.6,yaw:0},road:20,out:-1,corner:true,run:7,queue:{x:1.4,z:5.6,yaw:0},side:1,idle:{x:-7.2,z:1.15},public:14,cleaners:4,seconds:330},
 {n:3,title:'Last band’s off',brief:'A full field, ten bags, three big bins, and the lorry comes in from the blind side.',
  litter:[N(-7.6,.97),S(-4.6,.92),N(2.1,.88),S(6.2,.84),S(-13.7,.8),N(12.6,.76),{x:-1.2,z:-7.5,yaw:0,full:.72},S(13.8,.68),{x:-16.6,z:-7.6,yaw:PI/2,full:.6},{x:8.2,z:-7.5,yaw:0,full:.55}],big:[{x:-.6,z:2.6,yaw:PI},{x:2.9,z:2.6,yaw:PI},{x:6.4,z:2.6,yaw:PI}],
  things:[...stalls,{model:'generator',x:10.6,z:4.2,yaw:0},{model:'case',x:3,z:8.4,yaw:0},{model:'case',x:4.3,z:8.4,yaw:0},{model:'case',x:-10.6,z:4.6,yaw:0},{model:'case',x:-10.6,z:5.7,yaw:0},{model:'generator',x:-11,z:9.4,yaw:PI/2},...line(13.6,-18,17,[-7.7,-2.6])],
  stop:{x:-5,z:10.6,yaw:0},road:20,out:1,corner:true,run:8,queue:{x:.9,z:5.9,yaw:0},side:-1,idle:{x:11.6,z:.75},public:18,cleaners:4,seconds:420},
];
export const shiftOf=(n:number)=>SHIFTS.find(s=>s.n===n)??SHIFTS[0];
export const thingSolid=(t:Thing,i:number):PedestrianSolid=>{const [hx,hz]=HALF[t.model],across=Math.abs(Math.sin(t.yaw))>.5;return {id:t.model+'-'+i,x:t.x,z:t.z,halfX:across?hz:hx,halfZ:across?hx:hz};};
/** Which big bin each litter bin's bag goes in: shared out evenly. */
export const bigFor=(s:Shift,i:number)=>i%s.big.length;

export type Task=Readonly<{id:string;stage:StageId;i:number}>;
const list=(stage:StageId,name:string,n:number):Task[]=>Array.from({length:n},(_,i)=>({id:name+'-'+(i+1),stage,i}));
export const tasksOf=(s:Shift,stage:string):readonly Task[]=>stage==='bags'?list('bags','bag',s.litter.length):stage==='reverse'?list('reverse','reverse',1):stage==='bins'?list('bins','big',s.big.length):stage==='away'?list('away','away',1):[];
/** Bags the player swaps; the other cleaners do the rest at the same time. */
export const isYours=(t:Task)=>t.stage!=='bags'||t.i%3===0;
/** A point in something's own frame, set down on the ground. */
export function local(p:Spot,x:number,z:number):Point{const s=Math.sin(p.yaw),c=Math.cos(p.yaw);return {x:p.x+x*c+z*s,z:p.z-x*s+z*c};}
export const standOf=(lorry:Spot):Spot=>({...local(lorry,0,-LORRY.stand),yaw:lorry.yaw});
