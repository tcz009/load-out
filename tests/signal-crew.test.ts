import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {CrewCast} from '../src/render/crew-cast';
import {SignalRoundShift} from '../src/site-service/signal-round-shift';
import {CrewView} from '../src/site-service/crew-view';
import {SupportCompletionRun} from '../src/site-service/support-completions';
import {SIG_ART,SIG_STEPS,SIG_CREW,STAND,CASE,initialSignal} from '../src/site-service/signal-round-plan';
import {nativePart,nativeRest} from '../src/site-service/signal-native-pose';
import {ViewWatch,goodView} from './crew-view-watch';
import {PersonWatch,deepest,surfaces,modelOf,personOf,quiet,say} from './small-crew-watch';
/** Signal Check with the sound engineer and Maya doing it, measured at every step of the whole job. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,WHO=['sound','maya'] as const;
it('the sound engineer and Maya do the whole round: hands on the kit, boots on the ground, a person\'s pace, round everything',async()=>{
 const [stand,radioCase]=await Promise.all([SIG_ART.stand,SIG_ART.case].map(async f=>(await modelOf('assets/signal-check-kit/'+f)).scene)),scene=new T.Scene(),crew=makeMojoCrew('crew',2),actors=crew.actors,standRest=nativeRest(stand),caseRest=nativeRest(radioCase),head=nativePart(stand,'Aerial_Head'),headParent=head.parent!,lid=nativePart(radioCase,'Lid_Front'),lidParent=lid.parent!,headLocal={p:head.position.clone(),q:head.quaternion.clone()},lidLocal={p:lid.position.clone(),q:lid.quaternion.clone()};
 stand.position.set(STAND.x,0,STAND.z);stand.rotation.y=STAND.heading;radioCase.position.set(CASE.x,0,CASE.z);radioCase.rotation.y=CASE.heading;scene.add(stand,radioCase,...actors.map(a=>a.root));
 const cast=new CrewCast(quiet);for(const [i,w] of WHO.entries())cast.add(w,actors[i],await personOf(w));const skins=WHO.map(w=>cast.skin(w)!);
 const job:any=Object.create(SignalRoundShift.prototype),stub={textContent:'',setAttribute:()=>{}};Object.assign(job,{cast,held:[null,null],backing:[false,false],audio:quiet,scene,crew,actors,nav:new PedestrianActors(),stand,radioCase,standRest,caseRest,head,headParent,headLocal,lid,lidParent,lidLocal,site:initialSignal(),phase:'open',checked:false,time:0,note:'',gait:[0,0],headAt:'store',lidAt:'front',poseSamples:0,maxBraceGap:0,minFeet:100,maxFeet:-100,maxHandError:0,maxReach:0,reachNote:'',minCarryClear:100,handSamples:0,routeSamples:0,carrySamples:0,headMoves:0,lidMoves:0,pairSamples:0,raisedExitSamples:0,raisedExitViolations:0,minCrewGap:100,checkedSteps:0,movingProgress:0,mastHeight:0,overview:false,q:()=>stub,completionRun:new SupportCompletionRun(),onComplete:()=>{}});
 job.detach(head);job.set(head,job.headStore());for(const [i,a] of actors.entries()){a.root.position.set(SIG_CREW[i].x,0,SIG_CREW[i].z);a.root.rotation.y=Math.PI;}job.sync();for(let i=0;i<60;i++){job.hands(0);job.hands(1);cast.update(DT);}
 const views=[390/620,844/250].map(a=>({camera:new T.PerspectiveCamera(50,a,.06,65),view:new CrewView(Math.PI/4),see:new ViewWatch()})),see=skins.map(s=>new PersonWatch(s)),time:Record<string,number>={},loose:string[]=[],deepAt=['',''],inside:string[]=[];const bent:string[]=[],up=(k:typeof skins[0])=>k.root.getObjectByName('head')!.getWorldPosition(V()).y,tall=skins.map(up);const deep=[-9,-9],worst:Record<string,any[]>={};let tick=0;
 for(const step of SIG_STEPS.slice(0,-1)){const run=job.run(step);run.next();let t=0,done=false;while(!done){done=!!run.next(DT).done;cast.update(DT);scene.updateMatrixWorld(true);const was=job.maxHandError;job.fists();t+=DT;const note=step+' '+t.toFixed(1)+' '+job.note;if(job.maxHandError>was+.001&&job.maxHandError>.02)loose.push(note+' '+job.maxHandError.toFixed(3));
   if(process.env.HT)for(const i of [0,1]){const g=job.held[i]?.();if(g)for(const k of ['R','L'] as const)if(g[k]&&skins[i].grips[k].weight>=1){const d=skins[i].fist(k,V()).distanceTo(g[k].at),key=step+' '+i+k+' '+job.note;if(d>(worst[key]?.[0]??.012)){const r=skins[i].actor.root,b=(n:string)=>r.worldToLocal(skins[i].root.getObjectByName(n)!.getWorldPosition(V())).toArray().map((n:number)=>n.toFixed(2)).join(',');worst[key]=[+d.toFixed(3),+t.toFixed(2),'at '+r.worldToLocal(g[k].at.clone()).toArray().map((n:number)=>n.toFixed(2)).join(','),'sh '+b('upper_arm'+k)];}}}
   see.forEach((s,i)=>s.see(DT,note,job.backing[i]));job.overview=false;for(const v of views){job.camera=v.camera;job.crewView=v.view;job.cameraFrame(DT);v.see.see(DT,v.camera,skins[0],[],[],note);}
   if(tick++%8===0){const kit=[...surfaces(stand),...surfaces(radioCase),...(job.headAt==='store'?surfaces(head):[])].filter(q=>Math.max(q.a.y,q.b.y,q.c.y)>.04);skins.forEach((s,i)=>{const d=deepest(s,kit);if(d.deep>deep[i]){deep[i]=d.deep;deepAt[i]=d.what+' '+note;}});}
   for(const [i,a] of actors.entries())if(!pedestrianClear(a.root.position,job.solids(i)))inside.push(i+' '+note);if(t>90)throw Error('stuck '+note);}time[step]=+t.toFixed(1);}
  /* Everybody is up straight again when it is over. */for(let i=0;i<40;i++)cast.update(DT);skins.forEach((k,i)=>{const y=up(k);if(y<tall[i]-.03)bent.push(i+' '+y.toFixed(2));});
  for(const [k,v] of Object.entries(worst))say('hand',k,...v);
 say('signal',time,Object.values(time).reduce((a,b)=>a+b,0).toFixed(0)+' s',{deep,deepAt,hand:job.maxHandError,body:job.minCarryClear,apart:job.minCrewGap,reach:job.maxReach+' '+job.reachNote,violations:job.nav.violations,recoveries:job.nav.recoveries});say('loose',loose.slice(-6));for(const s of see)say(s.all);for(const v of views)say(v.camera.aspect.toFixed(2),v.see.all);
 expect(job.phase).toBe('complete');expect(bent).toEqual([]);expect([...new Set(inside)].slice(0,5)).toEqual([]);expect(job.maxHandError).toBeLessThan(.02);expect(job.minCarryClear).toBeGreaterThan(.2);expect(job.minCrewGap).toBeGreaterThan(.49);expect(job.nav.violations+job.nav.recoveries).toBe(0);
 for(const i of [0,1]){expect(deep[i],deepAt[i]).toBeLessThan(.01);const s=see[i],n=JSON.stringify(s.all);expect(s.turn,n).toBeLessThan(240);expect(s.head,n).toBeLessThan(1.8);expect(s.away,n).toBeLessThan(40);expect(s.slide,n).toBeLessThan(.006);expect(s.wrist,n).toBeLessThan(.9);expect(s.sunk,n).toBeLessThan(.02);expect(s.low,n).toBeLessThan(.1);}
 for(const v of views)goodView(v.see,.5,.28);
},90000);
