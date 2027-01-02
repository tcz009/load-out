import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId,type CrewTemplate} from '../src/render/crew-skin';
import {CARRY as HOW,CrewPose,carryOf,wristsOn} from '../src/render/crew-steps';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** Everybody who works in the game, at the speeds the jobs walk them: no boot goes into the ground, a boot that is down stays where it is, and the hips stay up, forwards, backwards, sideways, round corners and with a load. */
const CARRY=carryOf(.73),V=()=>new T.Vector3(),DT=1/60,WHO=Object.keys(CREW_SKINS) as CrewSkinId[];
/** `drop`: the lowest the hips may come, in centimetres under where they are standing still. */
type Mode={n:string;v:number;way:number;carry?:boolean;turn?:number;drop:number};
const MODES:Mode[]=[{n:'on',v:1.55,way:0,drop:9},{n:'on, a load in the hands',v:1.35,way:0,carry:true,drop:7.5},{n:'back',v:1.45,way:Math.PI,drop:9},{n:'back, a load in the hands',v:1.35,way:Math.PI,carry:true,drop:8.5},{n:'sideways, a load in the hands',v:1.35,way:Math.PI/2,carry:true,drop:6},{n:'round corners',v:1.55,way:0,turn:1,drop:9},{n:'round corners, a load in the hands',v:1.35,way:0,carry:true,turn:1,drop:7.5}];
const body=async(who:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[who])),''));
/** Millimetres into the ground, millimetres a boot that is down slid, and centimetres the hips came down. */
function walked(model:CrewTemplate,m:Mode,passed=false){
   const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,model,1,passed),pose=new CrewPose(a),bone=(n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V()),feet=(skin as any).feet;
   const hold=()=>{if(m.carry)pose.ask('carry',.05,wristsOn(0,CARRY.y,CARRY.z),0,false,HOW.back);else pose.ask('free',0,null);pose.update(DT);};
   for(let i=0;i<60;i++)skin.update(DT);a.root.updateMatrixWorld(true);const tall=(bone('thighL').y+bone('thighR').y)/2;for(let i=0;i<80;i++){hold();skin.update(DT);}a.root.updateMatrixWorld(true);
   const pts:Record<string,[T.SkinnedMesh,number][]>={L:[],R:[]},p=V();skin.root.traverse(s=>{if(!(s instanceof T.SkinnedMesh)||/_Far/.test(s.name+(s.parent?.name??'')))return;const {skinIndex,skinWeight}=s.geometry.attributes;for(let i=0;i<skinIndex.count;i++)for(const k of ['L','R']){let w=0;for(let j=0;j<4;j++)if(new RegExp('^(foot|toe)'+k).test(s.skeleton.bones[skinIndex.getComponent(i,j)].name))w+=skinWeight.getComponent(i,j);if(w<.5)continue;if(s.localToWorld(s.getVertexPosition(i,p)).y<.07)pts[k].push([s,i]);}});
   const hips=()=>(bone('thighL').y+bone('thighR').y)/2,h:number[]=[],r={below:0,slide:0};const last:any={L:null,R:null},run:any={L:0,R:0};let x=0,z=0,yaw=0;
   for(let i=0;i<330;i++){const v=m.v*Math.min(1,(i+1)/20);if(m.turn&&i>100){const c=(i-100)%110;if(c<30)yaw+=(Math.floor((i-100)/110)%2?-1:1)*3.2*DT;}x+=Math.sin(yaw+m.way)*v*DT;z+=Math.cos(yaw+m.way)*v*DT;a.root.position.set(x,0,z);a.root.rotation.y=yaw;hold();skin.update(DT);a.root.updateMatrixWorld(true);if(i<60)continue;h.push(hips());
    for(const k of ['L','R']){const q=pts[k].map(([s,n])=>s.localToWorld(s.getVertexPosition(n,V()))),low=Math.min(...q.map(c=>c.y));r.below=Math.max(r.below,-low);
     if(feet[k].down&&last[k]){const w=last[k] as T.Vector3[],lw=Math.min(...w.map(c=>c.y));let sx=0,sz=0,sw=0;q.forEach((c,n)=>{const e=Math.exp(-Math.max(c.y-low,w[n].y-lw)/.0015);sx+=(c.x-w[n].x)*e;sz+=(c.z-w[n].z)*e;sw+=e;});run[k]+=Math.hypot(sx,sz)/sw;r.slide=Math.max(r.slide,run[k]);}else run[k]=0;last[k]=feet[k].down?q:null;}}
   skin.dispose();crew.dispose();return {below:r.below*1000,slide:r.slide*1000,drop:(tall-Math.min(...h))*100};
}
describe.each(WHO)('%s',who=>{it('walks with their boots on the ground and their hips up',async()=>{const model=await body(who);
 for(const m of MODES){const r=walked(model,m);expect.soft(r.below,m.n+': mm into the ground').toBeLessThan(2);expect.soft(r.slide,m.n+': mm slid').toBeLessThan(7);expect.soft(r.drop,m.n+': cm down').toBeLessThan(m.drop);}
},60000);});
it('the walk two passed jobs still have would not get through this, so it looks at the right things',async()=>{
 const maya=await body('maya'),sound=await body('sound');expect(walked(maya,MODES[1],true).below).toBeGreaterThan(2);expect(walked(maya,MODES[1],true).slide).toBeGreaterThan(7);for(const m of [MODES[2],MODES[3],MODES[6]])expect(walked(sound,m,true).drop).toBeGreaterThan(m.drop);
},60000);
it('drawn twice at the same moment, nobody puts their heel down or drops their hips',async()=>{
 const model=await body('jake'),gone=(twice:boolean,passed=false)=>{const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,model,1,passed),low=()=>{a.root.updateMatrixWorld(true);return ['thighL','thighR'].reduce((n,k)=>n+skin.root.getObjectByName(k)!.getWorldPosition(V()).y/2,0);},h:number[]=[];
  for(let i=0;i<300;i++){a.root.position.z+=2.07*Math.min(1,(i+1)/20)*DT;skin.update(DT);if(twice&&i%2)skin.update(0);h.push(low());}skin.dispose();crew.dispose();return h;};
 const once=gone(false),again=gone(true),far=(b:number[])=>Math.max(...once.map((y,i)=>Math.abs(y-b[i])));expect(far(again)).toBeLessThan(1e-6);expect(far(gone(true,true))).toBeGreaterThan(.05);
},60000);
