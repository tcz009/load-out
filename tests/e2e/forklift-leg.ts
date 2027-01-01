import {axle,type AssistStep,type ForkPose} from '../../src/plant/forklift-motion';
import {LET_GO,SteadyDriver,type Held,type Look} from './forklift-driver';
/** One picture of the job: the game's clock, what it publishes, and its prompt. */
export type Seen={clock:number;data:Record<string,string>;step:string;driving:boolean};
/** Eyes and hands, in a browser or on a model of the yard. */
export type Player={span:number;delay:number;look():Promise<Seen>;hold(h:Held):Promise<void>};
/** What one job's screen says about the machine the player is sitting in. */
export type Seat={
 /** The part of the job being driven: a new one is worked out afresh. */
 part:string;at:Look;
 /** The moves for this part, from where the axle is now. */
 plan:(from:{x:number;z:number})=>AssistStep[];
 /** Sit still: somebody or something else is moving. */
 wait?:(step:AssistStep|null)=>boolean;
};
/** Goes at one drive before giving up. */
const TRIES=6;
/** Plays a forklift the way a person does, in any job with the shared controls:
 * looks at the screen state, and gives real keys or drags the real stick. It
 * never uses the Assist button, calls the game or changes its state. On the
 * keyboard, stopped against something with nothing on the forks, it lets go,
 * pulls clear with S or W and comes in again, six times at most in one drive, and
 * each time is written to the report. All its timing is in game seconds, so a
 * slow computer is only slower to watch. `read` gives null once the player is
 * out of the seat. Returns what each look had to say in `say`. */
export async function driveSeat(hands:Player,keys:boolean,read:(s:Seen)=>Seat|null,say:(s:Seen)=>string,note:(backedOff:string)=>void,limit=240):Promise<string[]>{
 const seen:string[]=[];let s!:Seen;
 const look=async()=>{s=await hands.look();const line=say(s);if(seen.at(-1)!==line)seen.push(line);},spot=()=>s.data.fork.split(',').slice(0,5).join();
 /** Under about four pictures a second this driver is not reliable, and the report says so. It still fails. */const slow=()=>hands.span>.25?' [only '+(1/hands.span).toFixed(1)+' pictures a second: under 4 this test driver is not reliable, see forklift-driver-crooked.test.ts]':'';let driver:SteadyDriver|null=null,plan='',still='',since=0,backs=0,idle=0,reversing=0;
  await look();since=s.clock;const end=s.clock+limit;
  for(;s.clock<end;await look()){
   const seat=read(s);if(!seat)return seen;const {at}=seat;
   if(seat.part!==plan){driver=new SteadyDriver(seat.plan(axle(at as unknown as ForkPose)),keys).after(driver);plan=seat.part;idle=s.clock;}
   driver!.span=hands.span;driver!.delay=hands.delay;const wait=seat.wait?.(driver!.step)??false;
   // Fail promptly when trying to work but nothing on the machine moves.
   if(wait||still!==spot()){still=spot();since=s.clock;}else if(s.clock-since>20&&driver!.step)throw new Error('Jammed on '+seat.part+' at '+JSON.stringify(driver!.step).slice(0,60)+' looking every '+hands.span.toFixed(2)+' s, felt '+hands.delay.toFixed(2)+' s later: '+s.step+' '+still+' / '+Object.values(at.stillage).map(n=>n.toFixed(3)).join()+slow());
   // Every move made and still not there: work it out again from here.
   if(driver!.step||wait)idle=s.clock;else if(s.clock-idle>1.5){const next:SteadyDriver|null=driver!.redo(axle(at as unknown as ForkPose));idle=s.clock;if(next){note(seat.part+' lined up again from '+still);driver=next;}else plan='';}
   // Forks going up with nothing on them: not where the load is. Let go, and line up afresh from here.
   if(keys&&!wait&&driver!.step?.kind==='pick'&&!at.carrying&&at.fork>at.stillage.y+.6&&backs<TRIES){backs++;note(seat.part+' lifted nothing at '+still);await hands.hold(LET_GO);plan='';await look();continue;}
   // Hard up against something: straight away from it, forwards or back, then line up afresh.
   if(!driver!.backing)reversing=s.clock;const way=driver!.pushing?-1:driver!.backing&&s.clock-reversing>1.5?1:0;
   if(keys&&!wait&&s.clock-since>1.5&&way&&!at.carrying&&backs<TRIES){
    backs++;note(seat.part+' at '+still+': '+s.step);await hands.hold(LET_GO);await look();await hands.hold({...LET_GO,throttle:way});
    let far=0;for(const until=s.clock+8;far<1.3&&s.clock<until;){await look();const [u,v]=s.data.fork.split(',').map(Number);far=Math.hypot(u-at.x,v-at.z);}
    await hands.hold(LET_GO);if(far<1.2&&way<0)throw new Error('Still stuck after S from '+still+slow());for(const until=s.clock+.4;s.clock<until;)await look();since=s.clock;const near=read(s),next:SteadyDriver|null=near&&way<0?driver!.again(axle(near.at as unknown as ForkPose),backs):null;if(next)driver=next;else plan='';continue;
   }
   await hands.hold(wait?driver!.rest(at):driver!.decide(at));
  }
  throw new Error('Not finished after '+limit+' game seconds. Last: '+seen.at(-1)+' '+JSON.stringify(s.data)+slow());
}
