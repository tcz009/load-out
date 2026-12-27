import {describe,it,expect,vi} from 'vitest';
import {acceptBuildUpdate,verifiedIdentity,type BuildOffer,type BuildUpdatePort} from '../src/ui/build-update-core';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const old={version:'3.4.37',buildId:'a'.repeat(40)};
const next={version:'3.4.38',buildId:'b'.repeat(40)};
const offer:BuildOffer={kind:'waiting',identity:next};
const setup=()=>{let safe=true;const p:BuildUpdatePort={safe:()=>safe,lock:vi.fn(),unlock:vi.fn(),offer:vi.fn(async()=>offer),acceptWaiting:vi.fn(async()=>true),waitActive:vi.fn(async()=>true),reload:vi.fn()};return {p,setSafe:(x:boolean)=>{safe=x;}};};
describe('guarded build acceptance',()=>{
 it('never activates or reloads an active shift even if an offer exists',async()=>{const {p,setSafe}=setup();setSafe(false);expect(await acceptBuildUpdate(old,offer,p)).toBe('deferred');expect(p.lock).not.toHaveBeenCalled();expect(p.acceptWaiting).not.toHaveBeenCalled();expect(p.reload).not.toHaveBeenCalled();});
 it('safe explicit click locks, obtains exact waiting offer, waits for activation then reloads once',async()=>{const {p}=setup();let order:string[]=[];let finish!:(v:boolean)=>void;p.lock=()=>order.push('lock');p.acceptWaiting=async x=>{expect(x).toEqual(next);order.push('accept');return true;};p.waitActive=x=>{expect(x).toEqual(next);order.push('wait');return new Promise(r=>{finish=r;});};p.reload=()=>order.push('reload');const work=acceptBuildUpdate(old,offer,p);await vi.waitFor(()=>expect(order).toEqual(['lock','accept','wait']));finish(true);expect(await work).toBe('reloading');expect(order).toEqual(['lock','accept','wait','reload']);expect(p.unlock).not.toHaveBeenCalled();});
 it('worker denial (another window) defers and unlocks; no reload',async()=>{const {p}=setup();p.acceptWaiting=vi.fn(async()=>false);expect(await acceptBuildUpdate(old,offer,p)).toBe('other-tabs');expect(p.waitActive).not.toHaveBeenCalled();expect(p.reload).not.toHaveBeenCalled();expect(p.unlock).toHaveBeenCalledOnce();});
 it('a newer worker superseding the selected offer is not silently accepted',async()=>{const {p}=setup();p.offer=async()=>({kind:'waiting',identity:{version:'3.4.39',buildId:'c'.repeat(40)}});expect(await acceptBuildUpdate(old,offer,p)).toBe('not-ready');expect(p.acceptWaiting).not.toHaveBeenCalled();expect(p.reload).not.toHaveBeenCalled();});
 it('worker activation timeout or changed safe state does not reload',async()=>{const {p,setSafe}=setup();p.waitActive=async()=>{setSafe(false);return true;};expect(await acceptBuildUpdate(old,offer,p)).toBe('not-ready');expect(p.reload).not.toHaveBeenCalled();expect(p.unlock).toHaveBeenCalledOnce();});
 it('already activated exact worker only reloads following safe explicit click',async()=>{const {p}=setup();const active:BuildOffer={kind:'active',identity:next};p.offer=async()=>active;expect(await acceptBuildUpdate(old,active,p)).toBe('reloading');expect(p.acceptWaiting).not.toHaveBeenCalled();expect(p.waitActive).toHaveBeenCalledWith(next);expect(p.reload).toHaveBeenCalledOnce();});
 it('unidentified builds and same running identity never claim an update',async()=>{const {p}=setup();expect(verifiedIdentity({version:'3.4.38',buildId:'unverified'})).toBe(false);expect(await acceptBuildUpdate(old,{kind:'waiting',identity:old},p)).toBe('deferred');expect(p.reload).not.toHaveBeenCalled();});
});
describe('waiting-worker single-client guard',()=>{
 const src=readFileSync('public/pwa-update-guard.js','utf8');
 function guard(windows:{id:string,url:string}[]){
  let handler:any;const skipWaiting=vi.fn(async()=>{});const self={__LOADOUT_BUILD_IDENTITY__:next,registration:{scope:'https://example.test/game/'},clients:{matchAll:vi.fn(async()=>windows)},skipWaiting,addEventListener:(_type:string,cb:any)=>{handler=cb;}};
  runInNewContext(src,{self,URL});
  async function message(data:object,source={id:'a'}){let promise:Promise<void>|undefined;let reply:any;const stopImmediatePropagation=vi.fn();handler({data,source,ports:[{postMessage:(x:any)=>{reply=x;}}],waitUntil:(p:Promise<void>)=>{promise=p;},stopImmediatePropagation});await promise;return {reply,stopImmediatePropagation};}
  return {skipWaiting,message};
 }
 const a={id:'a',url:'https://example.test/game/'},b={id:'b',url:'https://example.test/game/#workshop'};
 it('reports compiled waiting worker identity and permits only exact single window acceptance',async()=>{const g=guard([a]);expect((await g.message({type:'LOADOUT_BUILD_IDENTITY'})).reply.identity).toEqual(next);expect((await g.message({type:'LOADOUT_ACCEPT_UPDATE',...next})).reply.accepted).toBe(true);expect(g.skipWaiting).toHaveBeenCalledOnce();});
 it('defers for any other in-scope window including uncontrolled; wrong build and unknown source denied',async()=>{const g=guard([a,b]);expect((await g.message({type:'LOADOUT_ACCEPT_UPDATE',...next})).reply.accepted).toBe(false);expect(g.skipWaiting).not.toHaveBeenCalled();const h=guard([a]);expect((await h.message({type:'LOADOUT_ACCEPT_UPDATE',...old})).reply.accepted).toBe(false);expect((await h.message({type:'LOADOUT_ACCEPT_UPDATE',...next},{id:'other'})).reply.accepted).toBe(false);expect(h.skipWaiting).not.toHaveBeenCalled();});
 it('blocks default Workbox SKIP_WAITING message, so only guarded protocol activates',async()=>{const g=guard([a,b]);const x=await g.message({type:'SKIP_WAITING'});expect(x.stopImmediatePropagation).toHaveBeenCalledOnce();expect(g.skipWaiting).not.toHaveBeenCalled();});
});
describe('static release configuration',()=>{
 it('version fields agree and externally supplied tree is compiled and emitted, not self-referential',()=>{const pkg=JSON.parse(readFileSync('package.json','utf8')),lock=JSON.parse(readFileSync('package-lock.json','utf8')),version=readFileSync('VERSION','utf8').trim();expect([version,pkg.version,lock.version,lock.packages[''].version]).toEqual(Array(4).fill('3.4.42'));const vite=readFileSync('vite.config.ts','utf8');expect(vite).toContain('process.env.LOADOUT_BUILD_ID');expect(vite).toContain('__APP_BUILD_ID__: JSON.stringify(buildId)');expect(vite).toContain('...buildIdentity');expect(vite).toContain('self.__LOADOUT_BUILD_IDENTITY__');expect(vite).toContain("registerType: 'prompt'");expect(vite).toContain('injectRegister: null');expect(vite).toContain('skipWaiting: false');expect(vite).toContain('clientsClaim: false');expect(vite).toContain("importScripts: ['pwa-build-identity.js', 'pwa-update-guard.js']");});
 it('safe menu gate excludes overlay, modal and actual play; no cache/save deletion',()=>{const app=readFileSync('src/ui/app.ts','utf8');expect(app).toContain("this.screen === 'home' || this.screen === 'workshop'");expect(app).toContain('!this.overlayOwnsShell() && !this.modalKind && !this.pendingBrief && !this.play');const all=readFileSync('src/ui/build-update.ts','utf8')+readFileSync('public/pwa-update-guard.js','utf8');expect(all).not.toMatch(/localStorage\.(clear|removeItem)|caches\.delete|\.unregister\(/);});
});
