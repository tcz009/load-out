import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import type {AudioEngine} from '../src/game/audio';
import {SoundJob} from '../src/soundcheck/soundcheck-job';
import {DAY_COUNT,fresh,type Channel,type Fault} from '../src/soundcheck/soundcheck-plan';
import {aimAt,found,landing,type Aim} from '../src/plant/lamp-focus';
import {LIGHTS} from '../src/soundcheck/soundcheck-lights';
import {PLAYERS,SoundStage,V,type SoundArt,type SoundModels} from '../src/soundcheck/soundcheck-stage';
import {aimShot,clearOver,handsShot,knobShot,lookShot,type From,type Shot} from '../src/soundcheck/soundcheck-camera';
/** The picture while hands are at work: the hand and what it holds are in it, and nothing is in front of them. Upright and
 * sideways, at the start, the middle and the end of every kind of fix. SEEK=1 tries many places and prints the best of each. */
const LOOKS={upright:{aspect:390/844,/** clear of the words and crew buttons, and of the pad */in:(x:number,y:number)=>Math.abs(x)<.86&&y<.5&&y>-.62},sideways:{aspect:844/390,in:(x:number,y:number)=>Math.abs(x)<.9&&y<.5&&y>-.86&&!(x>.08&&y<-.28)}} as const;
type Task=string;type Moment={task:Task;ch:Channel|null;lamp:number|null;tag:string;points:T.Vector3[];tris:Float32Array;who:Uint8Array;head:T.Vector3;aim?:Aim};
const glb=async(url:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+url.replace(/^(\.?\/)+/,''),import.meta.url))),'');
const quiet={getCrewPlaybackState:()=>null,getVoiceState:()=>({busy:false,active:false,currentEvent:null}),requestVoice:()=>null,stopVoice(){},playYard:async()=>true} as unknown as AudioEngine;
/** Every solid triangle within reach of the work, where it is at this moment. */
function around(stage:SoundStage,mid:T.Vector3){
 const out:number[]=[],who:number[]=[],a=V(),b=V(),c=V(),me=stage.bodies.sound.actor.root;stage.scene.updateMatrixWorld(true);
 stage.scene.traverseVisible(o=>{if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return;const m=(Array.isArray(o.material)?o.material[0]:o.material) as T.Material;if(m.transparent||!m.visible)return;const g=o.geometry as T.BufferGeometry,skin=o instanceof T.SkinnedMesh;
  if(!skin){g.computeBoundingSphere();const s=g.boundingSphere!.clone().applyMatrix4(o.matrixWorld);if(s.center.distanceTo(mid)>s.radius+2.2)return;}else if(o.getWorldPosition(V()).distanceTo(mid)>3.4)return;
  const n=g.index?g.index.count:g.attributes.position.count,at=(i:number,v:T.Vector3)=>o.getVertexPosition(g.index?g.index.getX(i):i,v).applyMatrix4(o.matrixWorld);let mine=0;for(let q:T.Object3D|null=o;q;q=q.parent)if(q===me)mine=1;
  for(let i=0;i<n;i+=3){at(i,a);at(i+1,b);at(i+2,c);out.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);who.push(mine);}});
 return {tris:new Float32Array(out),who:new Uint8Array(who)};
}
/** How far along the way from `p` to the eye the first thing is, and whether it is the one working. Things within `skip` of `p` are the hand and plug themselves. */
function hit(m:Moment,p:T.Vector3,eye:T.Vector3,skip:number){
 const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z,far=Math.hypot(dx,dy,dz),from=skip/far,t=m.tris;
 for(let i=0,k=0;i<t.length;i+=9,k++){const ax=t[i],ay=t[i+1],az=t[i+2],ux=t[i+3]-ax,uy=t[i+4]-ay,uz=t[i+5]-az,vx=t[i+6]-ax,vy=t[i+7]-ay,vz=t[i+8]-az,px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,d=ux*px+uy*py+uz*pz;if(d>-1e-9&&d<1e-9)continue;const n=1/d,sx=p.x-ax,sy=p.y-ay,sz=p.z-az,u=(sx*px+sy*py+sz*pz)*n;if(u<0||u>1)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dy*qy+dz*qz)*n;if(v<0||u+v>1)continue;const w=(vx*qx+vy*qy+vz*qz)*n;if(w>from&&w<1)return m.who[k]+1;}
 return 0;
}
function judge(m:Moment,s:Shot,look:keyof typeof LOOKS){
 const {aspect,in:clear}=LOOKS[look],cam=new T.PerspectiveCamera(s.fov,aspect,.08,100);cam.position.copy(s.eye);cam.lookAt(s.target);cam.updateMatrixWorld(true);let seen=0,framed=0;
 for(const p of m.points){const q=p.clone().project(cam);if(q.z<1&&clear(q.x,q.y))framed++;if(!hit(m,p,s.eye,.1))seen++;}
 return {seen:seen/m.points.length,framed:framed/m.points.length,cam,near:s.eye.distanceTo(m.head)};
}
/** How much of the middle of the picture has something across it, nearer than the work. */
function crossed(m:Moment,cam:T.PerspectiveCamera){let n=0,all=0;const near=cam.position.distanceTo(m.points[0])*.8;for(let x=-.45;x<.5;x+=.15)for(let y=-.4;y<.45;y+=.13){all++;if(hit(m,cam.position,V(x,y,.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(near).add(cam.position),.05))n++;}return n/all;}
/** How much of the picture the one working takes up. */
function filled(m:Moment,cam:T.PerspectiveCamera){let n=0,all=0;for(let x=-.9;x<1;x+=.2)for(let y=-.9;y<1;y+=.2){all++;const far=V(x,y,.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(4).add(cam.position);if(hit(m,cam.position,far,.05)===2)n++;}return n/all;}
/** Round the edge of the pool, and round the cross: somebody may be standing in the middle of either. */
const rings=(...at:{x:number;z:number}[])=>at.flatMap(p=>Array.from({length:8},(_,i)=>V(p.x+Math.sin(i*Math.PI/4)*.32,.03,p.z+Math.cos(i*Math.PI/4)*.32)));
const shotOf=(m:Moment,aspect:number,from?:From)=>m.task==='knob'?knobShot(m.ch!,aspect,from):handsShot((m.lamp!==null?m.task.slice(6):m.task.split(':')[0]) as Fault,m.ch,m.lamp,aspect,from);
describe('the picture',()=>{
 const moments:Moment[]=[],aims:Moment[]=[],heads:{gap:number;tag:string}[]=[];
 beforeAll(async()=>{
  const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:64,height:64,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});vi.stubGlobal('document',{createElement:blank,createElementNS:blank});
  vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(url=>glb(url));const {loadSoundcheck}=await import('../src/soundcheck/soundcheck-stage'),l=await loadSoundcheck(),had=new Set<string>(),DT=1/30;
  for(let n=0;n<(process.env.SEEK?1:DAY_COUNT);n++){const stage=new SoundStage(l.art as SoundArt,l.people as SoundModels,quiet,false),job=new SoundJob(fresh(n),stage),cam=new T.PerspectiveCamera(50,.46,.1,100);
   for(let t=0,f=0;t<480&&!job.p.done&&!(process.env.SEEK==='light-dead'&&job.p.step>1);t+=DT,f++){const knob=job.crew(DT);stage.playing=job.players;stage.at+=DT;if(knob===null&&!job.aim)job.hold=false;job.advance(DT,knob);stage.step(DT,{x:0,z:0});/* the bodies are only worked out when something is looked at */const busy=job.stage==='fix'||job.stage==='set';if(!busy&&f%8)continue;stage.draw(DT,cam,844,false);
    if(job.walking&&stage.me.speed>.3){const y=stage.me.heading;for(const [d,k] of [[4.1,'upright'],[3.5,'sideways']] as const){const e=clearOver(stage.me,y,d*Math.cos(.4),.4),eye=V(stage.me.x-Math.sin(y)*d*Math.cos(e),1.35+Math.sin(e)*d,stage.me.z-Math.cos(y)*d*Math.cos(e)),me=V(stage.me.x,1.5,stage.me.z),way=me.clone().sub(eye),far=way.length();way.normalize();
     for(const p of PLAYERS){const h=stage.bodies[p.who].skin.root.getObjectByName('head')!.getWorldPosition(V()).add(V(0,.12,0)),on=Math.max(0,Math.min(far-.3,h.clone().sub(eye).dot(way)));heads.push({gap:h.distanceTo(eye.clone().addScaledVector(way,on)),tag:k+' '+p.who+' '+stage.me.x.toFixed(1)+','+stage.me.z.toFixed(1)});}}}
    if(job.aim&&job.stage==='fix'&&stage.ready){const l=LIGHTS[job.lamp!],a={...job.aim.aim},p=landing(l,a),tag='aim '+n+' '+job.lamp+(job.aim.miss>.6?' off':' on');if(!had.has(tag)){had.add(tag);const mid=V(l.x,1.5,l.z);aims.push({task:'aim',ch:null,lamp:job.lamp,tag,aim:a,points:rings(p,l.mark),head:stage.bodies.sound.skin.root.getObjectByName('head')!.getWorldPosition(V()).add(V(0,.12,0)),...around(stage,mid)});}}
    if(job.lamp!==null&&job.stage==='ask'&&job.judged&&!had.has('look '+n+job.lamp)){const l=LIGHTS[job.lamp],s=job.step,a=s.do==='light'&&s.fault==='aim'&&!job.p.mended?found(l):aimAt(l),p=landing(l,a);had.add('look '+n+job.lamp);aims.push({task:'look',ch:null,lamp:job.lamp,tag:'look '+n+' '+job.lamp,points:rings(p),head:V(0,9,0),...around(stage,V((l.x+p.x)/2,1,(l.z+p.z)/2))});}
    const fix=job.fix,task:Task|null=fix&&job.stage==='fix'?(job.lamp!==null?'light-'+fix.fault:fix.fault+':'+job.ch):job.stage==='set'?'knob':null;if(!task||!stage.ready)continue;
    const at=job.stage==='set'?job.task!.value:fix!.value,part=at<.5?'start':'end',tag=task+(job.lamp!==null?' '+job.lamp:task==='knob'&&job.ch==='voice'?' far one':'')+' '+part;if(had.has(tag))continue;const skin=stage.bodies.sound.skin;if(skin.grips.R.weight<1)continue;
    had.add(tag);const grip=skin.actor.root.localToWorld(skin.grips.R.at.clone()),fist=skin.fist('R',V());moments.push({task,ch:job.ch,lamp:job.lamp,tag,points:[grip,fist,grip.clone().add(V(0,.05,0)),/* the light's plug sticks out of the fist, and goes in just past it */...task==='light-dead'?[-.1,.09].map(n=>grip.clone().addScaledVector(V(0,0,1).applyQuaternion(stage.scene.getObjectByName('mains-'+job.lamp)!.getWorldQuaternion(new T.Quaternion())),0).addScaledVector(V(0,1,0).applyQuaternion(stage.scene.getObjectByName('mains-'+job.lamp)!.getWorldQuaternion(new T.Quaternion())),n)):[]],head:skin.root.getObjectByName('head')!.getWorldPosition(V()).add(V(0,.12,0)),...around(stage,grip)});}
   stage.dispose();}
 },900000);
 afterAll(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
 it.runIf(process.env.SEEK)('is looked for',()=>{
  for(const task of new Set(moments.map(m=>m.task))){if(process.env.SEEK!=='1'&&process.env.SEEK!==task)continue;const all=moments.filter(m=>m.task===task),best:{score:number;from:From;say:string}[]=[];
   for(let left=-1.2;left<1.25;left+=.2)for(let back=-.9;back<1.25;back+=.25)for(let up=.1;up<1.35;up+=.2){if(Math.hypot(left,back,up)<.7||Math.hypot(left,back,up)>1.55)continue;const from={left,back,up};let low=1,fr=1,near=9;for(const m of all)for(const k of ['upright','sideways'] as const){const s=shotOf(m,LOOKS[k].aspect,from);if(s.eye.y>2.6){low=0;break;}const j=judge(m,s,k);low=Math.min(low,j.seen);fr=Math.min(fr,j.framed);near=Math.min(near,j.near);}if(low<.6||near<.42)continue;let over=0;for(const m of all)for(const k of ['upright','sideways'] as const)over=Math.max(over,crossed(m,judge(m,shotOf(m,LOOKS[k].aspect,from),k).cam));
    /* over the shoulder is best: behind, on the idle side, a little up */best.push({score:low*3+fr*3-over*4-Math.abs(back-.45)*.8-Math.abs(Math.abs(left)-.55)*.35-Math.abs(up-.65)*.4,from,say:'seen '+low.toFixed(2)+' framed '+fr.toFixed(2)+' near '+near.toFixed(2)+' crossed '+over.toFixed(2)});}
   best.sort((a,b)=>b.score-a.score);for(const b of best.slice(0,8)){const f=Math.max(...all.flatMap(m=>(['upright','sideways'] as const).map(k=>filled(m,judge(m,shotOf(m,LOOKS[k].aspect,b.from),k).cam))));process.stderr.write(task+' '+JSON.stringify(b.from,(_,v)=>typeof v==='number'?Math.round(v*100)/100:v)+' '+b.score.toFixed(2)+' '+b.say+' filled '+f.toFixed(2)+'\n');}if(!best.length)process.stderr.write(task+' NOTHING\n');}
 },900000);
 it('shows the hand and what it is on, clear of the buttons, with nothing in front and room round the one working',()=>{
  expect(new Set(moments.map(m=>m.task)).size).toBeGreaterThan(8);const bad:string[]=[];for(const m of moments)for(const k of ['upright','sideways'] as const){const j=judge(m,shotOf(m,LOOKS[k].aspect),k),f=filled(m,j.cam);const over=m.task==='light-dead'?crossed(m,j.cam):0;if(j.seen<.6||j.framed<1||f>.45||j.near<.4||over>.1)bad.push(k+' '+m.tag+': seen '+j.seen.toFixed(2)+', in the picture '+j.framed.toFixed(2)+', filled '+f.toFixed(2)+', from the head '+j.near.toFixed(2)+', crossed '+over.toFixed(2));}expect(bad).toEqual([]);
 },300000);
 it('shows the pool of light and the white cross while a light is looked at and swung',()=>{expect(aims.length).toBeGreaterThan(3);const bad:string[]=[];for(const m of aims)for(const k of ['upright','sideways'] as const){const j=judge(m,m.task==='look'?lookShot(m.lamp!,LOOKS[k].aspect):aimShot(m.lamp!,m.aim!,LOOKS[k].aspect),k);/* half the edge at the least: a player may be stood in it */if(j.seen<.5||j.framed<.9||j.near<.4)bad.push(k+' '+m.tag+': seen '+j.seen+', in the picture '+j.framed+', head '+j.near.toFixed(2));}expect(bad).toEqual([]);});
 it('goes over heads on a walk, never through them',()=>{heads.sort((a,b)=>a.gap-b.gap);process.stderr.write('nearest heads: '+heads.slice(0,4).map(h=>h.gap.toFixed(2)+' '+h.tag).join('; ')+'\n');expect(heads.length).toBeGreaterThan(100);expect(heads[0].gap,heads[0].tag).toBeGreaterThan(.3);});
});
