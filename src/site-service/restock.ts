/** Restock: who may do what to which stock, and where everything is. Pure rules; no walking, timing, drawing or saving.
 * Every order goes begin -> (pickUp) -> finish, or cancel. Begin holds what it needs, so two people never want the same thing.
 * Nothing is ever copied: each pallet, case, carton and keg is in exactly one place. Fictional game stock. */
import {EMPTY_STACK,GOODS,STORES,type Goods,type StoreKind} from './restock-data';
export type {Goods,StoreKind} from './restock-data';
export type Spot={in:'slot';store:string;slot:string}|{in:'bay';bay:string}|{in:'floor';x:number;z:number};
export type Pallet={id:string;goods:Goods;count:number;/** empty kegs riding back */empties:number;wrapped:boolean;at:Spot|{in:'fork';crew:string}};
/** One case, carton or keg that is off its pallet. `left` is servings still in it. */
export type Load={id:string;goods:Goods;look:string;left:number;at:{in:'hands';crew:string[]}|{in:'floor';x:number;z:number}|{in:'shelf';bar:string}};
export type Order=
 |{do:'doors';store:string;to:string;crew:string}
 |{do:'move';pallet:string;to:Extract<Spot,{in:'slot'|'bay'}>;crew:string;vehicle:string}
 |{do:'unwrap';pallet:string;crew:string}
 |{do:'take';pallet:string;crew:string[]}
 |{do:'put-back';load:string;pallet:string}
 |{do:'stock';load:string;bar:string}
 |{do:'collect';load:string;crew:string[]}
 |{do:'stack';pallet:string;stack:string;crew:string}
 |{do:'serve';bar:string;goods:Goods;crew:string;guest:string};
export type Job={id:string;order:Order;picked:boolean};
export type Store={kind:StoreKind;doors:string;away:boolean};
export type Bar={/** most cases, cartons or kegs of each kind */room:Partial<Record<Goods,number>>};
export type Stockroom={stores:Record<string,Store>;bays:string[];bars:Record<string,Bar>;stacks:Record<string,number>;pallets:Record<string,Pallet>;loads:Record<string,Load>;jobs:Record<string,Job>;/** finished units, and servings handed over */used:Record<Goods,number>;sold:Record<Goods,number>;/** game tuning: guests served by one unit */servings:Record<Goods,number>;next:number};
export type Result={room:Stockroom;refused:string|null;/** the job begun, or the load just made */id?:string};

/** The kit's shared action for each order, which chooses the crew animation. */
export const ORDER_VERB={doors:'open',move:'lift',unwrap:'open',take:'take','put-back':'put',stock:'place',collect:'collect',stack:'lift',serve:'serve'} as const satisfies Record<Order['do'],string>;
/** Which door positions follow which on the models. */
const DOORS:Record<StoreKind,Record<string,readonly string[]>>={
 truck:{driving:['cooling','loading'],cooling:['driving','loading'],loading:['cooling','driving']},
 container:{shut:['unlocked'],unlocked:['shut','picking','loading'],picking:['unlocked'],loading:['unlocked']},
 van:{driving:['picking','loading'],picking:['driving'],loading:['driving']},
};
const KINDS=Object.keys(GOODS) as Goods[],zero=()=>Object.fromEntries(KINDS.map(g=>[g,0])) as Record<Goods,number>;
/** `servings` changes the tuning defaults for this game, for example {food:8,keg:60}. Set it at the start and leave it: open units are counted against it. */
export const newRoom=(p:Partial<Pick<Stockroom,'stores'|'bays'|'bars'|'stacks'>>&{servings?:Partial<Record<Goods,number>>}={}):Stockroom=>{
 const {servings={},...rest}=structuredClone(p),set=Object.fromEntries(KINDS.map(g=>[g,Math.max(1,Math.round(servings[g]??GOODS[g].servings))])) as Record<Goods,number>;
 return {stores:{},bays:[],bars:{},stacks:{},...rest,pallets:{},loads:{},jobs:{},used:zero(),sold:zero(),servings:set,next:1};
};
/** A supplier's pallet arriving. The only way stock enters the game. */
export function deliver(room:Stockroom,id:string,goods:Goods,at:Spot):Result{
 if(room.pallets[id])return no(room,'That pallet is already here.');if(at.in!=='floor'&&taken(room,at))return no(room,'That space is taken.');
 if(at.in==='slot'&&!slotOf(room,at))return no(room,'There is no such space.');
 const r=structuredClone(room);r.pallets[id]={id,goods,count:GOODS[goods].max,empties:0,wrapped:true,at};return {room:r,refused:null,id};
}

const no=(room:Stockroom,refused:string):Result=>({room,refused});
const slotOf=(r:Stockroom,s:Extract<Spot,{in:'slot'}>)=>{const k=r.stores[s.store];return k?STORES[k.kind].slots.find(q=>q.id===s.slot):undefined;};
const same=(a:Pallet['at'],b:Spot)=>a.in==='slot'&&b.in==='slot'?a.store===b.store&&a.slot===b.slot:a.in==='bay'&&b.in==='bay'?a.bay===b.bay:false;
const taken=(r:Stockroom,s:Spot,but?:string)=>Object.values(r.pallets).some(p=>p.id!==but&&same(p.at,s))||Object.values(r.jobs).some(j=>j.order.do==='move'&&j.order.pallet!==but&&same(j.order.to,s));
const holding=(r:Stockroom,crew:string)=>Object.values(r.loads).find(l=>l.at.in==='hands'&&l.at.crew.includes(crew));
const people=(r:Stockroom,o:Order):string[]=>{if('crew' in o)return Array.isArray(o.crew)?o.crew:[o.crew];const at=r.loads[o.load]?.at;return at?.in==='hands'?at.crew:[];};
const storeOf=(at:Pallet['at']|undefined)=>at?.in==='slot'?at.store:undefined;
/** Everything an order holds until it ends. */
export function holds(r:Stockroom,o:Order):string[]{
 const k=people(r,o).map(c=>'crew:'+c);
 if('pallet' in o)k.push('pallet:'+o.pallet);if('load' in o)k.push('load:'+o.load);
 if(o.do==='move')k.push('vehicle:'+o.vehicle);if(o.do==='doors')k.push('doors:'+o.store);if(o.do==='stack')k.push('stack:'+o.stack);if(o.do==='serve')k.push('guest:'+o.guest);
 return k;
}
const storesUsed=(r:Stockroom,o:Order):string[]=>{const s=[] as (string|undefined)[];if('pallet' in o)s.push(storeOf(r.pallets[o.pallet]?.at));if(o.do==='move')s.push(storeOf(o.to));if(o.do==='doors')s.push(o.store);return s.filter((x):x is string=>!!x);};
/** Can a pallet space be reached? Pallets queue behind each other towards the doors, with no room to walk between the two rows. */
export function reach(r:Stockroom,s:Extract<Spot,{in:'slot'}>,how:'truck'|'hand',but?:string):string|null{
 const store=r.stores[s.store],me=slotOf(r,s);if(!store||!me)return 'There is no such space.';if(store.away)return 'That vehicle has gone.';
 const info=STORES[store.kind],picking=store.doors==='picking';
 if(store.doors!=='loading'&&!(how==='hand'&&picking))return how==='truck'?'Open the doors fully first.':'Open the doors first.';
 if(picking&&store.kind==='van')return me===info.slots[0]?null:'Open the back doors for that one.';
 if(picking&&me.at[0]<0)return 'Open both doors for that side.';
 const front=info.slots.some(q=>q!==me&&q.at[0]===me.at[0]&&(q.at[2]-me.at[2])*info.out>0&&taken(r,{in:'slot',store:s.store,slot:q.id},but));
 return front?'Another pallet is in the way.':null;
}
/** Deepest space that can still be reached, so the store fills from the back. Null when full or shut. */
export function bestSlot(r:Stockroom,store:string):Extract<Spot,{in:'slot'}>|null{
 const k=r.stores[store];if(!k)return null;const info=STORES[k.kind];
 return [...info.slots].sort((a,b)=>(a.at[2]-b.at[2])*info.out).map(q=>({in:'slot' as const,store,slot:q.id})).find(s=>!taken(r,s)&&!reach(r,s,'truck'))??null;
}
const units=(r:Stockroom,bar:string,g:Goods)=>Object.values(r.loads).filter(l=>l.goods===g&&l.at.in==='shelf'&&l.at.bar===bar);
export const servingsAt=(r:Stockroom,bar:string,g:Goods)=>units(r,bar,g).reduce((n,l)=>n+l.left,0);
const pending=(r:Stockroom,f:(o:Order)=>boolean)=>Object.values(r.jobs).filter(j=>f(j.order)).length;
/** Bars running low: one unit or less left, nothing already on its way in, and room for it. */
export const wants=(r:Stockroom)=>Object.entries(r.bars).flatMap(([bar,b])=>(Object.keys(b.room) as Goods[]).filter(g=>units(r,bar,g).filter(l=>l.left>0).length<=1&&units(r,bar,g).length<b.room[g]!&&!pending(r,o=>o.do==='stock'&&o.bar===bar&&r.loads[o.load]?.goods===g)).map(goods=>({bar,goods})));

/** Why an order cannot start now, in words a player can act on. Null means go ahead. */
export function why(r:Stockroom,o:Order):string|null{
 const crew=people(r,o),p='pallet' in o?r.pallets[o.pallet]:undefined,l='load' in o?r.loads[o.load]:undefined;
 if('pallet' in o&&!p)return 'That pallet is not here.';if('load' in o&&!l)return 'That item is not here.';
 const mine=holds(r,o);for(const j of Object.values(r.jobs)){const h=holds(r,j.order);const hit=mine.find(k=>h.includes(k));if(hit)return hit.startsWith('crew:')?'That crew member is busy.':'Someone else is using that.';}
 const doorsBusy=storesUsed(r,o);for(const j of Object.values(r.jobs))if((j.order.do==='doors'||o.do==='doors')&&storesUsed(r,j.order).some(s=>doorsBusy.includes(s)))return o.do==='doors'?'Wait until everyone is clear of the doors.':'Wait for the doors.';
 const full=o.do==='put-back'||o.do==='stock';if(full&&!crew.length)return 'Pick it up first.';if(!full&&crew.some(c=>holding(r,c)))return 'Hands are full.';
 const at=p?.at,hand=at?.in==='slot'?reach(r,at,'hand',p!.id):null;
 switch(o.do){
  case 'doors':{const s=r.stores[o.store];if(!s)return 'There is no such store.';if(s.away)return 'That vehicle has gone.';return DOORS[s.kind][s.doors]?.includes(o.to)?null:s.doors===o.to?'The doors are already like that.':'Use the doors in order.';}
  case 'move':
   if(at!.in==='slot'){const w=reach(r,at!,'truck',p!.id);if(w)return w;}if(same(at!,o.to))return 'It is already there.';
   // Loose stock would fall off, so an opened pallet stays put until it is empty or only carrying empties home.
   if(!p!.wrapped&&p!.count>0)return 'Finish this open pallet where it is.';
   if(o.to.in==='bay'&&!r.bays.includes(o.to.bay))return 'There is no such space.';if(taken(r,o.to,p!.id))return 'That space is taken.';
   return o.to.in==='slot'?reach(r,o.to,'truck',p!.id):null;
  case 'unwrap':return hand??(p!.wrapped?null:'It is already open.');
  case 'take':{if(hand)return hand;if(p!.wrapped)return 'Take the wrap off first.';if(p!.count<1)return 'This pallet is empty.';return crewFor(p!.goods,crew);}
  case 'put-back':
   if(hand)return hand;if(p!.goods!==l!.goods)return 'That belongs on a different pallet.';if(p!.wrapped)return 'That pallet is still wrapped.';
   if(l!.left!==r.servings[l!.goods]&&!(l!.goods==='keg'&&l!.left===0))return 'It has been opened, so it stays at the bar.';
   return p!.count+p!.empties<GOODS[p!.goods].max?null:'That pallet is full.';
  case 'stock':{const max=r.bars[o.bar]?.room[l!.goods];if(!max)return 'This bar does not sell that.';if(!l!.left)return 'That one is empty.';return units(r,o.bar,l!.goods).length+pending(r,q=>q.do==='stock'&&q.bar===o.bar&&r.loads[q.load].goods===l!.goods)<max?null:'No room on the shelf.';}
  case 'collect':if(l!.at.in==='hands')return 'Someone is already carrying it.';if(l!.at.in==='shelf'&&l!.left>0)return 'The bar still needs that.';return crewFor(l!.goods,crew);
  case 'stack':if(hand)return hand;if(p!.count||p!.empties||p!.wrapped)return 'Empty the pallet first.';if(!(o.stack in r.stacks))return 'There is no such stack.';return r.stacks[o.stack]<EMPTY_STACK.max?null:'That stack is full.';
  case 'serve':return !r.bars[o.bar]?.room[o.goods]?'This bar does not sell that.':servingsAt(r,o.bar,o.goods)>pending(r,q=>q.do==='serve'&&q.bar===o.bar&&q.goods===o.goods)?null:'Sold out. Restock this bar.';
 }
}
const crewFor=(g:Goods,crew:string[])=>new Set(crew).size!==crew.length||crew.length!==GOODS[g].crew?GOODS[g].crew===1?'One person carries this.':'This takes '+GOODS[g].crew+' people.':null;

/** Start an order and hold everything it needs, or refuse with the reason. The room passed in is never changed. */
export function begin(room:Stockroom,order:Order):Result{
 const refused=why(room,order);if(refused)return no(room,refused);
 const r=structuredClone(room),id='job-'+r.next++;r.jobs[id]={id,order:structuredClone(order),picked:false};return {room:r,refused:null,id};
}
/** The forks are under it: the pallet leaves its space and travels with the driver. Moves only. */
export function pickUp(room:Stockroom,job:string):Result{
 const j=room.jobs[job];if(!j||j.order.do!=='move'||j.picked)return no(room,'There is nothing to pick up.');
 const r=structuredClone(room);r.jobs[job].picked=true;r.pallets[j.order.pallet].at={in:'fork',crew:j.order.crew};return {room:r,refused:null};
}
/** The work is done: change the stock once and let everything go. */
export function finish(room:Stockroom,job:string):Result{
 const j=room.jobs[job];if(!j)return no(room,'That job is already over.');const o=j.order;if(o.do==='move'&&!j.picked)return no(room,'Pick it up first.');
 const r=structuredClone(room);delete r.jobs[job];let id:string|undefined;
 switch(o.do){
  case 'doors':r.stores[o.store].doors=o.to;break;
  case 'move':r.pallets[o.pallet].at=o.to;break;
  case 'unwrap':r.pallets[o.pallet].wrapped=false;break;
  case 'take':{const p=r.pallets[o.pallet];id='unit-'+r.next++;r.loads[id]={id,goods:p.goods,look:lookOf(p.goods,p.count),left:r.servings[p.goods],at:{in:'hands',crew:[...o.crew]}};p.count--;break;}
  case 'put-back':{const p=r.pallets[o.pallet];if(r.loads[o.load].left)p.count++;else p.empties++;delete r.loads[o.load];break;}
  case 'stock':r.loads[o.load].at={in:'shelf',bar:o.bar};break;
  case 'collect':r.loads[o.load].at={in:'hands',crew:[...o.crew]};break;
  case 'stack':delete r.pallets[o.pallet];r.stacks[o.stack]++;break;
  case 'serve':{const l=units(r,o.bar,o.goods).filter(q=>q.left>0).sort((a,b)=>a.left-b.left||a.id.localeCompare(b.id,'en',{numeric:true}))[0];l.left--;r.sold[o.goods]++;
   // An empty keg stays as a thing to carry back. Empty cases and cartons go to recycling and are only counted.
   if(!l.left){r.used[o.goods]++;if(o.goods!=='keg')delete r.loads[l.id];}break;}
 }
 return {room:r,refused:null,id};
}
/** Stop part way, following the kit's rule for each action. A pallet already on the forks is lowered at `floor`. */
export function cancel(room:Stockroom,job:string,floor?:{x:number;z:number}):Result{
 const j=room.jobs[job];if(!j)return no(room,'That job is already over.');
 if(j.order.do==='doors')return finish(room,job); // a swinging door finishes its swing
 if(j.order.do==='move'&&j.picked&&!floor)return no(room,'Lower the pallet somewhere clear first.');
 const r=structuredClone(room);delete r.jobs[job];if(j.order.do==='move'&&j.picked)r.pallets[j.order.pallet].at={in:'floor',...floor!};return {room:r,refused:null};
}
/** Put down what is being carried, for a walk that was called off. Anyone free can collect it later. */
export function setDown(room:Stockroom,load:string,x:number,z:number):Result{
 const l=room.loads[load];if(!l||l.at.in!=='hands')return no(room,'Nobody is carrying that.');if(Object.values(room.jobs).some(j=>'load' in j.order&&j.order.load===load))return no(room,'Someone else is using that.');
 const r=structuredClone(room);r.loads[load].at={in:'floor',x,z};return {room:r,refused:null};
}
/** A vehicle leaves with whatever is on board, or comes back with the same. */
export function drive(room:Stockroom,store:string,away:boolean):Result{
 const s=room.stores[store];if(!s||s.kind==='container')return no(room,'That does not drive.');if(s.away===away)return no(room,away?'It has already left.':'It is already here.');
 if(s.doors!=='driving')return no(room,'Shut the doors first.');if(Object.values(room.jobs).some(j=>storesUsed(room,j.order).includes(store)))return no(room,'Wait until everyone is clear.');
 const r=structuredClone(room);r.stores[store].away=away;return {room:r,refused:null};
}
/** Units of each kind, wherever they are. This never changes unless a pallet is delivered. */
export function tally(r:Stockroom):Record<Goods,number>{
 const n=zero();for(const p of Object.values(r.pallets))n[p.goods]+=p.count;for(const l of Object.values(r.loads))if(l.left>0)n[l.goods]++;for(const g of KINDS)n[g]+=r.used[g];return n;
}
/** Kegs that must still exist as objects, full or empty. */
export const kegs=(r:Stockroom)=>Object.values(r.pallets).reduce((n,p)=>n+(p.goods==='keg'?p.count+p.empties:0),0)+Object.values(r.loads).filter(l=>l.goods==='keg').length;

const lookOf=(g:Goods,count:number)=>g==='pop'?Math.ceil(count/6)%2?'orange':'lime':g==='keg'?'placed':g;
/** Which model to draw for everything, once each. `show` lists the nodes to turn on and `hide` the ones to turn off. */
export type Drawn={id:string;asset:string;state?:string;show?:string[];hide?:string[];at:Pallet['at']|Load['at']|{in:'stack';stack:string}};
export function drawn(r:Stockroom):Drawn[]{
 const out:Drawn[]=[];
 for(const p of Object.values(r.pallets)){
  const g=GOODS[p.goods],n=p.count+p.empties,show:string[]=[],hide:string[]=[];let below=0;for(const [node,c] of g.nodes){(n>below?show:hide).push(node);below+=c;}
  for(const x of g.extra)(x==='Tier_Board'?n>6:p.wrapped)?show.push(x):hide.push(x);out.push({id:p.id,asset:g.pallet,show,hide,at:p.at});
 }
 for(const l of Object.values(r.loads)){
  // The merch carton that opens is a different model. It takes over at the bar, so the two are never drawn together.
  const opens=l.goods==='merch'&&l.at.in==='shelf',full=r.servings[l.goods];
  out.push({id:l.id,asset:opens?'merch-stock-carton':GOODS[l.goods].unit,state:opens?l.left===full?'sealed':l.left>full/2?'open':'part':l.look,at:l.at});
 }
 for(const [stack,n] of Object.entries(r.stacks))if(n)out.push({id:stack,asset:EMPTY_STACK.asset,show:EMPTY_STACK.nodes.slice(0,n),hide:EMPTY_STACK.nodes.slice(n),at:{in:'stack',stack}});
 return out;
}
