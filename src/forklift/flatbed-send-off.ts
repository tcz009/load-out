import * as T from 'three';
import {KERB,type Box} from './flatbed-yard';
import {Away,gateFor,inTheWay,type Size} from './flatbed-away';

/** What happens once a lorry is loaded and safe: straps over the load, the gate open, and off it goes. Plain numbers first, drawing below. */
export interface Strap{/** along the bed */z:number;/** across and up, from one edge of the bed over the load to the other */over:readonly (readonly [number,number])[]}
/** Straps for the loads on one bed, in the lorry's own space. Every load gets at least one, and none goes through anything. */
export function strapsFor(loads:readonly Box[],w:number,deck:(z:number)=>number):Strap[]{
 const at:number[]=[],covers=(b:Box,z:number)=>Math.abs(z-b.z)<b.hd-.08;
 for(const b of [...loads].sort((p,q)=>p.z-q.z)){if(at.some(z=>covers(b,z)))continue;
  // One strap for as many side by side as it can reach.
  let best=b.z,most=0;for(let z=b.z-b.hd+.1;z<=b.z+b.hd-.1+1e-6;z+=.05){const n=loads.filter(q=>covers(q,z)&&!at.some(k=>covers(q,k))).length-Math.abs(z-b.z)*.01;if(n>most){most=n;best=z;}}at.push(best);
  if(b.hd>.8){at.splice(-1,1,b.z-b.hd*.5,b.z+b.hd*.5);}
 }
 return at.sort((a,b)=>a-b).map(z=>{
  const low=deck(z)-.12,pts:[number,number][]=[[-w-.03,low],[w+.03,low]];for(const b of loads)if(Math.abs(z-b.z)<b.hd+.04)pts.push([b.x-b.hw-.015,b.y1+.015],[b.x+b.hw+.015,b.y1+.015]);
  // A pulled strap is the shortest way over: the top of the outline round everything.
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const top:[number,number][]=[];
  for(const p of pts){while(top.length>1){const a=top.at(-2)!,b=top.at(-1)!;if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=0)top.pop();else break;}top.push(p);}
  return {z,over:top};
 });
}

export type SendStage='straps'|'clear'|'leaving'|'shut'|'done';
const STRAP_SECONDS=1.9;
/** Somebody walks the gate open and shut. */
export const GATE_PACE=1.45;
export class SendOff{
 stage:SendStage='straps';/** how tight the straps are */tight=0;/** seconds whoever has the gate needs before it moves */hold={open:0,shut:0};/** how far the gate is open, 0 to 1 */open=0;waited=0;
 readonly away:Away[];readonly gate:readonly [number,number];private last:number;private readonly wide:number;
 constructor(lorries:readonly {x:number;size:Size}[]){
  this.away=lorries.map(l=>new Away(l.x,l.size));this.gate=gateFor(this.away.map(a=>({line:a.line,size:a.size})));this.wide=this.gate[1]-this.gate[0];this.last=lorries.length-1;
 }
 /** The lorry that is on its way, or goes next. The last one goes first, so it is never boxed in. */
 get next(){return this.last;}
 /** Would a lorry still to go run into any of this? */
 blockedBy(things:readonly Box[]):boolean{return this.away.some((a,i)=>i<=this.last&&!a.along&&inTheWay(a.line,a.size,things));}
 /** `things` is the machine and what it carries. */
 step(dt:number,things:readonly Box[]):void{
  this.waited+=dt;if(this.stage!=='shut'&&this.stage!=='done'&&this.waited>=this.hold.open)this.open=Math.min(1,this.open+dt*GATE_PACE/this.wide);
  if(this.stage==='straps'){this.tight=Math.min(1,this.tight+dt/STRAP_SECONDS);if(this.tight>=1)this.stage='clear';}
  else if(this.stage==='clear'){if(this.open>=1&&!this.blockedBy(things))this.stage='leaving';}
  else if(this.stage==='leaving'){const a=this.away[this.last]!;
   // Nobody drives off while the machine has come back into the way.
   if(!a.along&&this.blockedBy(things)){this.stage='clear';return;}
   a.step(dt);if(a.out){if(this.last>0)this.last--;else{this.stage='shut';this.waited=0;}}for(const b of this.away)if(b!==a&&b.along)b.step(dt);}
  else if(this.stage==='shut'){for(const a of this.away)a.step(dt);if(this.waited<this.hold.shut)return;this.open=Math.max(0,this.open-dt*GATE_PACE/this.wide);if(!this.open&&this.away.every(a=>a.gone))this.stage='done';}
 }
 /** The player has seen enough. */
 skip():void{this.tight=1;this.open=0;for(const a of this.away)a.along=1e4;this.last=0;for(const a of this.away)a.step(0);this.stage='done';}
}

// ---- drawn ------------------------------------------------------------------------
const WEB=.055;
/** Ratchet straps on one lorry. They are thrown over loose and then pulled down. */
export class StrapsDrawn{
 readonly root=new T.Group();private readonly geo=new T.BoxGeometry(1,1,1);private readonly web=new T.MeshStandardMaterial({color:'#ff8d1f',roughness:.8});private readonly steel=new T.MeshStandardMaterial({color:'#aab2bd',roughness:.4,metalness:.5});
 private readonly rows:{strap:Strap;links:T.Mesh[];buckle:T.Mesh}[]=[];
 constructor(lorry:T.Object3D,straps:readonly Strap[]){
  this.root.name='flatbed-straps';for(const strap of straps){const links=strap.over.slice(1).map(()=>{const m=new T.Mesh(this.geo,this.web);m.castShadow=true;return m;}),buckle=new T.Mesh(this.geo,this.steel);buckle.scale.set(.05,.13,.085);this.root.add(...links,buckle);this.rows.push({strap,links,buckle});}
  lorry.add(this.root);this.pull(0);
 }
 pull(tight:number):void{
  const loose=(1-tight)**2;this.root.visible=tight>.001;
  for(const {strap,links,buckle} of this.rows){const n=strap.over.length-1,at=(i:number)=>{const [x,y]=strap.over[i]!;return new T.Vector3(x*(1+(i&&i<n?loose*.12:0)),y+(i&&i<n?loose*.5:0),strap.z);};
   links.forEach((m,i)=>{const a=at(i),b=at(i+1),d=b.clone().sub(a);m.position.copy(a).lerp(b,.5);m.scale.set(d.length()+.006,.008,WEB);m.rotation.z=Math.atan2(d.y,d.x);});
   // The buckle sits on the strap where it comes down on the loading side.
   const a=at(0),b=at(1),d=b.clone().sub(a);buckle.position.copy(a).lerp(b,Math.min(.5,.32/d.length()));buckle.rotation.z=Math.atan2(d.y,d.x)-Math.PI/2;}
 }
 dispose():void{this.root.removeFromParent();this.geo.dispose();this.web.dispose();this.steel.dispose();}
}
/** The gate runs along the outside of the kerb. */
export const GATE={x:KERB.x1+.27,h:1.12} as const;
export class GateDrawn{
 readonly root=new T.Group();private readonly slide=new T.Group();private readonly wide:number;private readonly parts:{dispose():void}[]=[];
 constructor(parent:T.Object3D,readonly gate:readonly [number,number],kerb:string){
  const [a,b]=gate,w=this.wide=b-a,box=new T.BoxGeometry(1,1,1),m=(c:string,metalness=.1)=>{const q=new T.MeshStandardMaterial({color:c,roughness:.6,metalness});this.parts.push(q);return q;},add=(to:T.Object3D,mat:T.Material,s:[number,number,number],p:[number,number,number])=>{const o=new T.Mesh(box,mat);o.scale.set(...s);o.position.set(...p);o.castShadow=o.receiveShadow=true;to.add(o);return o;};this.parts.push(box);
  // What is left of the side kerb, either side of the way out.
  const side=m(kerb);for(const [z0,z1] of [[KERB.z0-.28,a],[b,KERB.z1+.28]] as const)if(z1-z0>.02)add(this.root,side,[.16,.42,z1-z0],[KERB.x1+.08,.21,(z0+z1)/2]);
  const tube=m('#e9edf3',.35),red=m('#e2453c'),dark=m('#3a4252',.3),n=Math.max(2,Math.round(w/1.1));
  add(this.root,dark,[.1,.03,w*2],[GATE.x,.05,a]);
  for(const y of [.2,.66,GATE.h-.03])add(this.slide,y>1?red:tube,[.05,.06,w],[0,y,0]);
  for(let i=0;i<=n;i++)add(this.slide,tube,[.05,GATE.h-.12,.05],[0,GATE.h/2+.02,-w/2+.03+i*(w-.06)/n]);
  for(let i=0;i<n;i+=2)add(this.slide,red,[.02,.2,(w/n)*.7],[-.035,.44,-w/2+(i+.5)*w/n]);
  for(const z of [-w/2+.3,w/2-.3])add(this.slide,dark,[.07,.14,.14],[0,.12,z]);
  add(this.root,dark,[.14,1.3,.14],[GATE.x,.65,b+.12]);
  this.root.add(this.slide);parent.add(this.root);this.set(0);
 }
 /** Where its front edge is, for whoever has a hand on it. */
 edge(open:number):number{return this.gate[1]-open*this.wide;}
 set(open:number):void{this.slide.position.set(GATE.x,0,(this.gate[0]+this.gate[1])/2-open*this.wide);}
 /** Solid to the machine and its load for as long as it is shut. */
 get solid():Box{return {x:GATE.x,z:(this.gate[0]+this.gate[1])/2,yaw:0,hw:.06,hd:this.wide/2,y0:0,y1:GATE.h,id:'kerb'};}
 dispose():void{this.root.removeFromParent();for(const p of this.parts)p.dispose();}
}
