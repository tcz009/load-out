# LOAD OUT — Jim voice feature preparation (historical pre-recording snapshot)

Current main audit at 0f20257: 167 registered audio cue IDs, every listed take exists. Original 146 v3 hooks + four recorded forecast cues = 150. 26 original mappings exactly match their installed cue caption. Original 120 remain scripts. New feature design adds 58 unique stable IDs (54 scripts and 4 exact aliases), 208 total: 174 script only, 34 with installed audio or exact alias. Existing catalogue remains unchanged.

## Files
- [voice-manifest.json](creative-voice/voice-manifest.json) and [ALL-VOICE-HOOKS.csv](creative-voice/ALL-VOICE-HOOKS.csv): exhaustive previous and new stable keys with original caption, exact audio availability and file locations.
- [NEW-FEATURE-CUES.csv](creative-voice/NEW-FEATURE-CUES.csv): 78 feature trigger rows and explicit guard conditions. Optional research-only column lists generic possible alternatives; **do not wire these**, because parent asked for exact semantic mappings and no audio fallback.
- [Priority recordings](creative-voice/PRIORITY-20-RECORDINGS.md) ([CSV](creative-voice/PRIORITY-20-RECORDINGS.csv)): prioritized missing lines. Scripts only; no cost approval assumed.
- The pure resolver and narrow request helper are now in `src/game/creative-voice.ts`, with catalog and gate tests. No new recordings supplied.

## Integration
The resolver accepts a stable hook and returns its exact visible brief and registered audio ID or null. For the latter, present written text labelled CREW BRIEF, not as spoken Jim dialogue. requestCreativeVoice uses established AudioEngine for a registered exact event, returning accepted delivery and marking the caller's gate only when accepted (including subtitle-only). Never attempt a substitute. Caller renders an accepted delivery's exact caption via existing subtitle preferences; never the unrecorded new script as subtitle. AudioEngine is owner of voice, ducking, family-friendly and mute state. Do not request voice from animation/render/poll loops; use accepted placement/phase/receipt transitions, with stable event/project/transition-instance gate keys. On resumed completed phases don't trigger old announcements. Gate Set is in-memory; durable event state needs explicit transition detection. Drop stale requests rather than queuing speech across phases.

**Own Your Event editor**: actual new project and confirmed actions in CreativeEvent.action, managed order status progression in settle/transition detection, actual lifecycle transitions in creative-show.ts accepted outcomes via CreativeEvent; payout only after receipt persisted, not GO. Keep fault and changeover contexts specific; no generic false successful result. Avoid two confirmations for one outcome (pick strike_done or payout, not both in same instant).
 
**Room Blueprint**: select preset in TrussMaster studio-room; real room placement validation errors, explicit successful studio-save, room lighting toggle, validated nonempty layout; don't speak on renderStudio. Current checked source has conference/gala/empty; wedding row gated on a distinct wedding brief in future. Don't use a rigid 24-chair line for arbitrary room. No real safety approval claims.

**Clubs**: staged scripts for actual old-school warehouse rave/Future Myth-inspired and modern club contracts; not confirmed as integrated room gameplay. Trigger only when matching venue/brief and stage condition exists. Do not use festival two-stage or band-specific recordings for a DJ-only setup.

**Director**: upcoming aftermovie notes stay as written UI. At entry to capture/camera preview or player playback stop active voice and block all new requests for the entire activity. No narration in the exported clip. On cancellation/success, first restore mode and confirm local save; only allow a future recorded cue once player is closed and no recording/preview active. Don't read dynamically generated titles as recorded speech.

Physical phone audible/duck/mute/subtitle/offline checks and eventual full integration verification remain open. No new credits spent.

The event editor uses the exact approved aliases only; new instructions are labelled written Crew Briefs. An explicit project-scoped bounded history prevents repeating old actions after reload. Not every planned hook is active: future contract scripts remain authoring notes until the corresponding gameplay exists.

**23 December 2026 update:** Twenty priority lines from the owner-authorized Jim batch are now recorded and individually separated; see [recording verification](jim-priority-recordings.md). The original CSV/JSON records remain as an explicitly historical authoring snapshot. The live resolver and priority cue JSON identify the actual newly installed files; remaining scripts still have no new audio.

Updated candidate ledger: [all current hooks (JSON)](creative-voice/voice-manifest-current.json), [current all-hook CSV](creative-voice/ALL-VOICE-HOOKS-current.csv), [current context CSV](creative-voice/NEW-FEATURE-CUES-current.csv). **208 named hooks: 54 exact audio mappings or selected clips, 154 still script-only**; the 78 context rows contain 20 newly recorded, eight existing exact aliases and 50 script-only. The registered audio engine now has 187 cue IDs. Not a claim of full audio coverage.

**Final 39-clip candidate update:** [second authorized batch evidence](jim-active19-recordings.md). [Current 39-clip ledger](creative-voice/voice-manifest-current-39.json) supersedes the intermediate 20-clip snapshot for current runtime: 208 named hooks, 73 with exact audio mappings/recordings, 135 still script-only. 206 registered engine cue IDs, 39 newly selected priority recordings. No blanket voice-coverage claim.
