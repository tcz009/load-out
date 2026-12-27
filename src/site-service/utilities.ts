/** Site utilities: tanks, taps, hoses, red cans and towed bowsers. Pure rules; no walking, driving, timing, drawing or saving.
 * Every order goes begin -> (step or pour) -> finish, or cancel. Water and fuel never mix and nothing appears from nowhere.
 * Fictional game litres and layouts; not plumbing, fuel or towing guidance. */
import {CAN_FILL,CAN_SLOTS,CREW,PIECES,REEL,SOLIDS,SWINGS,TOW,UNITS,type CrewSpot,type Service,type UtilitySolid} from './utilities-data';
import {JOIN,crosses,endAt,flow,follow,joinedTo,metres,misfit,pieceEnd,turn,unitEnd,type Lane,type Lines,type Piece,type PieceKind,type Pose,type Run,type Tap,type UnitKind} from './utility-lines';
export type CanAt={in:'rack';rack:string;slot:number}|{in:'fill';unit:string}|{in:'hands';crew:string}|{in:'floor'};
export type Unit={id:string;kind:UnitKind;pose:Pose;parts:Record<string,boolean>;level:number;/** vehicle pulling it */towedBy?:string;/** fuel cans only */at?:CanAt};
export type Order=
 |{do:'set';unit:string;part:string;on:boolean;crew:string}
 |{do:'park';unit:string;crew:string}
 |{do:'hitch';unit:string;vehicle:string;crew:string}
 |{do:'lay';reel:string;from:string;to:string;run:Run;crew:string}
 |{do:'wind';reel:string;from:string;crew:string}
 |{do:'add';kind:PieceKind;mirror?:boolean;on:string;crew:string}
 |{do:'lift-piece';piece:string;crew:string}
 |{do:'join';from:string;to:string;crew:string}
 |{do:'branch';piece:string;on:boolean;crew:string}
 |{do:'fill';from:string;/** a unit, a machine, or 'drain' */to:string;crew:string}
 |{do:'carry';unit:string;to:Pose;crew:string[]}
 |{do:'take-can';can:string;crew:string}
 |{do:'put-can';can:string;to:Exclude<CanAt,{in:'hands'}>;crew:string}
 |{do:'drink';stand:string;tap:number;guest:string};
export type Job={id:string;order:Order;/** whole pieces laid or wound so far */steps:number;/** game litres moved so far */moved:number};
export type Tuning={/** furthest a filling hose stretches, metres */fillReach:number;/** game litres in one guest's bottle */drink:number;/** visible routed water connection required for this game shift */requireFillConnection?:boolean};
/** Adjustable game defaults, not real quantities. */
export const TUNING:Tuning={fillReach:4,drink:1};
export type Site={units:Record<string,Unit>;lines:Lines;reels:Record<string,{left:number}>;/** loose pipe in stock */pipes:Partial<Record<PieceKind,number>>;/** generators and other things that burn fuel */machines:Record<string,{level:number;max:number;x:number;z:number}>;lanes:Lane[];/** cable ramps, which let hose cross a lane */ramps:Lane[];jobs:Record<string,Job>;/** from the mains or a tanker, and gone for good */drawn:Record<Service,number>;used:Record<Service,number>;tuning:Tuning;next:number};
export type Result={site:Site;refused:string|null;id?:string;moved?:number};
/** The kit's shared action for each order, which chooses the crew animation. */
export const ORDER_VERB={set:'switch',park:'hitch',hitch:'hitch',lay:'lay',wind:'lay',add:'connect','lift-piece':'collect',join:'connect',branch:'switch',fill:'fill',carry:'carry','take-can':'take','put-can':'put',drink:'serve'} as const satisfies Record<Order['do'],string>;

export const newSite=(p:Partial<Pick<Site,'lanes'|'ramps'|'pipes'|'machines'>>&{tuning?:Partial<Tuning>}={}):Site=>{const {tuning,...rest}=structuredClone(p);return {lanes:[],ramps:[],pipes:{},machines:{},...rest,units:{},lines:{pieces:{},joins:[]},reels:{},jobs:{},drawn:{water:0,fuel:0},used:{water:0,fuel:0},tuning:{...TUNING,...tuning},next:1};};
/** Bring an item to site. Anything already in it counts as drawn, so the books always balance. */
export function arrive(site:Site,id:string,kind:UnitKind,pose:Pose,o:{level?:number;towedBy?:string;at?:CanAt}={}):Site{
 if(site.units[id])throw new Error('Already on site: '+id);const s=structuredClone(site),i=UNITS[kind],level=Math.min(i.max??0,Math.max(0,o.level??0));
 s.units[id]={id,kind,pose,parts:Object.fromEntries(Object.keys(i.parts).map(p=>[p,(p==='stand'&&!o.towedBy)||p==='pin'])),level,...(o.towedBy?{towedBy:o.towedBy}:{}),...(kind==='fuel-can'?{at:o.at??{in:'floor' as const}}:{})};s.drawn[i.service]+=level;return s;
}
export const addReel=(site:Site,id:string):Site=>({...structuredClone(site),reels:{...structuredClone(site.reels),[id]:{left:REEL.metres}}});
/** A tanker tops up the depot. */
export function tanker(site:Site,depot:string,litres:number):Result{const u=site.units[depot];if(!u||u.kind!=='fuel-depot')return no(site,'The tanker only fills the depot.');const s=structuredClone(site),n=Math.min(Math.max(0,litres),UNITS[u.kind].max!-u.level);s.units[depot].level+=n;s.drawn.fuel+=n;return {site:s,refused:null,moved:n};}

const no=(site:Site,refused:string):Result=>({site,refused});
const mains=(u:Unit)=>UNITS[u.kind].max===null;
const taps=(s:Site):Record<string,Tap>=>Object.fromEntries(Object.values(s.units).map(u=>[u.id,{kind:u.kind,pose:u.pose,parts:u.parts,stocked:mains(u)||u.level>0}]));
/** Which stands have water now, and where it is running out on the ground. */
export const water=(s:Site)=>flow(s.lines,taps(s));
export const lineEnd=(s:Site,ref:string)=>endAt(s.lines,taps(s),ref);
/** The outlet a piece or end is fed from, if it leads back to one. */
export function sourceOf(s:Site,ref:string):string|undefined{let at=ref;for(let i=0;i<500;i++){const [id]=at.split('/');if(!s.lines.pieces[id])return s.units[id]?at:undefined;const back=joinedTo(s.lines,id+'/in');if(!back)return undefined;at=back;}return undefined;}
const running=(s:Site,ref:string)=>{const o=sourceOf(s,ref);if(!o)return false;const [id,name]=o.split('/'),u=s.units[id],e=UNITS[u.kind].ends[name];return e.way==='out'&&u.parts[e.valve];};
/** Hose pieces from an outlet, nearest first. */
export function chain(s:Site,from:string):string[]{const out:string[]=[];let at=joinedTo(s.lines,from);while(at&&s.lines.pieces[at.split('/')[0]]){const id=at.split('/')[0];if(out.includes(id))break;out.push(id);at=joinedTo(s.lines,id+'/end');}return out;}
const joinedUnit=(s:Site,id:string)=>s.lines.joins.some(j=>j.some(e=>e.startsWith(id+'/')));
const canAt=(s:Site,unit:string)=>Object.values(s.units).find(c=>c.at?.in==='fill'&&c.at.unit===unit);
const carrying=(s:Site,crew:string)=>Object.values(s.units).find(c=>c.at?.in==='hands'&&c.at.crew===crew);
const people=(o:Order)=>'crew' in o?Array.isArray(o.crew)?o.crew:[o.crew]:[];
/** What an order holds until it ends. A leading + can be shared by others who also only share it. */
export function holds(s:Site,o:Order):string[]{
 const k=people(o).map(c=>'crew:'+c),u=(id:string)=>k.push('unit:'+id),e=(ref:string)=>k.push((s.lines.pieces[ref.split('/')[0]]?'piece:':'unit:')+ref.split('/')[0]);
 switch(o.do){
  case 'set':case 'park':case 'carry':u(o.unit);break;case 'hitch':u(o.unit);k.push('vehicle:'+o.vehicle);break;
  case 'lay':e(o.from);e(o.to);k.push('reel:'+o.reel);break;case 'wind':{e(o.from);k.push('reel:'+o.reel);const c=chain(s,o.from);for(const p of c)k.push('piece:'+p);const far=c.length&&joinedTo(s.lines,c.at(-1)!+'/end');if(far)e(far);break;}
  case 'add':e(o.on);k.push('stock:'+o.kind);break;case 'lift-piece':case 'branch':k.push('piece:'+o.piece);break;case 'join':e(o.from);e(o.to);break;
  case 'fill':u(o.from);if(s.units[o.to])u(o.to);else if(o.to!=='drain')k.push('machine:'+o.to);{const c=s.units[o.to];if(c?.at?.in==='fill'&&c.at.unit!==o.from)u(c.at.unit);}break;
  case 'take-can':case 'put-can':{u(o.can);const at=o.do==='put-can'?o.to:s.units[o.can]?.at;if(at?.in==='rack')u(at.rack);if(at?.in==='fill')u(at.unit);break;}
  case 'drink':k.push('guest:'+o.guest,'tap:'+o.stand+'/'+o.tap,'+unit:'+o.stand);for(const f of water(s).fed[o.stand]??[])k.push('+unit:'+f.split('/')[0]);break;
 }
 return [...new Set(k)];
}
const clash=(a:string[],b:string[])=>a.find(x=>b.some(y=>x.replace('+','')===y.replace('+','')&&!(x[0]==='+'&&y[0]==='+')));
const near=(s:Site,a:Unit,b:Unit)=>{const from=mains(a)?unitEnd(a.kind,a.pose,'out1'):a.pose;return Math.hypot(from.x-b.pose.x,from.z-b.pose.z)<=s.tuning.fillReach;};

/** Why an order cannot start now, in words a player can act on. Null means go ahead. */
export function why(s:Site,o:Order):string|null{
 for(const id of ['unit','stand','can'].flatMap(k=>k in o?[(o as unknown as Record<string,string>)[k]]:[]))if(!s.units[id])return 'That is not on site.';
 if('reel' in o&&!s.reels[o.reel])return 'That is not on site.';if('piece' in o&&!s.lines.pieces[o.piece])return 'That is not on site.';
 const mine=holds(s,o);for(const j of Object.values(s.jobs)){const hit=clash(mine,holds(s,j.order));if(hit)return hit.startsWith('crew:')?'That crew member is busy.':'Someone else is using that.';}
 const u='unit' in o?s.units[o.unit]:undefined,full=people(o).map(c=>carrying(s,c)).find(Boolean),own=o.do==='put-can'?o.can:o.do==='fill'?o.from:undefined;if(full&&full.id!==own)return 'Put the can down first.';
 switch(o.do){
  case 'set':{
   const i=UNITS[u!.kind];if(!i.parts[o.part]||o.part==='stand'||o.part==='nozzle'||o.part.startsWith('tap')||u!.kind==='fuel-can')return 'That does not open.';if(u!.parts[o.part]===o.on)return 'It is already like that.';
   if(i.towed&&!u!.parts.stand)return 'Park the trailer first.';if(!o.on&&canAt(s,u!.id))return 'Take the can away first.';
   const end=Object.entries(i.ends).find(([,e])=>e.valve===o.part),lid=o.part==='hatch'||(u!.kind==='water-barrier'&&o.part==='cap');
   if(end&&o.on&&!lid&&!joinedTo(s.lines,u!.id+'/'+end[0]))return 'Join a hose first.';
   if(s.tuning.requireFillConnection&&end&&o.on&&end[1].way==='out'&&u!.kind==='water-point'&&!u!.parts.door)return 'Open the water cabinet first.';
   if(s.tuning.requireFillConnection&&lid&&!o.on&&joinedUnit(s,u!.id))return 'Take the fill hose off first.';
   if(s.tuning.requireFillConnection&&u!.kind==='water-point'&&o.part==='door'&&!o.on&&(u!.parts.valve1||u!.parts.valve2))return 'Turn the water off first.';return null;}
  case 'park':return !UNITS[u!.kind].towed?'That is not a trailer.':u!.parts.stand?'It is already parked.':null;
  case 'hitch':
   if(!UNITS[u!.kind].towed)return 'That is not a trailer.';if(!u!.parts.stand)return 'It is already hitched.';if(Object.values(s.units).some(q=>q.towedBy===o.vehicle))return 'That vehicle is already towing.';
   if(joinedUnit(s,u!.id))return 'Take the hose off first.';if(canAt(s,u!.id))return 'Take the can away first.';return Object.entries(u!.parts).some(([p,on])=>p!=='stand'&&on)?'Shut everything on the trailer first.':null;
  case 'lay':{
   const a=lineEnd(s,o.from),b=lineEnd(s,o.to);if(!a||!b||a.way!=='out'||b.way!=='in')return 'Run the hose from an outlet to an inlet.';if(joinedTo(s.lines,o.from)||joinedTo(s.lines,o.to))return 'There is already a hose on that.';
   if(parked(s,o.from)||parked(s,o.to))return 'Park the trailer first.';if(running(s,o.from))return 'Turn the water off first.';if(o.run.miss.distance>JOIN.distance)return 'The hose does not reach. Move the bowser a little.';if(!o.run.pieces.length||o.run.metres!==metres(o.run.pieces)||!whole(o.run,a)||misfit(pieceEnd(o.run.pieces.at(-1)!,'end'),b))return 'That run does not fit together.';
   if(o.run.metres>s.reels[o.reel].left)return 'There is not enough hose on the reel.';return o.run.pieces.some(p=>exposed(s,p))?'Put a cable ramp down where the hose crosses the lane.':null;}
  case 'wind':{const c=chain(s,o.from);if(!c.length||c.some(p=>!PIECES[s.lines.pieces[p].kind].metres))return 'There is no hose to wind in.';if(running(s,o.from))return 'Turn the water off first.';const far=joinedTo(s.lines,c.at(-1)!+'/end');if(far){const [id,name]=far.split('/'),v=s.units[id];if(v&&v.parts[UNITS[v.kind].ends[name].valve]&&!(v.kind==='water-bowser'&&name==='fill'||v.kind==='water-barrier'&&name==='fill'))return 'Shut the valve at the far end first.';}return metres(c.map(p=>s.lines.pieces[p]))+s.reels[o.reel].left>REEL.metres?'That hose is off a different reel.':null;}
  case 'add':{if(PIECES[o.kind].metres)return 'Hose comes off the reel.';const e=lineEnd(s,o.on);if(!e||e.way!=='out')return 'Join it to an open end with a collar.';if(joinedTo(s.lines,o.on))return 'There is already something on that.';if(!(s.pipes[o.kind]??0))return 'There is no more of that pipe.';if(running(s,o.on))return 'Turn the water off first.';
   // Pipe lies on the ground, so it cannot start at a raised outlet without a drop hose.
   if(Math.abs(e.y-PIECES[o.kind].in.at[1])>JOIN.distance)return 'Bring a hose down to the ground first.';return exposed(s,follow(e,o.kind,o.mirror))?'Put a cable ramp down where the pipe crosses the lane.':null;}
  case 'lift-piece':{const p=s.lines.pieces[o.piece];if(PIECES[p.kind].metres)return 'Wind the hose in on its reel.';if(running(s,o.piece+'/in'))return 'Turn the water off first.';return Object.keys(PIECES[p.kind].out).some(e=>joinedTo(s.lines,o.piece+'/'+e))?'Start from the far end.':null;}
  case 'join':{const a=lineEnd(s,o.from),b=lineEnd(s,o.to);if(!a||!b)return 'That is not on site.';if(o.from.split('/')[0]===o.to.split('/')[0])return 'Those are the same piece.';if(joinedTo(s.lines,o.from)||joinedTo(s.lines,o.to))return 'There is already something on that.';if(running(s,o.from)||running(s,o.to))return 'Turn the water off first.';return misfit(a,b);}
  case 'branch':{const p=s.lines.pieces[o.piece];return p.kind!=='tee'?'That has no valve.':!!p.open===o.on?'It is already like that.':null;}
  case 'fill':return whyFill(s,o);
  case 'carry':{if(u!.kind!=='refill-stand'&&u!.kind!=='water-barrier')return 'That is not carried by hand.';if(new Set(o.crew).size!==2||o.crew.length!==2)return 'This takes 2 people.';if(joinedUnit(s,u!.id))return 'Take the hose off first.';if(u!.level>0)return 'Drain it first.';return u!.parts.pin?'Pull the link pin first.':u!.parts.cap?'Shut the cap first.':null;}
  case 'take-can':{const c=s.units[o.can];if(c.kind!=='fuel-can')return 'That is not a can.';if(c.at!.in==='hands')return 'Someone is already carrying it.';return c.at!.in==='rack'&&!s.units[c.at!.rack].parts.bar?'Open the bar first.':null;}
  case 'put-can':{const c=s.units[o.can];if(c.at?.in!=='hands'||c.at.crew!==o.crew)return 'Pick it up first.';const t=o.to;if(t.in==='floor')return null;const h=s.units[t.in==='rack'?t.rack:t.unit];if(!h||(t.in==='rack'?h.kind!=='can-rack'||!CAN_SLOTS[t.slot]:!(h.kind in CAN_FILL)))return 'It does not go there.';
   if(t.in==='rack')return !h.parts.bar?'Open the bar first.':Object.values(s.units).some(q=>q.at?.in==='rack'&&q.at.rack===t.rack&&q.at.slot===t.slot)?'That space is taken.':null;return parked(s,h.id+'/')?'Park the trailer first.':!h.parts.door?'Open the cabinet first.':canAt(s,h.id)?'There is already a can there.':null;}
  case 'drink':{const st=s.units[o.stand];if(st.kind!=='refill-stand'||!(o.tap>=1&&o.tap<=4))return 'There is no such tap.';const fed=water(s).fed[o.stand]??[];if(!fed.length)return 'This stand is dry.';
   // Taps are too close together for two people side by side.
   if(Object.values(s.jobs).some(j=>j.order.do==='drink'&&j.order.stand===o.stand&&Math.abs(j.order.tap-o.tap)<2))return 'Wait for a free tap.';return supply(s,fed)?null:'The bowser is nearly empty.';}
 }
}
const parked=(s:Site,ref:string)=>{const u=s.units[ref.split('/')[0]];return !!u&&UNITS[u.kind].towed&&!u.parts.stand;};
const whole=(r:Run,from:{x:number;y:number;z:number;heading:number;way:'in'|'out'})=>{let e=from;for(const p of r.pieces){if(misfit(e,pieceEnd(p,'in')))return false;e=pieceEnd(p,'end');}return true;};
const exposed=(s:Site,p:Piece)=>s.lanes.some(l=>crosses(p,l))&&!s.ramps.some(r=>crosses(p,r));
/** The outlet that will serve the next guest, keeping back what others are already drawing. */
const supply=(s:Site,fed:string[],job?:string)=>fed.map(f=>s.units[f.split('/')[0]]).find(u=>mains(u)||u.level-Object.values(s.jobs).filter(j=>j.id!==job&&j.order.do==='drink'&&(water(s).fed[j.order.stand]??[]).some(f=>f.startsWith(u.id+'/'))).length*s.tuning.drink>=s.tuning.drink);
function whyFill(s:Site,o:Extract<Order,{do:'fill'}>):string|null{
 const a=s.units[o.from],b=s.units[o.to],m=s.machines[o.to];if(!a||(!b&&!m&&o.to!=='drain'))return 'That is not on site.';if(a===b)return 'Fill it from something else.';
 if(o.to==='drain')return a.kind!=='water-barrier'?'Only a road barrier is drained.':a.level>0?null:'It is already empty.';
 if(UNITS[a.kind].service!==(b?UNITS[b.kind].service:'fuel'))return 'Water and fuel kit never mix.';
 if(parked(s,a.id+'/')||(b&&parked(s,b.id+'/')))return 'Park the trailer first.';if(!mains(a)&&a.level<=0)return a.kind==='fuel-can'?'That can is empty.':'There is nothing left in it.';
 if(m)return a.kind!=='fuel-can'?'Take fuel to the machine in a can.':a.at?.in!=='hands'||a.at.crew!==o.crew?'Pick the can up first.':m.level>=m.max?'It is already full.':null;
 const pair=a.kind+'>'+b.kind;if(!['water-point>water-bowser','water-point>water-barrier','water-bowser>water-barrier','fuel-depot>fuel-can','fuel-depot>fuel-bowser','fuel-bowser>fuel-can'].includes(pair))return 'Those do not fill each other.';
 if(b.level>=UNITS[b.kind].max!)return 'It is already full.';if('door' in a.parts&&a.kind!=='water-point'&&!a.parts.door)return 'Open the cabinet first.';
 if(b.kind==='fuel-can')return b.at?.in==='fill'&&b.at.unit===a.id?null:'Stand the can under the nozzle first.';
 const lid={'water-bowser':'hatch','water-barrier':'cap','fuel-bowser':'cap'}[b.kind as 'water-bowser'];if(!b.parts[lid])return lid==='hatch'?'Open the hatch first.':'Open the cap first.';if(!near(s,a,b))return 'Bring them closer together.';if(s.tuning.requireFillConnection&&UNITS[a.kind].service==='water'){const f=water(s);if(f.leaks.length||!(f.fed[b.id]??[]).some(e=>e.startsWith(a.id+'/')))return 'Connect the complete fill hose and open the source valve first.';}return null;
}

/** Start an order and hold everything it needs, or refuse with the reason. The site passed in is never changed. */
export function begin(site:Site,order:Order):Result{
 const refused=why(site,order);if(refused)return no(site,refused);const s=structuredClone(site),id='job-'+s.next++;s.jobs[id]={id,order:structuredClone(order),steps:0,moved:0};
 if(order.do==='fill'){const a=s.units[order.from],b=s.units[order.to];if('nozzle' in a.parts)a.parts.nozzle=true;for(const c of [a,b])if(c?.kind==='fuel-can')c.parts.cap=true;}
 if(order.do==='drink')s.units[order.stand].parts['tap'+order.tap]=true;return {site:s,refused:null,id};
}
/** One more whole piece of hose laid or wound in. `moved` is the pieces still to go. */
export function step(site:Site,job:string):Result{
 const j=site.jobs[job],o=j?.order;if(!o||(o.do!=='lay'&&o.do!=='wind'))return no(site,'There is no hose job.');const s=structuredClone(site),l=s.lines,n=s.jobs[job];
 if(o.do==='lay'){
  if(n.steps>=o.run.pieces.length)return no(site,'The hose is all down.');const p=o.run.pieces[n.steps],id='hose-'+s.next++,back=n.steps?chain(s,o.from).at(-1)!+'/end':o.from;
  l.pieces[id]=structuredClone(p);l.joins.push([back,id+'/in']);s.reels[o.reel].left-=PIECES[p.kind].metres;n.steps++;const left=o.run.pieces.length-n.steps;if(!left)l.joins.push([id+'/end',o.to]);return {site:s,refused:null,moved:left};
 }
 const c=chain(s,o.from);if(!c.length)return no(site,'The hose is all in.');const id=c.at(-1)!;s.reels[o.reel].left+=PIECES[l.pieces[id].kind].metres;l.joins=l.joins.filter(q=>!q.some(e=>e.startsWith(id+'/')));delete l.pieces[id];n.steps++;return {site:s,refused:null,moved:c.length-1};
}
/** Move up to `litres` in a filling job; Infinity means as much as fits. `moved` is what really went, 0 when one side is full or empty. */
export function pour(site:Site,job:string,litres:number):Result{
 const j=site.jobs[job];if(!j||j.order.do!=='fill')return no(site,'Nothing is being filled.');const o=j.order,s=structuredClone(site),a=s.units[o.from],b=s.units[o.to],m=s.machines[o.to],service=UNITS[a.kind].service;
 if(s.tuning.requireFillConnection&&b&&service==='water'&&(!water(s).fed[b.id]?.some(e=>e.startsWith(a.id+'/'))||water(s).leaks.length))return no(site,'Water flow to the fill point stopped.');
 const room=b?UNITS[b.kind].max!-b.level:m?m.max-m.level:Infinity,n=Math.max(0,Math.min(Number.isNaN(litres)?0:litres,mains(a)?Infinity:a.level,room));
 if(mains(a))s.drawn[service]+=n;else a.level-=n;if(b)b.level+=n;else{if(m)m.level+=n;s.used[service]+=n;}s.jobs[job].moved+=n;return {site:s,refused:null,moved:n};
}
const tidy=(s:Site,o:Order)=>{if(o.do==='fill')for(const u of [s.units[o.from],s.units[o.to]])if(u){if('nozzle' in u.parts)u.parts.nozzle=false;if(u.kind==='fuel-can')u.parts.cap=false;}if(o.do==='drink')s.units[o.stand].parts['tap'+o.tap]=false;};
/** The work is done: change things once and let go. */
export function finish(site:Site,job:string):Result{
 const j=site.jobs[job];if(!j)return no(site,'That job is already over.');const o=j.order;
 if(o.do==='lay'&&j.steps<o.run.pieces.length)return no(site,'There is still hose to lay.');if(o.do==='wind'&&chain(site,o.from).length)return no(site,'There is still hose to wind in.');
 const s=structuredClone(site);delete s.jobs[job];tidy(s,o);let id:string|undefined;
 switch(o.do){
  case 'set':s.units[o.unit].parts[o.part]=o.on;break;
  case 'park':s.units[o.unit].parts.stand=true;delete s.units[o.unit].towedBy;break;
  case 'hitch':s.units[o.unit].parts.stand=false;s.units[o.unit].towedBy=o.vehicle;break;
  case 'add':{id='pipe-'+s.next++;s.lines.pieces[id]=follow(lineEnd(s,o.on)!,o.kind,o.mirror);s.lines.joins.push([o.on,id+'/in']);s.pipes[o.kind]!--;break;}
  case 'lift-piece':{const p=s.lines.pieces[o.piece];s.pipes[p.kind]=(s.pipes[p.kind]??0)+1;s.lines.joins=s.lines.joins.filter(q=>!q.some(e=>e.startsWith(o.piece+'/')));delete s.lines.pieces[o.piece];break;}
  case 'join':s.lines.joins.push([o.from,o.to]);break;
  case 'branch':s.lines.pieces[o.piece].open=o.on;break;
  case 'carry':s.units[o.unit].pose=o.to;break;
  case 'take-can':s.units[o.can].at={in:'hands',crew:o.crew};break;
  case 'put-can':s.units[o.can].at=o.to;break;
  case 'drink':{const from=supply(site,water(site).fed[o.stand]??[],job);if(from){const n=s.tuning.drink;if(mains(from))s.drawn.water+=n;else s.units[from.id].level-=n;s.used.water+=n;}break;}
 }
 return {site:s,refused:null,id};
}
/** Stop part way, following the kit's rule for each action: doors finish their swing, hose stops at the last whole piece,
 * filling keeps what has moved, and anything carried is set down at `floor`. */
export function cancel(site:Site,job:string,floor?:Pose):Result{
 const j=site.jobs[job];if(!j)return no(site,'That job is already over.');const o=j.order;
 if(o.do==='set'&&(!Object.values(UNITS[site.units[o.unit].kind].ends).some(e=>e.valve===o.part)||o.part==='hatch'||site.units[o.unit].kind==='water-barrier'&&o.part==='cap'))return finish(site,job);if(o.do==='carry'&&!floor)return no(site,'Set it down somewhere clear first.');
 const s=structuredClone(site);delete s.jobs[job];tidy(s,o);if(o.do==='carry')s.units[o.unit].pose=floor!;return {site:s,refused:null};
}
/** The vehicle moved: the trailer goes with it. Refused unless it is hitched and nobody is working on it. */
export function tow(site:Site,unit:string,pose:Pose):Result{const u=site.units[unit];if(!u?.towedBy)return no(site,'Hitch it up first.');if(Object.values(site.jobs).some(j=>holds(site,j.order).includes('unit:'+unit)))return no(site,'Wait until everyone is clear.');const s=structuredClone(site);s.units[unit].pose=pose;return {site:s,refused:null};}

/** Every litre is in a tank, used, or never left the mains. Zero means the books balance. */
export const imbalance=(s:Site,service:Service)=>s.drawn[service]-s.used[service]-Object.values(s.units).reduce((n,u)=>n+(UNITS[u.kind].service===service?u.level:0),0);
/** Hose out plus hose on the reels. Never changes. */
export const hoseTotal=(s:Site)=>metres(Object.values(s.lines.pieces))+Object.values(s.reels).reduce((n,r)=>n+r.left,0);

/** Everything needed to draw a unit: node angles in degrees or offsets in metres, what to show, and how full its level strip is. */
export function look(s:Site,id:string):{joints:Record<string,number>;show:string[];hide:string[];level:{node:string;scaleY:number}|null}{
 const u=s.units[id],i=UNITS[u.kind],joints:Record<string,number>={},show:string[]=[],hide:string[]=[];
 for(const [p,q] of Object.entries(i.parts)){for(const j of q.joints)joints[j.node]=u.parts[p]?j.on:j.off;show.push(...(u.parts[p]?q.show:q.hide)??[]);hide.push(...(u.parts[p]?q.hide:q.show)??[]);}
 if(u.kind==='fuel-can')(u.level>0||u.parts.cap?hide:show).push('Tag_Empty');return {joints,show,hide,level:i.levelNode?{node:i.levelNode,scaleY:Math.max(.001,u.level/i.max!)}:null};
}
/** Reel layers come off as hose goes out. */
export const reelLook=(left:number)=>({show:[...REEL.layers.filter((_,i)=>left>i*REEL.metres/REEL.layers.length),...(left===REEL.metres?[REEL.lead]:[])],hide:[...REEL.layers.filter((_,i)=>left<=i*REEL.metres/REEL.layers.length),...(left===REEL.metres?[]:[REEL.lead])]});
const inYard=(p:Pose,x:number,z:number)=>{const c=Math.cos(p.heading),n=Math.sin(p.heading);return {x:p.x+x*c+z*n,z:p.z-x*n+z*c};};
/** Solids for collision, in the yard, with an upright door where it really is. */
export function solidsOf(u:Pick<Unit,'id'|'kind'|'pose'|'parts'>):UtilitySolid[]{
 const set=SOLIDS[u.kind],base=set.towing&&!u.parts.stand?set.towing:set.still,w=SWINGS[u.kind],out=base.map(b=>({...b}));
 if(w){const a=u.parts[w.part]?w.open*Math.PI/180:0,x=(w.x[0]+w.x[1])/2,z=(w.z[0]+w.z[1])/2,c=Math.cos(a),n=Math.sin(a);out.push({id:w.part,x:w.pivot[0]+x*c+z*n,z:w.pivot[1]-x*n+z*c,hx:(w.x[1]-w.x[0])/2,hz:(w.z[1]-w.z[0])/2,yaw:a,y0:w.y0,y1:w.y1});}
 return out.map(b=>({...b,id:u.id+'/'+b.id,...inYard(u.pose,b.x,b.z),yaw:(b.yaw??0)+u.pose.heading}));
}
/** Where a person stands in the yard for an action, which way they face and what they reach for. */
export function crewAt(u:Pick<Unit,'kind'|'pose'>,action:string):(Omit<CrewSpot,'stand'|'face'|'hand'>&{x:number;z:number;heading:number;hand:[number,number,number]})|null{
 const c=CREW.find(q=>q.kind===u.kind&&q.id===action);if(!c||c.from==='none')return null;const {stand,face,hand,...rest}=c,h=inYard(u.pose,hand[0],hand[2]);return {...rest,...inYard(u.pose,stand[0],stand[1]),heading:turn(u.pose.heading+face),hand:[h.x,hand[1],h.z]};
}
/** Where a trailer sits with its ring on a hitch, and whether that is within its turning limit. */
export function towedPose(kind:keyof typeof TOW,hitch:{x:number;z:number},vehicleHeading:number,trailerHeading:number):{pose:Pose;ok:boolean}{const t=TOW[kind],e=t.eye[2];return {pose:{x:hitch.x-Math.sin(trailerHeading)*e,z:hitch.z-Math.cos(trailerHeading)*e,heading:trailerHeading},ok:Math.abs(turn(vehicleHeading-trailerHeading))<=t.yawLimit*Math.PI/180};}
/** Square parking places, in the filling point's own space, that leave its crew room to work. */
export const PARK={'water-point':{x:0,z:2.6,heading:Math.PI/2},'fuel-depot':{x:-2.6,z:.3,heading:Math.PI}} as const;
