import {cellKey,random,stepLiving,type Cell,type Destination,type LivingState,type Person} from '../living-festival/simulation';
import {VIP_PEOPLE,dropNear} from '../living-festival/festival-life';
import {initialGuest} from '../living-festival/guest-experience';
import {newLitter} from '../living-festival/litter';
import {RIDES,makeRoad,rideTimes,roadDistance,type RideKind,type RidePlan} from '../living-festival/vip-rides';
/** Life on the finished Field to Festival site. Nothing here is a build
 * checkpoint: the 45 saved steps and their kit stay exactly as they are. */
export type Block={id:string;x0:number;x1:number;z0:number;z1:number};
/** What stands on the ground where people walk and cars drive, read off the
 * real models. The big top is round and handled separately. */
export const FIELD_SOLIDS:readonly Block[]=[
 {id:'marquee back rail',x0:25.4,x1:26.3,z0:11.8,z1:18.2},{id:'marquee bar',x0:29.4,x1:31.6,z0:11.8,z1:18.2},
 {id:'crew cabins',x0:31.7,x1:35.3,z0:3.7,z1:30.7},{id:'delay tower',x0:24.7,x1:27.3,z0:2.3,z1:4.9},
 {id:'food stall rear',x0:21.4,x1:26.6,z0:21.8,z1:22.8},{id:'food stall counter',x0:21.4,x1:26.6,z0:24.8,z1:26.3},
 {id:'coffee van',x0:15.3,x1:22.7,z0:30.8,z1:34.2},{id:'burger van',x0:8.3,x1:15.6,z0:30.8,z1:34.2},
 {id:'chips trailer',x0:22.2,x1:27.8,z0:30.7,z1:34.2},{id:'bar trailer',x0:26.2,x1:31.8,z0:28.2,z1:31.7},
 {id:'festoon bases',x0:-5.8,x1:-5,z0:-4,z1:28},{id:'main show crowd',x0:6,x1:25.8,z0:-11,z1:6.3},
 {id:'stage side ballast',x0:31.5,x1:32.7,z0:-20.4,z1:-19.4},{id:'scaffold stillage',x0:39.8,x1:42.2,z0:-17.7,z1:-16.3},
];
export const BIG_TOP={x:11,z:23,r:8.15};
export const VIP_DOOR_Z=0;
/** Red carpet from the kerb to the bar marquee. */
export const CARPET:readonly Block[]=[{id:'kerb',x0:27.7,x1:35.1,z0:-1.3,z1:1.3},{id:'walk',x0:27.7,x1:30.3,z0:1.3,z1:11.7}];
export const LANE_PEDS:readonly {x:number;z:number;yaw:number}[]=[
 ...[-3,-5.3,-7.6,-9.9,-12.2].map(z=>({x:35.05,z,yaw:Math.PI/2})),...[33.7,31.4,29.1].map(x=>({x,z:-1.75,yaw:0})),
 ...[3.0,5.3].map(z=>({x:30.75,z,yaw:Math.PI/2})),
];
export const LANE_CONES:readonly Cell[]=[{x:35.05,z:-13.75},{x:35.4,z:-1.75},{x:35.4,z:1.75},{x:35.6,z:31.6},{x:35.6,z:33.4}];
export const FIELD_BINS:readonly {id:'cleaning-litter-bin'|'cleaning-wheelie-bin'|'cleaning-cart';x:number;z:number;yaw:number}[]=[
 {id:'cleaning-litter-bin',x:20,z:19,yaw:2.2},{id:'cleaning-litter-bin',x:27,z:20,yaw:-.7},{id:'cleaning-litter-bin',x:23,z:11,yaw:Math.PI},{id:'cleaning-litter-bin',x:7,z:11,yaw:Math.PI},
 {id:'cleaning-wheelie-bin',x:28.4,z:26,yaw:.4},{id:'cleaning-cart',x:22,z:18,yaw:.9},
];
const peds=LANE_PEDS.map((p):Block=>p.yaw?{id:'pedestrian barrier',x0:p.x-.35,x1:p.x+.35,z0:p.z-1.15,z1:p.z+1.15}:{id:'pedestrian barrier',x0:p.x-1.15,x1:p.x+1.15,z0:p.z-.35,z1:p.z+.35});
export const FIELD_LIFE_BLOCKS:readonly Block[]=[...FIELD_SOLIDS,...peds,...FIELD_BINS.map(b=>({id:b.id,x0:b.x-.5,x1:b.x+.5,z0:b.z-.5,z1:b.z+.5}))];
/** Battery uplights along the edges of the carpet. */
export const CARPET_LIGHTS:readonly {x:number;z:number;yaw:number}[]=[{x:34.4,z:1.62,yaw:Math.PI},{x:31.4,z:1.62,yaw:Math.PI},{x:33.7,z:-1.48,yaw:0},{x:29.1,z:-1.48,yaw:0}];
/** People keep to the food village, the back of the crowd and the VIP carpet. */
const open=(x:number,z:number)=>z>=7&&z<=30&&x>=-4&&x<=31||x>=28&&x<=30&&z>=-1&&z<=7||x>=28&&x<=35&&Math.abs(z)<=1;
export function fieldWalkable(x:number,z:number){return open(x,z)&&Math.hypot(x-BIG_TOP.x,z-BIG_TOP.z)>BIG_TOP.r+.35&&!FIELD_LIFE_BLOCKS.some(b=>x>b.x0-.3&&x<b.x1+.3&&z>b.z0-.3&&z<b.z1+.3);}
/** In through the service gate, past the drop-off on the near lane, round the
 * open ground behind the stillage and back out on the far lane. */
export const FIELD_ROAD=makeRoad([{x:41.4,z:66},{x:41.4,z:27,r:14},{x:37.5,z:17,r:14},{x:37.5,z:-17.5,r:7},{x:34.2,z:-23.5,r:5},{x:34.2,z:-32.3,r:4.4},{x:43.2,z:-32.3,r:4.4},{x:43.2,z:-25.5,r:5},{x:37.6,z:-17.5,r:7},{x:37.6,z:-9,r:14},{x:41.4,z:4,r:14},{x:41.4,z:66}]);
/** Seconds the food village has already been running when the player looks. */
export const FIELD_WARM=60;
function rides():RidePlan[]{
 let at=FIELD_WARM+16;const out:RidePlan[]=[];
 for(const kind of ['saloon','minibus','limo'] as RideKind[]){
  const centre=(z:number)=>roadDistance(FIELD_ROAD,{x:37.5,z:z-RIDES[kind].mid}),stop=centre(VIP_DOOR_Z+RIDES[kind].door.z),plan:RidePlan={kind,at,road:FIELD_ROAD,stop,...(kind==='limo'?{park:centre(-9.4)}:{})};
  out.push(plan);at=rideTimes(plan).gone+5;
 }
 return out;
}
const near=(v:number,a:number,b:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Trackway and walkway matting lift feet, wheels and cups by their real height. */
export function fieldFloor(x:number,z:number){
 if(x>34.4){const across=near(x,34.7,35.6)*(1-near(x,44,44.9)),along=near(z,-34,-32.6)*(1-near(z,33,35.4));return .11*across*along;}
 return z>6.3&&z<8.9&&x<33.7?.076:x>27.6&&z>-1.4&&z<11.8?.02:0;
}
/** The people, cars and bins, before anyone has moved. */
export function openFieldLife():LivingState{
 const width=43,length=34,blocked=new Set<string>();
 for(let x=-width;x<=width;x++)for(let z=-length;z<=length;z++)if(!fieldWalkable(x,z))blocked.add(cellKey({x,z}));
 const stop=(kind:Destination['kind'],label:string,x:number,z:number,ax:number,az:number):Destination=>({kind,label,cell:{x,z},at:{x:ax,z:az}});
 const destinations=[
  stop('food','street food stall',23,28,23,25.6),stop('food','chips trailer',24,30,25,32.5),stop('food','festival bar',30,27,30,30),stop('food','coffee van',20,30,20,32.5),
  stop('show','main stage',10,9,16,-20),stop('show','main stage',16,10,16,-20),stop('show','main stage',22,8,16,-20),
  stop('rest','picnic spot',22,14,24,16),stop('rest','picnic spot',29,22,28,24),stop('rest','picnic spot',0,12,3,10),stop('rest','picnic spot',24,19,22,20),
  ...FIELD_BINS.filter(b=>b.id!=='cleaning-cart').map(b=>stop('waste','the nearest bin',b.x+(b.x>25?-1:1),b.z,b.x,b.z)),
 ];
 const s:LivingState={ticks:0,people:[],destinations,signature:'field-to-festival',seed:46368,blocked,width,length,experience:{patrolRounds:0,stageChecks:0},cleaning:{bins:5,skips:0,carts:1,litter:[]},litter:newLitter(),endless:true,floor:fieldFloor,
  crowdEdge:Array.from({length:17},(_,i)=>({x:8+i,z:7}))};
 const cells:Cell[]=[[23,17],[28,21],[20,29],[23,29],[25,28],[29,25],[21,13],[24,9],[18,10],[14,12],[8,10],[2,13],[-2,10],[25,20],[20,23],[12,9]].map(([x,z])=>({x,z}));
 for(const [i,cell] of cells.entries()){
  const crew=i<2,person:Person={id:'person-'+i,name:crew?['Alex','Jo'][i]:'Guest '+(i-1),role:crew?['Cleaning lead','Cleaning attendant'][i]:'Visitor',kind:crew?'crew':'guest',x:cell.x,z:cell.z,heading:i,task:'',target:'',visits:0,cell,path:[],dwell:0,progress:0,blockedTicks:0,...(crew?{}:{guestExperience:initialGuest(46368+i)})};
  s.people.push(person);
 }
 const goals:Cell[]=[];for(const z of [18,17,16,15,14,13])goals.push({x:29,z},{x:27,z});
 s.vip={road:FIELD_ROAD,plans:rides(),goals:goals.slice(0,VIP_PEOPLE),area:'VIP bar',facing:Math.PI/2,people:[]};
 return s;
}
/** The same site a minute in, as the player finds it. */
export function createFieldLife():LivingState{
 const s=openFieldLife();for(let i=0;i<FIELD_WARM*4;i++)stepLiving(s);messVillage(s);return s;
}
/** The village has been busy since the doors opened. Laid after the warm-up, so
 * the mess is still down when the player first looks and they see it cleared. */
export function messVillage(s:LivingState){
 for(let i=0;i<72;i++){const n=random(4600+i*13),d=s.destinations[[7,10,10,7,10,7,3,1,10,8][i%10]],cell={x:d.cell.x+n%5-2,z:d.cell.z+Math.floor(n/5)%5-2};if(!s.blocked.has(cellKey(cell)))dropNear(s,cell,'food',i);}
}
/** Every car has gone or parked and its guests are inside. */
export const fieldLifeSettled=(s:LivingState)=>Math.ceil((rideTimes(s.vip!.plans[s.vip!.plans.length-1]).gone+45)*4);
