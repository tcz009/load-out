import {expect,it} from 'vitest';
import {END,EndJob,freshSave,type Pair} from '../src/stadium/end-job';
import {PIECES} from '../src/stadium/end-plan';
import {Held,pic} from './stadium-end-anybody';
import {solid} from './stadium-end-solid';
/* Two pairs, each with a piece, side by side on the way down to stillages next to
 * each other. The nearest two people were half a metre apart, and both pairs waited
 * for the other: four minutes, until the browser test gave up. */
type Pt={x:number;z:number};
const STILL={throttle:0,steer:0,lift:0},gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export type Lift={piece:number;to:number;index:number;x:number;z:number;y:number;/** which clear strip in front of the stand they came along */strip?:number};
export type Walk={piece:number;to:number;index:number;at:readonly [Pt,Pt]};
/** Everybody with a piece in their hands, with this many still on the stand, and the stillages where they were. */
export function hands(mine:Lift,crew:readonly Lift[],left:number,on:readonly (readonly [number,number,string?])[],fetch:readonly Walk[]=[]){
 const s=freshSave();s.phase='work';s.aboard=false;s.mine=2;s.stand=s.stand.map(()=>true);const busy=[mine,...crew].map(l=>l.piece),want=fetch.map(l=>l.piece);for(const i of busy)s.stand[i]=false;
 on.forEach(([x,n,at],i)=>{const l=s.stillages[i];Object.assign(l,{x,z:-1.2,yaw:0,at:'floor',pieces:[],strapped:false,sorted:false});if(at)Object.assign(l,{at,lorry:0,x:x+18,z:-14.32,y:1.18,strapped:true,sorted:true});});
 // The rest came down the way it comes down: whatever is free, a piece at a time.
 const j=new EndJob(s);for(let k=0;k<48&&s.stand.filter(Boolean).length>left;k++){const i=PIECES.findIndex((_,q)=>j.open(q)&&!want.includes(q));if(i<0)break;j.s.stand[i]=false;const l=on.findIndex(([,n],q)=>j.s.stillages[q].kind===PIECES[i].kind&&j.s.stillages[q].pieces.length<n);if(l>=0)j.s.stillages[l].pieces.push(i);}
 [mine,...crew].forEach((l,k)=>put(j,j.pairs[k],l));
 // The ground the player's own two are on, as it is a moment after they got there.
 const here={x:mine.x,z:mine.z,hx:END+.32,hz:.7,yaw:0};Object.assign(j,{here});j.my.area=[here];
 fetch.forEach((l,k)=>{const p=j.pairs[1+crew.length+k],w=(j as unknown as {way(i:number,to:number,n:number):{path:Pt[];take:never[]}}).way(l.piece,l.to,l.index);Object.assign(p,{job:'fetch',piece:l.piece,to:l.to,index:l.index,path:w.path,area:w.take,t:1,stuck:0,side:l.at[0].x<l.at[1].x?-1:1});p.who.forEach((m,i)=>{m.stop();Object.assign(m,l.at[i]);});});
 return j;
}
function put(j:EndJob,p:Pair,l:Lift){
 const w=(j as unknown as {way(i:number,to:number,n:number,strip:number):{path:Pt[];area:never[];last:never[]}}).way(l.piece,l.to,l.index,l.strip??0),path=w.path.filter(q=>q.z<l.z-.02);
 Object.assign(p,{job:'carry',piece:l.piece,to:l.to,index:l.index,c:{x:l.x,z:l.z},y:l.y,path:path.length?path:w.path.slice(-1),area:w.area.filter((a:Pt)=>a.z<l.z+.75),last:w.last,t:1,side:-1});p.who.forEach((m,i)=>{m.stop();m.x=l.x+(i?1:-1)*END;m.z=l.z;});
}
const ON=[[0,6,'lorry'],[4.8,2],[-4.8,3],[2,9,'lorry'],[8,0],[1.6,0]] as const,FETCH:Walk[]=[{piece:23,to:4,index:1,at:[{x:-1.18,z:4.98},{x:-2.42,z:4.98}]},{piece:36,to:5,index:0,at:[{x:-6.42,z:4.98},{x:-5.18,z:4.98}]}];
/** The numbers on the screen are to the millimetre: this is the same place, to the tenth of one. */
export const state=(dx=0,dz=0,x2=0,z2=0)=>hands({piece:13,to:1,index:2,x:4.8+dx,z:1.2724+dz,y:.48,strip:1},[{piece:22,to:4,index:0,x:7.958+x2,z:.8616+z2,y:.78}],26,ON,FETCH);
/** Straight at the pointer with it, as the run did. How long they stood, how long until it was down, and that nobody went through anybody. */
function down(j:EndJob,fps:number){
 const n=Math.max(1,Math.ceil(40/fps)),dt=1/fps/n,h=new Held(),seen={near:9},g={x:4.8,z:-.64};let t=0;pic.dt=1/fps;
 for(;t<40&&j.mode==='carry';t+=1/fps){const c=j.my.c,d=gap(c,g)||1,k=Math.min(1,d*1.5+.25),want={x:(g.x-c.x)/d*k,z:(g.z-c.z)/d*k};if(j.ready()?.act==='set')j.press();for(let i=0;i<n;i++)j.step(dt,{drive:STILL,want});j.events=[];h.look(1/fps,j,{want});solid(j,seen,.3);}
 return {held:h.longest.piece,t,where:h.where.piece};
}
it('two pairs side by side on the way down: the crew take theirs back and the player gets down with it',()=>{
 const o=[4,5.6,7.6,10,20,40,60].map(f=>down(state(),f));console.log('held '+o.map(r=>r.held.toFixed(1)).join()+' s, down after '+o.map(r=>r.t.toFixed(1)).join());expect(Math.max(...o.map(r=>r.held))).toBeLessThan(3);expect(Math.max(...o.map(r=>r.t))).toBeLessThan(8);
},120000);
it('and from every place close round it',()=>{
 const o:{held:number;t:number;what:string}[]=[];for(const dx of [-.4,-.1,0,.1])for(const dz of [-.5,-.2,-.02,0,.02,.2,.5])for(const z2 of [-.6,-.02,0,.3])for(const x2 of [-.4,0]){const j=state(dx,dz,x2,z2);if(!j.fits(j.my,j.my.c)||gap(j.my.who[1],j.pairs[1].who[0])<.42&&gap(j.my.who[0],j.pairs[1].who[1])>1&&Math.abs(j.my.c.x+END-(j.pairs[1].c.x-END))<.3)continue;const r=down(j,[5.6,10,40][o.length%3]);o.push({...r,what:[dx,dz,x2,z2].join()+' '+r.where});}
 const slow=o.filter(r=>r.held>3||r.t>12);console.log(o.length+' places, longest '+Math.max(...o.map(r=>r.held)).toFixed(1)+' s');expect(o.length).toBeGreaterThan(60);expect(slow.map(r=>r.what)).toEqual([]);
},240000);
