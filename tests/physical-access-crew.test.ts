import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewCast} from '../src/render/crew-cast';
import {PhysicalAccessRound,WHO,makeStock} from '../src/site-access/physical-access-round';
import {CrewHandoff,HANDOFF as H,slotPose,tableSolid,waitPose,type CrateId} from '../src/site-access/site-access-handoff';
import {WORK,freshStock,type WorkId} from '../src/site-access/physical-cart-state';
import {tailBoard} from '../src/site-access/cart-tail';
import {modelOf,personOf,quiet,surfaces} from './small-crew-watch';
import {PHONES,playRound} from './small-round';
const paper=new Proxy({},{get:()=>()=>({width:0})});(globalThis as any).document??={createElement:()=>({width:0,height:0,getContext:()=>paper})};
/** The Delivery Round's three people, each at their own bay: both crates on to the cart and off it again, with the cart parked as badly as it is let. */
const BAYS=Object.keys(WORK) as WorkId[],JOBS:Record<string,{kind:'load'|'unload';id:CrateId;work:WorkId;cart:readonly [number,number,number]}>={'load-signs':{kind:'load',id:'signs',work:'depot',cart:[0,0,0]},'unload-signs':{kind:'unload',id:'signs',work:'signs',cart:[-.33,.33,.15]},'load-clamps':{kind:'load',id:'clamps',work:'depot',cart:[.33,-.33,-.15]},'unload-clamps':{kind:'unload',id:'clamps',work:'clamps',cart:[-.33,-.33,.15]}};
it.each(PHONES)('three different people carry the crates by their handles, and the tail board is down whenever one goes past it, on a %s phone',async phone=>{
 const scene=new T.Scene(),cart=(await modelOf('assets/blueprint-kit/models/site-utility-cart.glb')).scene,tail=tailBoard(cart),crews=BAYS.map(()=>makeMojoCrew('crew',1)),cast=new CrewCast(quiet),crates={signs:makeStock('signs'),clamps:makeStock('clamps')};scene.add(cart,...Object.values(crates));
 expect(new Set(WHO).size).toBe(3);for(const [i,w] of WHO.entries())cast.add(w,crews[i].actors[0],await personOf(w));
 const tables=BAYS.map(id=>{const s=tableSolid(WORK[id]),m=new T.Mesh(new T.BoxGeometry(s.hx*2,.07,s.hz*2));m.position.set(s.x,H.top-.035,s.z);scene.add(m);return m;});
 const job:any=Object.create(PhysicalAccessRound.prototype);Object.assign(job,{cast,crews,cart,tail,crates,scene,stock:freshStock(),active:null,activeWork:null,activeTask:null,wheels:[],rolls:[],drive:{pose:{...WORK.depot,speed:0,steer:0,roll:0}}});job.hands=job.wire();
 BAYS.forEach((id,i)=>{const a=crews[i].actors[0].root,w=waitPose(WORK[id]);a.position.set(w.x,0,w.z);a.rotation.y=w.heading;scene.add(a);job.hands[i].hands();});job.syncCart();job.placeStock();for(let i=0;i<60;i++){for(const h of job.hands)h.hands();cast.update(1/60);}
 job.run=function*(step:string):Generator<void,void,number>{const t=JOBS[step],w=WORK[t.work],[x,z,turn]=t.cart;job.drive.pose={x:w.x+x,z:w.z+z,heading:turn,speed:0,steer:0,roll:0};job.syncCart();job.placeStock();scene.attach(crates[t.id]);scene.updateMatrixWorld(true);
  const h=new CrewHandoff(job.hands[BAYS.indexOf(t.work)],crates,cart,tail,job.stock);job.active=h;job.activeWork=t.work;job.activeTask=t;expect(h.begin({kind:t.kind,id:t.id,cart:job.drive.pose,work:w})).toBe(true);while(h.busy){const dt=yield;h.tick(dt);if(h.phase==='blocked')throw Error(h.reason);}job.stock=h.checkpoint();job.placeStock();};
 const lead=()=>Math.max(0,BAYS.indexOf(job.activeWork)),cab=(p:T.Triangle)=>p.a.y>.6;
 const steps=process.env.ONLY?[process.env.ONLY]:Object.keys(JOBS),r=playRound({name:'delivery',phone,job,scene,cast,people:BAYS.map((_,i)=>({hand:job.hands[i],skin:cast.skin(WHO[i])!,solids:()=>lead()===i?job.active?.ground??[]:[]})),steps,things:()=>[tail,...Object.values(crates)],free:n=>/ 0\.0 /.test(n),kit:()=>[...surfaces(cart).filter(cab),...tables.flatMap(m=>surfaces(m)),...Object.values(crates).filter(c=>c.parent===scene).flatMap(c=>surfaces(c))],blocks:()=>job.blocks(),lead,start:-Math.PI*.75,/* Terry's big boots roll 6.6 mm on the one picture in which the toe leaves the ground */slide:.007});
 if(steps.length===4){r.check();expect(job.stock).toEqual({signs:'site',clamps:'site'});}
 for(const id of ['signs','clamps'] as const)if(job.stock[id]==='site'){const p=slotPose(WORK[id],id);expect(crates[id].position.distanceTo(new T.Vector3(p.x,H.top,p.z))).toBeLessThan(.005);}
},180000);
