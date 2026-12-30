import {PIT_VARIANT_BY_ID,PIT_DOLLY_VISUAL} from './pit-variant-kit';
/** Fictional game plans, stock tokens and crew coordination only. These are
 * not event engineering drawings, load instructions or real safety sign-off. */
export type ArenaKind='pit-straight-1m'|'pit-angle-45'|'pit-angle-22p5'|'pit-angle-11p25'|'pit-angle-5p63'|'pit-reverse-angle'|'pit-flexible'|'pit-gate-1m'|'pit-cable-gate'|'pit-snake-gate'|'pit-gate-2m'|'pit-mega-exit'|'pit-end-left'|'pit-end-right'|'pit-g3-black-1m'|'pit-straight-half-silver'|'pit-g3-black-half'|'pit-reverse-22p5'|'pit-snake-runner'|'pit-wedge-5p5'|'pit-vario-30'|'pit-vario-reverse-30'|'pit-flex-60'|'pit-flex-reverse-60';
export type QueueKind='queue-belt-chrome-black'|'queue-belt-chrome-red';
export type LogisticsKind='mojo'|'shield-high'|'shield-low'|'shield-person'|'shield-vehicle'|ArenaKind|QueueKind;
export type LogisticsTurn=0|1|2|3;
export type LogisticsSlot={id:string;kind:LogisticsKind;x:number;z:number;turn:LogisticsTurn;label:string;yaw?:number;requires?:readonly string[]};
export type LogisticsJob={id:string;title:string;description:string;truck:'Rigid'|'Artic';slots:readonly LogisticsSlot[];prerequisite?:string;thumbnail:string;mode?:'arena'|'queue';survey?:true};
const slot=(id:string,kind:LogisticsKind,x:number,z:number,turn:0|1,label:string):LogisticsSlot=>({id,kind,x,z,turn,label});
const pit=(id:string,x:number,z:number,turn:0|1=0,label='Front run')=>slot(id,'mojo',x,z,turn,label);
const LEGACY_JOBS:readonly LogisticsJob[]=[
 {id:'pit-stillage',title:'Stage Barriers · The Pit Team',description:'Rigid delivery · paired carry · hardware · complete strike',truck:'Rigid',thumbnail:'mojo-front-barrier',slots:[pit('A1',-.75,-1.8),pit('A2',.75,-1.8),pit('A3',2.25,-1.8),pit('A4',3.75,-1.8)]},
 {id:'surge-stillage',title:'Stage Barriers · Stadium Surge Run',description:'Artic delivery · read both runs and the return drawing',truck:'Artic',thumbnail:'mojo-front-barrier',prerequisite:'pit-stillage',slots:[pit('A1',-.75,-2.2),pit('A2',.75,-2.2),pit('A3',2.25,-2.2),pit('A4',3.75,-2.2),pit('B1',-.75,.6,0,'Surge run'),pit('B2',.75,.6,0,'Surge run'),pit('B3',3.75,.6,0,'Surge run'),pit('C1',4.5,-1.45,1,'Return')]},
 {id:'shield-stillage',title:'SteelShield · Festival Perimeter',description:'Own crew · forklift on the back of the lorry · solid panels',truck:'Rigid',thumbnail:'steelshield-panel-high',slots:[slot('A1','shield-high',-1.3,-2.9,0,'Perimeter'),slot('A2','shield-vehicle',1.7,-2.9,0,'Vehicle gate'),slot('A3','shield-high',4.7,-2.9,0,'Perimeter'),{...slot('B1','shield-low',5.9,-1.7,1,'Return'),yaw:-Math.PI/2},{...slot('B2','shield-person',5.9,.1,1,'Pedestrian gate'),yaw:-Math.PI/2},{...slot('B3','shield-low',5.9,1.9,1,'Return'),yaw:-Math.PI/2}]},
];
const gateKinds:readonly LogisticsKind[]=['pit-gate-1m','pit-cable-gate','pit-snake-gate','pit-gate-2m','pit-mega-exit','pit-snake-runner'];
export const gateCargo=(job:LogisticsJob)=>job.mode==='arena'?job.slots.filter(s=>gateKinds.includes(s.kind)):[];
export const foldedCargo=(job:LogisticsJob)=>job.mode==='arena'?job.slots.filter(s=>!gateKinds.includes(s.kind)):[];
export const isSeparateGate=(job:LogisticsJob,kind:LogisticsKind)=>job.mode==='arena'&&gateKinds.includes(kind);
export const logisticsHardware=(job:LogisticsJob,kind:LogisticsKind)=>job.mode==='queue'?0:job.mode==='arena'&&gateKinds.includes(kind)?2:1;
export const totalHardware=(job:LogisticsJob)=>job.slots.reduce((sum,s)=>sum+logisticsHardware(job,s.kind),0);
const radians=Math.PI/180;
/** Chain uses the authored two-facet game centreline, not an engineering drawing. */
export function arenaRun(prefix:string,kinds:readonly ArenaKind[],x:number,z:number,heading:number,label:string,requirements:Record<number,readonly string[]>={}):LogisticsSlot[]{
 const result:LogisticsSlot[]=[];let tangent=heading*radians;
 for(const [i,kind] of kinds.entries()){
  const spec=PIT_VARIANT_BY_ID[kind],bend=(spec.angleDeg??0)*radians,width=spec.nominalWidth??1,yaw=-(tangent+bend/2),chord=width*Math.cos(bend/2);
  const cx=x+Math.cos(yaw)*chord/2,cz=z-Math.sin(yaw)*chord/2;
  const turn=((Math.round(yaw/(Math.PI/2))%4+4)%4) as LogisticsTurn;
  result.push({id:prefix+(i+1),kind,x:cx,z:cz,turn,yaw,label,...requirements[i]?{requires:requirements[i]}:{}});
  x+=Math.cos(yaw)*chord;z-=Math.sin(yaw)*chord;tangent+=bend;
 }
 return result;
}
const ARENA_JOBS:readonly LogisticsJob[]=[
 {id:'arena-dolly',title:'Arena · Nine on the Dolly',description:'Nine folded sections · read a shallow curved pit drawing · full return',truck:'Rigid',mode:'arena',thumbnail:'pit-dolly-loaded',slots:arenaRun('A',['pit-end-left','pit-straight-1m','pit-angle-5p63','pit-straight-1m','pit-angle-11p25','pit-straight-1m','pit-angle-22p5','pit-straight-1m','pit-end-right'],-1.8,-1.8,-10,'Curved front run')},
 {id:'arena-corner',title:'Arena · The Corner & Access Gate',description:'45° corner · reverse and flexible panels · separate gate load and return',truck:'Artic',mode:'arena',thumbnail:'pit-angle-45',prerequisite:'arena-dolly',slots:[...arenaRun('A',['pit-end-left','pit-straight-1m','pit-angle-45','pit-straight-1m','pit-reverse-angle','pit-flexible','pit-gate-1m','pit-end-right'],-1.5,-1.9,-20,'Access return',{7:['A7']}),...arenaRun('B',['pit-straight-1m','pit-straight-1m'],2.9,2.6,180,'Second line')]},
 {id:'arena-stadium',title:'Arena · Stadium Gate & Surge Drawing',description:'Two separate drawn runs · snake gate and 2m access · gate-first dependency choice',truck:'Artic',mode:'arena',thumbnail:'pit-snake-gate',prerequisite:'arena-corner',slots:[...arenaRun('A',['pit-end-left','pit-angle-22p5','pit-gate-2m','pit-angle-11p25','pit-straight-1m','pit-end-right'],-1.7,-2.1,-15,'Stage run',{4:['A3'],5:['A3']}),...arenaRun('B',['pit-end-left','pit-reverse-angle','pit-snake-gate','pit-angle-5p63','pit-end-right'],-1.3,2.2,0,'Surge run',{3:['B3'],4:['B3']})]},
 {id:'reception-queue',title:'Reception · Velvet Route',description:'Indoor arrival · black and red retractable belt posts · match the floor drawing',truck:'Rigid',mode:'queue',thumbnail:'queue-belt-chrome-red',slots:[{id:'Q1',kind:'queue-belt-chrome-black',x:-.9,z:-1.9,turn:0,label:'Reception queue'},{id:'Q2',kind:'queue-belt-chrome-black',x:.68,z:-1.9,turn:0,label:'Reception queue'},{id:'Q3',kind:'queue-belt-chrome-black',x:2.26,z:-1.9,turn:0,label:'Queue corner'},{id:'Q4',kind:'queue-belt-chrome-red',x:2.26,z:.1,turn:2,label:'VIP line'},{id:'Q5',kind:'queue-belt-chrome-red',x:.68,z:.1,turn:2,label:'VIP line'},{id:'Q6',kind:'queue-belt-chrome-red',x:-.9,z:.1,turn:2,label:'Queue turn'}]},
 {id:'arena-cable',title:'Arena · Cable Entry Drawing',description:'Nine folded sections · separate cable-entry gate and virtual cable approach · full return',truck:'Artic',mode:'arena',thumbnail:'pit-cable-gate',prerequisite:'arena-stadium',slots:[...arenaRun('A',['pit-end-left','pit-straight-1m','pit-cable-gate','pit-straight-1m','pit-angle-11p25','pit-end-right'],-1.8,-2.1,-8,'Cable entry run',{3:['A3'],4:['A3']}),...arenaRun('B',['pit-end-left','pit-straight-1m','pit-straight-1m','pit-end-right'],-1.4,2.6,0,'Second drawn run')]},
 {id:'arena-mega-exit',title:'Arena · Emergency Vehicle Access',description:'Wide double gate · separate carrier · match the fictional drawing and return all stock',truck:'Artic',mode:'arena',thumbnail:'pit-mega-exit',prerequisite:'arena-cable',slots:[...arenaRun('A',['pit-end-left','pit-straight-1m','pit-mega-exit','pit-straight-1m','pit-end-right'],-2.4,-2.2,0,'Vehicle access run',{3:['A3'],4:['A3']}),...arenaRun('B',['pit-end-left','pit-straight-1m','pit-angle-5p63','pit-straight-1m','pit-end-right'],-1.4,2.5,0,'Second drawn run')]},
 {id:'arena-mixed-finish',title:'Arena · Mix and Match Pit',description:'Black and silver, half sections and narrow Snake Runner · read both drawings',truck:'Artic',mode:'arena',thumbnail:'pit-g3-black-1m',prerequisite:'arena-mega-exit',slots:[...arenaRun('A',['pit-end-left','pit-g3-black-1m','pit-g3-black-half','pit-snake-runner','pit-straight-half-silver','pit-reverse-22p5','pit-end-right'],-1.8,-2.1,0,'Mixed finish front',{4:['A4'],5:['A4']}),...arenaRun('B',['pit-end-left','pit-wedge-5p5','pit-end-right'],-1.2,2.5,0,'Wedge run')]},
 {id:'arena-vario-flex',title:'Arena · Vario & Flex Drawing',description:'Four distinct game angle presets · match the drawn bends and return every section',truck:'Artic',mode:'arena',thumbnail:'pit-vario-30',prerequisite:'arena-mixed-finish',slots:[...arenaRun('A',['pit-end-left','pit-vario-30','pit-flex-reverse-60','pit-vario-reverse-30','pit-end-right'],-1.8,-2.1,0,'Hinged corner run'),...arenaRun('B',['pit-end-left','pit-flex-60','pit-g3-black-1m','pit-end-right'],-1.7,2.1,0,'Footplate-free run')]},
 {id:'festival-drawing-pit',title:'Festival · Main Stage Barrier Drawing',description:'Read three fictional runs · count the kit · artic delivery · two cable-entry gates · full return',truck:'Artic',mode:'arena',survey:true,thumbnail:'pit-cable-gate',slots:[...arenaRun('A',['pit-end-left','pit-straight-1m','pit-cable-gate','pit-straight-1m','pit-end-right'],-.78,-2.3,0,'Stage drawing'),...arenaRun('B',['pit-end-left','pit-cable-gate','pit-straight-1m','pit-end-right'],.22,1.15,0,'FOH drawing'),...arenaRun('C',['pit-angle-45','pit-gate-1m','pit-reverse-angle'],4.7,-.95,70,'Side return')]},
];
export const LOGISTICS_JOBS:readonly LogisticsJob[]=[...LEGACY_JOBS,...ARENA_JOBS];
export const LOGISTICS_NAMES:Record<LogisticsKind,string>={'mojo':'Stage barrier section','shield-high':'High solid panel','shield-low':'Low solid panel','shield-person':'Pedestrian gate','shield-vehicle':'Vehicle gate','pit-straight-1m':'Straight 1m','pit-angle-45':'45° angle','pit-angle-22p5':'22.5° angle','pit-angle-11p25':'11.25° angle','pit-angle-5p63':'5.63° angle','pit-reverse-angle':'Reverse angle','pit-flexible':'Flexible angle','pit-gate-1m':'1m access gate','pit-cable-gate':'Cable-entry gate','pit-snake-gate':'Snake gate','pit-gate-2m':'2m access gate','pit-mega-exit':'Mega Exit double gate','pit-end-left':'Left end','pit-end-right':'Right end','pit-g3-black-1m':'Black G3 1m','pit-straight-half-silver':'Silver half','pit-g3-black-half':'Black G3 half','pit-reverse-22p5':'Reverse 22.5°','pit-snake-runner':'Snake Runner','pit-wedge-5p5':'5.5° wedge','pit-vario-30':'Vario +30°','pit-vario-reverse-30':'Vario −30°','pit-flex-60':'Flex +60°','pit-flex-reverse-60':'Flex −60°','queue-belt-chrome-black':'Black belt module','queue-belt-chrome-red':'Red belt module'};
export const LOGISTICS_MODELS:Record<LogisticsKind,string>={'mojo':'pit-straight-1m','shield-high':'steelshield-panel-high','shield-low':'steelshield-panel-low','shield-person':'steelshield-pedestrian-gate','shield-vehicle':'steelshield-vehicle-gate','pit-straight-1m':'pit-straight-1m','pit-angle-45':'pit-angle-45','pit-angle-22p5':'pit-angle-22p5','pit-angle-11p25':'pit-angle-11p25','pit-angle-5p63':'pit-angle-5p63','pit-reverse-angle':'pit-reverse-angle','pit-flexible':'pit-flexible','pit-gate-1m':'pit-gate-1m','pit-cable-gate':'pit-cable-gate','pit-snake-gate':'pit-snake-gate','pit-gate-2m':'pit-gate-2m','pit-mega-exit':'pit-mega-exit','pit-end-left':'pit-end-left','pit-end-right':'pit-end-right','pit-g3-black-1m':'pit-g3-black-1m','pit-straight-half-silver':'pit-straight-half-silver','pit-g3-black-half':'pit-g3-black-half','pit-reverse-22p5':'pit-reverse-22p5','pit-snake-runner':'pit-snake-runner','pit-wedge-5p5':'pit-wedge-5p5','pit-vario-30':'pit-vario-30','pit-vario-reverse-30':'pit-vario-reverse-30','pit-flex-60':'pit-flex-60','pit-flex-reverse-60':'pit-flex-reverse-60','queue-belt-chrome-black':'queue-belt-chrome-black','queue-belt-chrome-red':'queue-belt-chrome-red'};
export const logisticsWidth=(k:LogisticsKind)=>({'mojo':1.5,'shield-high':2.4,'shield-low':2.4,'shield-person':1.2,'shield-vehicle':3.6,'pit-gate-2m':2,'pit-mega-exit':4.37,'pit-straight-half-silver':.5,'pit-g3-black-half':.5,'pit-wedge-5p5':.46,'pit-end-left':.68,'pit-end-right':.68,'queue-belt-chrome-black':1.56,'queue-belt-chrome-red':1.56} as Partial<Record<LogisticsKind,number>>)[k]??1;
export const slotYaw=(s:LogisticsSlot)=>s.yaw??s.turn*Math.PI/2;
export const logisticsTurnLabel=(job:LogisticsJob,turn:LogisticsTurn)=>job.mode?['→','↑','←','↓'][turn]:turn?'↕':'↔';
export type SurveyCounts=Partial<Record<LogisticsKind,number>>;
export const surveyKinds=(job:LogisticsJob)=>[...new Set(job.slots.map(s=>s.kind))];
export const surveyCorrect=(job:LogisticsJob,counts:SurveyCounts)=>surveyKinds(job).every(k=>(counts[k]??0)===job.slots.filter(s=>s.kind===k).length);
export type LogisticsPhase='survey'|'delivery'|'gate-delivery'|'pair'|'build'|'collect'|'gate-collect'|'inspect'|'show'|'strike-delivery'|'gate-return'|'strike'|'dispatch'|'gate-dispatch'|'complete';
export type LogisticsState={phase:LogisticsPhase;placed:readonly string[];installed:readonly string[];bolts:number;active:string|null;kind:LogisticsKind|null;turn:LogisticsTurn;crew:boolean;mistakes:number;handover:boolean;megaOpen?:boolean;surveyCounts?:SurveyCounts};
export const newLogisticsState=(job?:LogisticsJob):LogisticsState=>({phase:job?.survey?'survey':'delivery',placed:[],installed:[],bolts:0,active:null,kind:null,turn:0,crew:false,mistakes:0,handover:false,...job?.survey?{surveyCounts:{}}:{}});
export type LogisticsAction={type:'count';kind:LogisticsKind;delta:1|-1}|{type:'survey-confirm'}|{type:'delivery';truck:'Rigid'|'Artic'}|{type:'pair';members:1|2}|{type:'select';kind:LogisticsKind}|{type:'rotate'}|{type:'deselect'}|{type:'fit';slot:string}|{type:'bolt';count?:number}|{type:'collect'}|{type:'gate-transport'}|{type:'inspect';matches:boolean}|{type:'vehicle-gate';open:boolean}|{type:'close'}|{type:'return-rack'}|{type:'unbolt';slot:string}|{type:'return'}|{type:'dispatch'};
export const remainingStock=(job:LogisticsJob,s:LogisticsState,k:LogisticsKind)=>job.slots.filter(p=>p.kind===k&&!s.placed.includes(p.id)).length;
export function logisticsStep(job:LogisticsJob,s:LogisticsState,a:LogisticsAction):{state:LogisticsState;issue?:string}{
 const fail=(issue:string)=>({state:{...s,mistakes:s.mistakes+1},issue});
 const accept=(p:Partial<LogisticsState>)=>({state:{...s,...p}});
 if(job.survey&&s.phase==='survey'){
  if(a.type==='count'&&surveyKinds(job).includes(a.kind)&&(a.delta===1||a.delta===-1)){const n=(s.surveyCounts?.[a.kind]??0)+a.delta;if(n<0||n>job.slots.length)return fail('Count must be within the game drawing.');return accept({surveyCounts:{...s.surveyCounts,[a.kind]:n}});}
  if(a.type==='survey-confirm')return surveyCorrect(job,s.surveyCounts??{})?accept({phase:'delivery'}):fail('One or more kit counts do not match the drawing. Check each symbol across all three runs.');
  return fail('Count the drawing kit and confirm the manifest first.');
 }
 if(job.survey&&s.phase==='delivery'&&!surveyCorrect(job,s.surveyCounts??{}))return fail('Confirm the drawing kit before receiving the truck.');
 if(s.phase==='delivery'&&a.type==='delivery')return foldedCargo(job).length>PIT_DOLLY_VISUAL.capacity?fail('Dolly stock exceeds this game carrier capacity.'):a.truck===job.truck?accept({phase:gateCargo(job).length?'gate-delivery':'pair',bolts:totalHardware(job)}):fail('Read the manifest. This is the wrong delivery vehicle.');
 if(s.phase==='gate-delivery'&&a.type==='gate-transport')return accept({phase:'pair'});
 if(s.phase==='gate-collect'&&a.type==='gate-transport')return accept({phase:'inspect'});
 if(s.phase==='gate-return'&&a.type==='gate-transport')return accept({phase:'strike'});
 if(s.phase==='gate-dispatch'&&a.type==='gate-transport')return accept({phase:'complete'});
 if(s.phase==='pair'&&a.type==='pair')return a.members===2?accept({phase:'build',crew:true}):fail('This game requires both crew members. Wait for the second.');
 if(s.phase==='build'){
  if(a.type==='select'&&!s.active)return remainingStock(job,s,a.kind)>0?accept({kind:a.kind,turn:0}):fail('That kit is not in the stillage.');
  if(a.type==='deselect'&&!s.active)return accept({kind:null,turn:0});
  if(a.type==='rotate'&&s.kind&&!s.active)return accept({turn:((s.turn+1)%(job.mode?4:2)) as LogisticsTurn});
  if(a.type==='fit'&&s.kind&&!s.active){
   const target=job.slots.find(t=>t.id===a.slot);
   if(!target||s.placed.includes(target.id))return fail('Choose an empty numbered drawing bay.');
   if(target.kind!==s.kind)return fail('Wrong part for this drawing bay. Check the plan.');
   if(target.turn!==s.turn)return fail('Turn the part to match the arrow on the plan.');
   if(target.requires?.some(id=>!s.installed.includes(id)))return fail('The plan calls for '+target.requires.join(' and ')+' before this bay.');
   if(!s.crew)return fail('Wait for both crew members.');
   return accept({placed:[...s.placed,target.id],active:target.id,kind:null});
  }
  if(a.type==='bolt'&&s.active){
   const part=job.slots.find(p=>p.id===s.active)!;const count=logisticsHardware(job,part.kind);
   if((a.count??1)!==count||s.bolts<count)return fail('Check the drawing hardware count for this game part.');
   const installed=[...s.installed,s.active];
   return accept({installed,bolts:s.bolts-count,active:null,phase:installed.length===job.slots.length?'collect':'build'});
  }
 }
 if(s.phase==='collect'&&a.type==='collect')return accept({phase:gateCargo(job).length?'gate-collect':'inspect'});
 if(s.phase==='inspect'&&a.type==='inspect')return a.matches&&s.installed.length===job.slots.length&&s.bolts===0?accept({phase:'show',handover:true}):fail('The game drawing and complete kit list must match before handover.');
 if(s.phase==='show'&&a.type==='vehicle-gate'&&job.slots.some(p=>p.kind==='pit-mega-exit'&&s.installed.includes(p.id)))return accept({megaOpen:a.open});
 if(s.phase==='show'&&a.type==='close')return s.megaOpen?fail('Close the virtual vehicle gate before strike.'):accept({phase:'strike-delivery'});
 if(s.phase==='strike-delivery'&&a.type==='return-rack')return accept({phase:gateCargo(job).length?'gate-return':'strike'});
 if(s.phase==='strike'){
  if(a.type==='unbolt'&&!s.active){
   if(a.slot!==s.installed.at(-1))return fail('Follow the reverse game build list; choose its last numbered entry.');
   return accept({installed:s.installed.slice(0,-1),active:a.slot,bolts:s.bolts+logisticsHardware(job,job.slots.find(p=>p.id===a.slot)!.kind)});
  }
  if(a.type==='return'&&s.active)return accept({placed:s.placed.filter(id=>id!==s.active),active:null,phase:s.placed.length===1?'dispatch':'strike'});
 }
 if(s.phase==='dispatch'&&a.type==='dispatch'&&s.placed.length===0&&s.bolts===totalHardware(job)&&s.handover)return accept({phase:gateCargo(job).length?'gate-dispatch':'complete'});
 return fail('Finish the current game task first.');
}
/** What the crew do next when they have the job: always the right thing, in the order of the drawing. */
export function crewNext(job:LogisticsJob,s:LogisticsState):LogisticsAction|null{
 switch(s.phase){
  case 'survey':for(const kind of surveyKinds(job)){const want=job.slots.filter(t=>t.kind===kind).length,n=s.surveyCounts?.[kind]??0;if(n!==want)return {type:'count',kind,delta:n<want?1:-1};}return {type:'survey-confirm'};
  case 'delivery':return {type:'delivery',truck:job.truck};
  case 'gate-delivery':case 'gate-collect':case 'gate-return':case 'gate-dispatch':return {type:'gate-transport'};
  case 'pair':return {type:'pair',members:2};
  case 'build':{
   if(s.active)return {type:'bolt',count:logisticsHardware(job,job.slots.find(t=>t.id===s.active)!.kind)};
   const slot=job.slots.find(t=>!s.placed.includes(t.id)&&!t.requires?.some(id=>!s.installed.includes(id)));if(!slot)return null;
   if(s.kind!==slot.kind)return {type:'select',kind:slot.kind};return s.turn!==slot.turn?{type:'rotate'}:{type:'fit',slot:slot.id};
  }
  case 'collect':return {type:'collect'};
  case 'inspect':return {type:'inspect',matches:true};
  case 'show':return s.megaOpen?{type:'vehicle-gate',open:false}:{type:'close'};
  case 'strike-delivery':return {type:'return-rack'};
  case 'strike':return s.active?{type:'return'}:{type:'unbolt',slot:s.installed.at(-1)!};
  case 'dispatch':return {type:'dispatch'};
  default:return null;
 }
}
/** One of these is one "next move": choosing and turning a part belongs to carrying it. */
export const crewMove=(s:LogisticsState)=>[s.phase,s.active,s.placed.length,s.installed.length].join();
export const LOGISTICS_SAVE='loadout.barrier-logistics.v1';
const validPhase=(v:unknown):v is LogisticsPhase=>typeof v==='string'&&['survey','delivery','gate-delivery','pair','build','collect','gate-collect','inspect','show','strike-delivery','gate-return','strike','dispatch','gate-dispatch','complete'].includes(v);
function normaliseState(job:LogisticsJob,raw:unknown):LogisticsState|null{
 if(!raw||typeof raw!=='object')return null;
 const s=raw as LogisticsState, ids=job.slots.map(p=>p.id), validList=(v:unknown):v is string[]=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(id=>ids.includes(id));
 if(!validPhase(s.phase)||!validList(s.placed)||!validList(s.installed)||!s.installed.every(id=>s.placed.includes(id))||(s.active!==null&&!s.placed.includes(s.active))||!Number.isInteger(s.bolts)||s.bolts<0||s.bolts>totalHardware(job)||!Number.isInteger(s.mistakes)||s.mistakes<0||typeof s.crew!=='boolean'||typeof s.handover!=='boolean'||(!Number.isInteger(s.turn)||s.turn<0||s.turn>(job.mode?3:1))||(s.kind!==null&&!job.slots.some(p=>p.kind===s.kind)))return null;
 if(s.megaOpen!==undefined&&typeof s.megaOpen!=='boolean')return null;
 if(s.megaOpen&&(s.phase!=='show'||!job.slots.some(p=>p.kind==='pit-mega-exit'&&s.installed.includes(p.id))))return null;
 if(job.survey){
  const c=s.surveyCounts;if(!c||typeof c!=='object'||Array.isArray(c)||Object.entries(c).some(([k,n])=>!surveyKinds(job).includes(k as LogisticsKind)||!Number.isInteger(n)||n<0||n>ids.length))return null;
  if(s.phase==='survey'||s.phase==='delivery'){if(s.placed.length||s.installed.length||s.active!==null||s.kind!==null||s.bolts!==0||s.crew||s.handover)return null;if(s.phase==='delivery'&&!surveyCorrect(job,c))return null;return s;}
  if(!surveyCorrect(job,c))return null;
 }else{if(s.phase==='survey'||s.surveyCounts!==undefined)return null;if(s.phase==='delivery')return newLogisticsState();}
 if(s.bolts+s.installed.reduce((n,id)=>n+logisticsHardware(job,job.slots.find(p=>p.id===id)!.kind),0)!==totalHardware(job)||s.placed.length!==s.installed.length+(s.active?1:0)||(s.active!==null&&s.installed.includes(s.active)))return null;
 if(['pair','gate-delivery'].includes(s.phase)&&(s.placed.length||s.crew||s.handover))return null;
 if(!['pair','gate-delivery'].includes(s.phase)&&!s.crew)return null;
 if(['collect','gate-collect','inspect','show','strike-delivery','gate-return'].includes(s.phase)&&(s.placed.length!==ids.length||s.active!==null))return null;
 if(['show','strike-delivery','gate-return','strike','dispatch','gate-dispatch','complete'].includes(s.phase)!==s.handover)return null;
 if(['dispatch','gate-dispatch','complete'].includes(s.phase)&&s.placed.length)return null;
 if(s.phase==='build'&&s.placed.length===ids.length&&!s.active)return null;
 if(['gate-delivery','gate-collect','gate-return','gate-dispatch'].includes(s.phase)&&!gateCargo(job).length)return null;
 if(job.mode==='arena'&&s.installed.some((id,i)=>job.slots.find(p=>p.id===id)?.requires?.some(need=>!s.installed.slice(0,i).includes(need))))return null;
 return s;
}
const storeKey=(id:string)=>LOGISTICS_SAVE+'.'+id;
export function readLogistics(job:LogisticsJob,storage:Pick<Storage,'getItem'>=localStorage):LogisticsState{
 try{return normaliseState(job,JSON.parse(storage.getItem(storeKey(job.id))||'null'))??newLogisticsState(job);}catch{return newLogisticsState(job);}
}
export function writeLogistics(job:LogisticsJob,s:LogisticsState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(storeKey(job.id),JSON.stringify(s));if(s.phase==='complete')storage.setItem(storeKey(job.id)+'.complete','true');}catch{/* private mode */}}
export function logisticsDone(storage:Pick<Storage,'getItem'>=localStorage){return LOGISTICS_JOBS.filter(j=>{try{return storage.getItem(storeKey(j.id)+'.complete')==='true'||readLogistics(j,storage).phase==='complete';}catch{return false;}}).map(j=>j.id);}
export function logisticsUnlocked(job:LogisticsJob,storage:Pick<Storage,'getItem'>=localStorage){return !job.prerequisite||logisticsDone(storage).includes(job.prerequisite);}
