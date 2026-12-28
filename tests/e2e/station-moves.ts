import {axle,line,type AssistStep,type ForkPose,type Pt,type StillagePose} from '../../src/plant/forklift-motion';
import {PED_CARGO,STATION} from '../../src/stadium-exterior/station-drive';
/** What one forklift delivery at the stadium station is made of. Only a list of
 * moves for the driver's hands: nothing here touches the game. */
export type StationView={fork:ForkPose;cargo:StillagePose;bay:{x:number;z:number};approach:{z:number}};
/** Reverse S from one lane into the next: two equal arcs, then a short straight. */
function sideways(from:Pt,to:Pt,straight:number):Pt[]{
 const dx=to.x-from.x,dz=from.z-to.z-straight,angle=2*Math.atan(Math.abs(dx)/dz),r=dz/(2*Math.sin(angle)),side=Math.sign(dx),out:Pt[]=[];
 for(let i=0;i<=20;i++){const a=angle*i/20;out.push({x:from.x+side*r*(1-Math.cos(a)),z:from.z-r*Math.sin(a)});}
 for(let i=19;i>=0;i--){const a=angle*i/20;out.push({x:to.x-side*r*(1-Math.cos(a)),z:to.z+straight+r*Math.sin(a)});}
 return [...out,...line({x:to.x,z:to.z+straight},to).slice(1)];
}
const fork=(top:number):AssistStep=>({kind:'fork',top});
/** Straight on or straight back, by so many metres along the lane. */
const go=(s:StationView,by:number,speed?:number):AssistStep=>{const a=axle(s.fork);return {kind:'drive',path:line(a,{x:a.x,z:a.z+by}),reverse:by<0,...speed?{speed}:{}};};
/** Front of the machine to the load with the forks in the middle of the ready band. */
const HOME=PED_CARGO.forkTip!+PED_CARGO.hz-1;
export const stopped=(s:StationView)=>Math.abs(s.fork.speed)<.015;
/** Forks level with the pockets, then in until they are ready to lift. */
export const collect=(s:StationView):AssistStep[]=>[fork(s.cargo.y+PED_CARGO.slab-.004),go(s,s.cargo.z-HOME-s.fork.z,.8),{kind:'pick'}];
/** Stopped to lift, but short of the pockets or past them: line up once more. */
export const missed=(s:StationView,step:AssistStep|null)=>step?.kind==='pick'&&stopped(s)&&Math.abs(s.cargo.z-HOME-s.fork.z)>.14;
/** Low along the yard lane, short of the van. */
export const alongYard=(s:StationView):AssistStep[]=>[fork(.5),...s.cargo.z<-10.6?[go(s,-10.4-s.cargo.z)]:[]];
export const ontoVan=(s:StationView):AssistStep[]=>[fork(1.42),go(s,STATION.yardZ-1.92-s.cargo.z,.8),{kind:'drop'}];
export const clearOfVan=(s:StationView):AssistStep[]=>[go(s,-12.28-s.fork.z),fork(.25)];
export const offVan=(s:StationView):AssistStep[]=>[fork(1.42),go(s,4.5-s.cargo.z,.8),fork(.4)];
export const toStripe=(s:StationView):AssistStep[]=>s.cargo.z>s.approach.z?[go(s,s.approach.z-.1-s.cargo.z)]:[];
export const intoBay=(s:StationView):AssistStep[]=>{const a=axle(s.fork);return [{kind:'drive',path:sideways(a,{x:a.x+s.bay.x-s.cargo.x,z:a.z+s.bay.z-.1-s.cargo.z},.5),reverse:true}];};
export const outOfBay=(s:StationView):AssistStep[]=>[go(s,-1.1,.8)];
