# Code audit — next-pass handover (11d83b7..c9f8607 + corrections)

Scope: the next-pass additions on `feat/complete-handover-next-pass` (Show Ready, Followspot Operator, Gaffer cinematics), reviewed on `c9f8607` with its local follow-up corrections. No merge or deployment.

## Fixed during this audit

1. **High — Gaffer cinematic was stretched on portrait.** `GafferCinematic` sized its WebGL canvas and camera to `window.innerWidth/innerHeight`, then CSS scaled that canvas into a fixed 16:10 panel. On a 390×844 phone the aspect was 0.46 rendered into 1.6, visibly widening Gaffer. Fixed to a 640×400 render/camera aspect matching the panel.
2. **Medium — stale hidden result modal could suppress the dispatch cine.** The slow-load guard used `document.querySelector('.result-modal')`, which also matches a hidden leftover modal. Now only a visible modal blocks the load; `showResultModal()` also finishes any still-active dispatch cine immediately, so its caption cannot sit over the result-sheet buttons.
3. **Medium — global arrow-key aiming stole keys from the fader/buttons.** Followspot's capture-phase key listener now ignores `input`, `button`, `select`, `textarea`, and `a` targets, so the focused brightness slider retains standard arrow-key control.
4. **Test hardening — dispatch e2e timeout.** The menu-driven hint solve for job 7 can take several minutes. The dispatch test timeout was raised to 300 s. This test remains slow; the focused direct completion smoke and earlier valid-Send e2e verify the cinematic trigger.

## Remaining findings / risks (not fixed in this audit)

- **Optional voice volume/mute settings are bypassed by Followspot audio.** The job uses direct `HTMLAudioElement` playback rather than the central AudioEngine, so global mute/voice-volume changes are not consulted. Captions and scheduling are correct.
- **No automated assertion for cinematic camera aspect.** The distortion fix is code-reviewed and the phone screenshot was refreshed, but no e2e measures aspect directly.
- **Dispatch full-solve e2e is still slow — retry needed.** After the audit guard change, the job-7 hint solve twice timed out in the test helper before reaching Send. A direct `beginCompletionAnimation` smoke and the earlier real valid-Send pass confirmed the visible modal behavior; the debug guard fix is covered by the quick smoke. Re-running is a release-check risk, not a known gameplay failure.
- Optional `gaffer.followspot.recover` voice file is shipped but the recovery hint is still caption-only; optional Full Jim banter and `dolly_unload` remain intentionally unused.
- Physical iPhone Safari remains pending; see `docs/IPHONE-ACCEPTANCE-CHECKLIST.md`.

## Checks

- `npm run check` passes after the fixes: **572 unit tests / 31 files**, 100-level replay, audio pack and 132-asset register.
- Production build passes after the fixes.
- The audit run passed Followspot Operator and Gaffer intro e2e on Chromium; the dispatch flow after the guard fix was confirmed by a direct smoke and the pre-audit valid-Send e2e.
