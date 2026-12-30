import {BIN_OUT,CARTS,CURTAIN,HALL,SETTINGS,SHIFTS,TROLLEY_HOME,bayOf,highOf,setSpotsOf,shiftOf,spotsOf,stagesOf,type Settings} from './chair-plan';
import {CART_IDS,newHall,visible,type Hall} from './chair-job';
/** What is kept between visits: the shift in hand, the whole hall as it stands, and the stars earned. */
export type Phase='brief'|'work'|'result';
export type ChairSave={v:1;phase:Phase;shift:1|2|3;hall:Hall;stars:[number,number,number];/** the last step the crew were asked to do */help:string};
export const freshSave=(id:1|2|3=1,stars:[number,number,number]=[0,0,0]):ChairSave=>({v:1,phase:'brief',shift:id,hall:newHall(shiftOf(id)),stars:[...stars],help:''});
export const unlocked=(s:Pick<ChairSave,'stars'>,id:number)=>id===1||s.stars[id-2]>0;
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,whole=(n:unknown,a:number,b:number)=>num(n,a,b)&&Number.isInteger(n);
const pose=(p:unknown)=>{const q=p as {x:unknown;z:unknown;yaw:unknown};return !!q&&num(q.x,HALL.x0,HALL.x1)&&num(q.z,HALL.z0,HALL.z1)&&num(q.yaw,-20,20);};
const cart=(p:unknown)=>pose(p)&&num((p as {tilt:unknown}).tilt,0,1);
/** A whole, believable hall: every chair is in one place only, and every stack stands on a real taped place. */
export function validHall(o:unknown,settings:Settings=SETTINGS):o is Hall{
 const h=o as Hall;if(!h||typeof h!=='object'||!SHIFTS.some(s=>s.id===h.shift))return false;const s=shiftOf(h.shift),slots=new Set([...spotsOf(s,settings),...bayOf(s,settings),...setSpotsOf(s,settings)].map(p=>p.id).concat(CART_IDS.slice(0,1+s.crew)));
 if(!stagesOf(s,settings).some(k=>k.id===h.stage)||!pose(h.me)||!cart(h.trolley)||!pose(h.bin)||!['','trolley','bin'].includes(h.push)||typeof h.open!=='boolean'||typeof h.broom!=='boolean'||typeof h.short!=='boolean')return false;
 if(!Array.isArray(h.chairs)||h.chairs.length!==s.total||h.chairs.some((c,i)=>c?.id!==i+1||!pose(c)||!['floor','you','crew-0','crew-1','stack','row'].includes(c.at)))return false;
 if(!Array.isArray(h.stacks)||h.stacks.some(k=>!k||!slots.has(k.slot)||!Array.isArray(k.items)||!k.items.length||k.items.length>highOf(s,settings)||k.items.some(i=>!i||!whole(i.id,1,s.total)||!num(i.dx,-1,1)||!num(i.dz,-1,1)))||new Set(h.stacks.map(k=>k.slot)).size!==h.stacks.length)return false;
 const stacked=h.stacks.flatMap(k=>k.items.map(i=>i.id));if(new Set(stacked).size!==stacked.length||h.chairs.some(c=>(c.at==='stack')!==stacked.includes(c.id))||h.chairs.filter(c=>c.at==='you').length>2)return false;
 if(!Array.isArray(h.litter)||h.litter.some(i=>!s.litter.some(l=>l.id===i))||!Array.isArray(h.fallen)||h.fallen.some(f=>!f||!h.litter.includes(f.id)||!num(f.x,-20,20)||!num(f.z,-20,20))||!whole(h.sack,0,99)||!whole(h.binned,0,999)||!Array.isArray(h.bits)||h.bits.length>60||h.bits.some(b=>!b||!num(b.x,-20,20)||!num(b.z,-20,20)||typeof b.kind!=='string'||!num(b.turn,-50,50)))return false;
 if(!Array.isArray(h.counted)||h.counted.some(c=>!slots.has(c))||!Array.isArray(h.crew)||h.crew.length!==s.crew||h.crew.some((c,i)=>!pose(c)||!cart(c.cart)||typeof c.push!=='boolean'||!whole(c.hand,0,s.total)||h.chairs.filter(k=>k.at==='crew-'+i).length!==(c.hand?1:0)||c.hand&&h.chairs[c.hand-1].at!=='crew-'+i))return false;
 // The last chair stays behind the curtain until somebody pulls it.
 const last=h.chairs[s.total-1];if(!h.open&&(last.at!=='floor'||last.x>CURTAIN.x)||!h.open&&h.chairs.some(c=>!visible(h,c.id)&&c!==last))return false;
 const t=h.tally;return !!t&&(['clean','crooked','drops','spills','knocks','helped'] as const).every(k=>whole(t[k],0,1e5))&&num(t.time,0,1e7);
}
/** Saves from before 28 December's changes: the rubbish used to come before the chairs, and the stacks went two at a
 * time on a flat trolley. What was left on the seats stays there, and any stack not on its tape is loose chairs again. */
function turnRound(h:Hall){
 if(!h||typeof h!=='object'||!Array.isArray(h.litter)||!Array.isArray(h.stacks)||!Array.isArray(h.chairs)||!Array.isArray(h.crew)||!h.trolley)return;
 if(h.fallen===undefined){h.fallen=[];if(h.stage==='litter'){h.stage='chairs';h.binned+=h.sack;h.sack=0;}else if(h.stage==='rows'&&h.push!=='bin')h.bin={...BIN_OUT};}
 // From before 30 December: fewer of the crew were on the first two shifts. The rest walk in.
 if(SHIFTS.some(s=>s.id===h.shift)){const s=shiftOf(h.shift);if(h.crew.length<s.crew){const f=newHall(s);while(h.crew.length<s.crew)h.crew.push(f.crew[h.crew.length]);}}
 if(h.trolley.tilt===undefined){h.trolley={...TROLLEY_HOME,tilt:0};if(h.push==='trolley')h.push='';h.crew.forEach((c,i)=>{c.cart={...CARTS[i]??CARTS[0],tilt:0};c.push=false;});
  const s=shiftOf(h.shift),f=newHall(s),bay=bayOf(s);if(h.chairs.length!==s.total)return;
  if(h.stage==='chairs'||h.stage==='count'){
   // The busier shifts now stack higher, on other marks: that step starts again. The first keeps every stack it has.
   if(highOf(s)!==8){Object.assign(h,{chairs:f.chairs,stacks:[],fallen:[],litter:f.litter,counted:[],short:false,open:false,stage:'chairs',me:f.me,push:'',crew:f.crew});return;}
   for(const k of h.stacks)if(String(k?.slot).startsWith('trolley'))k.slot=[...spotsOf(s),...bay].find(p=>!h.stacks.some(o=>o.slot===p.id))!.id;
  }else{const out=h.stage==='rows'?[]:h.chairs.filter(c=>c.at==='row'),l=h.chairs.filter(c=>!out.includes(c)),n=highOf(s);h.stacks=[];l.forEach((c,i)=>{const id=bay[Math.floor(i/n)].id;let k=h.stacks.find(k=>k.slot===id);if(!k)h.stacks.push(k={slot:id,items:[]});k.items.push({id:c.id,dx:0,dz:0});c.at='stack';delete c.tip;});h.counted=h.stacks.map(k=>k.slot);h.crew.forEach(c=>{c.hand=0;});}
 }
}
/** Anything that is not a whole save starts afresh; stars already earned are kept when they can be read. */
export function readSave(text:string|null):ChairSave{
 if(!text)return freshSave();let o:Partial<ChairSave>;try{o=JSON.parse(text);}catch{return freshSave();}if(!o||typeof o!=='object'||o.v!==1)return freshSave();
 turnRound(o.hall as Hall);const stars=(Array.isArray(o.stars)&&o.stars.length===3&&o.stars.every(n=>whole(n,0,3))?[...o.stars]:[0,0,0]) as [number,number,number],id=o.shift;if(id!==1&&id!==2&&id!==3||!unlocked({stars},id))return freshSave(1,stars);
 if(o.phase!=='brief'&&o.phase!=='work'&&o.phase!=='result'||!validHall(o.hall)||o.hall.shift!==id)return freshSave(id,stars);return {v:1,phase:o.phase,shift:id,hall:o.hall,stars,help:typeof o.help==='string'?o.help.slice(0,20):''};
}
