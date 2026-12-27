import type { VoiceDelivery } from './audio';

/** Context from a real gameplay contact, never a speculative warning or a timer. */
export type JimImpact = 'forklift'|'equipment'|'lorry'|'fence'|'case'|'pallet'|'bollard';
const cues:Record<JimImpact,string>={
  forklift:'gaffer.reaction.forklift_not_bumper',equipment:'gaffer.reaction.watch_kit',lorry:'gaffer.reaction.lorry',
  fence:'gaffer.reaction.fence',case:'gaffer.reaction.cases',pallet:'gaffer.reaction.pallet',bollard:'gaffer.reaction.bollard',
};
const general=['gaffer.reaction.sort_it','gaffer.reaction.forklift_not_bumper','gaffer.reaction.watch_kit'];
export const JIM_IDLE_CUE='gaffer.reaction.move_plant';
export const TOMMY_IDLE_CUE='gaffer.easter.tommy_faster';
export const TOMMY_PLANT_PRAISE='gaffer.easter.tommy_plant_praise';
/** Optional jokes are never safety instructions. The caller certifies an empty,
 * stopped machine, genuine available work and no pause/timed pressure. */
export type IdlePlantContext={idleSeconds:number;safe:boolean;workAvailable:boolean;paused:boolean;timed:boolean};
export function eligibleTommyIdle(c:IdlePlantContext){return Number.isFinite(c.idleSeconds)&&c.idleSeconds>=35&&c.safe&&c.workAvailable&&!c.paused&&!c.timed;}
/** Real telehandler blocked-motion messages that demonstrate an unsafe attempt;
 * normal alignment/stop-line coaching is not itself a collision or damage. */
export function telehandlerUnsafeAttempt(message:string){return /Retract the boom and lower it before driving|Retract the boom before driving|Keep the machine inside the yard|Keep the chassis clear|Raise (?:the pallet|the empty forks) to clear the barrier|Back the forks out from under the pallet first/i.test(message);}
const CONTACT_GAP=1.5,REACTION_GAP=12;
type Offer=(events:readonly string[])=>VoiceDelivery|null;

/** A safety or alignment instruction must remain the direct game prompt; no jokes
 * for people, an actively moving tail lift or merely missed fork channels. */
export function pitImpactKind(id:string):JimImpact|null{
 if(!id||id==='person'||id==='tail-busy'||id==='tail-lift'||id.startsWith('stillage'))return null;
 if(id.startsWith('truck-'))return 'lorry';
 if(/^(fence|gate|barrier)/.test(id))return 'fence';
 if(id.startsWith('bollard'))return 'bollard';
 if(id.startsWith('edge-'))return 'forklift';
 return 'equipment';
}
/** Cargo jokes only when the genuinely carried equipment is of that kind. */
export function frenzyImpactKind(lorry:boolean,cargo?:{typeId:string;label:string}|null):JimImpact{
 if(cargo){const name=`${cargo.typeId} ${cargo.label}`;if(/\b(flight ?case|cases?|road ?case)\b/i.test(name))return 'case';if(/\bpallets?\b/i.test(name))return 'pallet';}
 return lorry?'lorry':cargo?'equipment':'forklift';
}

/** Per-shift immediate reaction gate. Busy/rejected offers are discarded, not queued.
 * The real audio director also applies optional banter mode, its longer post-joke
 * gap, per-cue cooldown and speech duck. Only successful deliveries consume a line. */
export class JimReactions{
 private used=new Set<string>();private lastContact=-Infinity;private lastSpoken=-Infinity;private bumps=0;private recovery=false;
 reset(){this.used.clear();this.lastContact=-Infinity;this.lastSpoken=-Infinity;this.bumps=0;this.recovery=false;}
 private offer(events:readonly string[],now:number,play:Offer):VoiceDelivery|null{
  if(!Number.isFinite(now)||now-this.lastSpoken<REACTION_GAP)return null;
  const fresh=events.filter(event=>!this.used.has(event));if(!fresh.length)return null;
  const d=play(fresh);if(d&&fresh.includes(d.event)){this.used.add(d.event);this.lastSpoken=now;return d;}return null;
 }
 impact(kind:JimImpact,now:number,play:Offer):VoiceDelivery|null{
  if(!Number.isFinite(now))return null;const distinct=now-this.lastContact>=CONTACT_GAP;this.lastContact=now;
  if(!distinct)return null;this.bumps++;this.recovery=true;
  const preferred=this.bumps===3?'gaffer.reaction.third_bump':cues[kind];
  return this.offer(this.used.has(preferred)?general:[preferred],now,play);
 }
 recovered(now:number,play:Offer):VoiceDelivery|null{
  if(!this.recovery)return null;this.recovery=false;return this.offer(['gaffer.reaction.recover'],now,play);
 }
 easterIdle(context:IdlePlantContext,now:number,play:Offer):VoiceDelivery|null{
  return eligibleTommyIdle(context)?this.offer([TOMMY_IDLE_CUE],now,play):null;
 }
 plantPraise(clean:boolean,now:number,play:Offer):VoiceDelivery|null{
  return clean?this.offer([TOMMY_PLANT_PRAISE],now,play):null;
 }
 completed(clean:boolean,now:number,play:Offer):VoiceDelivery|null{
  return this.offer(clean?['gaffer.reaction.clean','gaffer.reaction.teabreak']:['gaffer.reaction.teabreak'],now,play);
 }
}
