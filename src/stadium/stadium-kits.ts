import {pedestrianWall,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import type {StockId} from './stadium-changeover-state';
import type {Pose} from './site-motion';
import {KERB_X,YARD_KERBS,bowlPoint} from './stadium-bowl';
export {CREW_GATE,KERB_X,PLANT_GATE,YARD_KERBS,slotPose} from './stadium-bowl';
/** Fictional game kit, broken into the pieces the crew actually handle. A piece
 * is the same object on its pallet, in a crew member's hands and on the pitch. */
export type KitId=Exclude<StockId,'W1'|'W2'>|'P1'|'P2';
export type Art='tread'|'trestle'|'seat'|'standard'|'ledger'|'deck'|'prop'|'tower'|'truss'|'roof'|'led'|'speaker'|'post'|'bar'|'clay'|'turf'|'base'|'mound'|'bench'|'panel'|'lid'|'bag'|'heap'|'marker'|'terram'|'sheet';
export type SetPose=Pose&{roll?:number};
export type Item={kit:KitId|'W1'|'W2';art:Art;step:number;bundle:string;pallet:number;stow:SetPose;set:SetPose;stand:PedestrianPoint;out:PedestrianPoint;solid?:[number,number];goal?:1|-1;row?:number};
export type Drop={kind:'lane';x:number;z:number}|{kind:'side';x:number;z:number};
export type Pallet={kit:KitId;slot:number;drop:Drop};
/** Covered area: its corners stop short of the running track's inner kerb. */
export const PITCH={halfX:26.4,halfZ:15.5} as const;
export const PALLET={halfX:1.45,halfZ:1.3,top:.18} as const;
export const FORKLIFT={reach:3.05,centre:.05,halfX:.64,halfZ:1.48,aisle:48.4,lane:-6.5,shift:37} as const;
export const CREW_COUNT=12;
export const crewHome=(i:number)=>({x:40.05+(i%2)*.9,z:3.4+Math.floor(i/2)*1.1});
export const standby=(i:number)=>({x:28.6+(i%4)*1,z:4.2+Math.floor(i/4)*1.3});
const p=(x:number,y:number,z:number,yaw=0,roll=0):SetPose=>({x,y,z,yaw,...(roll?{roll}:{})});
/** Local (x along the kit, +z its working face) to world. */
const frame=(o:{x:number;z:number;yaw:number})=>{const s=Math.sin(o.yaw),c=Math.cos(o.yaw);return {pose:(x:number,y:number,z:number,yaw=0,roll=0)=>p(o.x+c*x+s*z,y,o.z-s*x+c*z,o.yaw+yaw,roll),at:(x:number,z:number)=>({x:o.x+c*x+s*z,z:o.z-s*x+c*z})};};
export const items:Item[]=[];export const pallets:Pallet[]=[];
const lane=(x:number,z:number=FORKLIFT.lane):Drop=>({kind:'lane',x,z}),east=(row:number)=>lane(30.4,FORKLIFT.lane+row*3.3);
const north:Drop={kind:'side',x:15,z:-12.2},south:Drop={kind:'side',x:15,z:12.2};
const pallet=(kit:KitId,slot:number,drop:Drop)=>pallets.push({kit,slot,drop})-1;
const top=PALLET.top;
// Seat banks: 12 treads, 15 trestles and 24 seats, built from the back row forward.
export const BANKS:Record<'N1'|'N2'|'S1'|'S2'|'W1'|'W2',{x:number;z:number;yaw:number}>={N1:{x:-8,z:-18,yaw:0},N2:{x:8,z:-18,yaw:0},S1:{x:-8,z:18,yaw:Math.PI},S2:{x:8,z:18,yaw:Math.PI},W1:{x:-29.6,z:-7,yaw:Math.PI/2},W2:{x:-29.6,z:7,yaw:Math.PI/2}};
const FOLD=20.3*Math.PI/180;
export const BANK_OUT={W1:{x:-15.5-16.5*Math.cos(FOLD),z:-16.5*Math.sin(FOLD),yaw:Math.PI/2-FOLD},W2:{x:-15.5-16.5*Math.cos(FOLD),z:16.5*Math.sin(FOLD),yaw:Math.PI/2+FOLD}} as const;
/** `k` slides a west bank from its football position to the retracted one,
 * telescoping the rows so it clears the running track. */
export function bankPose(id:keyof typeof BANKS,k:number){const a=BANKS[id];if(!k||!(id in BANK_OUT))return a;const b=BANK_OUT[id as 'W1'];return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,yaw:a.yaw+(b.yaw-a.yaw)*k};}
export const rowDepth=(k:number)=>1.28-.83*k;
type Part={art:Art;row:number;x:number;y:number;w?:[number,number]};
const bankParts:Part[]=[];
for(let j=2;j>=0;j--){for(let i=0;i<5;i++)bankParts.push({art:'trestle',row:j,x:(i-2)*2.79,y:0});for(let i=0;i<4;i++)bankParts.push({art:'tread',row:j,x:(i-1.5)*2.83,y:.32+.63*j,w:[1.41,.63]});for(let i=0;i<8;i++)bankParts.push({art:'seat',row:j,x:(i-3.5)*1.41,y:.42+.63*j});}
export const bankItem=(id:keyof typeof BANKS,q:{art:Art;row?:number;lx:number;ly:number},k:number)=>frame(bankPose(id,k)).pose(q.lx,q.ly,-(q.row??0)*rowDepth(k));
export const bankLocal=new Map<Item,{lx:number;ly:number}>();
(Object.keys(BANKS) as (keyof typeof BANKS)[]).forEach((id,slot)=>{
 const f=frame(BANKS[id]),fixed=id==='W1'||id==='W2',pal=fixed?-1:pallet(id as KitId,slot,id[0]==='N'?north:south),n={tread:0,trestle:0,seat:0};
 for(const q of bankParts){const i=n[q.art as 'seat']++,z=-q.row*1.28,front=z+1.06;
  const stow=q.art==='tread'?p(0,top+(11-i)*.105,-.62):q.art==='trestle'?p((i%2?.72:-.72)+(.32+.63*q.row)/2,top+1.3+Math.floor((14-i)/2)*.09,-.62,0,1):p((i%4-1.5)*.7,top,.42+(5-Math.floor(i/4))*.1);
  const item:Item={kit:id,art:q.art,row:q.row,step:(2-q.row)*3+(q.art==='trestle'?0:q.art==='tread'?1:2),bundle:q.art+Math.floor(i/(q.art==='trestle'?3:q.art==='seat'?4:1)),pallet:pal,stow,set:f.pose(q.x,q.y,z),stand:f.at(q.x,front),out:f.at(q.x,2.2),...(q.w?{solid:q.w}:{})};
  bankLocal.set(item,{lx:q.x,ly:q.y});items.push(item);}
});
// Scaffold camera towers between the banks.
for(const [id,slot,z,yaw,drop] of [['R1',4,-17.4,0,north],['R2',5,17.4,Math.PI,south]] as const){
 const f=frame({x:0,z,yaw}),pal=pallet(id,slot,drop);
 [-1.4,1.4].forEach((x,a)=>[-.7,.7].forEach((d,b)=>items.push({kit:id,art:'standard',step:b,bundle:'s'+(a*2+b),pallet:pal,stow:p(1.42,top+.1+a*.16,(b-.5)*.5,0,1),set:f.pose(x,0,d),stand:f.at(x*.78,d+.55),out:f.at(x*.78,2.1),solid:[.1,.1]})));
 [.7,2.2].forEach((y,a)=>[-.7,.7].forEach((d,b)=>items.push({kit:id,art:'ledger',step:2+a,bundle:'l'+(a*2+b),pallet:pal,stow:p(0,top+a*.12,.5+b*.3),set:f.pose(0,y,d),stand:f.at((b-.5)*1.2,1.35),out:f.at((b-.5)*1.2,2.1)})));
}
// Goals and line marker. Goals walk to the touchline before any flooring moves.
export function goalFrame(side:1|-1,parked:number){const a={x:26*side,z:0,yaw:-side*Math.PI/2},b={x:20*side,z:-16.6,yaw:0},k=parked;return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,yaw:a.yaw+(b.yaw-a.yaw)*k};}
export const goalLocal=new Map<Item,SetPose>();
{const pal=pallet('F1',6,east(0));let n=0;
 for(const side of [1,-1] as const){const f=frame(goalFrame(side,1));
  const add=(art:Art,step:number,x:number,y:number,z:number,yaw:number,roll:number)=>{const i=n++,local=p(x,y,z,yaw,roll);const item:Item={kit:'F1',art,step,bundle:side+art+(art==='post'?Math.floor(step):step),pallet:pal,goal:side,stow:p(art==='post'?1.05:0,top+(19-i)*.09,((i%4)-1.5)*.4,0,art==='post'?1:0),set:f.pose(x,y,z,yaw,roll),stand:f.at(Math.max(-1.9,Math.min(1.9,x)),.6),out:f.at(x*.8,1.6)};goalLocal.set(item,local);items.push(item);};
  for(const z of [-1.2,0])for(const x of [-2.15,2.15])add('post',z<0?0:1,x,0,z,0,0);
  for(const z of [-1.2,0])for(const x of [-1.08,1.08])add('bar',z<0?1:2,x,2.06,z,0,0);
  for(const x of [-2.15,2.15])add('bar',2,x,2.06,-.6,Math.PI/2,0);
 }}
// Concert stage: decks on trestles, four towers, front/back truss, seven roof sheets.
{const a=pallet('C1',7,lane(14.6)),b=pallet('C1',8,lane(18.4)),X=(k:number)=>(k-2.5)*3;let d=0,q=0;
 [-14.3,-11.6,-8.6,-5.65].forEach((z,l)=>{for(let k=0;k<6;k++){const i=q++;items.push({kit:'C1',art:'prop',step:[0,0,2,4][l],bundle:'prop'+Math.floor(i/3),pallet:b,stow:p(((i%2)-.5)*1.3+.6,top+1.75+Math.floor((23-i)/2)*.08,0,0,1),set:p(X(k),0,z,Math.PI/2),stand:{x:X(k),z:z+.5},out:{x:X(k),z:-3.7}});}});
 [-13,-10,-7].forEach((z,r)=>{for(let k=0;k<6;k++){const i=d++;items.push({kit:'C1',art:'deck',step:1+r*2,bundle:'deck'+i,pallet:a,stow:p(0,top+(17-i)*.125,0),set:p(X(k),1.2,z),stand:{x:X(k),z:z+1.98},out:{x:X(k),z:-3.7},solid:[1.5,1.5]});}});
 let t=0;for(const level of [0,1])for(const sx of [-1,1])for(const z of [-14.9,-5.1]){const i=t++;items.push({kit:'C1',art:'tower',step:6+level,bundle:'tower'+i,pallet:b,stow:p(1.45,top+Math.floor((7-i)/4)*.5+.24,((i%4)-1.5)*.55,0,1),set:p(sx*9.4,level*2.95,z),stand:{x:sx*10.2,z},out:{x:sx*11.3,z},...(level?{}:{solid:[.25,.25] as [number,number]})});}
 for(const [r,z] of [[0,-14.9],[1,-5.1]] as const)for(let k=0;k<7;k++)items.push({kit:'C1',art:'truss',step:8,bundle:'truss'+r+k,pallet:b,stow:p(0,top+1.05+r*.35,(k-3)*.35),set:p((k-3)*2.71,5.95,z),stand:{x:(k-3)*2.71,z:z+(r?.8:-.75)},out:{x:(k-3)*2.71,z:z+(r?1.4:-.75)}});
 for(let k=0;k<7;k++)items.push({kit:'C1',art:'roof',step:9,bundle:'roof'+k,pallet:b,stow:p(0,top+2.85,(k-3)*.33),set:p((k-3)*2.75,6.32,-5,Math.PI),stand:{x:(k-3)*2.75,z:-4.2},out:{x:(k-3)*2.75,z:-3.7}});
}
// PA and LED wall, always after the stage that carries them.
{const pal=pallet('C2',9,lane(14.6));let i=0;
 for(let y=0;y<3;y++)for(let x=0;x<9;x++){const n=26-i++;items.push({kit:'C2',art:'led',step:y,bundle:'led'+y+Math.floor(x/3),pallet:pal,stow:p((n%2-.5)*1.3,top+Math.floor(n/18)*1.23,-1.2+(Math.floor(n/2)%9)*.14),set:p((x-4)*1.26,1.37+y*1.23,-14.1),stand:{x:(x-4)*1.26,z:-15.75},out:{x:(x-4)*1.26,z:-15.75}});}
 for(const [s,x] of [-8.1,8.1].entries())for(let y=0;y<5;y++){const n=9-(y*2+s);items.push({kit:'C2',art:'speaker',step:y,bundle:'pa'+s+y,pallet:pal,stow:p((n%2-.5)*1.3,top+Math.floor(n/2)*.47,.85),set:p(x,5.4-y*.47,-5.05),stand:{x,z:-4.1},out:{x,z:-3.4}});}
}
/** Rolls travel along local +z from `set`; length and width live with the art. */
export const ROLL:Partial<Record<Art,{length:number;width:number;radius:number}>>={terram:{length:31,width:PITCH.halfX/9,radius:.18},clay:{length:21.6,width:2.7,radius:.17},turf:{length:13.5,width:2.7,radius:.15},roof:{length:9.9,width:2.75,radius:.15}};
{const pal=pallet('B1',10,east(0)),f=frame({x:0,z:0,yaw:Math.PI/4});let n=0;
 const add=(art:Art,count:number,step:number,y:number)=>{const r=ROLL[art]!;for(let i=0;i<count;i++){const x=(i-(count-1)/2)*r.width,k=12-n++;items.push({kit:'B1',art,step,bundle:art+i,pallet:pal,stow:p(0,top+Math.floor(k/6)*.36,(k%6-2.5)*.4),set:f.pose(x,y,-r.length/2),stand:f.at(x,-r.length/2-.55),out:f.at(x,-r.length/2-.9)});}};
 add('clay',8,0,.1);add('turf',5,1,.13);
 [[0,-10.3],[10.3,0],[0,10.3],[-10.3,0]].forEach(([x,z],i)=>items.push({kit:'B1',art:'base',step:2,bundle:'base'+i,pallet:pal,stow:p((i-1.5)*.7,top+1.15,-.6),set:p(x,.13,z,Math.PI/4),stand:{x:x+.7,z},out:{x:x+1.2,z}}));
 items.push({kit:'B1',art:'mound',step:2,bundle:'mound',pallet:pal,stow:p(0,top+1.15,.5),set:p(0,.15,0),stand:{x:0,z:1.6},out:{x:0,z:2.2}});
}
{const pal=pallet('B2',11,east(0));for(const [s,x0] of [-18.5,18.5].entries())for(const h of [0,1]){const x=x0+(h-.5)*2.9,i=s*2+h,stand={x,z:10.3},out={x,z:9.6};
 items.push({kit:'B2',art:'panel',step:0,bundle:'panel'+i,pallet:pal,stow:p(0,top,.35+i*.15),set:p(x,.1,12.9),stand,out,solid:[1.45,.1]},{kit:'B2',art:'bench',step:1,bundle:'bench'+i,pallet:pal,stow:p(0,top+i*.5,-.95),set:p(x,.1,12.2),stand,out,solid:[1.45,.28]},{kit:'B2',art:'lid',step:2,bundle:'lid'+i,pallet:pal,stow:p(0,top+2.0+i*.13,0),set:p(x,1.75,12),stand,out});}}
// Scenic dirt arrives in tipped bags; three extra bags raise the jumps.
export const TILE={x:10.2,z:10.2,h:.2} as const,HEAPS=[[-15,-7],[0,6],[16,-5]] as const;
{const pal=pallet('M1',12,east(0));let n=0;const add=(art:Art,step:number,x:number,y:number,z:number)=>{const i=17-n++;items.push({kit:'M1',art,step,bundle:art+n,pallet:pal,stow:p((i%3-1)*.95,top+Math.floor(i/6)*.84,(Math.floor(i/3)%2-.5)*1.2),set:p(x,y,z),stand:{x:x+(art==='heap'?3.4:.8),z},out:{x:x+(art==='heap'?4:1.4),z}});};
 for(let c=0;c<5;c++)for(let r=0;r<3;r++)add('bag',0,(c-2)*TILE.x,.1,(r-1)*TILE.z);for(const [x,z] of HEAPS)add('heap',1,x,.3,z);}
{const pal=pallet('M2',13,east(0));for(let i=0;i<8;i++){const x=-22+i*6.2;items.push({kit:'M2',art:'marker',step:0,bundle:'marker'+Math.floor(i/2),pallet:pal,stow:p((i%4-1.5)*.65,top,(Math.floor(i/4)-.5)*.9),set:p(x,.3,11),stand:{x,z:10.1},out:{x,z:9.7},solid:[.24,.24]});}}
// Pitch protection: 18 Terram rolls, then 216 white sheets from two pallets.
{const pal=pallet('P1',14,east(0));for(let i=0;i<18;i++){const x=-PITCH.halfX+(i+.5)*PITCH.halfX/9,k=17-i;items.push({kit:'P1',art:'terram',step:0,bundle:'terram'+i,pallet:pal,stow:p(0,top+Math.floor(k/6)*.37,(k%6-2.5)*.41),set:p(x,.062,-PITCH.halfZ),stand:{x,z:-15.95},out:{x,z:-15.95}});}}
export const SHEET={x:PITCH.halfX/9,z:31/12,h:.02,cols:18,rows:12,load:6} as const;
{const a=pallet('P2',15,east(0)),b=pallet('P2',16,east(1));
 for(let c=0;c<SHEET.cols;c++)for(let r=0;r<SHEET.rows;r++){const trip=Math.floor(c/SHEET.load),n=c*SHEET.rows/2+Math.floor(r/2);items.push({kit:'P2',art:'sheet',step:0,bundle:'s'+trip+'-'+r,pallet:r%2?b:a,stow:p(0,top+(107-n)*SHEET.h,0),set:p(-PITCH.halfX+(c+.5)*SHEET.x,.072,-PITCH.halfZ+(r+.5)*SHEET.z),stand:{x:-PITCH.halfX+(c+1)*SHEET.x+.5,z:-PITCH.halfZ+(r+.5)*SHEET.z},out:{x:-PITCH.halfX+(c+1)*SHEET.x+.9,z:-PITCH.halfZ+(r+.5)*SHEET.z}});}}
export const kitItems=(id:string)=>items.filter(i=>i.kit===id);
export const kitPallets=(id:string)=>pallets.flatMap((q,i)=>q.kit===id?[i]:[]);
/** Terraces, service kerb and bollards. Only the two gates are gaps. */
export const STADIUM_SOLIDS:readonly PedestrianSolid[]=[
 ...Array.from({length:48},(_,i)=>[bowlPoint(i/48,25.15),bowlPoint((i+1)/48,25.15)] as const).filter(([a,b])=>{const x=(a.x+b.x)/2,z=(a.z+b.z)/2;return !(x>29.5&&z>-13&&z<19);}).map(([a,b],i)=>pedestrianWall('terrace-'+i,a,b,.1)),
 ...YARD_KERBS.map(([a,b],i)=>({id:'service-kerb-'+i,x:KERB_X,z:(a+b)/2,halfX:.21,halfZ:(b-a)/2})),
];
