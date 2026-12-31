import type {WheelieShift} from '../src/nye/wheelie-shift';
import {levelAt,BENCH,EDGE,FRONT,OPEN,POD,SILL,TRUCK,UNIT} from '../src/nye/wheelie-plan';
/** Looks at every person and every light at every step, where they are drawn, and
 * writes down whatever goes into something else, and how far. */
export type Clash={what:string;deep:number;at:number;where:number[];who:string};
export class Watch{
 readonly worst=new Map<string,Clash>();readonly seconds=new Map<string,number>();private seen:{x:number;z:number;yaw:number}[]=[];spin=0;pace=0;spun='';readonly lines:string[]=[];private said=new Map<string,number>();paced='';
 constructor(private readonly s:WheelieShift){}
 private note(what:string,deep:number,dt:number,x:number,z:number,who:string){if(deep>.1&&this.s.time-(this.said.get(what+who)??-9)>1.5){this.said.set(what+who,this.s.time);this.lines.push([what,who,deep.toFixed(2),'t'+this.s.time.toFixed(1),x.toFixed(2),z.toFixed(2),this.s.state.phase,'| held '+this.s.kit.flatMap((k,i)=>{const a=this.s.holder(i);return a&&Math.hypot(k.position.x-x,k.position.z-z)<3?['p'+this.s.all.indexOf(a)+'>u'+i+'('+[k.position.x,k.position.z,k.rotation.y].map(n=>n.toFixed(2))+')']:[];}).join(' '),'| near '+this.s.all.flatMap((a,i)=>Math.hypot(a.root.position.x-x,a.root.position.z-z)<2.5?['p'+i+'('+[a.root.position.x,a.root.position.z].map(n=>n.toFixed(2))+')']:[]).join(' ')].join(' '));}this.seconds.set(what,(this.seconds.get(what)??0)+dt);const w=this.worst.get(what);if(!w||deep>w.deep)this.worst.set(what,{what,deep:+deep.toFixed(3),at:+this.s.time.toFixed(1),where:[+x.toFixed(2),+z.toFixed(2)],who:who+' '+this.s.state.phase});}
 look(dt:number){
  const lorry=(b:{x0:number;x1:number;z1:number})=>b.x1-b.x0>2&&b.z1<TRUCK.foot+.1,s=this.s,blocks=s.blocks().filter(b=>!FRONT.includes(b)),people=s.all.map(a=>s.passing.seen(a)),R=.16,held=(i:number)=>s.holder(i);
  const units=s.kit.map((k,i)=>({i,k,x:k.position.x,z:k.position.z,y:k.position.y,yaw:k.rotation.y,on:k.visible&&k.position.y-levelAt(k.position.z)<1.3}));
  // Past the yellow there is only a pod's own open doorway: in by its lip, between its glass walls, and nothing beside it but the drop.
  const over=(x:number,z:number,r:number)=>{if(z+r<EDGE)return 0;let best=9;for(let p=0;p<32;p++){const u=s.door(p),d=Math.abs(x-u);if(d>1.6)continue;const wide=z<SILL+.35?.75:POD.inside,shut=u>OPEN.from+.15||u<OPEN.to-.15?1:0;best=Math.min(best,Math.max(d+r-wide,z+r-(SILL+POD.back+.15),shut));}return Math.max(0,best);};
  // The bench in every pod that can be got into.
  const bench=(x:number,z:number,r:number)=>{let deep=0;if(z<SILL)return 0;for(let p=0;p<32;p++){const u=x-s.door(p);if(Math.abs(u)>1.6)continue;deep=Math.max(deep,Math.min(u-BENCH.x0,BENCH.x1-u,z-SILL-BENCH.z0,SILL+BENCH.z1-z)+r);}return deep;};
  const inBox=(px:number,pz:number,u:{x:number;z:number;yaw:number},r:number)=>{const dx=px-u.x,dz=pz-u.z,c=Math.cos(u.yaw),n=Math.sin(u.yaw);return Math.min(UNIT.w/2+r-Math.abs(dx*c-dz*n),UNIT.l/2+r-Math.abs(dx*n+dz*c));};
  people.forEach((p,i)=>{
   const who='p'+i;{const d=over(p.x,p.z,R);if(d>.02)this.note('person off the platform',d,dt,p.x,p.z,who);}{const d=bench(p.x,p.z,R);if(d>.02)this.note('person in bench',d,dt,p.x,p.z,who);}
   for(const b of blocks){/* Up in a lorry or on its plate, between the sides; and the last quarter metre of the plate is a flap a few centimetres high. */if(lorry(b)&&(p.z>b.z1-.25||p.y-levelAt(p.z)>.03)&&Math.abs(p.x-(b.x0+b.x1)/2)<1.05)continue;const d=Math.min(p.x-b.x0,b.x1-p.x,p.z-b.z0,b.z1-p.z)+R;if(d>.02)this.note('person in solid',d,dt,p.x,p.z,who+' y'+p.y.toFixed(2)+' '+[b.x0,b.z0].map(n=>n.toFixed(1)));}
   for(const u of units)if(u.on&&Math.abs(u.y-p.y)<.4&&held(u.i)!==s.all[i]){const d=inBox(p.x,p.z,u,R);if(d>.02)this.note('person in light',d,dt,p.x,p.z,who+' u'+u.i);}
   for(let j=i+1;j<people.length;j++){const q=people[j];if(Math.abs(q.y-p.y)>.4)continue;const d=.36-Math.hypot(q.x-p.x,q.z-p.z);if(d>.02)this.note('person in person',d,dt,p.x,p.z,who+' p'+j);}
   const was=this.seen[i];if(was){const a=s.all[i],turn=Math.abs(Math.atan2(Math.sin(a.root.rotation.y-was.yaw),Math.cos(a.root.rotation.y-was.yaw)))/dt,v=Math.hypot(p.x-was.x,p.z-was.z)/dt;if(turn>this.spin){this.spin=turn;this.spun='p'+i+' '+s.time.toFixed(1)+' '+s.state.phase;}if(v>this.pace){this.pace=v;this.paced='p'+i+' '+s.time.toFixed(1)+' '+s.state.phase+' '+[was.x,was.z,p.x,p.z].map(n=>n.toFixed(2));}}
   this.seen[i]={x:p.x,z:p.z,yaw:s.all[i].root.rotation.y};});
  const moving=units.filter(u=>u.on&&held(u.i));
  for(const u of moving){const c=Math.cos(u.yaw),n=Math.sin(u.yaw),pts=[[-1,-1],[1,-1],[1,1],[-1,1],[0,1],[0,-1]].map(([a,b])=>[u.x+c*a*UNIT.w/2+n*b*UNIT.l/2,u.z-n*a*UNIT.w/2+c*b*UNIT.l/2]);for(const [x,z] of pts){const d=over(x,z,0);if(d>.02)this.note('light off the platform',d,dt,x,z,'u'+u.i);const b=bench(x,z,0);if(b>.02)this.note('light in bench',b,dt,x,z,'u'+u.i);}
   for(const b of blocks){if(lorry(b)&&(u.y-levelAt(u.z)>.03||u.z+UNIT.l/2>b.z1)&&Math.abs(u.x-(b.x0+b.x1)/2)<.86)continue;for(const [x,z] of pts){const d=Math.min(x-b.x0,b.x1-x,z-b.z0,b.z1-z);if(d>.02)this.note('light in solid',d,dt,x,z,'u'+u.i+' '+[b.x0,b.z0].map(n=>n.toFixed(1)));}}
   for(const o of units)if(o!==u&&o.on&&Math.abs(o.y-u.y)<.4)for(const [x,z] of pts){const d=inBox(x,z,o,0);if(d>.02)this.note('light in light',d,dt,x,z,'u'+u.i+' u'+o.i);}}
 }
}
