/** What the crowd drops and where it ends up. Every piece ever dropped is on
 * the ground, in a cleaner's sack or in a bin, so the totals always add up. */
export const LITTER_KINDS=['cup','cup-tipped','cup-crushed','plate','tray','bottle','can','napkin'] as const;
export type LitterKind=typeof LITTER_KINDS[number];
/** `by` is the cleaner walking to a piece on the ground, or carrying it. */
export type LitterItem={id:number;kind:LitterKind;x:number;z:number;turn:number;state:'ground'|'carried';by?:string};
/** Binned pieces only need counting; they are never drawn again. */
export type LitterLedger={items:LitterItem[];dropped:number;binned:number};
/** Ground litter stops here on every site: people look for a bin instead. */
export const LITTER_MAX=140,SACK_MAX=12,SWEEP_REACH=1.6;
export const newLitter=():LitterLedger=>({items:[],dropped:0,binned:0});
export function dropLitter(l:LitterLedger,kind:LitterKind,x:number,z:number,turn=0):LitterItem|undefined{
 if(l.items.length>=LITTER_MAX)return;
 const item:LitterItem={id:++l.dropped,kind,x,z,turn,state:'ground'};l.items.push(item);return item;
}
export const groundLitter=(l:LitterLedger)=>l.items.filter(i=>i.state==='ground');
export const sackOf=(l:LitterLedger,who:string)=>l.items.filter(i=>i.state==='carried'&&i.by===who);
export function releaseClaims(l:LitterLedger,who:string){for(const i of l.items)if(i.state==='ground'&&i.by===who)delete i.by;}
/** Everything within one sweep of the cleaner goes into the sack, up to its limit. */
export function sweepLitter(l:LitterLedger,who:string,x:number,z:number){
 let room=SACK_MAX-sackOf(l,who).length,n=0;
 const near=groundLitter(l).filter(i=>(!i.by||i.by===who)&&Math.hypot(i.x-x,i.z-z)<=SWEEP_REACH).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
 for(const i of near){if(room--<=0)break;i.state='carried';i.by=who;n++;}
 return n;
}
export function binSack(l:LitterLedger,who:string){
 const n=sackOf(l,who).length;l.items=l.items.filter(i=>!(i.state==='carried'&&i.by===who));l.binned+=n;return n;
}
export function litterCounts(l:LitterLedger){
 let ground=0;for(const i of l.items)if(i.state==='ground')ground++;
 return {dropped:l.dropped,ground,carried:l.items.length-ground,binned:l.binned};
}
/** What people leave behind after each kind of stop. */
const AFTER:Record<string,readonly LitterKind[]>={
 food:['tray','plate','cup','napkin','can','cup-tipped','bottle','napkin'],
 show:['cup-crushed','cup-tipped','can','cup','bottle'],
 rest:['cup','napkin','bottle','cup-tipped'],
 ride:['napkin','cup-crushed'],
};
/** Out of a hundred people, how many leave something. Fewer do beside a bin. */
const HABIT:Record<string,number>={food:62,show:17,rest:24,ride:12,facilities:0};
export function litterFrom(activity:string,chance:number,binNear:boolean):LitterKind|undefined{
 const list=AFTER[activity];if(!list||chance%100>=(HABIT[activity]??0)*(binNear?.35:1))return;
 return list[Math.floor(chance/100)%list.length];
}
