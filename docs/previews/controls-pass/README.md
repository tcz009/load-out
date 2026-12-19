# Control pass — clearer actions, easier taps

Preview branch: `gfx/controls-pass` (based on `3ed9f17`, v1.2.1). This is not deployed; `main` and the live site are unchanged.

## Look here

- [390px before / after](compare-390.jpg) — old selected state beside the new DROP HERE state
- [390px valid preview](390-drop.png) — green **DROP HERE / Tap to place**, **Layer 1/4**, VIEW rail
- [390px blocked preview](390-blocked.png) — red ghost, **BLOCKED HERE / Try another spot.**
- [320px valid preview](320-drop.png) — smallest supported layout, full labels and 44px targets
- [Help sheet at 390px](390-help.png) — updated drop, cancel and layer wording

## What changed

1. **The big right-hand button now offers the next action.** With a kit selected it reads **DROP HERE** and places the ghost exactly like tapping the truck. If the ghost cannot be placed it reads **BLOCKED HERE** with “Try another spot.” When no kit is selected it returns to **Strap & Send** (and its normal ready/blocked state). Truck Tetris keeps **Clock Off**.
2. **Tap the selected kit card again to cancel.** A fresh preview clears without cost. Cancelling a kit that was picked up off the truck restores its exact previous placement via its undo snapshot, rather than losing the piece.
3. **Layers are named.** The preview toolbar now shows **Layer 2/4** (with the real vehicle height) and has a clear ↑ then ↓ order. Layer buttons are fixed at 44×44px.
4. **Camera controls are labelled VIEW.** The five round buttons now sit under a visible VIEW pill so their orbit/zoom/reset purpose is distinct from the kit Rotate button.
5. **Comfortable targets.** Bottom action buttons are 50px at 390px and 44×48px at ≤350px. The bottom primary button stays wider than 100px at 320px and no control overlaps there.
6. **The coach updates on the tap.** The tutorial line now advances before rendering, so selecting a kit immediately changes from “Tap a kit box…” to “Drag to a green spot, then tap DROP HERE.” Help copy and manifest aria labels match the new behaviour.

Rules, levels, scoring, saves and keyboard shortcuts are unchanged.

## Checks

- `npm run check` — version, TypeScript, **46 unit tests** (three new cancel-selection cases) and the 100-level replay validation all pass.
- New Playwright spec: `tests/e2e/controls-pass.spec.ts` — **6/6** across iPhone Chromium and WebKit.
- Full Playwright run: Chromium **26/26** passed; WebKit **25 passed, 1 conditional skip**. The first combined run caught one transient WebKit axe contrast failure on the startup toast mid-fade; the test passed immediately in isolation and a full WebKit rerun was clean.
- Measured at 320px: no overlap (`ghostTools.right` 4px inside the VIEW rail), every layer/action target at least 44px, no horizontal overflow.
