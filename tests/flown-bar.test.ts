import {describe,expect,it} from 'vitest';
import {BAR,barInit,checkHanging,parseFlown,printOf,redraw,type Flown,type FlownLamp} from '../src/truss/flown-bar';
import {createDesign,duplicateDesign,exportDesignJson,importDesignJson,loadDesigns,saveDesigns,starterDesign,validateDesign,type DesignDef} from '../src/truss/studio';
import {designKind,tryDesign,whyNotBuild} from '../src/truss/blueprint-steps';
import {normalizedPieces} from '../src/truss/placement';
import {blueprintSet,blueprintSetId} from '../src/venues/blueprint-rigs';
const lamps:FlownLamp[]=[{at:13,colour:3,target:{x:3.4,z:1.4}},{at:4,colour:1,target:{x:-3.2,z:.8}},{at:7,colour:0,target:{x:.4,z:-1.2}}];
const drawn=()=>createDesign({id:'bar-one',now:1000,...barInit('Tea Break',lamps)});
const hung=():DesignDef=>{const d=drawn(),f=d.flown!;f.lamps.forEach((l,i)=>{l.hung={slip:.01*i,x:.02,z:-.03};});f.built={stars:3,mine:true,print:printOf(d),at:5000};return d;};
const shelf=()=>{let v:string|null=null;return {getItem:()=>v,setItem:(_:string,t:string)=>{v=t;},removeItem:()=>{v=null;}};};
const bare=(f:Flown)=>{const {built:_,...rest}=f;return rest;};
describe('a hanging bar on the shelf',()=>{
 it('is made of six lengths, five joints and three lights, and passes its own check',()=>{const d=drawn(),n=(id:string)=>d.pieces.filter(p=>p.componentId===id).length;expect([n('box-3'),n('box-1'),n('box-coupler'),n('light-profile-static')]).toEqual([5,1,5,3]);const v=validateDesign(d);expect(v.errors).toEqual([]);expect(v.ok).toBe(true);expect(v.canPlay).toBe(false);});
 it('keeps its motors, lights and what the hands did through save, load and file',()=>{const d=hung(),s=shelf();expect(d.flown!.lamps.map(l=>l.at)).toEqual([4,7,13]);saveDesigns([d],s as never);expect(loadDesigns(s as never)[0].flown).toEqual(d.flown);const again=importDesignJson(exportDesignJson(d));expect(again.ok&&again.value.flown).toEqual(bare(d.flown!));});
 it('never sends anybody a stamp: a copy and a file lose it, and keep the rest',()=>{const d=hung(),copy=duplicateDesign([d],d.id,9000).find(q=>q.id!==d.id)!;expect(copy.flown).toEqual(bare(d.flown!));expect(copy.flown).not.toBe(d.flown);copy.flown!.lamps[0].target.x=9;expect(d.flown!.lamps[0].target.x).toBe(-3.2);});
 it('makes its own copy of what it is given',()=>{const init=barInit('A',lamps),d=createDesign({id:'x',...init});init.flown!.lamps[0].at=5;init.flown!.hoists[0]=9;expect(d.flown!.lamps[0].at).toBe(4);expect(d.flown!.hoists).toEqual([...BAR.hoists]);});
 it('refuses bad data, and drops a stamp that belongs to another drawing',()=>{const d=hung(),f=d.flown!;
  for(const bad of [null,[],{},{...f,v:2},{...f,size:24},{...f,hoists:'1'},{...f,hoists:[NaN]},{...f,lamps:{}},{...f,lamps:[{at:4}]},{...f,lamps:[{...f.lamps[0],colour:4}]},{...f,lamps:[{...f.lamps[0],colour:1.5}]},{...f,lamps:[{...f.lamps[0],target:{x:'1',z:0}}]},{...f,lamps:[{...f.lamps[0],hung:{slip:4,x:0,z:0}}]},{...f,built:{...f.built!,stars:5}}]){
   expect(parseFlown(bad,d.pieces),JSON.stringify(bad)).toBeNull();expect(importDesignJson(JSON.stringify({...d,flown:bad})).ok).toBe(false);const s=shelf();saveDesigns([{...d,flown:bad as never}],s as never);expect(loadDesigns(s as never)).toEqual([]);}
  expect(parseFlown({...f,built:{...f.built!,print:'else'}},d.pieces)!.built).toBeUndefined();const unhung={...f,lamps:f.lamps.map(({hung:_,...l})=>l)};expect(parseFlown(unhung,d.pieces)!.built).toBeUndefined();});
 it('says in words what is wrong with one',()=>{const say=(change:(d:DesignDef)=>void)=>{const d=drawn();change(d);return checkHanging(d).join(' ');};
  expect(say(()=>{})).toBe('');expect(say(d=>{d.pieces=d.pieces.filter(p=>p.componentId!=='box-coupler');})).toContain('straight 16 m bar');expect(say(d=>{d.pieces.push({componentId:'base-plate',anchor:[2,0,2],orientation:0});})).toContain('Only box truss');
  expect(say(d=>{d.flown!.hoists=[1,8,15];})).toContain('motors');expect(say(d=>{d.flown!.lamps.pop();})).toContain('exactly three');expect(say(d=>{d.flown!.lamps[0].at=5;})).toContain('do not match');
  expect(say(d=>{Object.assign(d,barInit('x',[{...lamps[0],at:8},lamps[1],lamps[2]]));})).toContain('marked spots');expect(say(d=>{Object.assign(d,barInit('x',[lamps[1],lamps[1],lamps[2]]));})).toContain('spot of its own');
  for(const target of [{x:-3.2,z:2.5},{x:-3.2,z:-2.7},{x:1.1,z:0}])expect(say(d=>{d.flown!.lamps[0].target=target;}),JSON.stringify(target)).toContain('within reach');});
 it('passes with every choice of three spots',()=>{let n=0;const s=BAR.spots;for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++){n++;const l=[s[a],s[b],s[c]].map((at):FlownLamp=>({at,colour:2,target:{x:at-8,z:0}}));expect(validateDesign(createDesign({id:'q',...barInit('q',l)})).errors,l.map(q=>q.at).join()).toEqual([]);}expect(n).toBe(35);});
});
describe('drawing it again',()=>{
 it('keeps the stamp for a new colour or a new name',()=>{const d=hung(),r=redraw({...d,name:'Other'},d.flown!.lamps.map(l=>({...l,colour:2})));expect(r.flown!.built).toEqual(d.flown!.built);expect(r.flown!.lamps.every(l=>l.hung&&l.colour===2)).toBe(true);});
 it('clears one light and the stamp when its pool moves, and every light when one is moved along',()=>{const d=hung(),r=redraw(d,d.flown!.lamps.map((l,i)=>i?l:{...l,target:{x:-3,z:.8}}));expect(r.flown!.built).toBeUndefined();expect(r.flown!.lamps.map(l=>!!l.hung)).toEqual([false,true,true]);const m=redraw(d,d.flown!.lamps.map((l,i)=>i?l:{...l,at:5}));expect(m.flown!.lamps.some(l=>l.hung)).toBe(false);expect(m.flown!.built).toBeUndefined();expect(validateDesign(m).ok).toBe(true);});
});
describe('beside every other design',()=>{
 it('is its own kind, which is hung and not built, and never powers on the old way',()=>{const d=drawn();expect(designKind(d)).toBe('hang');expect(tryDesign(d)).toMatchObject({ok:true,show:false});expect(whyNotBuild(d)).toContain('Truss and Hoists');expect(blueprintSet(d)).toMatchObject({hang:true,stage:false});});
 it('leaves a design without motors exactly as it was: same fields, same check, same name in an event',()=>{
  // Worked out here the way it was before there were any hanging bars.
  const old=(d:DesignDef)=>{const text=JSON.stringify([d.name,d.tags,normalizedPieces(d.pieces)]);let a=0x811c9dc5,b=0x9e3779b9;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b);}return 'set-blueprint-'+(a>>>0).toString(36)+(b>>>0).toString(36);};
  for(const d of [starterDesign([],1),createDesign({id:'plain',name:'Plain',tags:['a']})]){expect('flown' in d).toBe(false);expect(blueprintSetId(d)).toBe(old(d));const r=importDesignJson(exportDesignJson(d));expect(r.ok&&'flown' in r.value).toBe(false);}});
 it('names a bar in an event by its lights and what the hands did, not by the stamp',()=>{const d=hung(),n=blueprintSetId(d);expect(blueprintSetId({...d,flown:bare(d.flown!) as Flown})).toBe(n);expect(blueprintSetId(drawn())).not.toBe(n);});
});
