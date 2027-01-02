import type {Page} from '@playwright/test';
/** Looking and steering without shutting your eyes. A browser drawing in
 * software shows two or three pictures a second there, finding an element
 * afresh for every look cost five of them and waiting for each thumb move to be
 * confirmed three more: one look every four seconds, so the test players drove
 * blind and shuffled about. A look now costs one picture, and a move is on its
 * way while the next look is taken. The moves themselves are real ones. */
export const look=(page:Page,sel:string)=>page.evaluate(q=>{const e=document.querySelector(q) as HTMLElement|null;if(!e)throw Error('Not on the page: '+q);return {...e.dataset} as Record<string,string>;},sel);
/** Sends moves in order with at most `most` still unconfirmed; `rest` waits for them all, before a press or a release. */
export class OnTheWay{
 /** seconds from a move being made to the page having it */trip=0;private going=new Set<Promise<void>>();private fault:unknown=null;private queue:Promise<void>=Promise.resolve();constructor(private most=3){}
 async send(go:()=>Promise<unknown>){const made=Date.now();
  // One queue, so two fingers of one look can never swap places.
  const mine=this.queue.then(async()=>{while(this.going.size>=this.most)await Promise.race(this.going);const p:Promise<void>=go().then(()=>{},e=>{this.fault??=e;}).then(()=>{this.going.delete(p);this.trip+=((Date.now()-made)/1000-this.trip)*.25;});this.going.add(p);});this.queue=mine;await mine;this.check();
 }
 /** Something sent is not there yet. */
 get busy(){return this.going.size>0;}
 async rest(){await this.queue;await Promise.all(this.going);this.check();}
 private check(){if(this.fault){const e=this.fault;this.fault=null;throw e;}}
}
