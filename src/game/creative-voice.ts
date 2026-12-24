// Exact approved recorded event IDs plus written future briefs.
// See docs/review/new-creative-voice-plan.md before adding trigger calls.
export const CREATIVE_VOICE_PLAN = {
  "gaffer.v3.blueprint.intro": {
    "brief": "Your event, your design. Pick the kit and put it where you want it.",
    "event": "gaffer.v3.blueprint.intro"
  },
  "gaffer.v3.blueprint.select": {
    "brief": "Tap the bit of kit you want, mate.",
    "event": "tutorial.select"
  },
  "gaffer.v3.blueprint.drag": {
    "brief": "Drag it into position, mate. You'll see where it wants to snap.",
    "event": "gaffer.v3.blueprint.drag"
  },
  "gaffer.v3.blueprint.snap": {
    "brief": "See it light up? That's your spot.",
    "event": "tutorial.snap"
  },
  "gaffer.v3.blueprint.rotate_quarter": {
    "brief": "Give it a quarter turn, mate.",
    "event": "placement.rotate"
  },
  "gaffer.v3.blueprint.undo": {
    "brief": "Changed your mind? Hit undo.",
    "event": "tutorial.undo"
  },
  "gaffer.v3.event.redo": {
    "brief": "There you go, back where we left it.",
    "event": null
  },
  "gaffer.v3.blueprint.blocked": {
    "brief": "That spot's blocked. Try somewhere clear.",
    "event": "gaffer.v3.blueprint.blocked"
  },
  "gaffer.v3.blueprint.access_missing": {
    "brief": "Your marked route's blocked. See what's highlighted.",
    "event": null
  },
  "gaffer.v3.event.budget": {
    "brief": "Not enough credits for that lot. Return some kit or try a smaller order.",
    "event": "gaffer.v3.event.budget"
  },
  "gaffer.v3.event.cancel_order": {
    "brief": "Order cancelled. Your reserved kit is back in the stock list.",
    "event": "gaffer.v3.event.cancel_order"
  },
  "gaffer.v3.blueprint.order": {
    "brief": "That's your order booked. Watch the kit arrive and the crew build it.",
    "event": "gaffer.v3.blueprint.order"
  },
  "gaffer.v3.blueprint.delivery": {
    "brief": "Wagon's here! Let's get that build underway.",
    "event": "gaffer.v3.blueprint.delivery"
  },
  "gaffer.v3.blueprint.build": {
    "brief": "Bit by bit, mate. Watch that rig come together.",
    "event": "gaffer.v3.blueprint.build"
  },
  "gaffer.v3.blueprint.crew": {
    "brief": "Crew numbers changed, mate. Check your build time and costs.",
    "event": "gaffer.v3.blueprint.crew"
  },
  "gaffer.v3.event.await_crew": {
    "brief": "We're waiting on crew for that order. Have a look at the staffing list.",
    "event": null
  },
  "gaffer.v3.event.orders_done": {
    "brief": "That's the last order installed. Check the brief before showtime.",
    "event": "gaffer.v3.event.orders_done"
  },
  "gaffer.v3.event.instant": {
    "brief": "Free build, mate. Place it where you want. No deliveries or crew bills in this mode.",
    "event": null
  },
  "gaffer.v3.event.pending_go": {
    "brief": "Hold up, mate. Let the last deliveries finish before we open.",
    "event": "gaffer.v3.event.pending_go"
  },
  "gaffer.v3.blueprint.power_missing": {
    "brief": "Power's missing from your game checks. Have a look at the list.",
    "event": "gaffer.v3.blueprint.power_missing"
  },
  "gaffer.v3.blueprint.pit_missing": {
    "brief": "Front-of-stage protection missing. Check your game plan.",
    "event": "gaffer.v3.blueprint.pit_missing"
  },
  "gaffer.v3.event.checks": {
    "brief": "Hold it there. Do the crew check before we switch anything on.",
    "event": "gaffer.power.check"
  },
  "gaffer.v3.blueprint.go_ready": {
    "brief": "Ready when you are. Hit GO and let's see your event.",
    "event": null
  },
  "gaffer.v3.blueprint.go": {
    "brief": "You built it, mate. Now watch it come to life!",
    "event": "gaffer.v3.blueprint.go"
  },
  "gaffer.v3.ops.event.build_it": {
    "brief": "If you build it, they will come.",
    "event": "gaffer.v3.ops.event.build_it"
  },
  "gaffer.v3.event.opening": {
    "brief": "Stand by, crew. Take that opening cue when you're ready.",
    "event": null
  },
  "gaffer.v3.event.opened": {
    "brief": "We're live! Keep an eye on the show board.",
    "event": null
  },
  "gaffer.v3.event.screen_fault": {
    "brief": "We've lost the screen feed. Check your options before you carry on.",
    "event": "gaffer.v3.event.screen_fault"
  },
  "gaffer.v3.event.pa_fault": {
    "brief": "One channel's gone quiet. Hold that part or use the backup mix.",
    "event": "gaffer.v3.event.pa_fault"
  },
  "gaffer.v3.event.stand_fault": {
    "brief": "One stand's lost its lights. See what we can do without closing the whole hall.",
    "event": "gaffer.v3.event.stand_fault"
  },
  "gaffer.v3.event.fault_held": {
    "brief": "Sorted. That affected section is back in business.",
    "event": null
  },
  "gaffer.v3.event.backup": {
    "brief": "Backup's on. Keep an eye on the client score, mate.",
    "event": null
  },
  "gaffer.v3.event.fault_ignored": {
    "brief": "We've carried on with the fault. Client's marked us down for that.",
    "event": null
  },
  "gaffer.v3.event.changeover": {
    "brief": "Next slot's due. Give the crew a checked handover.",
    "event": "gaffer.v3.event.changeover"
  },
  "gaffer.v3.event.changeover_done": {
    "brief": "Lovely. Checked handover done, ready for the next slot.",
    "event": null
  },
  "gaffer.v3.event.changeover_rushed": {
    "brief": "Rushed that one, didn't we? Client's noticed.",
    "event": null
  },
  "gaffer.v3.event.final_cue": {
    "brief": "Last cue, lads. Close the show before we send any kit back.",
    "event": "gaffer.v3.event.final_cue"
  },
  "gaffer.v3.event.closed": {
    "brief": "Doors closed. Right, let's get our hire kit back.",
    "event": null
  },
  "gaffer.v3.event.strike_production": {
    "brief": "Production kit first. Back to the hire list, bit by bit.",
    "event": "gaffer.v3.event.strike_production"
  },
  "gaffer.v3.event.strike_structure": {
    "brief": "Structures and venue kit next. Keep the return manifest tidy.",
    "event": "gaffer.v3.event.strike_structure"
  },
  "gaffer.v3.event.strike_ground": {
    "brief": "Last of the ground and site kit, mate. Nothing left behind.",
    "event": "gaffer.v3.event.strike_ground"
  },
  "gaffer.v3.event.strike_no_staff": {
    "brief": "We're short of crew for that batch. Call in cover or staff that department.",
    "event": "gaffer.v3.event.strike_no_staff"
  },
  "gaffer.v3.event.strike_cover": {
    "brief": "Cover crew booked. That extra cost goes on the final receipt.",
    "event": null
  },
  "gaffer.v3.event.strike_done": {
    "brief": "That's every hire piece back. Check the settlement.",
    "event": "gaffer.v3.event.strike_done"
  },
  "gaffer.v3.event.payout_profit": {
    "brief": "That's profit in the company pot. Have a butcher's at the final receipt.",
    "event": "gaffer.v3.event.payout_profit"
  },
  "gaffer.v3.quote.loss": {
    "brief": "That one's cost us money. Have a look where the extras went.",
    "event": "gaffer.v3.quote.loss"
  },
  "gaffer.v3.event.payout_even": {
    "brief": "We've broken even on that one. Check the costs before the next job.",
    "event": "gaffer.v3.event.payout_even"
  },
  "gaffer.v3.event.payout_practice": {
    "brief": "Practice job finished. No career credits this time, but you've got the hang of it.",
    "event": null
  },
  "gaffer.v3.event.client_happy": {
    "brief": "Right, that's us done. Client's happy, no complaints!",
    "event": "reward.finish"
  },
  "gaffer.v3.room.conference": {
    "brief": "Conference today, mate. Chairs facing the presentation, keep that marked aisle clear.",
    "event": "gaffer.v3.room.conference"
  },
  "gaffer.v3.room.gala": {
    "brief": "Ballroom today. Banquet tables, chairs, dancefloor and a bit of atmosphere.",
    "event": "gaffer.v3.room.gala"
  },
  "gaffer.v3.room.wedding": {
    "brief": "Wedding layout, mate. Make space for the guests and the dancefloor.",
    "event": null
  },
  "gaffer.v3.room.free": {
    "brief": "Blank function room. Your layout, your choice of kit.",
    "event": "gaffer.v3.room.free"
  },
  "gaffer.v3.room.plan": {
    "brief": "Have a butcher's at the drawing first.",
    "event": "tutorial.plan"
  },
  "gaffer.v3.room.boundary": {
    "brief": "Keep the whole bit of kit inside the marked room.",
    "event": null
  },
  "gaffer.v3.room.entrance": {
    "brief": "Keep the marked entrance clear, mate. Try another position.",
    "event": null
  },
  "gaffer.v3.room.aisle": {
    "brief": "That's in the marked centre aisle. Give the layout some breathing room.",
    "event": null
  },
  "gaffer.v3.room.overlap": {
    "brief": "Those two bits overlap. Move one to a clear spot.",
    "event": null
  },
  "gaffer.v3.room.layout_ready": {
    "brief": "That layout's passed the game's checks. Have a look round.",
    "event": null
  },
  "gaffer.v3.room.conference_done": {
    "brief": "That's a proper conference layout. Lovely and straight.",
    "event": "gaffer.seating.conference_complete"
  },
  "gaffer.v3.room.preview": {
    "brief": "Look at that. Work lights off, time to see your design.",
    "event": "gaffer.v3.room.preview"
  },
  "gaffer.v3.room.worklights": {
    "brief": "Back to work lights. You can move the kit again now.",
    "event": null
  },
  "gaffer.v3.room.save": {
    "brief": "Room design saved. Bring it back for the next job.",
    "event": "gaffer.v3.room.save"
  },
  "gaffer.v3.room.load": {
    "brief": "Room's back on your screen. Carry on with your design.",
    "event": null
  },
  "gaffer.v3.contract.rave": {
    "brief": "We're back in the nineties, mate. Proper stacks, decks, smoke and lasers.",
    "event": "gaffer.v3.contract.rave"
  },
  "gaffer.v3.club.old_room": {
    "brief": "Two rooms, two sounds. Start with the main dancefloor and keep the second room clear.",
    "event": null
  },
  "gaffer.v3.club.old_pa": {
    "brief": "Proper old-school stacks today. Match the cabinets to the room plan.",
    "event": null
  },
  "gaffer.v3.club.old_lighting": {
    "brief": "Got the decks and the stacks in. Time for the lights and the haze.",
    "event": null
  },
  "gaffer.v3.club.old_checks": {
    "brief": "Check both room plans before we open the dancefloors.",
    "event": null
  },
  "gaffer.v3.contract.rave_reveal": {
    "brief": "Now that's a proper old-school rave. Where's my whistle?",
    "event": "gaffer.v3.contract.rave_reveal"
  },
  "gaffer.v3.contract.soundclub": {
    "brief": "Club night. Sound, lights, DJ booth. Let's bring the place to life.",
    "event": "gaffer.v3.contract.soundclub"
  },
  "gaffer.v3.club.modern_pa": {
    "brief": "P A and booth first, mate. Get this room's production in the right places.",
    "event": null
  },
  "gaffer.v3.club.modern_lights": {
    "brief": "Moving heads, screens and haze. Let's see what you've made of the room.",
    "event": null
  },
  "gaffer.v3.club.modern_checks": {
    "brief": "Room checked in the game. Ready for the opening cue.",
    "event": null
  },
  "gaffer.v3.club.modern_reveal": {
    "brief": "Now that's a proper club night. Bring it on!",
    "event": "gaffer.v3.club.modern_reveal"
  },
  "gaffer.v3.director.ready": {
    "brief": "Director's ready. Choose your shots and let the camera do the talking.",
    "event": "gaffer.v3.director.ready"
  },
  "gaffer.v3.director.saved": {
    "brief": "Lovely little film, that. It's saved on this device.",
    "event": "gaffer.v3.director.saved"
  },
  "gaffer.v3.director.download": {
    "brief": "There you go, mate. Your film's ready to download.",
    "event": null
  },
  "gaffer.v3.ops.hire.short": {
    "brief": "Hang about, we're short on kit. Check the order before we pay for a rush delivery.",
    "event": "gaffer.v3.ops.hire.short"
  },
  "gaffer.v3.ops.hire.rush": {
    "brief": "It's gonna cost us extra, that one. Get it here as quick as you can.",
    "event": "gaffer.v3.ops.hire.rush"
  },
  "gaffer.v3.director.cancel": {
    "brief": "No worries, mate. Your layout's still here.",
    "event": "gaffer.v3.director.cancel"
  }
} as const;
export type CreativeVoiceHook = keyof typeof CREATIVE_VOICE_PLAN;
type VoiceDelivery={event:string;caption:string;seconds?:number};
type VoiceRequester={hasVoiceCue(event:string):boolean;requestVoice(events:readonly string[],options?:{force?:boolean}):VoiceDelivery|null};
const hookIsShowReveal=(hook:CreativeVoiceHook)=>hook==='gaffer.v3.ops.event.build_it';
type RequestOptions={hook:CreativeVoiceHook;gate:string;accepted:Set<string>;filmActive:boolean};
export function resolveCreativeVoice(hook:CreativeVoiceHook):{brief:string;event:string|null}{
 const row=CREATIVE_VOICE_PLAN[hook];
 return {brief:row.brief,event:row.event};
}
export type CreativeVoiceResult={brief:string;delivery:VoiceDelivery|null;attempted:boolean};
/** Caller invokes only after a real, committed action/phase transition. Never
 * call from paint/render polling. gate must identify actual project/transition;
 * accepted records only accepted engine requests, including subtitle-only.
 * Resume must not re-trigger completed transitions. The controller never queues or retries. The one non-optional GO reveal
 * cue may interrupt its preceding instruction; audio settings still apply. On film entry,
 * caller should stop existing voice; filmActive blocks new requests. */
export function requestCreativeVoice(audio:VoiceRequester,options:RequestOptions):CreativeVoiceResult{
 const row=resolveCreativeVoice(options.hook);
 const result={brief:row.brief,delivery:null,attempted:false};
 if(options.filmActive||options.accepted.has(options.gate))return result;
 const event=row.event;
 if(!event||!audio.hasVoiceCue(event))return result;
 const delivery=hookIsShowReveal(options.hook)?audio.requestVoice([event],{force:true}):audio.requestVoice([event]);
 if(!delivery||delivery.event!==event)return {...result,attempted:true};
 options.accepted.add(options.gate);
 return {...result,delivery,attempted:true};
}
