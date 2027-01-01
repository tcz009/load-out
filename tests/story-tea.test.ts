import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,type CrewSkin,readCrewTemplate} from '../src/render/crew-skin';
import {GuardDog,GUARD_DOG} from '../src/render/guard-dog';
import {TeaCrew,aim} from '../src/touring/story-tea';
import {BEATS,CASES,CAUGHT,DOG_AT,HIT,JIM_AT,LAND,MUG,NEEDED,POURED,SEAT,SIP,SIPS,SITTERS,SPILL,mouthOf,teaInTheAir,terrysMug,type Shot} from '../src/touring/story-tea-plan';
import {CREW_VOICE_LINES} from '../src/game/crew-speakers';
import {FESTIVAL_STORY_KEY,applyFestivalStory,restoreFestivalStory,storyDone} from '../src/touring/festival-story';
import {lastButton} from './story-last-button';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {CrewCast} from '../src/render/crew-cast';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const crewModels=async()=>new Map(await Promise.all(SITTERS.map(async s=>[s.who,readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[s.who])),''))] as const)));
const quiet=()=>new CrewCast({getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as never);
/** How far a point is from the mug, in metres; below nought it is inside. */
const offMug=(p:T.Vector3,t:number)=>{const m=terrysMug(t),q=new T.Quaternion().setFromEuler(new T.Euler(m.tip,MUG.way,0,'YXZ')).invert(),l=p.clone().sub(V(m.x,m.y,m.z)).applyQuaternion(q),a=Math.hypot(l.x,l.z)-MUG.r,b=Math.abs(l.y)-MUG.h/2;return a>0&&b>0?Math.hypot(a,b):Math.max(a,b);};
describe('tea with the crew at the end of the story',()=>{
 it('uses recordings that exist, tells one story and is over in about twenty seconds',()=>{
  expect(new Set(SITTERS.map(s=>s.who)).size).toBe(Object.keys(CREW_SKINS).length);for(const who of NEEDED)expect(SITTERS.some(s=>s.who===who)).toBe(true);
  let all=0;for(const b of BEATS){const line=b.line&&b.by!=='jim'?CREW_VOICE_LINES[b.line]:null;if(b.line&&b.by!=='jim')expect(line?.file,b.line).toBeTruthy();all+=b.line?b.lead+(b.by==='jim'?3.44:line!.seconds!)+b.tail:b.alone;}
  expect(all).toBeGreaterThan(19);expect(all).toBeLessThan(22.5);expect(BEATS.filter(b=>b.line).at(-1)!.by).toBe('jim');
 });
 it('comes one button after the saved story the browser tests open with',()=>{
  const file='tests/e2e/story-last-button.json',text=JSON.stringify({schema:1,commands:lastButton().commands});if(process.env.STORY_SEED)writeFileSync(file,text);expect(readFileSync(file,'utf8')).toBe(text);
  const s=restoreFestivalStory(JSON.parse(text));expect(FESTIVAL_STORY_KEY).toBe('loadout.festival-story.v1');expect(storyDone(s)).toBe(false);expect(s.tour.phase).toBe('tour-dispatch');expect(storyDone(applyFestivalStory(s,{kind:'tour',move:{kind:'advance'}}).state)).toBe(true);
 });
 it('keeps the mug still until it is hit, then over the edge and on to the grass, never through either',()=>{
  const still=terrysMug(0);expect(terrysMug(HIT)).toEqual(still);let last=still;
  for(let t=0;t<4;t+=1/120){const m=terrysMug(t),reach=Math.abs(Math.cos(m.tip))*MUG.h/2+Math.abs(Math.sin(m.tip))*MUG.r;expect(m.y-reach).toBeGreaterThan(-.012);
   if(m.z+MUG.r<CASES.front-.02)expect(m.y-reach).toBeGreaterThan(SEAT.front-.012);expect(Math.hypot(m.x-last.x,m.y-last.y,m.z-last.z)*120).toBeLessThan(5);last=m;}
  const boot=SITTERS.find(s=>s.who==='terry')!.x-.13-.13;for(let t=HIT;t<4;t+=1/60){const m=terrysMug(t),o=mouthOf(m);expect(Math.max(m.x,o.x)+MUG.r,'clear of Terry\'s boot').toBeLessThan(boot);}
  expect(terrysMug(HIT+LAND).y).toBeCloseTo(MUG.r,2);expect(last.down).toBe(true);expect(last.tip).toBeCloseTo(Math.PI/2,2);
 });
 it('sits everybody on a case with their boots down, a mug in the hand and no body through the case',async()=>{
  const models=await crewModels(),cast=quiet(),crew=new TeaCrew(new T.Scene(),cast,models),out:string[]=[],bad:string[]=[],p=V(),far:Record<string,T.Vector3>={};
  let i=0,time=0;for(const [n,b] of BEATS.entries()){const length=b.line?b.lead+4+b.tail:b.alone;for(let t=0;t<length;t+=1/30,i++,time+=1/30){crew.pose(1/30,b,t,length,time,b.id==='knock'?t:n>2?99:-1);cast.update(1/30);if(i%(b.id==='knock'?1:6))continue;
   for(const [who,a] of crew.people){const s:CrewSkin=a.skin;a.root.updateMatrixWorld(true);
    for(const k of ['L','R'] as const){const g=s.grips[k],off=a.root.worldToLocal(s.fist(k,V())).distanceTo(g.at);if(off>.03)bad.push(`${who} ${b.id} ${t.toFixed(1)} hand ${k} ${(off*1000).toFixed(0)} mm off`);const w=s.wrist(k);if(w>/* 48 degrees */.838)bad.push(`${who} ${b.id} ${t.toFixed(1)} wrist ${k} ${w.toFixed(2)}`);}
    const head=s.root.getObjectByName('head')!.getWorldPosition(V());if(far[who]&&head.distanceTo(far[who])*(b.id==='knock'?30:5)>1.8)bad.push(who+' head fast '+(head.distanceTo(far[who])*(b.id==='knock'?30:5)).toFixed(2));far[who]=head;
    if(i%90)continue;const seat=a.plan.row==='front'?SEAT.front:SEAT.back,edge=a.plan.row==='front'?CASES.front:CASES.join-.02;let deep=0,thigh=0,low=9,at='';
    s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far/.test(o.name+o.parent?.name))return;const n=o.geometry.getAttribute('position').count;const si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight');for(let v=0;v<n;v+=2){o.getVertexPosition(v,p);o.localToWorld(p);low=Math.min(low,p.y);const d=Math.min(seat-p.y,edge-p.z);let leg=0;for(let q=0;q<4;q++)if(/thigh/.test(o.skeleton.bones[si.getComponent(v,q)].name))leg+=sw.getComponent(v,q);if(leg>.6)thigh=Math.max(thigh,d);if(p.z>(a.plan.row==='front'?CASES.join:CASES.back)&&d>deep){deep=d;at=p.toArray().map(x=>x.toFixed(2)).join();}}});
    out.push(`${who} ${time.toFixed(0)}s in case ${(deep*1000).toFixed(0)} mm (${at}) thigh ${(thigh*1000).toFixed(0)} lowest ${low.toFixed(3)}`);if(thigh>.05)bad.push(out.at(-1)!);if(Math.abs(low-(a.plan.row==='front'?0:SEAT.front))>.03)bad.push(out.at(-1)!);
   }}}
  if(process.env.TEA)console.log(out.join('\n')+'\n'+[...crew.people].map(([w,p])=>'LAP '+w+' thick '+p.thick.toFixed(3)+' '+p.lap?.L.toArray().map(x=>x.toFixed(2)).join()).join('\n'));if(process.env.TEA)console.log(bad.filter(x=>/wrist|hand |fast/.test(x)).join('\n'));expect(bad.slice(0,60)).toEqual([]);cast.dispose();
 },120000);
 it('hits the mug with the back of Jake\'s hand, at the very moment it goes over, and never goes through it',async()=>{
  const cast=quiet(),crew=new TeaCrew(new T.Scene(),cast,await crewModels()),skin=crew.people.get('jake')!.skin,sam=BEATS[1],knock=BEATS[2],rows:{t:number;off:number;back:number}[]=[],p=V(),n=V();let clock=0;
  for(let t=0;t<2;t+=1/60,clock+=1/60){crew.pose(1/60,sam,t,2,clock,-1);cast.update(1/60);}
  for(let t=0;t<1.4;t+=1/120,clock+=1/120){crew.pose(1/120,knock,t,2.5,clock,t);cast.update(1/120);skin.root.updateMatrixWorld(true);let off=9,at=V();
   skin.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name+o.parent?.name))return;const si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight'),bones=o.skeleton.bones;for(let v=0;v<si.count;v++){let w=0;for(let q=0;q<4;q++)if(/^(hand|index|middle|ring|pinky|thumb|forearm).*L$/.test(bones[si.getComponent(v,q)].name))w+=sw.getComponent(v,q);if(w<.5)continue;o.getVertexPosition(v,p);o.localToWorld(p);const d=offMug(p,t);if(d<off){off=d;at=p.clone();}}});
   // Which side of the hand that is: out of the back of it is above nought.
   const hand=skin.root.getObjectByName('handL')!,q=hand.getWorldQuaternion(new T.Quaternion());n.set(.762,0,.648).applyQuaternion(q);rows.push({t,off,back:at.clone().sub(hand.getWorldPosition(V())).dot(n)});}
  if(process.env.TEA)console.log(rows.filter((_,i)=>i%2===0||Math.abs(rows[i].t-HIT)<.03).map(r=>`${r.t.toFixed(3)} ${(r.off*1000).toFixed(1)} mm back ${(r.back*1000).toFixed(0)}`).join('\n'));
  const touch=rows.filter(r=>r.t<=HIT+1e-6).at(-1)!;expect(touch.off).toBeLessThan(.006);expect(Math.min(...rows.map(r=>r.off))).toBeGreaterThan(-.002);expect(touch.back).toBeGreaterThan(0);
  expect(rows.find(r=>r.t<HIT-.06&&r.off<.02)).toBeUndefined();cast.dispose();
 },120000);
 it('keeps the tea in until the mug goes over, then throws it away from the hand and wets the grass from the mouth',()=>{
  const drawn=(t:number)=>teaInTheAir(t).filter(d=>d.r>0);expect(drawn(HIT)).toHaveLength(0);expect(terrysMug(POURED).tip).toBeGreaterThan(.8);let most=0,first=9,last=0;
  for(let t=0;t<2;t+=1/120){const d=drawn(t);if(d.length){first=Math.min(first,t);last=Math.max(last,t);}most=Math.max(most,d.length);for(const q of d){expect(q.y).toBeGreaterThan(0);expect(q.z).toBeGreaterThan(MUG.z-.1);}}
  expect(first).toBeLessThan(HIT+.08);expect(last-first).toBeGreaterThan(.28);expect(last-first).toBeLessThan(.6);expect(most).toBeGreaterThan(12);expect(terrysMug(HIT+1/24).tip,'over in the very first picture').toBeGreaterThan(.2);
  const m=mouthOf(terrysMug(HIT+LAND));expect(Math.hypot(m.x-SPILL.x,m.z-SPILL.z)).toBeLessThan(.001);expect(terrysMug(HIT+LAND).puddle).toBe(0);expect(terrysMug(HIT+LAND+1).puddle).toBeGreaterThan(.9);
 });
 it('never has more than two of them drinking at once',()=>{for(let t=-1;t<6;t+=.1)expect(Object.values(SIPS).filter(a=>t>a&&t<a+SIP).length).toBeLessThanOrEqual(2);expect(Object.keys(SIPS)).not.toContain('jake');expect(CAUGHT.stop-CAUGHT.from,'stopped with the mug up').toBeGreaterThan(1);});
 it('sits the guard dog beside the cases, clear of them and of Jim, with its eyes on what fell',async()=>{
  const model=(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+GUARD_DOG)),'')).scene,dog=new GuardDog(model,3),p=V();dog.place(DOG_AT.x,DOG_AT.z,DOG_AT.yaw);dog.settle(true);
  const look=()=>{const h=dog.root.getObjectByName('head')!;return V(0,0,1).applyQuaternion(h.getWorldQuaternion(new T.Quaternion()));},before=look().x;
  for(let t=0;t<4;t+=1/30){dog.watch=V(SPILL.x,.05,SPILL.z);dog.glad=t>2?1:0;dog.update(1/30);}
  expect(before-look().x,'turns to the tea').toBeGreaterThan(.3);let low=9,jim=9,wall=9;
  dog.root.updateMatrixWorld(true);dog.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;for(let v=0;v<o.geometry.getAttribute('position').count;v++){o.getVertexPosition(v,p);o.localToWorld(p);low=Math.min(low,p.y);wall=Math.min(wall,p.x-CASES.right);if(p.y<1)jim=Math.min(jim,Math.hypot(p.x-JIM_AT.x,p.z-JIM_AT.z));}});
  expect(low).toBeGreaterThan(-.02);expect(wall).toBeGreaterThan(.05);expect(jim).toBeGreaterThan(.3);expect(Math.hypot(SPILL.x-DOG_AT.x,SPILL.z-DOG_AT.z),'too far off to drink it').toBeGreaterThan(1);dog.dispose();
 });
 it('has the right faces whole in every picture, both ways round',async()=>{
  const cast=quiet(),crew=new TeaCrew(new T.Scene(),cast,await crewModels());for(let t=0;t<1;t+=1/30){crew.pose(1/30,BEATS[0],t,2.5,t,-1);cast.update(1/30);}
  const heads=new Map([...crew.people].map(([w,a])=>{a.root.updateMatrixWorld(true);return [w as string,a.skin.root.getObjectByName('head')!.getWorldPosition(V()).add(V(0,.11,.02))] as const;}));heads.set('jim',V(JIM_AT.x,1.68,JIM_AT.z));heads.set('dog',V(DOG_AT.x,.8,DOG_AT.z+.1));
  const camera=new T.PerspectiveCamera(30,1,.1,220),bad:string[]=[],R=.15,see=(shot:Shot,tall:boolean,t:number,whole:readonly string[],cut:readonly string[]=[])=>{camera.aspect=tall?390/844:844/390;camera.updateProjectionMatrix();aim(camera,shot,t);const up=V(0,1,0).applyQuaternion(camera.quaternion),side=V(1,0,0).applyQuaternion(camera.quaternion);
   for(const [who,at] of heads){const c=at.clone().project(camera),x=at.clone().addScaledVector(side,R).project(camera).x-c.x,y=at.clone().addScaledVector(up,R*1.25).project(camera).y-c.y,inside=Math.abs(c.x)+x<=1&&Math.abs(c.y)+y<=1,outside=Math.abs(c.x)-x>=1||Math.abs(c.y)-y>=1;
    if(whole.includes(who)&&!inside)bad.push(`${shot} ${tall?'upright':'sideways'} ${t}: ${who} is not whole ${c.x.toFixed(2)},${c.y.toFixed(2)}`);else if(!inside&&!outside&&!cut.includes(who))bad.push(`${shot} ${tall?'upright':'sideways'} ${t}: ${who} is cut off ${c.x.toFixed(2)},${c.y.toFixed(2)}`);}};
  const all=[...heads.keys()];for(const tall of [true,false]){see('wide',tall,0,all);see('end',tall,0,['jake','terry','jim','dog'],['sam']);see('end',tall,3,all);for(const t of [1.5,1.8,2.1,2.4])see('end',tall,t,['jake','terry','jim','dog'],all);see('sam',tall,1,['sam'],tall?all:[]);see('jake',tall,1,tall?['jake']:['jake','terry'],tall?all:[]);see('terry',tall,1,['terry'],tall?all:[]);see('jim',tall,1,['jim'],tall?all:[]);see('mug',tall,HIT,tall?['jake','terry']:[],tall?all:[]);see('mug',tall,2.3,['jake','terry'],tall?all:[]);}
  expect(bad).toEqual([]);cast.dispose();
 },60000);
});
