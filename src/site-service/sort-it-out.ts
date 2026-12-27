/** Clearing up after a show: litter, labelled bins and skips, cages, bales, bays, the sign and the floor scrubber. Pure rules; no walking, driving, timing, drawing or saving.
 * Crew orders go begin -> finish, or cancel. Every piece of litter is counted from the ground to the collection truck and never changes stream.
 * Fictional game rules; not waste handling guidance. */
import {ASSETS,BALES,CAGES_PER_BALE,CAGE_GATE,CAGE_LOADS,CAGE_LOOKS,CREW,DIVIDER,FLAG_UP,SCRUB,SCRUBBER_LOOKS,SOLIDS,type SortSolid} from './sort-it-out-data';
export type Stream='general'|'cans'|'card'|'food';
export type BaleStream='card'|'cans';
/** heading in radians, 0 faces +Z. */
export type Pose={x:number;z:number;heading:number};
export type Area={x:number;z:number;hx:number;hz:number;yaw?:number};
export type Litter={x:number;z:number;stream:Stream;pieces:number};
/** Bins and skips are the game's own models; this kit adds their labels. */
export type Bin={id:string;kind:'bin'|'skip';pose:Pose;label:Stream|null;pieces:number};
export type Cage={id:string;pose:Pose;stream:BaleStream;open:boolean;pieces:number};
/** The front of a bay faces +Z. bales: in stacking order. flag: the sign's FULL plate for it. */
export type Bay={id:string;pose:Pose;stream:BaleStream;width:number;depth:number;levels:number;loose:number;bales:string[];flag:boolean};
export type Ground=Area&{surface:'hard'|'grass'|'walkway'};
export type Order=
 |{do:'pick';litter:string;crew:string}
 |{do:'drop';bin:string;crew:string}
 |{do:'put-down';/** a bag of litter goes back on the floor, so full hands never stop the job */x:number;z:number;crew:string}
 |{do:'label';bin:string;label:Stream;crew:string}
 |{do:'tip';bin:string;/** a cage or a skip */to:string;crew:string}
 |{do:'cage';cage:string;on:boolean;crew:string}
 |{do:'move';unit:string;to:Pose;crew:string}
 |{do:'empty';cage:string;bay:string;crew:string}
 |{do:'bale';bay:string;/** where the new bale appears */at:Pose;crew:string}
 |{do:'stack';bale:string;bay:string;/** the forklift */crew:string}
 |{do:'flag';bay:string;up:boolean;crew:string}
 |{do:'collect';/** a bay or a skip */from:string;/** the truck */crew:string}
 |{do:'brush';down:boolean;crew:string}
 |{do:'water';crew:string};
export type Job={id:string;order:Order};
export type Tuning={/** pieces one person carries */hand:number;/** pieces in a full bin, which is one cage load */bin:number;/** pieces a skip holds */skip:number;/** how near things must be to pass a load over, metres */near:number;/** square metres one tank cleans */tank:number};
/** Adjustable game defaults, not real quantities. */
export const TUNING:Tuning={hand:10,bin:20,skip:400,near:2.6,tank:60};
/** Size of one square of cleaned floor. */
export const CELL=.25;
export type Sorting={litter:Record<string,Litter>;hands:Record<string,{stream:Stream;pieces:number}>;bins:Record<string,Bin>;cages:Record<string,Cage>;bays:Record<string,Bay>;/** bales not yet stacked */bales:Record<string,{stream:BaleStream;pose:Pose}>;stream:Record<string,BaleStream>;ground:Ground[];clean:Record<string,true>;scrubber:{pose:Pose;down:boolean;/** squares of cleaning left in the tank */water:number}|null;blocked:Area[];/** taken away for good */gone:Record<Stream,number>;/** everything ever dropped */total:Record<Stream,number>;jobs:Record<string,Job>;tuning:Tuning;next:number};
export type Result={site:Sorting;refused:string|null;id?:string};
/** The kit's shared action for each order, which chooses the crew animation. */
export const ORDER_VERB={pick:'collect',drop:'put','put-down':'put',label:'fit',tip:'work',cage:'open',move:'push',empty:'work',bale:'work',stack:'drive',flag:'switch',collect:'drive',brush:'switch',water:'fill'} as const satisfies Record<Order['do'],string>;
const zero=():Record<Stream,number>=>({general:0,cans:0,card:0,food:0});

export function newSorting(p:{litter?:Litter[];bins?:Omit<Bin,'pieces'|'label'>[];cages?:Omit<Cage,'pieces'|'open'>[];bays?:Omit<Bay,'loose'|'bales'|'flag'>[];ground?:Ground[];scrubber?:Pose;blocked?:Area[];tuning?:Partial<Tuning>}):Sorting{
 const by=<T extends {id:string}>(l:T[])=>Object.fromEntries(l.map(q=>[q.id,q])),tuning={...TUNING,...p.tuning},s:Sorting={litter:{},hands:{},bins:by((p.bins??[]).map(b=>({...b,label:null,pieces:0}))),cages:by((p.cages??[]).map(c=>({...c,open:false,pieces:0}))),bays:by((p.bays??[]).map(b=>({...b,loose:0,bales:[],flag:false}))),bales:{},stream:{},ground:p.ground??[],clean:{},scrubber:p.scrubber?{pose:p.scrubber,down:false,water:0}:null,blocked:p.blocked??[],gone:zero(),total:zero(),jobs:{},tuning,next:1};
 const c=structuredClone(s);for(const l of p.litter??[])litterDown(c,l);return c;
}
function litterDown(s:Sorting,l:Litter){s.litter['l'+s.next++]={...l};s.total[l.stream]+=l.pieces;}
/** Someone dropped more. */
export function drop(site:Sorting,l:Litter):Sorting{const s=structuredClone(site);if(Number.isInteger(l.pieces)&&l.pieces>0)litterDown(s,l);return s;}
export const cageHolds=(s:Sorting)=>s.tuning.bin*CAGE_LOADS;
export const baleHolds=(s:Sorting)=>cageHolds(s)*CAGES_PER_BALE;
const binHolds=(s:Sorting,b:Bin)=>b.kind==='bin'?s.tuning.bin:s.tuning.skip;
/** Everything that exists now, by stream. Always equals total. */
export function counted(s:Sorting):Record<Stream,number>{const n={...s.gone};for(const l of Object.values(s.litter))n[l.stream]+=l.pieces;for(const h of Object.values(s.hands))n[h.stream]+=h.pieces;for(const b of Object.values(s.bins))if(b.label)n[b.label]+=b.pieces;for(const c of Object.values(s.cages))n[c.stream]+=c.pieces;for(const b of Object.values(s.bays))n[b.stream]+=b.loose+b.bales.length*baleHolds(s);for(const b of Object.values(s.bales))n[b.stream]+=baleHolds(s);return n;}

// ---- places ----
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const at=(p:Pose,x:number,z:number)=>{const c=Math.cos(p.heading),n=Math.sin(p.heading);return {x:p.x+x*c+z*n,z:p.z-x*n+z*c};};
const put=<T extends Area>(p:Pose,b:T):T=>({...b,...at(p,b.x,b.z),yaw:(b.yaw??0)+p.heading});
const local=(a:Area,x:number,z:number)=>{const c=Math.cos(a.yaw??0),n=Math.sin(a.yaw??0),dx=x-a.x,dz=z-a.z;return [dx*c-dz*n,dx*n+dz*c] as const;};
const inside=(a:Area,x:number,z:number)=>{const [u,v]=local(a,x,z);return Math.abs(u)<=a.hx&&Math.abs(v)<=a.hz;};
function overlaps(a:Area,b:Area,slack=.005):boolean{for(const q of [a,b])for(const k of [0,1]){const t=(q.yaw??0)+k*Math.PI/2,ux=Math.cos(t),uz=-Math.sin(t),half=(v:Area)=>{const c=Math.cos(v.yaw??0),n=Math.sin(v.yaw??0);return v.hx*Math.abs(c*ux-n*uz)+v.hz*Math.abs(n*ux+c*uz);};if(Math.abs((a.x-b.x)*ux+(a.z-b.z)*uz)>=half(a)+half(b)-slack)return false;}return true;}
/** Where each bale goes in a bay, in its own space: back row first, each row up to full height. */
export function baySlots(b:Pick<Bay,'stream'|'width'|'depth'|'levels'>):{x:number;y:number;z:number}[]{const q=BALES[b.stream],gap=.08,nx=Math.floor((b.width-gap)/(q.hx*2+gap)),nz=Math.floor((b.depth-gap)/(q.hz*2+gap)),out:{x:number;y:number;z:number}[]=[];for(let k=0;k<nz;k++)for(let y=0;y<b.levels;y++)for(let i=0;i<nx;i++)out.push({x:(i-(nx-1)/2)*(q.hx*2+gap),y:y*q.y1,z:-b.depth/2+gap+q.hz+k*(q.hz*2+gap)});return out;}
export const bayFull=(b:Bay)=>b.bales.length>=baySlots(b).length;
/** Dividers down both sides of a bay, joined end to end, front left open. */
export function dividersFor(b:Pick<Bay,'pose'|'width'|'depth'>):Pose[]{const n=Math.ceil(b.depth/DIVIDER.length);return [-1,1].flatMap(side=>Array.from({length:n},(_,i)=>({...at(b.pose,side*(b.width/2+DIVIDER.hx),-b.depth/2+DIVIDER.length*(i+.5)),heading:b.pose.heading})));}
/** Signs whose FULL plate does not match the bay. */
export const wrongFlags=(s:Sorting)=>Object.values(s.bays).filter(b=>b.flag!==bayFull(b)).map(b=>b.id);
const BIN={bin:{hx:.34,hz:.42,y1:1.15},skip:{hx:1.02,hz:1.97,y1:1.35}} as const;
/** The cage gate at a point in its swing, 0 shut to 1 open, in the cage's own space. */
export function gateSolid(open:number):SortSolid{const g=CAGE_GATE,a=g.open*open*Math.PI/180,x=(g.x[0]+g.x[1])/2,z=(g.z[0]+g.z[1])/2,c=Math.cos(a),n=Math.sin(a);return {id:'gate',x:g.pivot[0]+x*c+z*n,z:g.pivot[1]-x*n+z*c,hx:(g.x[1]-g.x[0])/2,hz:(g.z[1]-g.z[0])/2,yaw:a,y0:g.y0,y1:g.y1};}
/** Solids for walking and driving. Leave one item out to move it. */
export function solidsOf(s:Sorting,skip?:string):SortSolid[]{const out:SortSolid[]=[],add=(id:string,p:Pose,l:readonly SortSolid[])=>{if(id!==skip)out.push(...l.map(b=>({...put(p,b),id:id+':'+b.id})));};
 for(const c of Object.values(s.cages))add(c.id,c.pose,[...SOLIDS.cage,gateSolid(c.open?1:0)]);for(const b of Object.values(s.bins))add(b.id,b.pose,[{id:'body',x:0,z:0,y0:0,...BIN[b.kind]}]);for(const [id,b] of Object.entries(s.bales))add(id,b.pose,[{id:'bale',x:0,z:0,y0:0,...BALES[b.stream]}]);if(s.scrubber)add('scrubber',s.scrubber.pose,SOLIDS.scrubber);
 for(const b of Object.values(s.bays)){dividersFor(b).forEach((p,i)=>add(b.id+'-side'+i,p,SOLIDS.divider));const slots=baySlots(b);b.bales.forEach((id,i)=>{const q=BALES[b.stream];add(id,b.pose,[{id:'bale',x:slots[i].x,z:slots[i].z,hx:q.hx,hz:q.hz,y0:slots[i].y,y1:slots[i].y+q.y1}]);});}return out;}
const size=(s:Sorting,id:string):Area[]=>s.cages[id]?[...SOLIDS.cage,gateSolid(0)]:s.bins[id]?[{x:0,z:0,...BIN[s.bins[id].kind]}]:id==='scrubber'&&s.scrubber?[...SOLIDS.scrubber]:[];
const noRoom=(s:Sorting,shape:Area[],to:Pose,skip?:string)=>shape.map(b=>put(to,b)).some(a=>[...solidsOf(s,skip),...s.blocked].some(b=>overlaps(a,b)))?'There is no room there.':null;
const apart=(a:Pose,b:Pose)=>Math.hypot(a.x-b.x,a.z-b.z);
const atFront=(s:Sorting,c:Cage,b:Bay)=>{const [u,v]=local({...b.pose,hx:0,hz:0,yaw:b.pose.heading},c.pose.x,c.pose.z);return Math.abs(u)<=b.width/2&&v>=b.depth/2+STAND&&v<=b.depth/2+s.tuning.near;};
/** Room for one person between an open cage and the bay. */
const STAND=1.3;
const gateBlocked=(s:Sorting,c:Cage)=>[.35,.7,1].some(t=>noRoom(s,[gateSolid(t)],c.pose,c.id))?'There is no room for the gate to swing.':null;

// ---- crew orders ----
/** What an order holds until it ends. */
export function holds(o:Order):string[]{const k=['crew:'+o.crew],u=(...l:string[])=>k.push(...l.map(q=>'unit:'+q));switch(o.do){case 'pick':k.push('litter:'+o.litter);break;case 'drop':case 'label':u(o.bin);break;case 'tip':u(o.bin,o.to);break;case 'cage':u(o.cage);break;case 'move':u(o.unit);break;case 'empty':u(o.cage,o.bay);break;case 'bale':case 'flag':u(o.bay);break;case 'stack':u(o.bale,o.bay);break;case 'collect':u(o.from);break;case 'brush':case 'water':u('scrubber');}return k;}
/** Why an order cannot start now, in words a player can act on. Null means go ahead. */
export function why(s:Sorting,o:Order):string|null{
 const mine=holds(o);for(const j of Object.values(s.jobs)){const hit=holds(j.order).find(h=>mine.includes(h));if(hit)return hit.startsWith('crew:')?'That crew member is busy.':'Someone else is using that.';}
 const hand=s.hands[o.crew],bin='bin' in o?s.bins[o.bin]:undefined,cage='cage' in o?s.cages[o.cage]:undefined,bay='bay' in o?s.bays[o.bay]:undefined;if('bin' in o&&!bin||'cage' in o&&!cage||'bay' in o&&!bay)return 'That is not on site.';if(hand&&o.do!=='pick'&&o.do!=='drop'&&o.do!=='label'&&o.do!=='put-down')return 'Empty your hands first.';
 switch(o.do){
  case 'pick':{const l=s.litter[o.litter];return !l?'That has been picked up.':hand&&hand.stream!==l.stream?'Empty your hands first.':hand&&hand.pieces>=s.tuning.hand?'That is too much to carry.':null;}
  case 'drop':return !hand?'There is nothing in hand.':!bin!.label?'Label it first.':bin!.label!==hand.stream?'That goes in the '+hand.stream+' bin.':bin!.pieces>=binHolds(s,bin!)?'That is full.':null;
  case 'put-down':return !hand?'There is nothing in hand.':[...solidsOf(s),...s.blocked].some(b=>overlaps({x:o.x,z:o.z,hx:.15,hz:.15},b))?'There is no room there.':null;
  case 'label':return bin!.pieces?'Empty it before changing the label.':bin!.label===o.label?'It already says that.':null;
  case 'tip':{
   const c=s.cages[o.to],k=s.bins[o.to];if(!c&&k?.kind!=='skip')return 'Tip it into a cage or a skip.';if(bin!.kind!=='bin')return 'A skip goes away on the truck.';if(!bin!.pieces)return 'It is empty.';if(apart(bin!.pose,(c??k!).pose)>s.tuning.near+(k?1.5:0))return 'Bring it closer first.';
   if(c)return c.stream!==bin!.label?'That cage is for '+c.stream+'.':!c.open?'Open the cage first.':c.pieces>=cageHolds(s)?'That is full.':null;return !k!.label?'Label it first.':k!.label!==bin!.label?'That skip is for '+k!.label+'.':k!.pieces>=s.tuning.skip?'That is full.':null;}
  case 'cage':return cage!.open===o.on?'It is already like that.':gateBlocked(s,cage!);
  case 'move':{const shape=size(s,o.unit);if(!shape.length)return 'That does not roll.';if(s.bins[o.unit]?.kind==='skip')return 'A skip goes away on the truck.';if(s.cages[o.unit]?.open)return 'Shut the cage first.';if(o.unit==='scrubber'&&s.scrubber!.down)return 'Lift the brush first.';return noRoom(s,shape,o.to,o.unit);}
  case 'empty':return cage!.stream!==bay!.stream?'That bay is for '+bay!.stream+'.':!cage!.pieces?'It is empty.':!cage!.open?'Open the cage first.':!atFront(s,cage!,bay!)?'Bring the cage to the front of the bay.':Math.cos(cage!.pose.heading-bay!.pose.heading)>-.9?'Turn the gate to face the bay.':null;
  case 'bale':return bay!.loose<baleHolds(s)?'There is not enough for a bale yet.':noRoom(s,[{x:0,z:0,...BALES[bay!.stream]}],o.at);
  case 'stack':{const b=s.bales[o.bale];return !b?'That is not a loose bale.':b.stream!==bay!.stream?'That bay is for '+bay!.stream+'.':bayFull(bay!)?'That bay is full.':null;}
  case 'flag':return bay!.flag===o.up?'It is already like that.':o.up&&!bayFull(bay!)?'That bay is not full.':!o.up&&bayFull(bay!)?'That bay is still full.':null;
  case 'collect':{const b=s.bays[o.from],k=s.bins[o.from];return b?!b.bales.length?'There is nothing to collect.':!b.flag?'Put the full sign up first.':null:k?.kind==='skip'?k.pieces?null:'There is nothing to collect.':'The truck only takes bales and skips.';}
  case 'brush':return !s.scrubber?'That is not on site.':s.scrubber.down===o.down?'It is already like that.':o.down&&!s.scrubber.water?'Fill the tank first.':null;
  case 'water':return !s.scrubber?'That is not on site.':s.scrubber.down?'Lift the brush first.':s.scrubber.water>=tankCells(s)?'The tank is full.':null;
 }
}
const no=(site:Sorting,refused:string):Result=>({site,refused});
export function begin(site:Sorting,order:Order):Result{const r=why(site,order);if(r)return no(site,r);const s=structuredClone(site),id='j'+s.next++;s.jobs[id]={id,order:structuredClone(order)};return {site:s,refused:null,id};}
export function finish(site:Sorting,id:string):Result{
 const j=site.jobs[id];if(!j)return no(site,'That job has already ended.');const s=structuredClone(site),o=s.jobs[id].order;delete s.jobs[id];
 switch(o.do){
  case 'pick':{const l=s.litter[o.litter],h=s.hands[o.crew]??={stream:l.stream,pieces:0},n=Math.min(l.pieces,s.tuning.hand-h.pieces);h.pieces+=n;l.pieces-=n;if(!l.pieces)delete s.litter[o.litter];break;}
  case 'drop':{const h=s.hands[o.crew],b=s.bins[o.bin],n=Math.min(h.pieces,binHolds(s,b)-b.pieces);b.pieces+=n;h.pieces-=n;if(!h.pieces)delete s.hands[o.crew];break;}
  case 'put-down':s.litter['l'+s.next++]={x:o.x,z:o.z,...s.hands[o.crew]};delete s.hands[o.crew];break;
  case 'label':s.bins[o.bin].label=o.label;break;
  case 'tip':{const b=s.bins[o.bin],c=s.cages[o.to],k=c??s.bins[o.to],n=Math.min(b.pieces,(c?cageHolds(s):s.tuning.skip)-k.pieces);b.pieces-=n;k.pieces+=n;break;}
  case 'cage':{const r=gateBlocked(s,s.cages[o.cage]);if(r)return no(site,r);s.cages[o.cage].open=o.on;break;}
  case 'move':{const r=noRoom(s,size(s,o.unit),o.to,o.unit);if(r)return no(site,r);(s.cages[o.unit]??s.bins[o.unit]??s.scrubber!).pose=o.to;break;}
  case 'empty':{const c=s.cages[o.cage];s.bays[o.bay].loose+=c.pieces;c.pieces=0;break;}
  case 'bale':{const b=s.bays[o.bay],r=noRoom(s,[{x:0,z:0,...BALES[b.stream]}],o.at);if(r)return no(site,r);const q='bale'+s.next++;b.loose-=baleHolds(s);s.bales[q]={stream:b.stream,pose:o.at};s.stream[q]=b.stream;break;}
  case 'stack':delete s.bales[o.bale];s.bays[o.bay].bales.push(o.bale);break;case 'flag':s.bays[o.bay].flag=o.up;break;
  case 'collect':{const b=s.bays[o.from],k=s.bins[o.from];if(b){s.gone[b.stream]+=b.bales.length*baleHolds(s);b.bales=[];}else{s.gone[k.label!]+=k.pieces;k.pieces=0;}break;}
  case 'brush':s.scrubber!.down=o.down;break;case 'water':s.scrubber!.water=tankCells(s);break;
 }
 return {site:s,refused:null};
}
/** Stop a job. Nothing has moved until finish. An item being pushed needs a clear place to stop. */
export function cancel(site:Sorting,id:string,setDown?:Pose):Result{const j=site.jobs[id];if(!j)return no(site,'That job has already ended.');const s=structuredClone(site),o=j.order;delete s.jobs[id];if(o.do==='move'){if(!setDown)return no(site,'Leave it somewhere clear first.');const r=noRoom(s,size(s,o.unit),setDown,o.unit);if(r)return no(site,r);(s.cages[o.unit]??s.bins[o.unit]??s.scrubber!).pose=setDown;}return {site:s,refused:null};}

// ---- floor ----
const tankCells=(s:Sorting)=>Math.round(s.tuning.tank/CELL**2);
export const surfaceAt=(s:Sorting,x:number,z:number)=>s.ground.filter(g=>inside(g,x,z)).at(-1)?.surface??null;
const BRUSH_Z=SCRUB.front-SCRUB.half;
/** Drive the scrubber along points with its brush down. Stops at the first thing it must not do and says why. Same result for few or many points. */
export function scrub(site:Sorting,path:readonly Pose[]):Result{
 if(!site.scrubber)return no(site,'That is not on site.');if(!site.scrubber.down)return no(site,'Lower the brush first.');if(Object.values(site.jobs).some(j=>holds(j.order).includes('unit:scrubber')))return no(site,'Someone else is using that.');
 const s=structuredClone(site),m=s.scrubber!,walls=[...solidsOf(s,'scrubber'),...s.blocked];
 for(const next of path){const from=m.pose,n=Math.max(1,Math.ceil(Math.max(Math.hypot(next.x-from.x,next.z-from.z)/.05,Math.abs(turn(next.heading-from.heading))/.05)));
  for(let i=1;i<=n;i++){const u=i/n,p={x:from.x+(next.x-from.x)*u,z:from.z+(next.z-from.z)*u,heading:from.heading+turn(next.heading-from.heading)*u},b=at(p,0,BRUSH_Z),R=SCRUB.half;
   for(const [dx,dz] of [[0,0],[R,0],[-R,0],[0,R],[0,-R]])if(surfaceAt(s,b.x+dx,b.z+dz)!=='hard')return {site:s,refused:'Hard floors only.'};
   if(Object.values(s.litter).some(l=>Math.hypot(l.x-b.x,l.z-b.z)<R+.15))return {site:s,refused:'Pick the litter up first.'};if(SOLIDS.scrubber.map(q=>put(p,q)).some(a=>walls.some(w=>overlaps(a,w))))return {site:s,refused:'Something is in the way.'};
   const c0=Math.floor((b.x-R)/CELL),c1=Math.floor((b.x+R)/CELL),d0=Math.floor((b.z-R)/CELL),d1=Math.floor((b.z+R)/CELL);
   for(let c=c0;c<=c1;c++)for(let d=d0;d<=d1;d++){const k=c+','+d;if(s.clean[k]||Math.hypot((c+.5)*CELL-b.x,(d+.5)*CELL-b.z)>R)continue;if(!m.water)return {site:s,refused:'Fill the tank first.'};m.water--;s.clean[k]=true;}m.pose=p;}}
 return {site:s,refused:null};
}
/** How much of the hard floor is clean, 0 to 1. */
export function floorClean(s:Sorting):number{let all=0,done=0;const seen=new Set<string>();for(const g of s.ground)if(g.surface==='hard'){const r=Math.hypot(g.hx,g.hz);for(let c=Math.floor((g.x-r)/CELL);c<=(g.x+r)/CELL;c++)for(let d=Math.floor((g.z-r)/CELL);d<=(g.z+r)/CELL;d++){const x=(c+.5)*CELL,z=(d+.5)*CELL,k=c+','+d;if(seen.has(k)||!inside(g,x,z)||surfaceAt(s,x,z)!=='hard')continue;seen.add(k);all++;if(s.clean[k])done++;}}return all?done/all:1;}

// ---- looks ----
export type Look={asset:string;joints:Record<string,number>;show:string[];hide:string[]};
const jobOn=(s:Sorting,id:string)=>Object.values(s.jobs).map(j=>j.order).find(o=>holds(o).includes('unit:'+id));
export function cageLook(s:Sorting,id:string,through=0):Look{const c=s.cages[id],o=jobOn(s,id),f=o?.do==='cage'?o.on?through:1-through:c.open?1:0,full=Math.ceil(c.pieces/s.tuning.bin),all=['Label_card','Label_cans','Fill_1','Fill_2','Fill_3'],show=all.filter(n=>n==='Label_'+c.stream||n.startsWith('Fill_')&&Number(n[5])<=full);return {asset:ASSETS.cage,joints:{Gate:CAGE_LOOKS.open.joints.Gate*f,Lid:CAGE_LOOKS.open.joints.Lid*f+0},show,hide:all.filter(n=>!show.includes(n))};}
export function labelLook(b:Bin):Look|null{if(!b.label)return null;const all=(['general','cans','card','food'] as const).map(n=>'Label_'+n),on='Label_'+b.label;return {asset:b.kind==='bin'?ASSETS['bin-label']:ASSETS['skip-label'],joints:{},show:[on],hide:all.filter(n=>n!==on)};}
/** The sign has four plates. bays: which bay each plate speaks for, left to right. */
export function signLook(s:Sorting,bays:readonly (string|null)[],through=0):Look{return {asset:ASSETS.sign,joints:Object.fromEntries([0,1,2,3].map(i=>{const b=bays[i]?s.bays[bays[i]!]:undefined,o=b?jobOn(s,b.id):undefined;return ['Flag_'+(i+1),FLAG_UP*(o?.do==='flag'?o.up?through:1-through:b?.flag?1:0)];})),show:[],hide:[]};}
/** driven: metres, turned: degrees the brush has spun, both kept by the game. */
export function scrubberLook(s:Sorting,through=0,driven=0,turned=0):Look&{/** scale the CleanWater strip by this */water:number}{const m=s.scrubber!,o=jobOn(s,'scrubber'),f=o?.do==='brush'?o.down?through:1-through:m.down?1:0,lid=o?.do==='water'?Math.min(1,4*Math.min(through,1-through)):0,d=SCRUBBER_LOOKS.scrubbing.joints,spin=driven/SCRUB.wheel*180/Math.PI;return {asset:ASSETS.scrubber,joints:{Tank_Lid:SCRUBBER_LOOKS.filling.joints.Tank_Lid*lid+0,Brush_Lift:d.Brush_Lift*f+0,Squeegee_Lift:d.Squeegee_Lift*f+0,Wheel_L:spin,Wheel_R:spin,Brush:f?turned:0},show:[],hide:[],water:Math.min(1,m.water/tankCells(s))};}
/** Where someone stands, faces and reaches. Null when nowhere clear was found. */
export function crewAt(kind:string,id:string,pose:Pose):{x:number;z:number;heading:number;hand:[number,number,number];posture:'stand'|'stoop'|'crouch';seconds:number}|null{const c=CREW.find(q=>q.kind===kind&&q.id===id);if(!c||c.from==='none')return null;const p=at(pose,c.stand[0],c.stand[1]),h=at(pose,c.hand[0],c.hand[2]);return {...p,heading:turn(c.face+pose.heading),hand:[h.x,c.hand[1],h.z],posture:c.posture,seconds:c.seconds};}
