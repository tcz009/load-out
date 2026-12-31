import {beforeAll,describe,expect,it} from 'vitest';import fs from 'node:fs';import * as T from 'three';
import {PICTURE,inSteps,pictureTime} from '../src/plant/picture-time';import {CrewTurn} from '../src/plant/crew-turn';
import {DeliveryReceiving} from '../src/dispatch/receiving';import {AccessRound} from '../src/site-access/access-round';import {ChippyCrew} from '../src/site-access/chippy-crew';import {SiteAccess} from '../src/site-access/site-access';import {PhysicalAccessRound} from '../src/site-access/physical-access-round';
import {RigPrep} from '../src/rig-prep/rig-prep';import {PatchCrew} from '../src/patch-crew/patch-crew';import {ShowControl} from '../src/show-control/show-control';import {LedTechnician} from '../src/led/led-technician';import {SeatingCrew} from '../src/seating/seating-crew';import {PowerCrew} from '../src/power/power-crew';import {CableCrew} from '../src/cable/cable-crew';import {FollowspotJob} from '../src/followspot/followspot-job';
import {BarrierShift} from '../src/barrier/barrier-shift';import {ArticUnloadShift} from '../src/barrier/artic-unload-shift';import {PedEntryShift} from '../src/barrier/ped-entry-shift';import {LogisticsShift} from '../src/barrier/logistics-shift';import {WorkingSiteShift} from '../src/barrier/working-site-shift';
import {CarParkShift} from '../src/site-service/car-park-shift';import {RedCanShift} from '../src/site-service/red-can-shift';import {SignalRoundShift} from '../src/site-service/signal-round-shift';import {SortCageRoundShift} from '../src/site-service/sort-cage-round-shift';import {WaterRoundShift} from '../src/site-service/water-round-shift';import {YellowFoldingShift} from '../src/site-service/yellow-folding-shift';
/** Stands in for a part a job only draws or sounds with: any call on it does nothing. */
const any=():any=>new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:any(),apply:()=>any(),set:()=>true});
const bare=(C:{prototype:object},o:object):any=>Object.assign(Object.create(C.prototype),{root:{dataset:{},clientWidth:390,clientHeight:844},renderer:any(),quality:any(),sound:any(),audio:any(),view:any(),scene:any(),camera:any(),cam:any(),lights:[],refresh(){},publish(){},cameraFrame(){},resize(){}},o);
/** What app.ts really hands each job for one picture. */
const app=fs.readFileSync('src/ui/app.ts','utf8'),loop=app.slice(app.indexOf('const rawDt ='),app.indexOf('this.rafHandle = window.requestAnimationFrame(frame);\n        return;'));
const given=(name:string)=>{const m=loop.match(new RegExp('this\\.'+name+'\\?\\.update\\(([^)]*)\\)'));if(!m)throw Error(name+' is not in the loop');const f=new Function('dt','rawDt','real','return ['+m[1]+']');return (raw:number):number[]=>f(Math.min(.05,raw),raw,pictureTime(raw));};
const LONG=6;/** A job on one thing that takes six seconds, and how to see that it is over. */
type Made={job:any;over:()=>boolean;long?:number};
const line=(key:string,length:string,more:object={})=>(C:{prototype:object})=>():Made=>{let done=false;const at=new T.Object3D();return {job:bare(C,{[key]:{t:0,time:0,[length]:LONG,from:new T.Vector3(),to:new T.Vector3(1,0,0),frame(){},draw(){},model:at,slot:{root:at,ghost:at,kind:'rail'},mesh:{geometry:{setDrawRange(){}}},count:3,done(){done=true;},finish(){done=true;}},...more}),over:()=>done};};
const round=(C:{prototype:object})=>():Made=>{let done=false;return {job:bare(C,{time:0,updateTime:0,lastPublish:0,updateFlow(){},frame(){},task:(function*(){let t=0;while(t<LONG)t+=yield;done=true;})() as any}),over:()=>done};};
const primed=(m:()=>Made)=>()=>{const x=m();x.job.task.next(0);return x;};
const barrier=(active:()=>Made)=>()=>{const a=active();return {...a,job:bare(BarrierShift,{active:a.job})};};
const JOBS:Record<string,[string,()=>Made]>={
 'Delivery receiving':['receivingJob',()=>{const job=bare(DeliveryReceiving,{receiving:true,elapsed:0,moving:[],checked:0,receipt:{},next(){},abort:{signal:{aborted:true}}});return {job,over:()=>!job.receiving,long:.75};}],
 'Site access: carpenters':['siteAccessJob',()=>{const job=bare(ChippyCrew,{motion:{t:0,part:'x',returning:false},parts:new Map([['x',new T.Object3D()]]),hear(){}});return {job:bare(SiteAccess,{active:job}),over:()=>!job.motion,long:.52};}],
 'Site access: buggy round, crew loading':['siteAccessJob',()=>{let t=0,job:any;job=bare(PhysicalAccessRound,{active:{phase:'load',busy:true,tick(d:number){t+=d;if(t>=LONG)this.busy=false;}},settle(){job.active=null;},drive:{pose:{speed:0},step:()=>0},controls:{read:()=>({throttle:0,steer:0,lift:0}),clear(){}},savedTimer:0,save(){},viewCamera(){},syncCart(){},completeIfReady(){}});return {job:bare(SiteAccess,{active:job}),over:()=>t>=LONG};}],
 'Rig prep':['rigPrepJob',line('motion','duration')(RigPrep)],
 'Patch crew':['patchCrewJob',line('route','length')(PatchCrew)],
 'Show control':['showControlJob',line('move','duration')(ShowControl)],
 'LED technician':['ledTechnician',line('motion','length')(LedTechnician)],
 'Seating crew':['seatingCrew',()=>{const at=()=>new T.Object3D(),job=bare(SeatingCrew,{move:{t:0,duration:LONG,from:new T.Vector3(),to:new T.Vector3(1,0,0),slot:{root:at(),ghost:at(),kind:'rail'}},worker:{root:at(),arms:[],legs:[],joints:any()},next:0,slots:[1,2],stockChairs:[]});job.slots=[{kind:'rail'},{kind:'rail'}];return {job,over:()=>!job.move};}],
 'Power crew':['powerCrew',line('motion','len',{flags:[]})(PowerCrew)],
 'First Cable Crew':['cableCrew',line('motion','length')(CableCrew)],
 'Followspot':['followspot',()=>{const job=bare(FollowspotJob,{loaded:true,introElapsed:0,t:0,cueCursor:999,currentCue:null,options:{},routine:1,lastSpecial:'',aimX:0,aimY:0,faderValue:0,render(){},draw(){},target:()=>({x:0,y:0})});return {job,over:()=>job.t>=LONG};}],
 'Barriers: the crew carrying a piece':['barrierShift',barrier(()=>{let t=0;const active=bare(ArticUnloadShift,{});Object.assign(active,{motion:{t:0,duration:LONG,before:{delivered:0,returned:0},action:{type:'none'}},place(){},sync(){t=1;},truck:any()});return {job:active,over:()=>!active.motion};})],
 'Barriers: pedestrian entry':['barrierShift',barrier(()=>{const job=bare(PedEntryShift,{time:0,state:{phase:'x'},gatesAngle:[],visitors:[],pedestrians:any()});return {job,over:()=>job.time>=LONG};})],
 'Barriers: logistics':['barrierShift',barrier(()=>{let t=0;const job=bare(LogisticsShift,{turn:new CrewTurn(),renderClock:0,crewWork(){},advance(d:number){t+=d;},paint(){}});job.turn.draw=()=>{};Object.defineProperty(job,'working',{value:false});return {job,over:()=>t>=LONG};})],
 'Barriers: main stage, crew at work':['barrierShift',barrier(()=>{let t=0;const job=bare(WorkingSiteShift,{mapElapsed:0,graphicsSlow:0,graphicsFast:0,graphicsTier:2,state:{phase:'load-in'},down:new Set(),thumb:{throttle:0,steer:0},speed:0,auto:false,drive:null,liftAction:null,pace:1,advance(d:number){t+=d;}});return {job,over:()=>t>=LONG};})],
 'Car park':['carParkShift',()=>{let t=0;const job=bare(CarParkShift,{turn:new CrewTurn(),controls:{read:()=>({throttle:0,steer:0,lift:0})},time:0,publishAt:0,step(d:number){t+=d;this.time+=d;},syncKit(){},syncJoints(){},crew:any(),hear(){},look(){},actions:()=>[],waving:null,me:()=>null,way:any(),focus:new T.Vector3(),cameraEye:new T.Vector3()});return {job,over:()=>t>=LONG};}],
 'Water round':['waterRoundShift',()=>{let t=0;const job=bare(WaterRoundShift,{time:0,lastPublish:0,updateFlow(){},frame(){},task:[{tick:(d:number)=>(t+=d)>=LONG}]});return {job,over:()=>!job.task.length};}],
 'Signal round':['signalRoundShift',primed(round(SignalRoundShift))],'Sort it out':['sortCageRoundShift',primed(round(SortCageRoundShift))],'Folding kit':['yellowFoldingShift',primed(round(YellowFoldingShift))],'Red can':['redCanShift',primed(round(RedCanShift))],
};
beforeAll(()=>{Object.assign(globalThis,{matchMedia:()=>({matches:false}),document:{hidden:false},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}});(globalThis as any).window??=globalThis;});
const seconds=(name:string,fps:number)=>{const [key,make]=JOBS[name],give=given(key),{job,over}=make();let t=0;for(;!over();t+=1/fps){if(t>60)throw Error('never over');job.update(...give(1/fps));}return t;};
describe('the crew take as long on a slow phone as on a quick one',()=>{
 // Nothing can be seen to end between two pictures, so one picture of grace on top of the 15%.
 it.each(Object.keys(JOBS))('%s',name=>{const [quick,ten,five]=[60,10,5].map(f=>seconds(name,f));console.log(name.padEnd(40),quick.toFixed(2),ten.toFixed(2),five.toFixed(2));expect(ten,'at 10 pictures a second').toBeLessThanOrEqual(quick*1.15+.1);expect(five,'at 5 pictures a second').toBeLessThanOrEqual(quick*1.15+.2);});
 it('leaves nobody in the loop on the short clock by accident',()=>{
  const short=[...loop.matchAll(/this\.(\w+)\?\.update\(dt\)/g)].map(m=>m[1]).sort();
  // Soundcheck and the forklift yard (Flatbed) have a branch open; the truss table and the two showrooms move no crew.
  expect(short).toEqual(['forklift','kitShowroom','showroom','soundcheck','soundcheckJob','truss'].filter(n=>n!=='soundcheck'));
 });
});
describe('one picture of time',()=>{
 it('is the real time, but one small step while the player steers or after time away',()=>{expect([1/60,.1,.2,.5].map(t=>pictureTime(t))).toEqual([1/60,.1,.2,.5]);expect(pictureTime(1.5)).toBe(PICTURE.longest);expect(pictureTime(40)).toBe(PICTURE.step);expect(pictureTime(.2,true)).toBe(PICTURE.step);expect([0,-1,NaN,Infinity].map(t=>pictureTime(t))).toEqual([0,0,0,0]);});
 it('comes in steps nobody can jump a solid with, and stops when told',()=>{const got:number[]=[];expect(inSteps(.33,d=>{got.push(d);})).toBeCloseTo(.33);expect(Math.max(...got)).toBeLessThanOrEqual(PICTURE.step);expect(got.reduce((a,b)=>a+b)).toBeCloseTo(.33);let n=0;inSteps(.5,()=>++n<3);expect(n).toBe(3);n=0;expect(inSteps(.5,()=>{n++;},()=>true)).toBeCloseTo(PICTURE.step);expect(n).toBe(1);n=0;inSteps(.5,()=>{n++;},()=>n>=4);expect(n,'takes the wheel half way').toBe(4);});
 it('one walk at 5 pictures a second cannot pass through a fence that stops it at 60',()=>{for(const fps of [60,10,5]){let x=0;for(let t=0;t<3;t+=1/fps)inSteps(1/fps,d=>{const to=x+1.5*d;if(!(to>1&&to<1.1))x=to;});expect(x,String(fps)).toBeLessThanOrEqual(1);}});
});
