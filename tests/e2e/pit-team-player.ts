import {expect,test,type Page} from '@playwright/test';
import {axle,type ForkPose} from '../../src/plant/forklift-motion';
import {LEG_FOR_PHASE,assistPlan,type Leg} from '../../src/barrier/pit-team-plan';
import {LET_GO,SteadyDriver,type Look} from './forklift-driver';
import {Hands,type HandsOn,type Seen} from './forklift-hands';
/** Into the test report, or the log when a film is being recorded. */
const note=(description:string)=>{try{test.info().annotations.push({type:'backed off',description});}catch{console.log('backed off: '+description);}};
const eyes=(s:Seen):Look=>{
 const [x,z,heading,fork,speed]=s.data.fork.split(',').map(Number),[sx,sz,sy,yaw]=s.data.stillage.split(',').map(Number);
 // The steering wheel turns .72 rad either way in front of the operator.
 return {clock:s.clock,x,z,heading,fork,speed,wheel:((JSON.parse(s.data.operator??'null') as {wheel?:number}|null)?.wheel??0)/.72,carrying:s.data.carrying==='true',stillage:{x:sx,z:sz,y:sy,yaw}};
};
/** Plays the forklift the way a person does: looks at the screen state, drags
 * the on-screen stick with the pointer and holds R / F for the mast. It never
 * uses the Assist button, calls the game or changes its state.
 * `screen` uses only what is drawn on the display (stick, LIFT and LOWER);
 * `keys` uses only the keyboard, holding W A S D the way a person does. When the
 * machine is stopped against something it lets go, backs off with S and comes in
 * again, three times at most in one leg. Each time is written to the report.
 * All its timing is in game seconds, so a slow computer is only slower to watch. */
export async function driveLeg(page:Page,limit=240000,on:HandsOn='mixed'):Promise<string[]>{
 const hands=await Hands.on(page,'.pit-team',on),seen:string[]=[],end=Date.now()+limit;
 let driver:SteadyDriver|null=null,plan='',still='',since=0,backs=0,idle=0,start='',leg!:Leg,s!:Seen;
 const look=async()=>{s=await hands.look();if(seen.at(-1)!==s.step)seen.push(s.step);};
 try{
  await look();start=s.data.phase;leg=LEG_FOR_PHASE[start]!;since=s.clock;
  for(;Date.now()<end;await look()){
   if(!s.driving||s.data.phase!==start)return seen;
   const at=eyes(s),{stillage}=at,part=s.data.part as 'fetch',key=leg+part;
   if(key!==plan){driver=new SteadyDriver(assistPlan(leg,part,stillage,axle(at as unknown as ForkPose)),on==='keys');plan=key;idle=s.clock;}
   driver!.span=hands.span;driver!.delay=hands.delay;
   const wait=s.data.truck==='moving'||(leg==='load'||leg==='unload'&&part==='fetch')&&s.data.truck!=='ready'&&driver!.step?.kind!=='drive';
   // Fail promptly when trying to work but nothing on the machine moves.
   if(wait||still!==s.data.fork){still=s.data.fork;since=s.clock;}else if(s.clock-since>20&&driver!.step)throw new Error('Jammed on '+leg+' '+part+': '+s.step+' '+s.data.fork+' / '+s.data.stillage);
   // Every move made and still not there: work it out again from here.
   if(driver!.step||wait)idle=s.clock;else if(s.clock-idle>4)plan='';
   // Hard up against something: straight back out, then line up afresh.
   if(on==='keys'&&!wait&&s.clock-since>1.5&&driver!.pushing&&!at.carrying&&backs<3){
    backs++;note(leg+' '+part+' at '+s.data.fork+': '+s.step);await hands.hold(LET_GO);await look();await hands.hold({...LET_GO,throttle:-1});
    let far=0;for(const until=s.clock+8;far<1.3&&s.clock<until;){await look();const [u,v]=s.data.fork.split(',').map(Number);far=Math.hypot(u-at.x,v-at.z);}
    await hands.hold(LET_GO);expect(far,'came free with S from '+still).toBeGreaterThan(1.2);for(const until=s.clock+.4;s.clock<until;)await look();plan='';since=s.clock;continue;
   }
   await hands.hold(wait?driver!.rest(at):driver!.decide(at));
  }
  throw new Error('Leg '+leg+' not finished. Last: '+seen.at(-1)+' at '+s.clock.toFixed(0)+' game s '+JSON.stringify(s.data));
 }finally{await hands.letGo();}
}
export async function idle(page:Page,timeout=60000){await expect(page.locator('.pit-team')).toHaveAttribute('data-busy','false',{timeout});}
