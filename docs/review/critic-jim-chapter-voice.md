# Critic follow-up — London Eye / Drone Show / Pontoon voice integration

Uses only the currently registered approved Jim – Cockney London Gaffer pack (per docs/audio-packs/gaffer-README.md); **no new recording or expenditure**. Phase transitions wire 18 existing appropriate general-purpose tutorial / success lines across the three chapters (6 NYE / 5 Drone Show / 7 Pontoon). The same existing recording may be reused in separate chapters. The short show-success celebration is an existing optional cue, so it may be suppressed in Quiet mode or within its original cooldown. No change to the original packs, game stock, chapter states or save schema.

- AudioEngine chooses the registered cue, owns voice/mute/subtitles/family-friendly/cooldowns, and ducks/restores music and other audio.
- The separate in-panel recorded subtitle uses the actual selected delivery's caption. It follows active audio or text-only state and is hidden when subtitles are disabled. Chapter-specific instructions are retained as `CREW BRIEF`, even when narration is off. No fake recorded caption.
- Refreshing a phase does not retrigger speech. A phase change discards obsolete scheduled calls, interrupts its own obsolete active line, and waits for the director to become available. Exit cancels retries and stops voice; no force or alternative speaker is used.
- The floating app subtitle is already hidden in venue-job overlays, so there is one in-panel caption for speech and a separate written brief.

## Still awaiting exact approved recordings

The existing recorded pack does **not** contain exact original chapter scripts. For those not represented by a semantically appropriate existing take, keep written-only briefs:
- London Eye NYE: strike and numbered truck packing. The original bespoke phase brief also remains written, including the actual four trucks, 32 numbered pods, New Year's wording and exact final manifest.
- Drone Show Crew: sorting to labelled bays and strike; bespoke lines about six cases, the cue sheet / visual display and the exact manifest remain written.
- Pontoon Crew: strike; bespoke lines with six module / access / dressing terminology remain written. These refer only to simplified in-game mechanics, not real installation instructions.

Record dedicated Jim takes for the distinctive chapter scripts only if explicitly approved and available (none purchased or generated here). Before public release: confirm actual audibility, mute/subtitle-only, music duck recovery on fast phase changes, offline audio and physical phone testing. Focused unit checks verify manifest/local assets, exact subtitle, repeated renders, text-only settings, stale retry cancellation and exit cleanup; not a claim of physical audio acceptance.
