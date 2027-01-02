import * as T from 'three';
import {beforeAll,expect,it,vi} from 'vitest';
import {COMPLETE,skipAhead,finishTask,initialStadiumPyro,nextOff,openTasks,pressCue,stageOf,tasksNow,type StadiumPyroState} from '../src/nye/stadium-pyro-state';
import {BED,FLAMES,SOLID,VAN,gatherAt} from '../src/nye/stadium-pyro-plan';
import {ROOM} from '../src/nye/match-moves';
/** The whole of Stadium Pyro by the crew through the real scene: who comes how
 * near to whom, how fast anybody goes and what they go through, measured where
 * people are drawn. Only drawing, models and the page are stand-ins. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};capabilities={getMaxAnisotropy:()=>1};domElement=new FakeEl();setPixelRatio(){}setSize(){}getPixelRatio(){return 1;}getSize(v:{set(x:number,y:number):unknown}){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}render(){}compile(){}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async()=>new T.Group()}));
vi.mock('../src/site-service/event-yard-wear',async load=>({...await load<object>(),yardSky:()=>null}));
vi.mock('../src/nye/riverside-art',async load=>({...await load<object>(),kitArt:async()=>new T.Group()}));
vi.mock('../src/nye/stadium-pyro-set',async load=>{const deep=():unknown=>new Proxy(()=>{},{get:(_,k)=>k==='then'?undefined:deep(),apply:()=>undefined});return {...await load<object>(),buildGround:()=>deep()};});
class FakeEl{dataset:Record<string,string>={};style={};width=0;height=0;clientWidth=844;clientHeight=390;setAttribute(){}prepend(){}append(){}remove(){}addEventListener(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){},width:1}),set:()=>true});}}
beforeAll(()=>{Object.assign(globalThis,{window:{addEventListener(){}},document:{createElement:()=>new FakeEl(),hidden:false},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),devicePixelRatio:1,requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
type Person={root:T.Object3D};
type Inside={crew:Person[];aside?:{x:number;z:number}[];kit:Map<string,T.Object3D>;loaded:Set<Person>;busy:Map<Person,unknown>;begin(t:unknown,hands?:boolean):void;sync(s:StadiumPyroState):void;cut(s:StadiumPyroState):void;advance(dt:number):void;passing?(dt:number):void;claimed:string[];idle:boolean;lineClear:boolean;time:number;leaving?:unknown;fire(c:number):void;letCrew():void;you:unknown;sendVan(s:boolean):Promise<void>;crewOut():void;crewIn():void;standBack():void;radioCheck():void};
/** One small step, and the longest any stage may take before it counts as jammed. */
const DT=.025,LONGEST=400;
type Stage={seconds:number;near:number;nearAt:string;fast:number;fastAt:string;kit:number;kitAt:string;solid:number;solidAt:string;units:number;unitsAt:string;mat:number;matAt:string;up:number;upAt:string};
/** Whole job; one move at a time; or hands on, each of the player's own pieces given back to the crew at once. */
type How='whole'|'next'|'hands'|'cuts';
async function shift(how:How,only?:string){
 const {StadiumPyroScene}=await import('../src/nye/stadium-pyro-scene');let s:StadiumPyroState={...initialStadiumPyro(how==='whole'?0:57),hands:how==='hands'||how==='cuts'};let idle=0;const mine=new Set<string>();
 const scene=await StadiumPyroScene.create(new FakeEl() as never,s,id=>{s=finishTask(s,id,false);scene.sync(s);}) as unknown as Inside;
 const seen:Record<string,Stage>={},was=new Map<number,T.Vector3>();let rest=0,watch=0,given='',cuts=0;const fetched:[string,number,boolean][]=[];const tall:number[]=[];
 const step=()=>{
  const name=s.stage;scene.time+=DT;scene.advance(DT);scene.passing?.(DT);const o=seen[name]??={seconds:0,near:9,nearAt:'',fast:0,fastAt:'',kit:9,kitAt:'',solid:0,solidAt:'',units:9,unitsAt:'',mat:9,matAt:'',up:0,upAt:''};o.seconds+=DT;if(o.seconds>LONGEST*(how==='next'?3:1))throw Error('Jammed in '+s.stage+' with '+s.done.length+' done: '+scene.crew.map((a,i)=>(i+1)+(scene.busy.has(a)?'*':'')+(scene.loaded.has(a)?'!':'')+a.root.position.x.toFixed(1)+','+a.root.position.z.toFixed(1)).join(' '));
  const high=scene.crew.map(a=>a.root.position.y),at=scene.crew.map((a,i)=>a.root.visible?new T.Vector3(a.root.position.x+(scene.aside?.[i]?.x??0),0,a.root.position.z+(scene.aside?.[i]?.z??0)):null),say=(p:T.Vector3)=>p.x.toFixed(1)+','+p.z.toFixed(1)+' t'+o.seconds.toFixed(1);
  at.forEach((p,i)=>{const w=was.get(i);if(!p){was.delete(i);return;}if(w){const v=Math.hypot(p.x-w.x,p.z-w.z)/DT;if(v>o.fast){o.fast=v;o.fastAt=(i+1)+' at '+say(p);}}if(w){const up=Math.abs(high[i]-tall[i]);if(up>o.up){o.up=up;o.upAt=(i+1)+' at '+say(p);}}was.set(i,p);tall[i]=high[i];
   at.slice(i+1).forEach((q,j)=>{if(!q)return;const d=p.distanceTo(q);if(d<o.near){o.near=d;o.nearAt=(i+1)+'+'+(i+j+2)+' at '+say(p);}});
   // The van's own ramp and deck are walked on; everything else is solid.
   if(SOLID.slice(0,6).some((b,k)=>k!==2&&p.x>b.x0-.1&&p.x<b.x1+.1&&p.z>b.z0-.1&&p.z<b.z1+.1)&&!o.solid++)o.solidAt=(i+1)+' at '+say(p);
   if(p.z<VAN.tail&&p.z>VAN.tail-VAN.body&&Math.abs(p.x-VAN.x)>BED&&Math.abs(p.x-VAN.x)<VAN.half&&!o.solid++)o.solidAt='van side '+(i+1)+' at '+say(p);
   // A rolled mat across somebody's arms, against everybody else on the ground.
   for(const [id,k] of scene.kit)if(id.startsWith('mat')&&k.position.y>.5&&high[i]<.05&&k.position.z>-35.9){const own=Math.min(...at.map(q=>q?q.distanceTo(new T.Vector3(k.position.x,0,k.position.z)):9)),dx=p.x-k.position.x,dz=p.z-k.position.z,c=Math.cos(k.rotation.y),n=Math.sin(k.rotation.y);if(Math.hypot(dx,dz)<=own+1e-6)continue;const along=Math.max(-.62,Math.min(.62,dx*c-dz*n)),d=Math.hypot(dx-along*c,dz+along*n);if(d<o.mat){o.mat=d;o.matAt=(i+1)+' and '+id+' at '+say(p);}}
   for(const [id,k] of scene.kit){if(!id.startsWith('flame'))continue;if(Math.abs(k.position.y-scene.crew[i].root.position.y)>.6||p.z<-38)continue;const d=Math.hypot(k.position.x-p.x,k.position.z-p.z);if(d<o.kit){o.kit=d;o.kitAt=(i+1)+' and '+id+' at '+say(p);}}});
  const u=[...scene.kit].filter(([id,k])=>id.startsWith('flame')&&k.position.z>-37.3&&k.visible);u.forEach(([a,k],i)=>u.slice(i+1).forEach(([b,l])=>{const d=Math.hypot(k.position.x-l.position.x,k.position.z-l.position.z);if(d<o.units){o.units=d;o.unitsAt=a+' '+b+' at '+say(k.position);}}));
 };
 while(s.stage!==COMPLETE){
  const stage=stageOf(s)!;
  if(scene.you){given=[...mine].find(id=>scene.claimed.includes(id))??'';scene.letCrew();}
  if(stage.jobs&&(how==='hands'||how==='cuts')&&!/check|still/.test(stage.id)){const n=nextOff(s,scene.claimed);if(n){scene.begin(n.task,n.yours);if(n.yours)mine.add(n.task.id);}
   // As the job does it: three and a half seconds of watching, then straight to the player's own next piece, the walk to it done in the dark.
   if(how==='cuts'){if(given&&(s.done.includes(given)||!tasksNow(s).some(t=>t.id===given)))given='';for(const id of mine)if(s.done.includes(id)||!tasksNow(s).some(t=>t.id===id))mine.delete(id);const to=given?null:skipAhead(s,[...mine]);idle=to?idle+DT:0;
    if(to&&idle>3.5){idle=0;was.clear();if(to!==s){s=to;scene.cut(s);mine.clear();}cuts++;let dark=0;
     while(!scene.you&&skipAhead(s,[...mine])){const n=nextOff(s,scene.claimed);if(n){scene.begin(n.task,n.yours);if(n.yours)mine.add(n.task.id);}step();dark+=DT;if(dark>40)break;}
     if(dark)fetched.push([s.stage,dark,!!scene.you]);}}}
  else if(stage.jobs){const open=openTasks(s,scene.claimed);for(const t of how==='next'?scene.claimed.length?[]:open.slice(0,1):open)scene.begin(t);}
  else if(stage.called){if(scene.lineClear&&(watch+=DT)>6){watch=0;scene.fire(s.cue);s=pressCue(s);scene.sync(s);}}
  else if(scene.idle&&(rest+=DT)>1.2){rest=0;const id=stage.id,c=s.cue;
   if(id==='home'){void scene.sendVan(false);while(scene.leaving||!scene.idle)step();s=pressCue(s);scene.sync(s);continue;}
   if(id==='crew-out')c?scene.crewOut():scene.radioCheck();if(id==='stand-by')c?scene.radioCheck():scene.crewIn();if(id==='stand-back'&&!c)scene.standBack();s=pressCue(s);scene.sync(s);}
  step();if(only&&seen[only]&&s.stage!==only)break;
 }
 if(how==='cuts'){if(process.env.PYRO)process.stderr.write('> cuts '+cuts+' '+JSON.stringify(fetched)+'\n');
  // However long the walk, it is over when the light comes back, and the player has the piece in hand.
  if(!only)expect(fetched.length).toBeGreaterThan(5);for(const [at,dark,ready] of fetched){expect(ready,at).toBe(true);expect(dark,at).toBeLessThan(30);}}
 return seen;
}
it('nobody holds on to a place in the queue that the next one has taken',async()=>{
 const {StadiumPyroScene}=await import('../src/nye/stadium-pyro-scene'),scene=await StadiumPyroScene.create(new FakeEl() as never,initialStadiumPyro(0),()=>{}) as unknown as {crew:Person[];gate:{ticket():number;done():void};lineUp(a:Person,turn:number):Generator<void,void,number>};
 const late=scene.crew[9],next=scene.crew[6],gate=scene.gate;gate.ticket();const turn=gate.ticket();
 // The next one already stands where the late one is going; then the line moves up and it is the late one's turn.
 next.root.position.set(VAN.x+2.2,0,-34.4);late.root.position.set(VAN.x+2.2,0,-31.4);const script=scene.lineUp(late,turn);let r=script.next(),t=0;
 for(;t<4&&!r.done;t+=DT)r=script.next(DT);expect(r.done).toBe(false);gate.done();for(;t<14&&!r.done;t+=DT)r=script.next(DT);expect(r.done,'off to the ramp').toBe(true);
});
it('a cut leaves everybody where that save would have put them, and the work goes on from there',async()=>{
 const {StadiumPyroScene}=await import('../src/nye/stadium-pyro-scene');let s:StadiumPyroState={...initialStadiumPyro(0),hands:true};const open=async(s:StadiumPyroState)=>await StadiumPyroScene.create(new FakeEl() as never,s,id=>{s=finishTask(s,id,false);}) as unknown as Inside;
 const scene=await open(s);for(const t of openTasks(s).slice(0,3))scene.begin(t);for(let t=0;t<9;t+=DT){scene.time+=DT;scene.advance(DT);}expect(scene.idle).toBe(false);
 for(const t of openTasks(s).slice(0,4))s=finishTask(s,t.id,false);scene.cut(s);const fresh=await open(s);expect(scene.idle).toBe(true);expect(scene.claimed).toEqual([]);expect(scene.loaded.size).toBe(0);
 scene.crew.forEach((a,i)=>expect(a.root.position.distanceTo(fresh.crew[i].root.position)).toBeLessThan(.01));for(const [id,k] of scene.kit)expect(k.position.distanceTo(fresh.kit.get(id)!.position),id).toBeLessThan(.01);
});
it('somebody fits through between the crew who have gathered',()=>{
 const at=Array.from({length:FLAMES},(_,i)=>gatherAt(i));at.forEach((a,i)=>at.slice(i+1).forEach(b=>expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeGreaterThan(2*ROOM)));
});
for(const how of ['whole','next','hands','cuts'] as const)it(how+': nobody through anybody or anything, nobody faster than a walk',async()=>{
 const seen=await shift(how,process.env.PYRO_TO);let total=0;
 for(const [k,o] of Object.entries(seen)){total+=o.seconds;if(process.env.PYRO)process.stderr.write('> '+k+' '+o.seconds.toFixed(0)+'s near '+o.near.toFixed(2)+' ('+o.nearAt+') fast '+o.fast.toFixed(2)+' ('+o.fastAt+') kit '+o.kit.toFixed(2)+' ('+o.kitAt+') units '+o.units.toFixed(2)+' ('+o.unitsAt+') mat '+o.mat.toFixed(2)+' ('+o.matAt+') up '+o.up.toFixed(2)+' ('+o.upAt+') solid '+o.solid+' '+o.solidAt+'\n');}
 if(process.env.PYRO)process.stderr.write('> '+how+' total '+total.toFixed(0)+'\n');
 for(const [k,o] of Object.entries(seen)){expect.soft(o.fast,k+' speed '+o.fastAt).toBeLessThan(1.67);expect.soft(o.near,k+' people '+o.nearAt).toBeGreaterThan(.5);expect.soft(o.kit,k+' person in unit '+o.kitAt).toBeGreaterThan(.45);expect.soft(o.units,k+' units '+o.unitsAt).toBeGreaterThan(.55);expect.soft(o.mat,k+' mat '+o.matAt).toBeGreaterThan(.3);expect.soft(o.up,k+' step '+o.upAt).toBeLessThan(.05);expect.soft(o.solid,k+' '+o.solidAt).toBe(0);}
});
