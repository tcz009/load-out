import {shiftCue,type Phase,type TourState} from './tour-day';
import type {VoiceDelivery} from '../game/audio';
/** Exact v3 script captions; new Jim recordings are not yet generated. */
export const PHASE_CAPTION:Record<Phase,string>={
  "rig": "Morning, crew. Headliner first, little acts through the day, then we're out of here.",
  "headliner-prep": "Keep the headline band's cases together. That's their lot, not ours.",
  "minor-arrival": "Next band's in. Let's see what they've brought us.",
  "minor-load": "This van's kit only, mate. Everything else stays put.",
  "minor-ready": "That's this lot ready. Over to the stage manager!",
  "minor-live": "They're on! Grab a breather while you can.",
  "minor-pack": "Right, they're off. Clear their set, but keep our shared kit where it is.",
  "minor-dispatch": "Back into their van, same gear they came in with.",
  "headliner-ready": "Here comes the big one. Bring that headline set out of the wing.",
  "headliner-live": "Right, crew. Big moment. Let's give 'em a show!",
  "headliner-pack": "That's the last act done. We ain't going home just yet.",
  "rig-strike": "Break it down, bit by bit. Everything has its own case.",
  "tour-dispatch": "That's our load accounted for. Ready for dispatch.",
  "complete": "And we're off to the next stop! Same wagon, same crew, brand new venue."
};
// Register future approved Jim recordings under these exact events; until
// present in the audio catalogue, captions remain the only output.
export const ACTIVE_CUE:Record<Phase,string>={
 rig:'gaffer.v3.tour.brief','headliner-prep':'gaffer.v3.tour.headliner_stock',
 'minor-arrival':'gaffer.v3.tour.support_arrival','minor-load':'gaffer.v3.tour.support_unload',
 'minor-ready':'gaffer.v3.tour.support_ready','minor-live':'gaffer.v3.tour.support_live',
 'minor-pack':'gaffer.v3.tour.support_strike','minor-dispatch':'gaffer.v3.tour.support_van',
 'headliner-ready':'gaffer.v3.tour.headline_restore','headliner-live':'gaffer.v3.tour.headline_go',
 'headliner-pack':'gaffer.v3.tour.headline_finish','rig-strike':'gaffer.v3.tour.packdown',
 'tour-dispatch':'gaffer.v3.tour.strapped',complete:'gaffer.v3.tour.next_destination'
};

/** The forecast only becomes part of the persisted shift once the exact
 * approved cue is accepted by the engine (including text-only delivery).
 * Null/filtered/busy requests leave the state byte-for-byte unchanged. */
export function requestShiftForecast(state:TourState,hasCue:(event:string)=>boolean,request:(events:readonly string[])=>Pick<VoiceDelivery,'event'|'caption'>|null){
 const forecast=shiftCue(state);
 if(!forecast)return {state,eligible:false,delivery:null};
 const event='gaffer.v3.shift.'+forecast;
 if(!hasCue(event))return {state,eligible:false,delivery:null};
 const delivery=request([event]);
 if(!delivery||delivery.event!==event)return {state,eligible:true,delivery:null};
 return {state:{...state,scheduleCues:[...state.scheduleCues,forecast]},eligible:true,delivery};
}
