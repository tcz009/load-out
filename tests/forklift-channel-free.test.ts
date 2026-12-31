import {expect,it} from 'vitest';
import {ForkliftMotion,type StillagePose} from '../src/plant/forklift-motion';
import {LEG_START,SITE_SOLIDS,TRUCK,gateSolid,truckSolids,truckSupport} from '../src/barrier/pit-team-plan';
import {LET_GO,type Held} from './e2e/forklift-driver';
import {small} from './forklift-driver-model';
/** How far the machine gets from here in 1.5 s of these controls. */
const gets=(m:ForkliftMotion,box:StillagePose,steer:number,throttle:number)=>{const t=new ForkliftMotion(0,0,0);t.restore(m.save());Object.assign(t.pose,m.pose);let s=box;small(1.5,dt=>{s=t.step({steer,throttle,lift:0},dt,[],[],s).stillage!;});return Math.hypot(t.pose.x-m.pose.x,t.pose.z-m.pose.z);};
// The guidance in the channels turned and shifted the forks into the side of the channel, in reverse as well, and
// then nothing but the lift lever moved the machine: about one time in a hundred against the dolly.
it('forks in a channel always come out with S, however clumsily they went in',()=>{
 let n=4242,touching=0;const rnd=()=>{n=(Math.imul(n,1103515245)+12345)&0x7fffffff;return n/0x7fffffff;},held:string[]=[];
 for(let k=0;k<1500;k++){const m=new ForkliftMotion(0,0,0);let s:StillagePose={x:0,z:0,y:0,yaw:0};Object.assign(m.pose,{x:(rnd()-.5)*.35,z:-3.3-rnd()*.5,heading:(rnd()-.5)*.35,fork:.1+rnd()*.06});
  const go=(h:Held,t:number)=>small(t,dt=>{s=m.step(h,dt,[],[],s).stillage!;});
  for(let j=0;j<8;j++)go({steer:Math.floor(rnd()*3)-1,throttle:rnd()<.75?1:-1,lift:rnd()<.12?(rnd()<.5?1:-1):0},.15+rnd()*.7);
  go(LET_GO,.6);if(m.carrying||gets(m,s,0,1)>=.05)continue;touching++;
  if(Math.max(gets(m,s,0,-1),gets(m,s,-1,-1),gets(m,s,1,-1))<.3)held.push([m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.shift].map(v=>v.toFixed(3)).join());}
 expect(touching).toBeGreaterThan(300);expect(held).toEqual([]);
},60000);

const WORLD=[...SITE_SOLIDS,...gateSolid(true),...truckSolids(TRUCK.z)],DECK=[truckSupport(TRUCK.z)];
/** A drive with every control used at random: in the open, with a load on, or about the yard with everything in it. */
function anyDrive(kind:'open'|'loaded'|'yard'|'channel',seed:number,frame?:(before:number,after:number,lever:boolean)=>void){
 let n=seed*7919+13;const rnd=()=>{n=(Math.imul(n,1103515245)+12345)&0x7fffffff;return n/0x7fffffff;},m=new ForkliftMotion(0,0,0),yard=kind==='yard',solids=yard?WORLD:[],decks=yard?DECK:[];let s:StillagePose|null=kind==='loaded'?null:yard?{...LEG_START.collect}:kind==='channel'?{x:0,z:0,y:0,yaw:0}:{x:40,z:40,y:0,yaw:1};
 Object.assign(m.pose,kind==='channel'?{x:(rnd()-.5)*.35,z:-3.3-rnd()*.5,heading:(rnd()-.5)*.35,fork:.1+rnd()*.06}:yard?{x:-8.6+rnd()*2-1,z:5+rnd()*2-1,heading:Math.PI/2+rnd()-.5,fork:.06+rnd()*.3}:{x:rnd()*4,z:rnd()*4,heading:rnd()*6-3,fork:.56+rnd()*.5});
 if(kind==='loaded'){m.carrying=true;(m as unknown as {hold:object}).hold={x:0,z:2,yaw:0};s=m.carried();}
 for(let j=0;j<14;j++){const h={steer:Math.floor(rnd()*3)-1,throttle:rnd()<.7?1:-1,lift:rnd()<.15?(rnd()<.5?1:-1):0,shift:rnd()<.1?1:0,tilt:rnd()<.05?1:0,creep:rnd()<.1};
  for(let i=Math.ceil((.15+rnd()*.9)*60);i>0;i--){const was=frame?m.overlap(m.pose,solids,s):0;s=m.step(h,1/60,solids,decks,s).stillage;frame?.(was,m.overlap(m.pose,solids,s),!!(h.lift||h.shift||h.tilt));}}
 return [m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.shift,m.pose.tilt,m.pose.speed];
}
/** Where these drives ended before the channels were mended: x, z, heading, forks, side-shift, tilt and speed. */
const BEFORE:Record<'open'|'loaded',number[][]>={open:[[11.233460156015983,6.295061994373228,2.138637887140593,1.231334908649173,0,0.05400000000000003,1.118418084371415],[-7.031299654332737,0.2779264528979921,0.23552809779055908,0.6846300226263513,0.03466666666666667,0,3],[6.679598279029077,0.9021039295159976,2.5325855176788976,1.0502584699368696,0.14,0,1.8262623447922373],[10.922913058423445,-3.940511257716507,3.0688448164730606,0.77555358391405,0.14,0.1,-0.09655794923977365],[-5.826723190657359,-3.771354594560897,-3.0743021420902332,0.8975153645578999,0.14,0,-1.590511931873673],[0.43908214973817955,13.498625140851674,-1.0567242414676934,0.8324771452017485,0.14,0.1,2.677589341484074],[3.697078971443356,-9.682464006488763,1.1300209732879964,0.5407722591789288,0,0,-1.103333333333335],[-6.263685982791944,9.002159188994582,-0.7205774231368115,0.9517340398227809,0.07999999999999997,0,2.2114032988745835]],loaded:[[10.69414872896009,5.835353416043808,2.1538581995045334,1.183394908649172,0,0.05400000000000003,1.1362124969520326],[-5.126414164213611,-0.22449707348272452,-0.386651662908733,0.7315500226263523,0.03466666666666667,0,2.2],[5.922514880642978,2.100799580941477,1.936671108696098,1.027818469936869,0.14,0,1.518081937427685],[9.441196243111971,-2.1470307565075695,2.8973519074993757,0.7990135839140505,0.14,0.1,-0.360306069607216],[-5.2883762559667105,-1.5473506005794202,-2.5378832895362797,0.8954753645578999,0.14,0,-1.2207634754111578],[3.400726322935559,11.077133178012499,-0.6765267480930254,0.8385971452017487,0.14,0.1,1.9825342799593444],[1.9081520750457712,-8.144733693495624,1.7294792273985615,0.5958522591789299,0,0,-0.896250000000001],[-3.7486412228438004,8.182158135558302,-0.4873925388915116,0.9292940398227805,0.07999999999999997,0,1.7599146295259027]]};
it('drives exactly as it did in the open and with a load on',()=>{for(const kind of ['open','loaded'] as const)BEFORE[kind].forEach((want,k)=>anyDrive(kind,k+1).forEach((v,i)=>expect(v,kind+' '+k+' '+i).toBeCloseTo(want[i],9)));});
it('driving never takes the forks, the mast or the load further into anything',()=>{for(const kind of ['yard','channel'] as const)for(let k=1;k<=60;k++)anyDrive(kind,k,(was,now,lever)=>{if(!lever)expect(now-was,kind+' '+k).toBeLessThan(2e-6);});},60000);
