/** Fictional game contracts. These caps, times and layouts are gameplay rules,
 * never real construction, staffing or event planning instructions. */
import {EXHIBITION_CHALLENGE_SEED,EXHIBITION_CONTRACT_IDS,exhibitionContractId} from './exhibition-scenarios';
import {expoBays,expoPowerPoints} from './venue-plan';
import {quote,type LogisticsState} from './creative-logistics';
import {bill,CREATIVE_BY_ID,itemQuantity,itemFootprint,placementIssue,expoBayForItem,expoUnpoweredBays,isExpoStand,type CreativeDraft,type CreativeItem,type CreativeContractId} from './creative-plan';
export type ContractOrder={assetId:string;x:number;z:number;quantity:number};
export type CreativeContract={id:CreativeContractId;name:string;short:string;client:string;budget:number;deadline:number;crewCap:number;startingCrew:number;stock:Record<string,number>;orders:ContractOrder[];expo?:{seed:number;grade:number;tenants:{bay:number;assetId:string;label:string}[]}};
const order=(assetId:string,x:number,z:number,quantity=1):ContractOrder=>({assetId,x,z,quantity});
export const CREATIVE_CONTRACTS:CreativeContract[]=[
 {id:'community',name:'Community Matinee',short:'Matinee',client:'Keep hire affordable: one lounge stage and 24 seats.',budget:4400,deadline:130,crewCap:2,startingCrew:2,stock:{'power-generator-trailer':1,'seating-folding-chair':24,'mojo-front-barrier':4},orders:[order('set-lounge',0,-12),order('set-pit',0,-2,4),order('set-power',-15,-8),order('set-seats',0,5,24)]},
 {id:'band-rush',name:'Band Night · Rush',short:'Band rush',client:'The band needs backline. One worker starts in each department: hire help or run late.',budget:5500,deadline:85,crewCap:4,startingCrew:1,stock:{'power-generator-trailer':1,'mojo-front-barrier':4},orders:[order('set-lounge',0,-12),order('set-backline',0,-12),order('set-pit',0,-2,4),order('set-power',-15,-8)]},
 {id:'weekender',name:'Two-Stage Weekender',short:'Two stages',client:'Two lounge acts, two pit lines and two separate power kits. Reserve stock carefully.',budget:8200,deadline:175,crewCap:4,startingCrew:2,stock:{'power-generator-trailer':2,'mojo-front-barrier':8},orders:[order('set-lounge',-13,-12),order('set-lounge',13,-12),order('set-pit',-13,-2,4),order('set-pit',13,-2,4),order('set-power',-22,-8),order('set-power',22,-8)]}
];
const seed=EXHIBITION_CHALLENGE_SEED,bays=expoBays(seed),points=expoPowerPoints(seed);
const tenant=(bay:number,assetId:string,label:string)=>({bay,assetId,label});
const boothOrders=(tenants:NonNullable<CreativeContract['expo']>['tenants'],pointIds:number[]):ContractOrder[]=>[
 ...tenants.map(t=>{const b=bays.find(b=>b.id===t.bay)!;return order(t.assetId,b.x,b.z);}),
 ...pointIds.map(id=>{const p=points.find(p=>p.id===id)!;return order('set-indoor-power',p.x,p.z);})
];
function expoContract(id:CreativeContractId,name:string,short:string,client:string,budget:number,deadline:number,crewCap:number,startingCrew:number,grade:number,tenants:NonNullable<CreativeContract['expo']>['tenants'],pointIds:number[]):CreativeContract{
 const orders=boothOrders(tenants,pointIds);
 // Finite hired physical inventory, not a bundle count. Includes shared supply stock.
 const stock=bill(orders.map((o,i)=>({...o,key:i+1,angle:0,height:0}))).counts;
 return {id,name,short,client,budget,deadline,crewCap,startingCrew,stock,orders,expo:{seed,grade,tenants}};
}
export const EXHIBITION_CONTRACTS:CreativeContract[]=[
 expoContract('expo-small','Small Booth · First exhibitor','Small booth','Bay 1: shell scheme, AV and counter. Book one house supply and keep the marked aisle clear.',1800,48,2,2,1,[tenant(1,'set-expo','First exhibitor')],[1]),
 expoContract('expo-island','Island Stand · Launch day','Island stand','Bay 3: open-sided island for the product launch. Reserve the open island kit, not a shell wall; choose a reachable power point.',780,24,3,1,2,[tenant(3,'set-expo-island','Product launch')],[2]),
 expoContract('expo-tenants','Late Exhibitors · Multi-tenant expo','Multi-tenant','Five signed bay orders: two shell, two drape and one island. Two supplies only, choose power coverage and use crew or rush service to hit deadline.',5650,95,4,1,3,[tenant(1,'set-expo','Audio supplier'),tenant(2,'set-expo-drape','Brand A'),tenant(4,'set-expo','Lighting supplier'),tenant(6,'set-expo-drape','Brand B'),tenant(8,'set-expo-island','Late exhibitor')],[2,3])
];
export const contractFor=(id:unknown)=>[...CREATIVE_CONTRACTS,...EXHIBITION_CONTRACTS].find(c=>c.id===id);
export function exhibitionContractUnlocked(id:unknown,completed:readonly string[]){const index=EXHIBITION_CONTRACT_IDS.indexOf(id as typeof EXHIBITION_CONTRACT_IDS[number]);return index<1||EXHIBITION_CONTRACT_IDS.slice(0,index).every(id=>completed.includes(id));}
export const exhibitionContractCompleted=(id:unknown)=>exhibitionContractId(id);
export function exhibitionTenantFor(c:CreativeContract,bay:number){return c.expo?.tenants.find(t=>t.bay===bay);}
export function contractLayoutIssue(c:CreativeContract,d:CreativeDraft,item:CreativeItem):string{
 if(!c.expo)return '';
 if(!d.expoPlan||d.family!=='expo'||d.seed!==c.expo.seed)return 'This client brief requires its numbered exhibition hall.';
 if(item.assetId==='set-indoor-power')return '';
 const bay=expoBayForItem(d,item),assigned=bay&&exhibitionTenantFor(c,bay.id);
 if(!assigned)return 'Keep unbooked bays clear. Place the kit in an assigned exhibitor bay.';
 if(isExpoStand(item.assetId)&&item.assetId!==assigned.assetId)return 'Bay '+bay!.id+' is booked for '+CREATIVE_BY_ID[assigned.assetId].name+'.';
 return '';
}
export const contractSeconds=(d:CreativeDraft)=>Math.max(0,Math.ceil(d.logistics?.time??0));
const wanted=(orders:ContractOrder[],id:string)=>orders.filter(o=>o.assetId===id).reduce((n,o)=>n+o.quantity,0);
function quantities(items:CreativeItem[]){const result:Record<string,number>={};for(const i of items)result[i.assetId]=(result[i.assetId]??0)+itemQuantity(i);return result;}
export function contractStockIssue(c:CreativeContract,items:CreativeItem[]){
 const counts=bill(items).counts;
 if(c.expo){for(const [id,n] of Object.entries(counts))if(n>(c.stock[id]??0))return 'Exhibition stock limit: '+(c.stock[id]??0)+' × '+(CREATIVE_BY_ID[id]?.name??id)+'. Check the signed hire list.';return '';}
 for(const [id,limit] of Object.entries(c.stock))if((counts[id]??0)>limit)return 'Contract stock limit: '+limit+' × '+(CREATIVE_BY_ID[id]?.name??id)+'. Return kit or reduce quantity.';
 const stageCount=items.filter(i=>CREATIVE_BY_ID[i.assetId]?.tags.includes('stage')).length;
 const stageLimit=c.id==='weekender'?2:1;
 return stageCount>stageLimit?'Contract allows '+stageLimit+' stage package(s). Return an extra stage.':'';
}
/** Next kit uses a suggested gameplay slot; empty inventory is not auto-created. */
export function nextContractOrder(c:CreativeContract,items:CreativeItem[],d?:CreativeDraft):ContractOrder|undefined{
 if(c.expo){
  for(const tenant of c.expo.tenants){
   const b=bays.find(b=>b.id===tenant.bay)!;
   if(items.some(i=>i.assetId===tenant.assetId&&Math.hypot(i.x-b.x,i.z-b.z)<.26))continue;
   const o=order(tenant.assetId,b.x,b.z),candidate={...o,key:Math.max(0,...items.map(i=>i.key))+1,height:0,angle:0};
   return !d||!placementIssue({...d,items},candidate,Infinity)?o:undefined;
  }
  // Prefer specified power points but honour alternate legal choices. If the
  // required number already exists, move the feeds rather than booking extras.
  const needed=c.orders.filter(o=>o.assetId==='set-indoor-power').length;
  if(items.filter(i=>i.assetId==='set-indoor-power').length>=needed)return undefined;
  const preferred=c.orders.filter(o=>o.assetId==='set-indoor-power');
  for(const p of [...preferred,...points.map(p=>order('set-indoor-power',p.x,p.z))])if(!items.some(i=>i.assetId==='set-indoor-power'&&Math.hypot(i.x-p.x,i.z-p.z)<.26))return p;
  return undefined;
 }
 const q=quantities(items),seen:Record<string,number>={};
 for(const o of c.orders){const before=seen[o.assetId]??0,after=before+o.quantity;seen[o.assetId]=after;
  if((q[o.assetId]??0)<after){
   const remaining={...o,quantity:Math.min(o.quantity,after-(q[o.assetId]??0))};
   if(!d)return remaining;
   const candidate={...remaining,key:Math.max(0,...items.map(i=>i.key))+1,height:0,angle:0};
   const clear=(x:number,z:number)=>!placementIssue({...d,items},{...candidate,x,z},Infinity);
   if(clear(o.x,o.z))return remaining;
   // A partly reserved order occupies its original slot. Search nearby legal gameplay
   // slots, including edges of existing kit, rather than ordering over that stock.
   const nearby:{x:number;z:number}[]=[];
   const fp=itemFootprint(candidate);
   for(const i of items){const f=itemFootprint(i);for(const sign of [-1,1]){
    nearby.push({x:i.x+sign*(f[0]+fp[0])/2+sign*.1,z:o.z},{x:o.x,z:i.z+sign*(f[1]+fp[1])/2+sign*.1});
   }}
   for(const dx of [-12,-8,-4,-2,0,2,4,8,12])for(const dz of [-12,-8,-4,-2,0,2,4,8,12])nearby.push({x:o.x+dx,z:o.z+dz});
   nearby.sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z));
   for(const pos of nearby.slice(0,160))if(clear(pos.x,pos.z))return {...remaining,...pos};
   return undefined;
  }
 }
}
export function contractGoals(c:CreativeContract,items:CreativeItem[]){
 const q=quantities(items);
 const goals=Array.from(new Set(c.orders.map(o=>o.assetId))).map(id=>{const count=q[id]??0,total=wanted(c.orders,id);
  return {id,label:CREATIVE_BY_ID[id]?.name??id,count:Math.min(count,total),total,done:count>=total};
 });
 if(c.expo){
  const matched=c.expo.tenants.filter(t=>{const b=bays.find(b=>b.id===t.bay)!;return items.some(i=>i.assetId===t.assetId&&Math.hypot(i.x-b.x,i.z-b.z)<.26);});
  const goal=(id:string,label:string,count:number,total:number)=>({id,label,count,total,done:count>=total});
  goals.push(goal('tenant-matches','Signed bay orders',matched.length,c.expo.tenants.length));
  const virtualDraft={family:'expo',seed:c.expo.seed,expoPlan:true,items} as CreativeDraft;
  const unpowered=expoUnpoweredBays(virtualDraft);
  const served=matched.filter(t=>!unpowered.includes(t.bay)).length;
  goals.push(goal('venue-power-coverage','Powered exhibitor bays',served,c.expo.tenants.length));
 }
 if(c.id==='weekender'){
  const stages=items.filter(i=>i.assetId==='set-lounge'),powers=items.filter(i=>i.assetId==='set-power'),pits=items.filter(i=>i.assetId==='set-pit'&&itemQuantity(i)>=4);
  // Each stage requires a separate game power route and separate correctly faced pit line.
  const paired=(choices:CreativeItem[],match:(a:CreativeItem,b:CreativeItem)=>boolean)=>{
   const assigned=new Map<number,number>();const attach=(i: number,seen:Set<number>):boolean=>{for(let j=0;j<choices.length;j++){if(seen.has(j)||!match(stages[i],choices[j]))continue;seen.add(j);const old=assigned.get(j);if(old===undefined||attach(old,seen)){assigned.set(j,i);return true;}}return false;};for(let i=0;i<stages.length;i++)attach(i,new Set());return Math.min(2,assigned.size);
  };
  const feeds=paired(powers,(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<=24);
  const fronts=paired(pits,(a,b)=>{const angle=a.angle*Math.PI/180,dx=b.x-a.x,dz=b.z-a.z,front=dx*Math.sin(angle)+dz*Math.cos(angle),side=dx*Math.cos(angle)-dz*Math.sin(angle);return front>=5&&front<=22&&Math.abs(side)<13;});
  goals.push({id:'paired-feeds',label:'Separate stage power routes',count:feeds,total:2,done:feeds===2},{id:'paired-pits',label:'Separate pit lines in front of stages',count:fronts,total:2,done:fronts===2});
 }
 return goals;
}
/** Missing package quantities after both installed and confirmed orders.
 * Layout goals (e.g. independent feeds) remain separate from the supplier list. */
export function contractShortages(c:CreativeContract,installed:CreativeItem[],ordered:CreativeItem[],state:LogisticsState){
 const built=quantities(installed),reserved=quantities(ordered);
 return Array.from(new Set(c.orders.map(o=>o.assetId))).map(id=>{
  const required=wanted(c.orders,id),ready=Math.min(required,built[id]??0),pending=Math.min(required-ready,reserved[id]??0),missing=required-ready-pending;
  const template=c.orders.find(o=>o.assetId===id)!;
  // A fixed stage/backline package is one order; never price repeated packages as one unit.
  const missingOrders=c.orders.filter(o=>o.assetId===id).reduce((acc,o)=>{
   const fulfilled=Math.min(acc.remaining,o.quantity),quantity=o.quantity-fulfilled;
   acc.remaining-=fulfilled;
   if(quantity>0)acc.items.push({...template,quantity,key:0,angle:0,height:0});
   return acc;
  },{remaining:ready+pending,items:[] as CreativeItem[]}).items;
  const hire=missingOrders.reduce((n,i)=>n+quote(state,i).hire,0),
    wages=missingOrders.reduce((n,i)=>n+quote(state,i).wages,0),
    rush=missingOrders.reduce((n,i)=>n+quote(state,i,'rush').delivery,0);
  return {id,label:CREATIVE_BY_ID[id]?.name??id,required,ready,pending,missing,hire,wages,rush};
 });
}
/** Optional/extra package spending is advisory: players can still design beyond the brief. */
export function contractExtras(c:CreativeContract,items:CreativeItem[]){
 const q=quantities(items);
 return Object.entries(q).flatMap(([id,count])=>{
  const extra=count-wanted(c.orders,id);
  return extra>0?[{id,label:CREATIVE_BY_ID[id]?.name??id,quantity:extra}]:[];
 });
}
export type ContractRating={contractId:CreativeContractId;score:number;metBrief:boolean;seconds:number;cost:number;reasons:string[];next:string};
export function rateContract(c:CreativeContract,d:CreativeDraft,cost:number):ContractRating{
 const goals=contractGoals(c,d.items),done=goals.filter(g=>g.done).length,seconds=contractSeconds(d),missing=goals.filter(g=>!g.done);
 const base=40,brief=Math.round(30*done/Math.max(1,goals.length));
 const budget=cost<=c.budget?Math.round(15*Math.min(1,(c.budget-cost)/(c.budget*.2))):0;
 const time=seconds<=c.deadline?15:Math.max(0,Math.round(15*(2-seconds/c.deadline)));
 const stock=contractStockIssue(c,d.items)||(c.expo?d.items.map(i=>contractLayoutIssue(c,d,i)).find(Boolean)??'':'');
 const reasons=[done+'/'+goals.length+' client kit goals met',cost.toLocaleString('en-GB')+' / '+c.budget.toLocaleString('en-GB')+' hire cr',''+seconds+'s / '+c.deadline+'s logistics target'];
 if(stock)reasons.push(stock);
 const metBrief=!missing.length&&!stock&&cost<=c.budget&&(!c.expo||seconds<=c.deadline);
 const next=missing.length?'Complete '+missing.map(g=>g.label+' ('+g.count+'/'+g.total+')').join(', ')+'.':stock||cost>c.budget?'Return surplus kit and verify hire credits.':seconds>c.deadline?'Try another run with independent deliveries queued and more staff in the slow department.':budget<15?'Use fewer optional items or a more economical crew balance on replay.':'Client brief met. Tour the event or try another contract.';
 return {contractId:c.id,score:Math.min(100,base+brief+budget+time),metBrief,seconds,cost:Math.ceil(cost),reasons,next};
}
/** Confirm the suggested kit route is valid and uses only real registered stock. */
export function contractPlanIssues(c:CreativeContract,d:CreativeDraft){const items:CreativeItem[]=[];const failures:string[]=[];for(const [i,o] of c.orders.entries()){
 const item={...o,key:i+1,height:0,angle:0};const error=placementIssue({...d,items},item,c.budget)||contractLayoutIssue(c,d,item)||contractStockIssue(c,[...items,item]);if(error)failures.push(error);items.push(item);
 }return failures;}
