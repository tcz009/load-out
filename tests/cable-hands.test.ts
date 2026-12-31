import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {CREW_SKINS,readCrewTemplate} from '../src/render/crew-skin';
import {CableAssist} from '../src/cable/cable-assist';
import {CableCast,WHO} from '../src/cable/cable-cast';
import {CableJob,freshSave} from '../src/cable/cable-job';
import {ENDS,PIECE,TRUNK,type EndId} from '../src/cable/cable-plan';
import {CableProps,groundAt} from '../src/cable/cable-props';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** The whole cable job, played by the crew with the real people, sixty pictures a second. Everything is measured
 * from the drawn hand to the drawn trunk, ramp, lid or cable, never to where the job tells the hand to go. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),glb=(p:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+p,import.meta.url))),''),DT=1/60,MM=1000,DEG=180/Math.PI;
const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:0,height:0,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});
const outside=(q:T.Vector3,lo:T.Vector3,hi:T.Vector3)=>V(Math.max(lo.x-q.x,0,q.x-hi.x),Math.max(lo.y-q.y,0,q.y-hi.y),Math.max(lo.z-q.z,0,q.z-hi.z)).length();
type Seen={slip:number;gap:number;across:number;held:number;back:number;head:number;when:string};
/** Points on the drawn skin that move with these bones, and where they are now. */
type Skin={root:T.Object3D};type Spot={m:T.SkinnedMesh;i:number};
const patch=(k:Skin,bones:RegExp,most:number)=>{const out:Spot[]=[];k.root.traverse(o=>{const m=o as T.SkinnedMesh;if(!m.isSkinnedMesh)return;const at=m.geometry.attributes.skinIndex,by=m.geometry.attributes.skinWeight;for(let i=0;i<at.count;i++){let w=0;for(let c=0;c<4;c++)if(bones.test(m.skeleton.bones[at.getComponent(i,c)].name))w+=by.getComponent(i,c);if(w>.6)out.push({m,i});}});const step=Math.max(1,Math.floor(out.length/most));return out.filter((_,i)=>i%step===0);};
const places=(spots:Spot[])=>spots.map(({m,i})=>m.localToWorld(m.applyBoneTransform(i,V().fromBufferAttribute(m.geometry.attributes.position as T.BufferAttribute,i)))),nearest=(a:T.Vector3[],b:T.Vector3[])=>{let d=81;for(const p of a)for(const q of b)d=Math.min(d,p.distanceToSquared(q));return Math.sqrt(d);};
/** One ramp being closed: how far the hands are from the cable while it moves, whether it moved without them, and how near the mate's head comes to a lid and to the other one. */
type Close={hands:number;early:number;lid:number;heads:number;arm:number};
/** The sharpest turn in the last three metres of a line. */
const sharpest=(P:T.Vector3[])=>{const R=[P[P.length-1].clone()];let c=P.length-1,cur=R[0].clone(),need=.02;while(c>0&&R.length<150){const n=P[c-1],d=cur.distanceTo(n);if(d<need){need-=d;cur=n.clone();c--;}else{cur=cur.clone().lerp(n,need/d);R.push(cur.clone());need=.02;}}let g=0;for(let i=3;i+3<R.length;i++)g=Math.max(g,R[i].clone().sub(R[i-3]).angleTo(R[i+3].clone().sub(R[i]))*DEG);return g;};
/** How sharply a line turns at one of its points, within 6 cm either way. */
const turn=(P:T.Vector3[],i:number)=>{let a=i,b=i,m=0,n=0;while(a>0&&m<.06)m+=P[a].distanceTo(P[--a]);while(b+1<P.length&&n<.06)n+=P[b].distanceTo(P[++b]);return P[i].clone().sub(P[a]).angleTo(P[b].clone().sub(P[i]))*DEG;};
/** Hands count from this long after they have closed: before that they are still on their way. */
const SETTLE=.35;
async function play(start?:EndId){
 const doc=globalThis as unknown as {document?:unknown},was=doc.document;doc.document={createElement:blank,createElementNS:blank};
 try{
  const art={case:(await glb('assets/blueprint-kit/models/cable-flight-case.glb')).scene,cover:(await glb('assets/festival-kit/models/power-cable-cover-closed.glb')).scene},me=readCrewTemplate(await glb(CREW_SKINS[WHO.me])),mate=readCrewTemplate(await glb(CREW_SKINS[WHO.mate]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the drawn parts are private to the job
  const scene=new T.Scene(),props=new CableProps(scene,{art,put:()=>new T.Group()} as never) as any,cast=new CableCast(scene,{getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as never,{me,mate}) as any,j=new CableJob((start?{...freshSave(),phase:'work',start,lid:1,trunk:{x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6}}:{...freshSave(),phase:'push'}) as never) as any,a=new CableAssist();
  const skins=[WHO.me,WHO.mate].map(n=>cast.people.people.get(n).skin),seen:Record<string,Seen>={},st=[0,1].map(()=>({what:'',since:0,on:null as T.Vector3[]|null,head:NaN,spine:null as T.Quaternion|null})),lid={away:0,moved:0},closing:Record<number,Close>={},/** the end of the cable, picked up off the trunk and laid on the ground: how far it went with no hand on it, and how far off the hands were while it moved */end={alone:0,off:0,up:0,down:0,/** how sharply it turns within 12 cm, in degrees: hanging ready, and while it is laid down */hang:0,fold:0,/** the same where it comes out of a filled ramp and lies beside or over the next, and how far it runs down into the body of a ramp, in millimetres */ramp:0,sunk:0},face=patch(skins[1],/^head/i,260),his=patch(skins[0],/^head/i,260),arms=patch(skins[0],/arm|hand/i,260);let t=0,lay=NaN,tick=0,beside=0,tip:T.Vector3|null=null;
  for(;t<300&&j.s.phase!=='result';t+=DT){
   const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];props.sync(DT,j,t);cast.step(DT,j,props,false);scene.updateMatrixWorld(true);const m=j.mate,s=j.s;
   {const P=props.path as T.Vector3[],q=P.at(-1),busy=j.mode==='pull'||j.mode==='tidy',y=q?.y??0;if(busy&&q&&tip&&(j.mode==='tidy'?y>.06||tip.y>.06:end.up<1)){const v=q.distanceTo(tip),b=(['R','L'] as const).map(h=>{const p=skins[0].fist(h,V());let d=9;for(let z=Math.max(0,P.length-40);z+1<P.length;z++)d=Math.min(d,new T.Line3(P[z],P[z+1]).closestPointToPoint(p,true,V()).distanceTo(p));return d;}),d=Math.max(...b)*MM;if(v>.0005){if(d>60)end.alone+=v*MM;end.off=Math.max(end.off,d);if(j.mode==='tidy')end.down+=DT;}}if(j.mode==='pull'&&y>.65)end.up=1;if(busy&&(j.taken<=0||j.mode==='tidy')){const g=sharpest(P);if(j.mode==='tidy')end.fold=Math.max(end.fold,g);else end.hang=Math.max(end.hang,g);}tip=busy&&q?q.clone():j.s.cable==='trunk'&&q?q.clone():null;}
   if(j.mode==='guide'&&beside++%10===0){const P=props.path as T.Vector3[];for(let i=16;i+1<P.length;i++){if(!s.pieces.some((c:{at:string;x:number;z:number})=>c.at==='laid'&&Math.abs(P[i].z-c.z)<1.1&&Math.abs(P[i].x-c.x)<.7))continue;end.ramp=Math.max(end.ramp,turn(P,i));if(!s.pieces.some((c:{at:string;x:number;z:number;in:boolean})=>c.in&&c.at==='laid'&&Math.abs(P[i].z-c.z)<PIECE.len/2&&Math.abs(P[i].x-c.x)<.1))end.sunk=Math.max(end.sunk,(groundAt(P[i].x,P[i].z,s.pieces)-P[i].y)*MM);}}
   const near=s.pieces.reduce((k:number,p:{at:string;z:number},n:number)=>p.at==='laid'&&Math.abs(p.z-m.walk.z)<(k<0?.7:Math.abs(s.pieces[k].z-m.walk.z))?n:k,-1),top=s.pieces.reduce((k:number,p:{at:string},n:number)=>p.at==='stack'?n:k,-1);
   const doing:[string,number][]=[[j.mode==='carry'||j.mode==='slide'?'ramp':j.reaching>=0?'pick up':j.mode,j.reaching>=0?j.reaching:j.at],[m.piece>=0?'ramp':m.feeding?'feeding':m.job==='fetch'?'pick up':m.job==='hold'&&m.walk.busy?'move on':m.job,m.piece>=0?m.piece:m.job==='hold'?near:top]];
   if(j.mode==='guide'||j.mode==='lid'||j.bending){const c=closing[j.bending?.piece??j.at]??={hands:0,early:0,lid:9,heads:9,arm:9};
    if(j.mode==='guide'){if(j.raised>0)for(const h of ['R','L'] as const){const p=skins[0].fist(h,V());let b=9;const P=props.path as T.Vector3[];for(let z=0;z+1<P.length;z++)b=Math.min(b,new T.Line3(P[z],P[z+1]).closestPointToPoint(p,true,V()).distanceTo(p));c.hands=Math.max(c.hands,b*MM);}else if(lay===lay)c.early=Math.max(c.early,Math.abs(j.aside-lay)*MM);lay=j.aside;}else lay=NaN;
    if(tick++%4===0){const a=places(face);c.heads=Math.min(c.heads,nearest(a,places(his)));c.arm=Math.min(c.arm,nearest(a,places(arms)));for(const r of props.ramps){const I=r.lid.matrixWorld.clone().invert();for(const p of a)c.lid=Math.min(c.lid,outside(p.clone().applyMatrix4(I),V(-.25,-.01,0),V(.25,.05,.32)));}}}
   skins.forEach((k,i)=>{
    const actor=i?cast.mate:cast.player,[what,n]=doing[i],name=(i?'mate ':'player ')+what,w=st[i],r=seen[name]??={slip:0,gap:0,across:9,held:0,back:0,head:0,when:''},inv=actor.root.matrixWorld.clone().invert(),note=(key:'slip'|'gap'|'back'|'head',v:number)=>{if(v>r[key]){r[key]=v;r.when+=(r.when?' ':'')+key+'@'+t.toFixed(1);if(r.when.length>90)r.when=r.when.slice(-90);}};
    const spine=actor.root.getWorldQuaternion(new T.Quaternion()).invert().multiply(k.root.getObjectByName('chest').getWorldQuaternion(new T.Quaternion()));if(w.spine)note('back',w.spine.angleTo(spine)*DEG/DT);w.spine=spine;
    const head=k.root.getObjectByName('head').getWorldPosition(V()).y;if(w.head===w.head)note('head',Math.abs(head-w.head)/DT);w.head=head;
    const q=(['R','L'] as const).map(h=>k.fist(h,V()) as T.Vector3);
    if(!i&&j.mode==='lid'&&s.pieces[j.at]&&s.pieces[j.at].open<.95){const L=props.ramps[j.at].lid.matrixWorld.clone().invert();lid.moved+=DT;q.forEach(p=>{const l=p.clone().applyMatrix4(L);lid.away=Math.max(lid.away,Math.min(...[-.24,.24].map(x=>l.distanceTo(V(x,.04,.31)))));});}
    if(w.what!==name+n){w.what=name+n;w.since=t;w.on=null;}if(actor.posture.reach<.995){w.since=Math.max(w.since,t-SETTLE+.15);w.on=null;return;}if(t-w.since<SETTLE)return;r.held+=DT;
    const body=q.map(p=>p.clone().applyMatrix4(inv));if(what!=='feeding'&&what!=='pull'&&what!=='tidy'&&what!=='feed')r.across=Math.min(r.across,body[1].x-body[0].x);
    if(what==='pull'||what==='feeding'){const P=props.path as T.Vector3[];q.forEach(p=>{let b=9;for(let z=0;z+1<P.length;z++)b=Math.min(b,new T.Line3(P[z],P[z+1]).closestPointToPoint(p,true,V()).distanceTo(p));note('gap',b*MM);});return;}
    if(what==='push'){const lo=V(-TRUNK.hx,.16,-TRUNK.hz),hi=V(TRUNK.hx,TRUNK.top+.06,TRUNK.hz),I=props.trunk.root.matrixWorld.clone().invert(),loc=q.map(p=>p.clone().applyMatrix4(I));w.on??=loc;loc.forEach((p,z)=>{note('slip',p.distanceTo(w.on![z])*MM);note('gap',outside(p,lo,hi)*MM);});return;}
    if(what==='hold'&&n>=0&&!s.pieces[n].shut){const L=props.ramps[n].lid.matrixWorld.clone().invert(),loc=q.map(p=>p.clone().applyMatrix4(L));w.on??=loc;loc.forEach((p,z)=>{note('slip',p.distanceTo(w.on![z])*MM);note('gap',Math.min(...[-.24,.24].map(x=>p.distanceTo(V(x,.04,.31))))*MM);});return;}
    if(what!=='ramp'&&what!=='hold'||n<0)return;const I=props.ramps[n].root.matrixWorld.clone().invert(),loc=q.map(p=>p.clone().applyMatrix4(I));w.on??=loc;loc.forEach((p,z)=>{note('slip',p.distanceTo(w.on![z])*MM);note('gap',outside(p,V(-.51,0,-.3),V(.51,.12,.3))*MM);});
   });
  }
  return {seen,lid,closing,end,t,done:j.s.phase==='result'};
 }finally{doc.document=was;}
}
describe('Cable Crew: hands on the real thing',()=>{for(const start of [undefined,'stage','foh'] as const)it('hold the trunk, the ramps, the lids and the cable, and nobody folds or springs up, '+(start?'cable from '+start:'the whole job'),async()=>{
 const {seen,lid,closing,end,t,done}=await play(start),line=(n:string,r:Seen)=>n+': slip '+r.slip.toFixed(0)+' mm, off it '+r.gap.toFixed(0)+' mm, hands '+(r.across>8?'-':r.across.toFixed(2)+' m apart')+', back '+r.back.toFixed(0)+' degrees a second, head '+r.head.toFixed(1)+' m/s, held '+r.held.toFixed(1)+' s ('+r.when+')';
 console.log('played '+t.toFixed(0)+' s\n'+Object.entries(seen).map(([n,r])=>line(n,r)).join('\n')+'\nlid moving for '+lid.moved.toFixed(1)+' s, hand at most '+(lid.away*MM).toFixed(0)+' mm off its edge');
 expect(done).toBe(true);for(const n of [...start?[]:['player push','mate push'],'player ramp','mate ramp','player pull','mate feeding','mate hold'])expect(seen[n]?.held??0,n+' is held').toBeGreaterThan(.8);
 for(const [n,r] of Object.entries(seen)){expect(r.slip,line(n,r)).toBeLessThanOrEqual(20);expect(r.gap,line(n,r)).toBeLessThanOrEqual(20);expect(r.across,'arms not crossed: '+line(n,r)).toBeGreaterThan(.1);expect(r.back,line(n,r)).toBeLessThan(240);}
 // While a job is being done. Walking and setting off are the walk's own business.
 for(const n of [...start?[]:['player push','mate push'],'player ramp','mate ramp','player pick up','player lid','player guide','player pull','player tidy','mate feeding'])if(seen[n])expect(seen[n].head,line(n,seen[n])).toBeLessThan(2);
 console.log(Object.entries(closing).map(([n,c])=>'ramp '+n+': hands '+c.hands.toFixed(0)+' mm off the cable, moved '+c.early.toFixed(0)+' mm without them; mate\'s head '+(c.lid*100).toFixed(0)+' cm from a lid, '+(c.heads*100).toFixed(0)+' cm from the other head, '+(c.arm*100).toFixed(0)+' cm from an arm').join('\n'));
 console.log('the end of the cable: '+end.alone.toFixed(0)+' mm with no hand on it, hands at most '+end.off.toFixed(0)+' mm off it, turning '+end.hang.toFixed(0)+' degrees where it hangs and '+end.fold.toFixed(0)+' laid down, '+end.ramp.toFixed(0)+' at a ramp and '+end.sunk.toFixed(0)+' mm down into one, in '+end.down.toFixed(1)+' s');expect(end.hang,'it hangs in one piece, not doubled back on itself').toBeLessThan(60);expect(end.fold,'it comes off the shoulder round, not with a corner in it').toBeLessThan(45);expect(end.ramp,'out of one ramp and over the next in a bend').toBeLessThan(50);expect(end.sunk,'over the next ramp, not through it').toBeLessThanOrEqual(5);expect(end.up).toBe(1);expect(end.down).toBeGreaterThan(.4);expect(end.alone,'the end of the cable waits for the hands').toBe(0);expect(end.off,'and stays in them').toBeLessThanOrEqual(20);
 expect(Object.keys(closing)).toHaveLength(4);for(const [n,c] of Object.entries(closing)){expect(c.hands,'ramp '+n+': the hands lead, the cable follows').toBeLessThanOrEqual(20);expect(c.early,'ramp '+n+': the cable stays put until they have it').toBe(0);expect(c.lid,'ramp '+n+': head clear of the lids').toBeGreaterThanOrEqual(.1);expect(Math.min(c.heads,c.arm),'ramp '+n+': heads clear of each other').toBeGreaterThanOrEqual(.15);}
 expect(lid.away*MM,'a hand on the lid whenever it moves').toBeLessThan(60);
},240000);});
