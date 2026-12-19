# Resolution of independent reviews

Two independent specialist subagents reviewed commit `5121d34` on 19 December 2026. Their original reports are kept unchanged beside this file:

- [INDEPENDENT-UX-REVIEW.md](INDEPENDENT-UX-REVIEW.md) — gameplay, mobile UX and accessibility.
- [INDEPENDENT-TECH-REVIEW.md](INDEPENDENT-TECH-REVIEW.md) — rules, security and deployment.

Both reports predate the fixes below. This file is the resolution record; line numbers in the original reports refer to the reviewed commit.

## Fixed

| Finding | Resolution | Regression proof |
|---|---|---|
| **UX high / keyboard blocker:** Enter/Space on a focused dock button placed a piece instead of clicking the button; re-rendering chips lost focus. | `onKeyDown` now leaves Enter/Space to focused buttons/links/summaries. Successful kit selection and hint focus the playfield (canvas `tabindex=0`, described by the live ghost readout), so Enter/Space there still drops the chosen ghost. Standard R/T/U/H shortcuts remain. | New E2E: focus chip → Enter selects → focus Rotate → Enter rotates without placing → H → Enter places. Both Chromium and WebKit. |
| **UX high / reduce motion** did nothing to 3D. | Added `SceneController.setReducedMotion`; auto-orbit is prohibited while on; ambient environment, Gaffer idle, confetti, wheel celebration and ghost pulsing stop; functional truck doors/tail-lift still move. The setting now applies immediately and persists. | New E2E: toggle in Settings → Home → `scene.getAutoOrbit() === false`, `reduce-motion` class and setting true. |
| **UX high / 320px clipping:** Send right edge 9px out of viewport. | A `max-width:350px` dock layout shrinks action columns and Send padding; `min-width:0` prevents content-driven overflow. | New E2E at 320×568 checks send right edge ≤ viewport, no action scroll overflow, no page overflow. Screenshot `.qa/e2e-320.png`. |
| **Tech high / stranded supports:** picking up a supporting item could leave a floating stack and still send. | `CargoState.remove` refuses a removal that would invalidate support; `metrics().valid` includes `supportValid()`; `LevelSession.pickup` and `TetrisSession.pickup` roll back their undo snapshot when refused; the generator checks the removal result. UI gives “Something is resting on that” feedback. | 2 new unit tests: support-removal refusal + loaded-but-unsupported state invalid; LevelSession L003 refusal. |
| **Tech high & UX / Tetris pickup score exploit.** | Pickup subtracts the same points it awarded, decrements `itemsPlaced`, and recomputes the wave. Re-placing awards those points once. | New unit test: place → 1 item/score S → pickup → 0/0 → re-place → 1/S. |
| **Tech high / CI was not a production gate.** | The auto-updater now asks GitHub for `ci.yml` runs with the exact `head_sha` and only proceeds on `conclusion=success`. Queued/pending runs leave a `waiting` state and recheck next tick. Health verification also checks `/version.json` equals the built `VERSION` and that the JS asset named by served `index.html` returns 200. | Verified live: CI for commit `3d55ba9` succeeded, then the new updater deployed it, validated version/asset, and wrote a success status. A CI failure on `a302fe0` exposed a too-tight 120 s Festival test timeout on the slower runner; it was raised to 300 s and CI re-run succeeded. See QA report live section. |
| **Tech high / failed update wedged the checkout.** | Before reset, the updater snapshots the previous git ref and container image. On build/compose/health failure it resets the checkout back (restoring that version's compose file), retags/restarts the previous image, writes a `failed` status and therefore retries on a later tick. `status.json` now has success/waiting/failed states. | Script reviewed with `bash -n`; rollback branch exercised by inspection; live failure path was not forced (documented). |
| **Tech medium / CSP-blocked inline retry.** | Fatal-error Retry button now has an id and gets `addEventListener('click', …)`; no inline event attribute. | Static check; app still boots in CSP-enforced Docker/nginx. |
| **Tech medium / Festival bypassed career gates.** | Festival requires career job 060 to be available (`unlockedLevelNumber ≥ 60`); mode card shows `Job 060` while locked, and opening it shows a toast instead of the picker. | Festival E2E now asserts the locked toast, then sets 59 completed jobs and runs the full three-truck scenario. |
| **Tech medium / mutable supply chain.** | All GitHub Actions are pinned to commit SHAs; both Docker bases are pinned to digests; the mutable Dockerfile `# syntax` directive was removed. | Source inspection; CI/Docker build. |
| **Tech low / rollback ignored port.** | `deploy/rollback.sh` now uses `LOAD_OUT_PORT` (default 8115) for its health poll. | Source inspection; `bash -n`. |
| **Tech low / browser-precached health/version.** | Removed `healthz` from PWA `includeAssets` and `json` from glob patterns. | Built `dist/sw.js` checked: contains neither endpoint. |
| **Tech low / vacuous rotation assertion.** | Replaced with an actual `yaw` inequality plus separate focused-button regression. | E2E. |
| **UX / Perfect stars contradicted brief.** | Perfect Load now awards 2★ only at balance 80+ and 3★ only when that gate AND the utilisation target are met. | Brief and result copy match; Perfect E2E still passes at balance 93. |
| **UX / “Tea Break — No clock” was inaccurate.** | Copy now says “No countdown” and explains par time only controls the third star; no claim of no timing remains. | Text review. |
| **UX / pause-help resumed instead of returning to pause.** | Help opened from the pause card returns to the pause card; HUD help still resumes after “Got it”. | Pause E2E extended. |
| **UX / festival stage card had no quit.** | Added Quit to home to the non-dismissible stage-complete card. | UI/source inspection. |
| **UX / small controls.** | Camera tools 44 px, layer arrows 40 px; Send sublabel 9.5 px (8.5 px at ≤350 px width). | CSS review + 320 layout test. |
| **UX / missing tail-lift and wheel-case audio.** | Wired tail-lift sound (trucks with a lift, 180 ms after load begins) and wheel-rolling sound when selecting wheeled kit; 18 SFX. | Typecheck + E2E no-error runs. |

## Acknowledged, not fully addressed in 1.0.0

- **Auto-assist is generous.** The reviewer's greedy simulation reached `sendCheck().ok` by select+accept on 77/100 levels. It remains a deliberate mobile-friendly assist; no assist-off toggle or extra required decision was added. This is a design limitation, not a rules bug.
- **HUD star targets are only partly surfaced.** The balance fill now turns green only at the 80+ two-star threshold, but the par time and Perfect Load percentage are still shown in the brief rather than as HUD targets.
- **Screen-reader playability remains limited.** The canvas is now focusable, described by a live ghost readout, and chip/hint focus moves predictably; there is still no non-visual grid/coordinate placement mode. Do not describe this as a fully screen-reader-playable game.
- **No physical-device test, human playtest, or subjective audio check** was performed. The full list is in `docs/QA-REPORT.md`.
- **Live rollback failure** was not deliberately induced; the rollback branch is implemented and reviewed but not exercised against a broken release.
