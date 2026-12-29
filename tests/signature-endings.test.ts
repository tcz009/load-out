import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CROWD_IN,CROWD_OUT,crowdArc,crowdPath} from '../src/barrier/pit-audience';
import {CALL_FROM,CALL_WAY,callerWay} from '../src/barrier/pit-show-call';
import {STAGE_KIT} from '../src/barrier/pit-dressing-solids';
import {SITE_SOLIDS,gateSolid} from '../src/barrier/pit-team-plan';
import {CREW_VOICE_LINES} from '../src/game/crew-speakers';
import {nextBeat,type Floor} from '../src/render/arrivals/beats';
import {CrewTurnsUp,type Way} from '../src/render/arrivals/crew-turns-up';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import type {Solid} from '../src/plant/forklift-motion';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const DT=1/60;
/** Somewhere to speak: Jim has the floor until `jim`, and the line lasts `seconds`. With `gone` it can never be had. */
function floor(jim=0,seconds=3,gone=false){
 const f={t:0,from:NaN,said:[] as string[],hushed:0,say(l:string){if(gone||f.t<jim)return false;f.said.push(l);f.from=f.t;return true;},state(){const active=f.t-f.from<seconds;return {busy:f.t<jim,active,currentEvent:active?f.said[0]:null} as ReturnType<Floor['state']>;},hush(){f.hushed++;f.from=NaN;}};return f;}
const still:Way={seconds:2,place(a,t){a.root.position.set(t,0,0);a.pose(0,false,0,0);}};
function turnUp(f:ReturnType<typeof floor>,over:{reduced?:boolean;way?:Way;skin?:()=>CrewSkin|null}={}){const crew=makeMojoCrew('crew',1),actor=crew.actors[0],who=new CrewTurnsUp(actor,over.way??still,{floor:f,line:'maya-start',reducedMotion:!!over.reduced,skin:over.skin});return {crew,actor,who,step(){f.t+=DT;who.update(DT);},until(stage:string,most=60){let t=0;while(who.stage!==stage){if((t+=DT)>most)throw Error('never '+stage+', still '+who.stage);this.step();}return t;}};}
describe('somebody turning up at the end of a job',()=>{
 it('stops, speaks, gives a thumbs up and stays, waiting for the line to end',()=>{
  expect(nextBeat('stopped',.2,false)).toBe(null);expect(nextBeat('stopped',.4,false)).toBe('talking');expect(nextBeat('talking',2,true)).toBe(null);expect(nextBeat('talking',6.1,true)).toBe('thumbs up');expect(nextBeat('talking',1,false)).toBe('thumbs up');expect(nextBeat('thumbs up',2.7,false)).toBe('staying');expect(nextBeat('staying',99,false)).toBe(null);
  const f=floor(),p=turnUp(f);expect(p.actor.root.visible).toBe(false);p.step();expect(p.who.stage).toBe('waiting');p.who.start();expect(p.actor.root.visible).toBe(true);
  expect(p.until('talking')).toBeCloseTo(2.4,1);expect(f.said).toEqual(['maya-start']);expect(p.until('thumbs up')).toBeCloseTo(3,1);p.until('staying');p.crew.dispose();
 });
 it('lets Jim finish first, and does without the line if there is no having it',()=>{
  const late=floor(4),p=turnUp(late);p.who.start();p.until('talking');expect(late.said).toHaveLength(1);expect(late.t).toBeGreaterThan(4);expect(late.t).toBeLessThan(4.2);p.crew.dispose();
  const never=floor(0,3,true),q=turnUp(never);q.who.start();q.until('staying');expect(never.said).toEqual([]);expect(never.t).toBeLessThan(7);q.crew.dispose();
  const busy=floor(99),r=turnUp(busy);r.who.start();r.until('staying');expect(busy.t).toBeLessThan(10);r.crew.dispose();
 });
 it('can be skipped at any moment: they are there, quiet, with their hand down',()=>{
  for(const when of ['waiting','coming','stopped','talking','thumbs up']){const f=floor(),p=turnUp(f);if(when!=='waiting'){p.who.start();p.until(when);for(let i=0;i<9;i++)p.step();}p.who.skip();p.step();expect(p.who.over,when).toBe(true);expect(f.state().active,when).toBe(false);expect(p.actor.root.visible).toBe(true);expect(p.actor.root.position.x).toBe(2);
   expect(p.actor.hands[0].position.y,when).toBeLessThan(1);const t=f.t;p.who.skip();expect(f.t).toBe(t);p.crew.dispose();}
 });
 it('is simply there when motion is reduced',()=>{const f=floor(),p=turnUp(f,{reduced:true});p.who.start();p.step();expect(p.actor.root.position.x).toBe(2);expect(p.until('talking')).toBeLessThan(.6);p.crew.dispose();});
 it('puts the thumb of a plain figure up without moving the other hand',()=>{
  const p=turnUp(floor(0,1)),rest=p.actor.hands[1].position.clone();p.who.start();p.until('thumbs up');for(let i=0;i<60;i++)p.step();
  const hand=p.actor.hands[0],shown:T.Object3D[]=[];hand.traverseVisible(o=>shown.push(o));expect(hand.position.y).toBeGreaterThan(1.15);expect(shown).toHaveLength(4);expect(p.actor.hands[1].position.distanceTo(rest)).toBeLessThan(.02);
  p.until('staying');for(let i=0;i<60;i++)p.step();expect(hand.children[0].visible).toBe(false);expect(hand.position.y).toBeLessThan(1);p.crew.dispose();
 });
});
describe('Maya calls the show in the pit job',()=>{
 let maya:CrewTemplate;beforeAll(async()=>{maya=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS.maya,import.meta.url))),''));});
 const way=callerWay(),SET_OFF=.6;
 it('has said the line and shown the thumb before the front rows are in, so the show can be ended as soon as before',()=>{
  const said=CREW_VOICE_LINES['maya-start'].seconds!,f=floor(3.4,said),p=turnUp(f,{way});p.who.start();p.until('thumbs up');expect(SET_OFF+f.t+1.9).toBeLessThan(CROWD_IN);expect(CALL_FROM).toBeLessThan(SET_OFF+way.seconds);p.crew.dispose();
 });
 it('walks clear of everything that stands there and of everybody coming in or going home',()=>{expect(STAGE_KIT.filter(k=>k[0]==='festival-deck-2x1'&&k[3]>0)).toHaveLength(2);
  const end=CALL_WAY.at(-1)!,solids:Solid[]=[...SITE_SOLIDS,...gateSolid(false),...STAGE_KIT.filter(k=>k[0]==='festival-deck-2x1'&&k[3]>0).map(([,x,,z,,size])=>({id:'desk-riser',x,z,hx:size[0],hz:size[2]*.5}))],clear=(q:{x:number;z:number},what:string)=>{for(const s of solids){const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0),dx=q.x-s.x,dz=q.z-s.z,x=Math.abs(dx*c-dz*n)-s.hx,z=Math.abs(dx*n+dz*c)-s.hz;expect(Math.hypot(Math.max(0,x),Math.max(0,z)),what+' '+s.id).toBeGreaterThan(.24);}};
  for(const enter of [true,false])for(let t=0;t<(enter?CROWD_IN:CROWD_OUT);t+=.05){const q=enter?way.at(Math.max(0,t-SET_OFF)):end;clear(q,'at '+t.toFixed(2));
   for(let row=0;row<3;row++)for(let k=0;k<7;k++){const {s}=crowdArc(row,k,t,enter);if(s<=0)continue;const g=crowdPath(row,s);expect(Math.hypot(g.x-q.x,g.z-q.z)).toBeGreaterThan(.7);}}
 });
 it('keeps both boots where they are planted, never whips round, and holds a real fist with the thumb up',()=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,maya),in_=skin as unknown as {phase:number;feet:Record<string,{down:boolean}>;targets:Record<string,{at:T.Vector3}>},f=floor(0,1),who=new CrewTurnsUp(a,way,{floor:f,line:'maya-start',reducedMotion:false,skin:()=>skin});
  const last:Record<string,T.Vector3|null>={L:null,R:null};let slide=0,planted=0,turn=0,yaw=NaN;who.start();
  for(let i=0;i<60*12&&who.stage!=='thumbs up';i++){f.t+=DT;who.update(DT);skin.update(DT);if(yaw===yaw)turn=Math.max(turn,Math.abs(a.root.rotation.y-yaw)/DT);yaw=a.root.rotation.y;
   for(const s of ['L','R']){const c=(((in_.phase+(s==='L'?0:.5))%1)+1)%1,flat=who.stage==='coming'&&in_.feet[s].down&&c>.12&&c<.38,at=in_.targets[s].at;if(flat&&last[s]){slide=Math.max(slide,Math.hypot(at.x-last[s]!.x,at.z-last[s]!.z)/DT);planted++;}last[s]=flat?at.clone():null;}}
  expect(planted).toBeGreaterThan(30);expect(slide).toBeLessThan(.08);expect(turn).toBeLessThan(2.5);
  for(let i=0;i<60;i++){f.t+=DT;who.update(DT);skin.update(DT);}a.root.updateWorldMatrix(true,true);const at=(n:string)=>a.root.worldToLocal(skin.root.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
  const up=at('thumb3R').sub(at('thumb2R')).normalize();expect(up.y).toBeGreaterThan(.8);expect(at('handR').y).toBeGreaterThan(1.05);expect(at('handL').y).toBeLessThan(.95);for(const n of ['index','middle','ring','pinky'])expect(at(n+'3R').distanceTo(at('handR')),n).toBeLessThan(at(n+'2R').distanceTo(at('handR')));
  skin.dispose();crew.dispose();
 });
});
