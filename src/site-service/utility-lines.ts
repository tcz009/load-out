/** Hoses and pipes: where each piece goes, what joins what, and whether water gets through. Pure geometry; no drawing or effects.
 * Fictional game kit; not plumbing guidance. Heading 0 faces +Z and +PI/2 faces +X, as in src/plant/forklift-motion.ts. */
import {PIECES,REEL,UNITS,type PieceKind,type UnitKind} from './utilities-data';
export type {PieceKind,UnitKind} from './utilities-data';
/** mirror: draw with scale.x = -1, which turns a bend or branch the other way while the collar stays at the right end. */
export type Pose={x:number;z:number;heading:number;mirror?:boolean};
export type Piece={kind:PieceKind;pose:Pose};
/** An open or joined end in the yard. `way` out carries the collar; it only takes an `in`. */
export type End={x:number;y:number;z:number;heading:number;way:'in'|'out'};
export type Lane={x:number;z:number;hx:number;hz:number;yaw?:number};
const RAD=Math.PI/180;
export const turn=(a:number)=>{const t=(a+Math.PI)%(2*Math.PI);return (t<0?t+2*Math.PI:t)-Math.PI;};
const put=(p:Pose,x:number,z:number)=>{const m=p.mirror?-x:x,s=Math.sin(p.heading),c=Math.cos(p.heading);return {x:p.x+m*c+z*s,z:p.z-m*s+z*c};};
const face=(p:Pose,deg:number)=>turn(p.heading+(p.mirror?-deg:deg)*RAD);
export function pieceEnd(p:Piece,name:string):End{const i=PIECES[p.kind],e=name==='in'?i.in:i.out[name];if(!e)throw new Error(p.kind+' has no end '+name);return {...put(p.pose,e.at[0],e.at[2]),y:e.at[1],heading:face(p.pose,e.deg),way:name==='in'?'in':'out'};}
export function unitEnd(kind:UnitKind,pose:Pose,name:string):End{const e=UNITS[kind].ends[name];if(!e)throw new Error(kind+' has no end '+name);return {...put(pose,e.at[0],e.at[2]),y:e.at[1],heading:face(pose,e.deg),way:e.way};}
/** How far two ends are from meeting face to face. */
export const gap=(a:End,b:End)=>({distance:Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),angle:Math.abs(turn(a.heading-b.heading+Math.PI))});
export const JOIN={distance:.03,angle:2*RAD} as const;
/** Why two ends will not join. Null means they fit. */
export function misfit(a:End,b:End):string|null{if(a.way===b.way)return a.way==='in'?'Neither end has a collar. Turn one round.':'Both ends have collars. Turn one round.';const g=gap(a,b);return g.distance>JOIN.distance?'The ends do not meet.':g.angle>JOIN.angle?'The ends are not in line.':null;}
/** Where a piece must lie so its plug sits in an open collar. */
export function follow(open:End,kind:PieceKind,mirror=false):Piece{
 const i=PIECES[kind].in,heading=turn(open.heading+Math.PI-(mirror?-i.deg:i.deg)*RAD),p:Pose={x:0,z:0,heading,...(mirror?{mirror}:{})},o=put(p,i.at[0],i.at[2]);return {kind,pose:{...p,x:open.x-o.x,z:open.z-o.z}};
}
export type Move='straight'|'left'|'right';
/** Lay pieces one after another from an open collar. Left and right are as seen walking along the run. */
export function layRun(from:End,moves:readonly Move[],pipe=false):{pieces:Piece[];end:End}{
 let end=from;const pieces:Piece[]=[];
 for(const m of moves){const p=follow(end,m==='straight'?pipe?'pipe':'hose':pipe?'corner':'bend',m==='right');pieces.push(p);end=pieceEnd(p,'end');}
 return {pieces,end};
}
export const metres=(pieces:readonly Piece[])=>pieces.reduce((n,p)=>n+PIECES[p.kind].metres,0);
/** A whole hose from an outlet to an inlet: drop, sections, drop. `miss` is how far the far end falls short, in yard x and z. */
export type Run={moves:Move[];pieces:Piece[];metres:number;miss:{x:number;z:number;distance:number}};
/** Shortest hose that ends closest to the inlet, within the reel. Sections are whole, so it rarely meets exactly:
 * move the bowser (or the stand, before it is joined) by `miss` and the same run closes. Null when the two do not sit square,
 * or when nothing gets past what is in `avoid` (solids and lanes, as flat boxes). */
export function planRun(outlet:End,inlet:End,spare:number=REEL.metres,avoid:readonly Lane[]=[],maxTurns=3):Run|null{
 const first=follow(outlet,'drop-source'),start=pieceEnd(first,'end'),S=PIECES['drop-sink'],last=(()=>{const h=turn(inlet.heading+Math.PI-S.out.end.deg*RAD),p:Pose={x:0,z:0,heading:h},o=put(p,S.out.end.at[0],S.out.end.at[2]);return {kind:'drop-sink' as const,pose:{...p,x:inlet.x-o.x,z:inlet.z-o.z}};})(),goal=pieceEnd(last,'in'),want=turn(goal.heading+Math.PI);
 const room=spare-PIECES['drop-source'].metres-S.metres;let best:{moves:Move[];d:number;cost:number}|null=null;
 // Work in whole steps along the run: heading, then sideways and forwards. Every straight and bend is measured, not nominal.
 const H=PIECES.hose.out.end.at[2]-PIECES.hose.in.at[2],B=PIECES.bend.out.end.at;
 const clear=(kind:'hose'|'bend',x:number,z:number,h:number,mirror=false)=>{if(!avoid.length)return true;const p=follow({x,z,y:start.y,heading:h,way:'out'},kind,mirror);return !avoid.some(b=>crosses(p,b));};
 const go=(x:number,z:number,h:number,left:number,turns:number,moves:Move[])=>{
  if(Math.abs(turn(h-want))<JOIN.angle){const d=Math.hypot(x-goal.x,z-goal.z),cost=room-left;if(!best||d<best.d-.01||(d<best.d+.01&&cost<best.cost))best={moves:[...moves],d,cost};}
  const s=Math.sin(h),c=Math.cos(h);
  if(left>=PIECES.hose.metres&&clear('hose',x,z,h)){moves.push('straight');go(x+s*H,z+c*H,h,left-PIECES.hose.metres,turns,moves);moves.pop();}
  if(turns<maxTurns&&left>=PIECES.bend.metres)for(const [m,k] of [['left',1],['right',-1]] as const)if(clear('bend',x,z,h,k<0)){moves.push(m);go(x+k*B[0]*c+B[2]*s,z-k*B[0]*s+B[2]*c,turn(h+k*Math.PI/2),left-PIECES.bend.metres,turns+1,moves);moves.pop();}
 };
 go(start.x,start.z,start.heading,room,0,[]);if(!best)return null;
 const {moves}=best as {moves:Move[]},laid=layRun(start,moves),pieces=[first,...laid.pieces,last],x=goal.x-laid.end.x,z=goal.z-laid.end.z;return {moves,pieces,metres:metres(pieces),miss:{x,z,distance:Math.hypot(x,z)}};
}
/** The middle line of a piece on the ground, for drawing order, trip edges and crossings. */
export const pathOf=(p:Piece)=>PIECES[p.kind].path.map(([x,z])=>put(p.pose,x,z));
export const HOSE_HALF=.045;
/** Does a piece lie across a lane? Vehicles may only cross hose on a cable ramp. */
export function crosses(p:Piece,lane:Lane):boolean{
 const q=lane.yaw??0,s=Math.sin(q),c=Math.cos(q),pts=pathOf(p).map(v=>{const dx=v.x-lane.x,dz=v.z-lane.z;return [dx*c-dz*s,dx*s+dz*c];}),hx=lane.hx+HOSE_HALF,hz=lane.hz+HOSE_HALF;
 return pts.slice(1).some((b,i)=>{const a=pts[i];let t0=0,t1=1;for(const [o,d,h] of [[a[0],b[0]-a[0],hx],[a[1],b[1]-a[1],hz]]){if(Math.abs(d)<1e-9){if(Math.abs(o)>h)return false;continue;}const u=(-h-o)/d,v=(h-o)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));}return t0<=t1;});
}

/** What is laid and joined. Ends are written 'id/end', for example 'h3/in' or 'bowser/out'. */
export type Lines={pieces:Record<string,Piece&{/** branch valve on a T */open?:boolean}>;joins:[string,string][]};
export type Tap={kind:UnitKind;pose:Pose;/** on/off parts, valves included */parts:Record<string,boolean>;/** has something to give */stocked:boolean};
export const joinedTo=(l:Lines,end:string)=>{const j=l.joins.find(q=>q[0]===end||q[1]===end);return j?j[0]===end?j[1]:j[0]:undefined;};
export const endAt=(l:Lines,units:Readonly<Record<string,Tap>>,ref:string):End|null=>{const [id,name]=ref.split('/'),p=l.pieces[id],u=units[id];return p?name==='in'||PIECES[p.kind].out[name]?pieceEnd(p,name):null:u&&UNITS[u.kind].ends[name]?unitEnd(u.kind,u.pose,name):null;};
/** Follow the water from every open, stocked outlet. fed: units it reaches, and from which outlets. leaks: ends it runs out of. */
export function flow(l:Lines,units:Readonly<Record<string,Tap>>):{fed:Record<string,string[]>;leaks:string[]}{
 const fed:Record<string,string[]>={},leaks=new Set<string>();
 for(const [id,u] of Object.entries(units))for(const [name,e] of Object.entries(UNITS[u.kind].ends)){
  if(e.way!=='out'||!u.parts[e.valve]||!u.stocked)continue;const source=id+'/'+name,seen=new Set<string>(),todo=[source];
  while(todo.length){const from=todo.pop()!;if(seen.has(from))continue;seen.add(from);const to=joinedTo(l,from);if(!to){leaks.add(from);continue;}seen.add(to);
   const [next,end]=to.split('/'),p=l.pieces[next],v=units[next];
   if(p)for(const o of ['in',...Object.keys(PIECES[p.kind].out)]){if(o!==end&&((o!=='branch'&&end!=='branch')||p.open))todo.push(next+'/'+o);}
   else if(v&&v.parts[UNITS[v.kind].ends[end].valve]&&UNITS[v.kind].ends[end].way==='in')(fed[next]??=[]).push(source);}
 }
 return {fed,leaks:[...leaks].sort()};
}
