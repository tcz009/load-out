import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {expect,test} from 'vitest';
import {FESTIVAL_3D,FestivalCrew,follow,type Body} from '../src/living-festival/festival-crew';
import {SHOW_CONTROL_CORE,WELFARE_NIA} from '../src/living-festival/crew-roster';
import {createLiving,stepLiving,STEP_SECONDS,MAX_TICKS,type LivingState,type Person} from '../src/living-festival/simulation';
import {LivingScene} from '../src/living-festival/scene';
import {CREW_SKINS,readCrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {CREATIVE_BY_ID,itemFootprint,newDraft,type CreativeItem} from '../src/venues/creative-plan';

const item=(key:number,assetId:string,x:number,z:number,quantity=1):CreativeItem=>({key,assetId,x,z,angle:0,height:0,quantity});
const draft=()=>({...newDraft('park',42,true),projectId:'test-3d-crew',items:[item(1,'set-lounge',0,-12),item(2,'set-pit',0,-2,4),item(3,'set-power',15,0),item(4,'festival-burger-van',10,10),item(5,'crew-security-cabin',-10,10),item(6,'medical-tent',-16,-8)]});
const near=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a))),DT=1/60;
/** The same between-square place the festival scene draws. */
const drawn=(p:Person,f:number)=>{const s=p.path[0],k=s&&p.progress>0?Math.min(1,p.progress+f*.25):0;return k?{x:p.cell.x+(s.x-p.cell.x)*k,z:p.cell.z+(s.z-p.cell.z)*k}:{x:p.x,z:p.z};};
type Move=typeof follow;
/** Walk the whole festival as the panel does, and measure one 3D person's body all the way. */
function whole(move:Move,rate:number,who:string=SHOW_CONTROL_CORE[1].id){
 const d=draft(),s=createLiving(d,true,true,true) as LivingState,solids=d.items.filter(i=>!CREATIVE_BY_ID[i.assetId].overlay).map(i=>({x:i.x,z:i.z,half:itemFootprint(i).map(v=>v/2)}));
 const body:Body={x:NaN,z:NaN,yaw:0,moving:false},worst={turn:0,aside:0,behind:0,wall:9,person:9,walked:0};let left=0;
 while(s.ticks<MAX_TICKS){
  left+=DT*rate;while(left>=STEP_SECONDS){stepLiving(s);left-=STEP_SECONDS;}const f=left/STEP_SECONDS,p=s.people.find(p=>p.id===who)!,at=drawn(p,f),last={...body};
  move(body,{...at,heading:p.heading,walking:!!p.gatePass||p.path.length>0&&p.blockedTicks===0},DT,rate);
  worst.behind=Math.max(worst.behind,Math.hypot(at.x-body.x,at.z-body.z));
  for(const o of solids)worst.wall=Math.min(worst.wall,Math.hypot(Math.max(0,Math.abs(body.x-o.x)-o.half[0]),Math.max(0,Math.abs(body.z-o.z)-o.half[1])));
  for(const o of s.people)if(o!==p&&!o.departed&&!o.withdrawn){const q=drawn(o,f);worst.person=Math.min(worst.person,Math.hypot(q.x-body.x,q.z-body.z));}
  if(Number.isNaN(last.x))continue;const gone=Math.hypot(body.x-last.x,body.z-last.z);worst.walked+=gone;
  worst.turn=Math.max(worst.turn,near(last.yaw,body.yaw)/DT/rate);if(gone>1e-4)worst.aside=Math.max(worst.aside,near(Math.atan2(body.x-last.x,body.z-last.z),body.yaw));
 }
 return worst;
}
const jump:Move=(b,to)=>{Object.assign(b,{x:to.x,z:to.z,yaw:to.heading});};
for(const [name,id] of [['Maya',SHOW_CONTROL_CORE[1].id],['Sam',SHOW_CONTROL_CORE[2].id],['The medic',WELFARE_NIA.id]])for(const rate of [1,4])test(`${name} walks a whole festival at ${rate}x without spinning, sidestepping or touching anything solid`,()=>{
 const m=whole(follow,rate,id);
 expect(m.walked).toBeGreaterThan(30);expect(m.turn).toBeLessThan(2.5);expect(m.aside).toBeLessThan(1.25);expect(m.behind).toBeLessThan(1.2);expect(m.wall).toBeGreaterThan(.22);expect(m.person).toBeGreaterThan(.45);
});
test('the old way of turning on the instant fails the same check',()=>{const m=whole(jump,1);expect(m.turn).toBeGreaterThan(20);});
test('a body put somewhere else goes straight there, and then stands facing the job',()=>{
 const b:Body={x:NaN,z:NaN,yaw:0,moving:false};follow(b,{x:3,z:4,heading:1,walking:false},DT);expect(b).toMatchObject({x:3,z:4,yaw:1});
 for(let i=0;i<240;i++)follow(b,{x:3.6,z:4,heading:-1,walking:false},DT);expect(b.x).toBeCloseTo(3.6,2);expect(b.yaw).toBeCloseTo(-1,2);expect(b.moving).toBe(false);
});

const quiet={getCrewPlaybackState:()=>null,readCrewClip:async()=>null},file=readFileSync('public/'+CREW_SKINS.maya),settle=()=>new Promise(f=>setTimeout(f,5));
const model=async()=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(file),''));
test('Maya is light enough for a phone and has every face shape speech needs',()=>{
 const json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString()),names=new Set(json.meshes.flatMap((m:{extras?:{targetNames?:string[]}})=>m.extras?.targetNames??[]));
 expect(file.length).toBeLessThan(1_500_000);for(const n of ['blink','jawOpen','mouthNarrow','smile','browUp','browDown'])expect(names,n).toContain(n);
});
test('the 3D body takes the place of its shared figure, for Maya, Sam and the medic, and changes nothing else',async()=>{
 const make=()=>createLiving(draft(),true,true,true) as LivingState,a=make(),b=make(),t=await model(),crew=new FestivalCrew(quiet,undefined,async()=>t);await settle();
 const old=new LivingScene(a),now=new LivingScene(b,crew),i=a.people.findIndex(p=>p.id==='person-1'),m=new T.Matrix4(),size=(s:LivingScene,n:string,j:number)=>{const mesh=s.group.getObjectByName('living-actor-'+n) as T.InstancedMesh;mesh.getMatrixAt(j,m);return new T.Vector3().setFromMatrixScale(m).length();};
 for(let k=0;k<200;k++){stepLiving(a);stepLiving(b);old.update(k*STEP_SECONDS,false,0);now.update(k*STEP_SECONDS,false,0,STEP_SECONDS,1);}
 expect(JSON.stringify(b.people)).toBe(JSON.stringify(a.people));
 for(const mesh of old.group.children.filter(o=>o.name.startsWith('living-actor-')) as T.InstancedMesh[])expect((now.group.getObjectByName(mesh.name) as T.InstancedMesh).count).toBe(mesh.count);
 const worn=FESTIVAL_3D.map(({person})=>a.people.findIndex(p=>p.id===person));expect(worn).toHaveLength(3);for(const w of worn){expect(size(now,'torso',w)).toBe(0);expect(size(old,'torso',w)).toBeGreaterThan(1);}for(let j=0;j<a.people.length;j++)if(!worn.includes(j))expect(size(now,'torso',j)).toBe(size(old,'torso',j));
 expect(crew.group.children[0].visible).toBe(true);b.people[i].departed=true;now.update(60);expect(crew.group.children[0].visible).toBe(false);crew.dispose();old.dispose();now.dispose();
});
test('the medic is the welfare lead and nobody else, whoever has that slot',async()=>{
 const run=createLiving(draft(),true,true,true) as LivingState,open=createLiving(draft(),false,true,true) as LivingState,is=(s:LivingState)=>s.people.find(p=>p.id===WELFARE_NIA.id)?.role;
 expect(is(run)).toBe('Welfare lead');expect(is(open)).not.toBe('Welfare lead');const t=await model();
 for(const [s,there] of [[run,true],[open,false]] as const){const c=new FestivalCrew(quiet,undefined,async()=>t,s.people);await settle();expect(c.has(WELFARE_NIA.id)).toBe(there);expect(c.has('person-1')).toBe(true);c.dispose();}
});
test('without the model the shared figure stays',async()=>{const crew=new FestivalCrew(quiet,undefined,async()=>null);await settle();expect(crew.has('person-1')).toBe(false);expect(crew.rest(DT,false)).toBe(false);crew.dispose();});
test('a planted boot stays planted while Maya walks the festival, and a pause comes to rest',async()=>{
 const t=await model(),crew=new FestivalCrew(quiet,undefined,async()=>t);await settle();const s=createLiving(draft(),false,true,true) as LivingState,inside=crew as unknown as {cast:{skin(who:string):{phase:number;feet:Record<string,{down:boolean}>;targets:Record<string,{at:T.Vector3}>}};plain:Map<string,{body:Body}>};
 const last:Record<string,T.Vector3|null>={L:null,R:null};let left=0,slide=0,planted=0;
 for(let i=0;i<3600;i++){
  left+=DT;while(left>=STEP_SECONDS){stepLiving(s);left-=STEP_SECONDS;}const p=s.people.find(p=>p.id==='person-1')!;
  crew.place(p.id,{...drawn(p,left/STEP_SECONDS),y:0,heading:p.heading,walking:p.path.length>0&&p.blockedTicks===0,gone:false},DT,1);crew.update(DT);
  const skin=inside.cast.skin('maya'),moving=inside.plain.get('person-1')!.body.moving;
  for(const f of ['L','R']){const c=(((skin.phase+(f==='L'?0:.5))%1)+1)%1,flat=moving&&skin.feet[f].down&&c>.12&&c<.38,at=skin.targets[f].at;if(flat&&last[f]){slide=Math.max(slide,Math.hypot(at.x-last[f]!.x,at.z-last[f]!.z)/DT);planted++;}last[f]=flat?at.clone():null;}
 }
 expect(planted).toBeGreaterThan(300);expect(slide).toBeLessThan(.08);
 let n=0;while(crew.rest(DT,false)&&n<600)n++;expect(n).toBeGreaterThan(30);expect(n).toBeLessThan(120);crew.dispose();
});
