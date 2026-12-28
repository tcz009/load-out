import {at,type Solid} from '../plant/forklift-motion';
import type {Spot} from '../plant/platform-lift';
import {BAY_ROOM,MARK,PUSHER,markGrade,markMiss,type MarkMiss} from './riser-motion';
import {BOX,CASES,ITEM_SIZE,KIT_CASES,MC,PIECES,SHIFTS,SOCKETS,STEPS,STEPS_AWAY,STEPS_WAIT,TAPE,allRisers,fixedSolids,itemSolid,riserSolids,stepsSolid,socketName,skirtEnd,stepsSpot,type Item,type PieceKind,type RiserPlan,type ShiftPlan,type SocketId} from './changeover-plan';
/** The changeover as plain facts: what is where, whose turn it is, and what a
 * touch on any real thing does. One way in for finger, keyboard and "crew does
 * it", so all three keep the same order: front line first, then the riser. */
export type Phase='brief'|'clear'|'off'|'on'|'set'|'check'|'prop'|'stand'|'strip'|'result';
export type ItemNow={at:'stage'|'wait'|'hand'|'case'|'mark';/** the channel its lead is in, or in hand on the way there */lead:SocketId|'hand'|null;x:number;z:number;miss:number};
export type RiserNow={x:number;z:number;heading:number;/** back left, back right, front left, front right, as it is pushed */brakes:[boolean,boolean,boolean,boolean];step:'locked'|'rolling'|'braking'|'done';off:number;yaw:number;/** the cloth along its front: ends fixed so far, 2 is finished */skirt:0|1|2};
export type Hold={kind:'item'|'lead'|'steps'|'piece'|'skirt';/** a skirt keeps the end already fixed: `id:0` */id:string}|null;
export type Tally={bumps:number;mc:number;patch:number;calls:number;/** seconds until the go */time:number};
export type ChangeSave={v:1;shift:1|2|3;phase:Phase;items:Record<string,ItemNow>;risers:Record<string,RiserNow>;/** next act's steps */steps:'wait'|'hand'|'set'|'none';/** steps on the old riser */oldSteps:'on'|'hand'|'away'|'none';cased:PieceKind[];hold:Hold;checked:number;tally:Tally;me:{x:number;z:number};stars:[number,number,number];tips:[number,number,number]};
export const SAVE_KEY='loadout.band-changeover.v1';
const PHASES:readonly Phase[]=['brief','clear','off','on','set','check','prop','stand','strip','result'];
export const shiftOf=(s:ChangeSave):ShiftPlan=>SHIFTS[s.shift-1];
export const emptyTally=():Tally=>({bumps:0,mc:0,patch:0,calls:0,time:0});
const key=(act:'clear'|'set',i:Item)=>act+':'+i.id;
export const itemKey=key;
/** Every front line item of the shift with its key, old act first. */
export const itemsOf=(p:ShiftPlan)=>[...p.clear.map(i=>({key:key('clear',i),act:'clear' as const,item:i})),...p.set.map(i=>({key:key('set',i),act:'set' as const,item:i}))];
export const START={x:.1,z:-.5} as const;
export function beginShift(s:Pick<ChangeSave,'stars'|'tips'>,id:1|2|3):ChangeSave{
 const p=SHIFTS[id-1],items:Record<string,ItemNow>={},risers:Record<string,RiserNow>={};
 for(const {key:k,act,item:i} of itemsOf(p))items[k]=act==='clear'?{at:'stage',lead:i.socket,x:i.x,z:i.z,miss:0}:{at:'wait',lead:null,x:i.from!.x,z:i.from!.z,miss:0};
 for(const r of allRisers(p))risers[r.id]={...r.from,brakes:[true,true,true,true],step:'locked',off:0,yaw:0,skirt:0};
 return {v:1,shift:id,phase:'brief',items,risers,steps:p.risersOn.some(r=>r.steps)?'wait':'none',oldSteps:p.risersOff.length?'on':'none',cased:[],hold:null,checked:0,tally:emptyTally(),me:{...START},stars:[...s.stars],tips:[...s.tips]};
}
export const freshSave=()=>beginShift({stars:[0,0,0],tips:[0,0,0]},1);
export const unlocked=(s:Pick<ChangeSave,'stars'>,id:number)=>id===1||s.stars[id-2]>0;
// ---- Whose turn ------------------------------------------------------------------
/** The riser being worked on now. */
export function activeRiser(s:ChangeSave):RiserPlan|null{
 const p=shiftOf(s),list=s.phase==='off'?p.risersOff:s.phase==='on'?p.risersOn:s.phase==='prop'&&p.prop?[p.prop]:[];return list.find(r=>s.risers[r.id].step!=='done')??null;
}
/** Both hands on it and all four brakes off: the player is pushing. */
export const pushing=(s:ChangeSave)=>{const r=activeRiser(s);return !!r&&s.risers[r.id].step==='rolling';};
/** Channels are called in the order they sit on the box. */
export const callOrder=(p:ShiftPlan)=>[...p.set].sort((a,b)=>SOCKETS.findIndex(q=>q.id===a.socket)-SOCKETS.findIndex(q=>q.id===b.socket));
export const calling=(s:ChangeSave)=>s.phase==='check'?callOrder(shiftOf(s))[s.checked]??null:null;
/** Braked, but still bare along the front. GUESS: the skirt goes on after the brakes. */
export const bareRiser=(s:ChangeSave)=>shiftOf(s).risersOn.find(r=>r.skirt&&s.risers[r.id].step==='done'&&s.risers[r.id].skirt<2)??null;
export const stepsRiser=(s:ChangeSave)=>shiftOf(s).risersOn.find(r=>r.steps)??null;
export const castorSpot=(r:RiserPlan,p:{x:number;z:number;heading:number},i:number)=>at(p,(i%2?-1:1)*(r.body.hx-.12),(i<2?-1:1)*(r.body.hz-.12));
/** Where a piece of the old kit stands in the world. */
export function pieceSpot(s:ChangeSave,id:PieceKind){const r=shiftOf(s).risersOff[0],p=s.risers[r.id],q=PIECES.find(o=>o.id===id)!;return {...at({x:p.x,z:p.z,heading:p.heading+r.turn},q.x,q.z),y:q.y};}
export type Target={/** what is touched */thing:string;/** where that is */x:number;z:number;y:number;/** how close hands must be */reach:number;verb:string;label:string;/** where to stand when the thing cannot be walked up to from any side */stand?:{x:number;z:number}};
const REACH=.95;
/** Everything worth touching next. The picture lights these up and nothing else. */
export function targets(s:ChangeSave):Target[]{
 const p=shiftOf(s),out:Target[]=[],hold=s.hold,add=(thing:string,q:{x:number;z:number},y:number,verb:string,label:string,reach=REACH,stand?:{x:number;z:number})=>out.push({thing,x:q.x,z:q.z,y,reach,verb,label,...stand?{stand}:{}});
 if(hold){
  if(hold.kind==='item'){const i=itemsOf(p).find(o=>o.key===hold.id)!;if(i.act==='clear'){const c=CASES.find(q=>q.kind===i.item.kind)!;add('case:'+c.kind,c,.7,'CASE IT',c.name,1.15);}else add('mark:'+i.item.id,i.item,.02,'PUT DOWN',i.item.name+' tape',1);}
  if(hold.kind==='lead')add('box',BOX,.5,'PLUG IN','stage box',1.25);
  if(hold.kind==='steps')hold.id==='old'?add('steps-away',STEPS_AWAY,.02,'PUT DOWN','steps bay',1.2):add('steps-mark',stepsSpot(s.risers[stepsRiser(s)!.id],stepsRiser(s)!),.02,'PUT DOWN','riser side',1.25);
  if(hold.kind==='skirt'){const [id,end]=hold.id.split(':'),r=p.risersOn.find(q=>q.id===id)!;add('skirt:'+id+':'+(1-Number(end)),skirtEnd(s.risers[id],r,1-Number(end)),.95,'FIX IT','far end of the skirt',1);}
  if(hold.kind==='piece'){const c=KIT_CASES.find(q=>q.id===PIECES.find(o=>o.id===hold.id)!.home)!;add('kitcase:'+c.id,c,.7,'CASE IT',c.name,1.15);}
  return out;
 }
 if(s.phase==='clear')for(const i of p.clear){const n=s.items[key('clear',i)];if(n.at==='stage')add('item:'+key('clear',i),n,ITEM_SIZE[i.kind].h*.6,n.lead?'UNPLUG':'PICK UP',i.name);}
 const r=activeRiser(s),bare=s.phase==='on'?bareRiser(s):null;
 if(bare)for(const e of [0,1])add('skirt:'+bare.id+':'+e,skirtEnd(s.risers[bare.id],bare,e),.95,'FIT SKIRT',bare.name+' skirt',1);
 else if(r){const n=s.risers[r.id];if(n.step!=='rolling')n.brakes.forEach((b,i)=>{if(b===(n.step==='locked')&&(i<2))add('brake:'+r.id+':'+i,castorSpot(r,n,i),.12,n.step==='locked'?'BRAKE OFF':'BRAKE ON',(i?'right':'left')+' brake',1);});}
 else if(s.phase==='on'&&s.steps==='wait')add('steps',STEPS_WAIT,.7,'PICK UP','steps',1.25);
 if(s.phase==='set')for(const i of p.set){const n=s.items[key('set',i)];if(n.at==='wait')add('item:'+key('set',i),n,ITEM_SIZE[i.kind].h*.6,'PICK UP',i.name);else if(n.at==='mark'&&!n.lead)add('item:'+key('set',i),n,ITEM_SIZE[i.kind].h*.6,'TAKE LEAD',i.name);}
 const c=calling(s);if(c){const n=s.items[key('set',c)];add('item:'+key('set',c),n,ITEM_SIZE[c.kind].h*.6,'ANSWER',c.name);}
 if(s.phase==='stand')add('wing',CLEAR,.02,'STAND CLEAR','wing',.7);
 if(s.phase==='strip'){for(const q of PIECES)if(!s.cased.includes(q.id)){const w=pieceSpot(s,q.id);add('piece:'+q.id,w,1+q.y+.3,'PICK UP',q.name,1.35);}if(s.oldSteps==='on'){const w=oldStepsSpot(s);add('oldsteps',w,.8,'PICK UP','steps',1.25);}}
 return out;
}
/** Off the stage and out of sight of the crowd. */
export const CLEAR={x:8.8,z:-.6} as const;
export function oldStepsSpot(s:ChangeSave):Spot{const r=shiftOf(s).risersOff[0],p=s.risers[r.id],e=r.body.extras![0];return {...at(p,e.x,e.z),heading:p.heading+Math.PI/2};}
/** Everything solid just now. `rolling` leaves out the riser being pushed, which looks after itself. */
export function solidsNow(s:ChangeSave,rolling:string|null=null):Solid[]{
 const p=shiftOf(s),out=fixedSolids(p);
 for(const r of allRisers(p))if(r.id!==rolling)out.push(...riserSolids(r,s.risers[r.id],r.id==='old'&&s.oldSteps==='on'));
 for(const {key:k,item:i} of itemsOf(p)){const n=s.items[k];if((n.at==='stage'||n.at==='wait'||n.at==='mark')&&ITEM_SIZE[i.kind].h>.2)out.push(itemSolid(k,i,n));}
 if(s.steps==='wait')out.push(stepsSolid('steps',STEPS_WAIT));if(s.steps==='set')out.push(stepsSolid('steps',stepsSpot(s.risers[stepsRiser(s)!.id],stepsRiser(s)!)));if(s.oldSteps==='away')out.push(stepsSolid('steps-old',STEPS_AWAY));return out;
}
/** What will be standing there once this is put down, so nobody is standing in it. */
export function landing(s:ChangeSave,thing:string,hands?:{x:number;z:number}):Solid|null{
 const [kind,id]=thing.split(':');if(kind==='steps-mark')return stepsSolid('steps',stepsSpot(s.risers[stepsRiser(s)!.id],stepsRiser(s)!));if(kind==='steps-away')return stepsSolid('steps-old',STEPS_AWAY);if(kind!=='mark')return null;
 const i=shiftOf(s).set.find(q=>q.id===id);return i&&ITEM_SIZE[i.kind].h>.2?itemSolid(key('set',i),i,hands??i):null;
}
// ---- What a touch does ---------------------------------------------------------------
export type Cue='unplug'|'lift'|'case'|'down'|'lead'|'plug'|'brake-off'|'brake-on'|'skirt'|'signal'|'dead'|'go'|'done'|'no';
export type Did={s:ChangeSave;ok:boolean;say:string;cue:Cue;/** opens the close look at the stage box */box?:boolean;/** an exact, square or clean result worth a word from Jim */good?:boolean};
const FRONT_FIRST='Front line first: mics, wedges and pedals. Then the riser rolls.';
/** True when that touch ended an errand: hands empty and nothing half done. Picking up, unplugging and one brake of a pair are only the start of one. */
export const errandOver=(s:ChangeSave,cue:Cue)=>!s.hold&&!(['unplug','lift','lead','brake-off','no'] as Cue[]).includes(cue)&&!Object.values(s.risers).some(r=>r.step==='rolling'||r.step==='braking'||r.skirt===1);
export type Touch={/** where the thing in hand really is */x?:number;z?:number;/** the riser is still moving */moving?:boolean};
/** One touch on one thing. Never changes `s`; out of order it changes nothing and says why. */
export function touch(was:ChangeSave,thing:string,by:Touch={}):Did{
 const s=structuredClone(was),p=shiftOf(s),[kind,a,b]=thing.split(':'),hold=s.hold;
 const no=(say:string):Did=>({s:was,ok:false,say,cue:'no'}),yes=(say:string,cue:Cue,more:Partial<Did>={}):Did=>{const before=s.phase;advance(s);return {s,ok:true,say:s.phase!==before?NEXT[s.phase]??say:say,cue,...more};};
 if(s.phase==='brief'||s.phase==='result')return no('');
 if(kind==='mc'){if(!was.tally.mc){s.tally.mc=1;return {s,ok:false,say:'That is the MC’s mic. It stays live.',cue:'no'};}return no('That is the MC’s mic. It stays live.');}
 if(kind==='item'){
  const k=a+':'+b,o=itemsOf(p).find(q=>q.key===k),n=s.items[k];if(!o||!n)return no('');
  if(s.phase==='check'){const c=calling(s)!;if(o.act!=='set')return no('');if(o.item.id!==c.id){s.tally.calls++;return {s,ok:false,say:socketName(c.socket)+' was called. That is the '+c.name+'.',cue:'no'};}
   if(n.lead===c.socket){s.checked++;return yes(socketName(c.socket)+' heard. '+(calling(s)?socketName(calling(s)!.socket)+' next.':''),'signal');}
   // Crossed leads come to light here, and only here.
   s.tally.patch++;n.lead=null;for(const q of p.set){const m=s.items[key('set',q)];if(m.lead===c.socket)m.lead=null;}s.phase='set';return {s,ok:true,say:'Nothing on '+socketName(c.socket)+'. The leads are crossed: plug them again.',cue:'dead'};}
  if(hold)return no('Hands full. Put this down first.');
  if(o.act==='clear'){if(n.at!=='stage')return no('');if(s.phase!=='clear')return no('');
   if(n.lead){n.lead=null;return yes('Unplugged. Now the '+o.item.name+' to its case.','unplug');}
   n.at='hand';s.hold={kind:'item',id:k};return yes('Take it to the '+CASES.find(c=>c.kind===o.item.kind)!.name+'.','lift');}
  if(s.phase!=='set')return no(s.phase==='clear'?'Clear the old act first.':s.phase==='off'||s.phase==='on'?'Risers first. The front line goes on last.':'That one is done.');
  if(n.at==='wait'){n.at='hand';s.hold={kind:'item',id:k};return yes('Set it on its tape.','lift');}
  if(n.at==='mark'&&!n.lead){n.lead='hand';s.hold={kind:'lead',id:k};return yes('Stage plan says '+socketName(o.item.socket)+'.','lead');}
  return no('Plugged in already.');
 }
 if(kind==='case'){if(hold?.kind!=='item')return no('');const o=itemsOf(p).find(q=>q.key===hold.id)!;if(o.act!=='clear')return no('That one is for the stage.');if(o.item.kind!==a)return no('Wrong case. That goes in the '+CASES.find(c=>c.kind===o.item.kind)!.name+'.');s.items[hold.id].at='case';s.hold=null;return yes('In its case.','case');}
 if(kind==='mark'){if(hold?.kind!=='item')return no('');const o=itemsOf(p).find(q=>q.key===hold.id)!;if(o.act!=='set'||o.item.id!==a)return no('That tape is for something else.');
  const x=by.x??o.item.x,z=by.z??o.item.z,m=Math.hypot(x-o.item.x,z-o.item.z);if(m>TAPE.ring)return no('A bit closer to the tape.');Object.assign(s.items[hold.id],{at:'mark',x,z,miss:Math.round(m*1000)/1000});s.hold=null;return yes(m<=TAPE.spot?'Spot on. Now its lead.':Math.round(m*100)+' cm off the tape. Now its lead.','down',{good:m<=TAPE.spot});}
 if(kind==='box'){if(hold?.kind!=='lead')return no(s.phase==='set'?'Pick up a lead first.':'');return {s:was,ok:true,say:'',cue:'no',box:true};}
 if(kind==='sock'){if(hold?.kind!=='lead')return no('');const id=a as SocketId,o=itemsOf(p).find(q=>q.key===hold.id)!;if(id==='M1'&&p.mc)return no('Mic 1 is the MC. Leave that one live.');if(!SOCKETS.some(q=>q.id===id)||p.set.some(q=>s.items[key('set',q)].lead===id))return no('Something is in that one already.');
  s.items[hold.id].lead=id;s.hold=null;return yes('The '+o.item.name+' is in '+socketName(id)+'.','plug');}
 if(kind==='brake'){
  const r=allRisers(p).find(q=>q.id===a),n=r&&s.risers[r.id],i=Number(b);if(!r||!n||!(i in n.brakes))return no('');
  if(s.phase==='clear')return no(FRONT_FIRST);if(n.step==='done')return no('That one is home. Leave the brakes on.');if(s.phase==='on'&&bareRiser(s))return no('Finish the skirt on the last one first.');if(activeRiser(s)?.id!==r.id)return no(s.phase==='off'?'The old riser goes off first.':r.id===p.prop?.id?'The lighting cart goes on last.':'Not that one yet.');if(hold)return no('Hands full. Put this down first.');
  if(n.step==='locked'){if(!n.brakes[i])return no('');n.brakes[i]=false;if(n.brakes.every(q=>!q)){n.step='rolling';return yes('Brakes off. Push gently: it is heavy.','brake-off');}return yes('Brake off.','brake-off');}
  if(n.step==='rolling'){
   if(by.moving)return no('Let it stop first.');const m=riserMiss(r,n);if(!m.inside)return no(r.bay?'Not in the bay yet.':'Not on the green marks yet.');
   n.step='braking';n.off=Math.round(m.off*1000)/1000;n.yaw=Math.round(m.yaw*1000)/1000;}
  if(n.brakes[i])return no('');n.brakes[i]=true;if(n.brakes.every(q=>q)){n.step='done';const g=r.bay?1:markGrade({off:n.off,yaw:n.yaw,inside:true});return yes(r.bay?'Parked and out of the way.':g>=1?'Square and dead on.':'Brakes on. '+Math.round(n.off*100)+' cm off, '+Math.round(n.yaw*57.3)+'° out.','brake-on',{good:!r.bay&&g>=1});}return yes('Brake on.','brake-on');
 }
 if(kind==='skirt'){const r=bareRiser(s),end=Number(b);if(s.phase!=='on'||!r||r.id!==a||end!==0&&end!==1)return no('');const n=s.risers[r.id];
  if(n.skirt===0){if(hold)return no('Hands full. Put this down first.');n.skirt=1;s.hold={kind:'skirt',id:a+':'+end};return yes('That end is on. Walk the cloth along to the other.','skirt');}
  if(hold?.kind!=='skirt'||hold.id===a+':'+end)return no('That end is on. Fix the other end.');n.skirt=2;s.hold=null;return yes('Skirt on. Nice and flat.','skirt');}
 if(kind==='steps'){if(s.phase==='clear')return no(FRONT_FIRST);if(s.steps!=='wait'||s.phase!=='on'||activeRiser(s)||bareRiser(s))return no('Not until the risers are on their marks and skirted.');if(hold)return no('Hands full. Put this down first.');s.steps='hand';s.hold={kind:'steps',id:'new'};return yes('Steps back against the riser.','lift');}
 if(kind==='steps-mark'){if(hold?.kind!=='steps'||hold.id!=='new')return no('');s.steps='set';s.hold=null;return yes('Steps in.','down');}
 if(kind==='wing'){if(s.phase!=='stand')return no('');s.phase=p.risersOff.length?'strip':'result';return {s,ok:true,say:s.phase==='strip'?NEXT.strip!:'',cue:'go'};}
 if(kind==='piece'){if(s.phase!=='strip')return no(s.phase==='clear'?FRONT_FIRST:'That gets stripped once the next act is on.');if(hold)return no('Hands full. Put this down first.');const q=PIECES.find(o=>o.id===a);if(!q||s.cased.includes(q.id))return no('');s.hold={kind:'piece',id:q.id};return yes('Take it to the '+KIT_CASES.find(c=>c.id===q.home)!.name+'.','lift');}
 if(kind==='kitcase'){if(hold?.kind!=='piece')return no('');const q=PIECES.find(o=>o.id===hold.id)!;if(q.home!==a)return no('Wrong case. That goes in the '+KIT_CASES.find(c=>c.id===q.home)!.name+'.');s.cased.push(q.id);s.hold=null;return yes('In its case.','case');}
 if(kind==='oldsteps'){if(s.phase!=='strip')return no(s.phase==='clear'?FRONT_FIRST:'Leave those on. The riser gets stripped later.');if(s.oldSteps!=='on')return no('');if(hold)return no('Hands full. Put this down first.');s.oldSteps='hand';s.hold={kind:'steps',id:'old'};return yes('Steps over by the back wall.','lift');}
 if(kind==='steps-away'){if(hold?.kind!=='steps'||hold.id!=='old')return no('');s.oldSteps='away';s.hold=null;return yes('Steps off.','down');}
 return no('');
}
const NEXT:Partial<Record<Phase,string>>={off:'Front line clear. Now the old riser: brakes off.',on:'Old one parked. Next riser: brakes off.',set:'Now the front line. Start with anything.',check:'Line check. Answer each channel as it is called.',prop:'Last thing on: the lighting cart. Brakes off.',stand:'Everyone clear. Get into the wing.',strip:'They are on. Now strip the old riser.',result:''};
/** Move on when a stage of the job is really finished. */
function advance(s:ChangeSave){
 const p=shiftOf(s);for(;;){const was=s.phase;
  if(s.phase==='clear'&&!s.hold&&p.clear.every(i=>s.items[key('clear',i)].at==='case'))s.phase=p.risersOff.length?'off':'on';
  if(s.phase==='off'&&!activeRiser(s))s.phase='on';
  if(s.phase==='on'&&!activeRiser(s)&&!bareRiser(s)&&!s.hold&&(s.steps==='set'||s.steps==='none'))s.phase='set';
  // GUESS: the line check comes before the stage is cleared, and the cart after it.
  if(s.phase==='set'&&!s.hold&&p.set.every(i=>{const n=s.items[key('set',i)];return n.at==='mark'&&!!n.lead&&n.lead!=='hand';}))s.phase='check';
  if(s.phase==='check'&&s.checked>=p.set.length)s.phase=p.prop?'prop':'stand';
  if(s.phase==='prop'&&!activeRiser(s))s.phase='stand';
  if(s.phase==='strip'&&s.cased.length===PIECES.length&&s.oldSteps==='away')s.phase='result';
  if(s.phase===was)return;}
}
export const riserMiss=(r:RiserPlan,p:{x:number;z:number;heading:number}):MarkMiss=>markMiss(p,r.to,r.bay?BAY_ROOM:MARK,r.bay);
// ---- Score -------------------------------------------------------------------------
export type Line={text:string;points:number};
export const TIP=20;
/** GUESS: the whole tip for being ready on time, gone a minute after. */
export const tipFor=(p:ShiftPlan,time:number)=>Math.max(0,Math.min(TIP,Math.ceil(TIP*(1-(time-p.seconds)/60))));
/** One hundred points, less what went wrong. Lateness only ever costs the tip. */
export function score(s:ChangeSave){
 const p=shiftOf(s),lines:Line[]=[],t=s.tally,lose=(text:string,points:number)=>{if(points>0)lines.push({text,points:-points});};
 for(const r of [...p.risersOn,...p.prop?[p.prop]:[]]){const n=s.risers[r.id],g=markGrade({off:n.off,yaw:n.yaw,inside:true});lose((r.name[0].toUpperCase()+r.name.slice(1))+' '+Math.round(n.off*100)+' cm off, '+Math.round(n.yaw*57.3)+'° out',Math.round((1-g)*18));}
 const wide=p.set.filter(i=>s.items[key('set',i)].miss>TAPE.spot);lose(wide.length+(wide.length===1?' item':' items')+' wide of the tape',wide.reduce((n,i)=>n+Math.ceil(4*(s.items[key('set',i)].miss-TAPE.spot)/(TAPE.ring-TAPE.spot)),0));
 lose(t.bumps+(t.bumps===1?' bump':' bumps'),Math.min(36,t.bumps*6));lose('Crossed leads',Math.min(24,t.patch*8));lose('Wrong channel answered',Math.min(9,t.calls*3));lose('Went for the MC’s live mic',t.mc*4);
 const total=Math.max(0,100+lines.reduce((n,l)=>n+l.points,0));return {total,lines,tip:tipFor(p,t.time),late:Math.max(0,Math.ceil(t.time-p.seconds)),stars:(total>=88?3:total>=66?2:1) as 1|2|3};
}
// ---- Save --------------------------------------------------------------------------
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,one=<X,>(v:unknown,list:readonly X[]):v is X=>list.includes(v as X);
/** Anything that is not a whole, believable save starts the shift again; earned stars and tips are kept when they can be read. */
export function readSave(text:string|null):ChangeSave{
 const fresh=freshSave();if(!text)return fresh;let o:Partial<ChangeSave>;try{o=JSON.parse(text);}catch{return fresh;}if(!o||typeof o!=='object'||o.v!==1)return fresh;
 if(Array.isArray(o.stars)&&o.stars.length===3&&o.stars.every(n=>Number.isInteger(n)&&num(n,0,3)))fresh.stars=[...o.stars] as [number,number,number];
 if(Array.isArray(o.tips)&&o.tips.length===3&&o.tips.every(n=>Number.isInteger(n)&&num(n,0,TIP)))fresh.tips=[...o.tips] as [number,number,number];
 const id=o.shift;if(id!==1&&id!==2&&id!==3||!unlocked(fresh,id))return fresh;
 const again=beginShift(fresh,id),p=SHIFTS[id-1];if(!one(o.phase,PHASES))return again;const x=(n:unknown)=>num(n,-8,23),z=(n:unknown)=>num(n,-7,6);
 try{
  for(const k of Object.keys(again.items)){const n=o.items![k];if(!one(n.at,['stage','wait','hand','case','mark'] as const)||!x(n.x)||!z(n.z)||!num(n.miss,0,TAPE.ring)||!(n.lead===null||n.lead==='hand'||SOCKETS.some(q=>q.id===n.lead)))return again;again.items[k]={at:n.at,lead:n.lead,x:n.x,z:n.z,miss:n.miss};}
  for(const k of Object.keys(again.risers)){const n=o.risers![k];if(!x(n.x)||!z(n.z)||!num(n.heading,-7,7)||!Array.isArray(n.brakes)||n.brakes.length!==4||!one(n.step,['locked','rolling','braking','done'] as const)||!num(n.off,0,1)||!num(n.yaw,0,1)||!one(n.skirt,[0,1,2] as const))return again;again.risers[k]={x:n.x,z:n.z,heading:n.heading,brakes:n.brakes.map(Boolean) as RiserNow['brakes'],step:n.step,off:n.off,yaw:n.yaw,skirt:n.skirt};}
  const t=o.tally!,m=o.me!,h=o.hold;if(!num(t.bumps,0,1e4)||!num(t.mc,0,1)||!num(t.patch,0,1e4)||!num(t.calls,0,1e4)||!num(t.time,0,1e7)||!x(m.x)||!z(m.z)||!num(o.checked,0,p.set.length)||!Number.isInteger(o.checked))return again;
  if(!one(o.steps,['wait','hand','set','none'] as const)||!one(o.oldSteps,['on','hand','away','none'] as const)||!Array.isArray(o.cased)||o.cased.some(c=>!PIECES.some(q=>q.id===c))||new Set(o.cased).size!==o.cased.length)return again;
  // What is in the hands has to agree with where things say they are.
  const held=[...Object.entries(again.items).flatMap(([k,n])=>[...n.at==='hand'?['item '+k]:[],...n.lead==='hand'?['lead '+k]:[]]),...o.steps==='hand'?['steps new']:[],...o.oldSteps==='hand'?['steps old']:[],...p.risersOn.filter(r=>again.risers[r.id].skirt===1).map(r=>'skirt '+r.id+(h?.id===r.id+':1'?':1':':0'))];
  if(h&&h.kind==='piece'?held.length||!PIECES.some(q=>q.id===h.id)||o.cased.includes(h.id as PieceKind):held.join()!==(h?h.kind+' '+h.id:''))return again;
  const s:ChangeSave={...again,phase:o.phase,steps:o.steps,oldSteps:o.oldSteps,cased:[...o.cased],hold:h?{kind:h.kind,id:h.id}:null,checked:o.checked,tally:{bumps:t.bumps,mc:t.mc,patch:t.patch,calls:t.calls,time:t.time},me:{x:m.x,z:m.z}};
  // Nothing may claim to be further on than the work that has been done.
  const reached=PHASES.indexOf(s.phase),done=(q:Phase)=>reached>PHASES.indexOf(q);
  if(done('clear')&&p.clear.some(i=>s.items[key('clear',i)].at!=='case')||done('off')&&p.risersOff.some(r=>s.risers[r.id].step!=='done')||done('on')&&(p.risersOn.some(r=>s.risers[r.id].step!=='done'||!!r.skirt&&s.risers[r.id].skirt!==2)||s.steps!=='set'&&s.steps!=='none')||done('set')&&p.set.some(i=>{const n=s.items[key('set',i)];return n.at!=='mark'||!n.lead||n.lead==='hand';})||done('check')&&s.checked!==p.set.length||done('prop')&&p.prop&&s.risers[p.prop.id].step!=='done'||s.phase==='result'&&p.risersOff.length&&(s.cased.length!==PIECES.length||s.oldSteps!=='away'))return again;
  return s;
 }catch{return again;}
}
export {PUSHER,STEPS};
