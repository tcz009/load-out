/** Plays a job in the stand-in page with the checker watching every picture. */
import type * as THREE from 'three';
import {SolidCheck,type CheckOptions} from './checker';
import {clock,host,openPage,quiet,screen,settle,type El} from './page';
export {El,clock,quiet,settle} from './page';
export type Game={root?:El;update?(dt:number,raw?:number):void;destroy?():void;[k:string]:any};
export type Job=CheckOptions&{
 name:string;
 /** Opens the job on a page. */
 open(page:El,audio:any):Promise<Game>|Game;
 /** Called between steps: press what a player would press. Returns true when the job is over. */
 play?(g:Game,time:number):boolean|void;
 /** What part of the job this is, for the report. */
 moment?(g:Game):string;
 /** Longest run in game seconds. */
 seconds?:number;step?:number;/** Seconds between two looks. */every?:number;
 /** How the job moves on by itself, when it is not one update(dt) a picture. */
 tick?(g:Game,dt:number):void;
};
export type Result={check:SolidCheck;game:Game;time:number;done:boolean;error?:unknown;warned:string[]};
export async function play(job:Job):Promise<Result>{
 const page=openPage(),check=new SolidCheck(job),dt=job.step??1/20,every=job.every??.2;let time=0,next=0,game:Game={},done=false,error:unknown;
 const warned:string[]=[];for(const k of ['warn','error'] as const)console[k]=(...a:unknown[])=>{if(warned.length<30)warned.push(a.map(x=>x instanceof Error?(x.stack??x.message).slice(0,700):String(x).slice(0,300)).join(' '));};
 let scene:THREE.Scene|null=null;screen.seen=s=>{scene=s;};void host;
 try{
  game=await job.open(page,quiet());await settle(undefined,60);
  // Models that arrive late are part of what is drawn: let them all in first.
  for(let i=0;i<4;i++){(job.tick??((g,d)=>g.update?.(d,d)))(game,.001);clock.step(.001);await settle(undefined,40);}
  const limit=Math.min(Number(process.env.MAX??1e9),job.seconds??600);
  while(time<limit){
   if(job.tick)job.tick(game,dt);else game.update?.(dt,dt);clock.step(dt);time+=dt;
   if((next-=dt)<=0){next=every;if(scene)check.sample(scene,job.moment?.(game)??'',time);if((time/every|0)%25===0)await settle(undefined,2);else await Promise.resolve();}
   if(job.play?.(game,time)){done=true;break;}
  }
 }catch(e){error=e;}
 screen.seen=null;return {check,game,time,done,error,warned};
}
