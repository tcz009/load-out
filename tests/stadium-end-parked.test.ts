import {expect,it} from 'vitest';
import {EndJob,freshSave,type EndSave} from '../src/stadium/end-job';
import {solid} from './stadium-end-solid';
/* As it stood in a careless player's shift, start 41, for 315 seconds: one of the crew's lifts has made room for the player, who is long
 * gone. It waits for the ground on its way back, which another lift has; and that one waits for it to get out of the way. */
const DT=1/40,box=(x:number,z:number)=>({x,z,hx:1.7,hz:.46,yaw:0});
const PAIRS=[{job:'idle',piece:-1,to:-1,index:9,c:{x:1.6,z:-1.38},y:0.558,side:1,path:[],who:[[4.1514,-2.5114],[-8.15,2.4]],back:null},{job:'carry',piece:25,to:4,index:7,c:{x:7.955,z:2.1009},y:0.78,side:-1,path:[{x:8,z:-1.2}],who:[[6.535,2.1009],[9.375,2.1009]],back:null},{job:'fetch',piece:34,to:4,index:8,c:{x:1.6,z:-1.74},y:0.558,side:-1,path:[{x:3.8,z:5.62},{x:3.8,z:3.45},{x:4.85,z:1.1708},{x:8,z:0.86},{x:8,z:-1.2}],who:[[3.18,5.98],[4.42,5.98]],back:null},{job:'carry',piece:17,to:1,index:5,c:{x:6.5448,z:-0.0515},y:0.7957,side:1,path:[{x:4.8,z:-0.64}],who:[[7.9648,-0.0515],[5.1248,-0.0515]],back:[{x:4.8372,z:2.1103},{x:4.0372,z:2.1103},{x:2.8372,z:0.9103},{x:2.8578,z:0.7306},{x:2.6578,z:0.7306},{x:4.2806,z:0.7336},{x:5.0806,z:-0.0664},{x:5.4656,z:-0.0515},{x:5.6381,z:-0.0515},{x:5.8158,z:-0.0515},{x:5.9935,z:-0.0515},{x:6.5712,z:-0.0515}]}] as const;
const STILLAGES=[{x:23.2381,z:-14.3192,y:1.18,yaw:-0.0114,at:'lorry',strapped:true,sorted:true,pieces:[0,1,2,9,10,11],lorry:0},{x:4.8,z:-1.2,y:0,yaw:0,at:'floor',strapped:false,sorted:false,pieces:[14,12,13,16,15],lorry:-1},{x:-4.8253,z:-1.8532,y:0.2403,yaw:-0.0193,at:'floor',strapped:true,sorted:false,pieces:[3,5,4,8,6,7],lorry:-1},{x:20.5595,z:-14.3197,y:1.18,yaw:-3.1292,at:'lorry',strapped:true,sorted:true,pieces:[18,19,20,27,28,29,32,21,30],lorry:0},{x:8,z:-1.2,y:0,yaw:0,at:'floor',strapped:false,sorted:false,pieces:[23,31,22,26,24,33,35],lorry:-1},{x:1.6,z:-1.2,y:0,yaw:0,at:'floor',strapped:false,sorted:false,pieces:[44,42,36,38,37,43,41,39,47,45],lorry:-1}];
function round(dx:number,dz:number){
 const s=freshSave() as EndSave;s.phase='work';s.mine=4;s.stand=s.stand.map(()=>false);for(const i of [34,40,46])s.stand[i]=true;s.stillages.forEach((l,i)=>Object.assign(l,structuredClone(STILLAGES[i])));
 const j=new EndJob(s);j.machines.forEach((m,i)=>{m.motion.pose.x=60+i*8;m.drive=null;m.rest=1e9;});
 PAIRS.forEach((q,i)=>{const p=j.pairs[i],b=i===3?{x:dx,z:dz}:{x:0,z:0};Object.assign(p,{job:q.job,piece:q.piece,to:q.to,index:q.index,y:q.y,side:q.side,c:{x:q.c.x+b.x,z:q.c.z+b.z},path:q.path.map(k=>({...k})),t:1,stuck:0,still:3,rest:0});p.who.forEach((w,k)=>Object.assign(w,{x:q.who[k][0]+b.x,z:q.who[k][1]+b.z}));});
 const [,a,f,b]=j.pairs;a.area=Array.from({length:23},(_,k)=>box(8-k*.45,2.1));a.last=Array.from({length:8},(_,k)=>box(8,1.6875-k*.4125));f.area=[{x:3.8,z:5.3,hx:1.66,hz:1,yaw:0}];b.area=[box(b.c.x,b.c.z)];b.last=Array.from({length:7},(_,k)=>box(4.8,1.7086-k*.3914));
 b.cede={to:j.my,route:[],back:PAIRS[3].back.map(k=>({...k})),look:0};return j;
}
it('two of the crew never wait for each other, though one of them has made room for somebody already',()=>{
 const stuck:string[]=[];for(const [dx,dz] of [[0,0],[-.2,0],[.15,.1],[-.1,.25],[-.3,-.02]]){
  const j=round(dx,dz),seen={near:9},[,a,,b]=j.pairs;let t=0,rooms=0,was=b.cede;for(;t<30&&(a.piece===25||b.piece===17);t+=DT){j.step(DT,{want:{x:0,z:0}});j.events=[];solid(j,seen);if(b.cede&&b.cede!==was)rooms++;was=b.cede;}
  if(a.piece===25||b.piece===17||rooms>2)stuck.push([dx,dz].join()+': '+a.job+' '+a.c.x.toFixed(2)+','+a.c.z.toFixed(2)+' / '+b.job+' '+b.c.x.toFixed(2)+','+b.c.z.toFixed(2)+', made room '+rooms);}
 expect(stuck).toEqual([]);
},60000);
