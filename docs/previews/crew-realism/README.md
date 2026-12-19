# Crew-realism pass — wheels-up, flippers and stackers

Preview branch: `gfx/crew-realism-pass`, building on the control pass at `f577089`. Not deployed; `main` and the live v1.2.1 site are unchanged.

## Look here

- [Wheels-up vs wheels-down, close up](castors-up-vs-down.jpg) — the solid model with castors on top, then on the floor
- [Job 043 wheeled case, wheels-up selected](390-job043-wheeled-up.png) — **Flip** takes over from Tip for castor cases
- [Job 043 after Flip](390-job043-wheeled-down.png)
- [Job 001 small handbag case, flipped](390-job001-small-case-flip.png) — the smallest square case also gets Flip
- [Crew know-how in the help sheet](390-help-crew-know-how.png) — flippers, stackers, handbags, bare decks, truss lengths

## What changed

1. **A real wheels-up orientation (`up: 3`).** Previously the kit model only allowed three axes, so a castor case could not be turned upside-down. `UpAxis` now includes the inverted state and `orientationQuaternion()` renders a 180° flip.
2. **Castor cases get Flip, not Tip.** `flight_small`, `flight_medium`, `flight_large`, `flight_wheeled` and `cable_trunk` now use `rotation: 'flip'`. The action button label changes to **Flip** (still `T`), and the brief says “flip to stack”. The other three flight cases now show wheels too.
3. **Auto-assist prefers wheels-up.** For flip cases the allowed order is `[3, 1]`: selecting a case previews it wheels-up; Flip swaps it back to castors-down. This is the “better off flipped” handling preference without banning wheels-down.
4. **Crew know-how in Help.** Added flippers (heavy base), stackers and handbags (lighter/small cases up top), wheels-up flat cases, decks travelling bare with separate legs, and truss length deciding the fit.
5. **Kit copy updated.** Small/medium/large flight cases are described as handbag/flat cases with castors; truss blurbs mention turning the 2 m or 4 m run to suit the gap; the deck blurbs say legs travel separately.

## Research notes

Added as [§8 of RESEARCH.md](../../RESEARCH.md).

- Steinigke ROADINGER says its EU-made cases stack “despite rollers”; the castors sink into recesses (caster dishes) on the case below. That is manufacturer guidance for a wheels-down caster-dish system. The owner’s crew practice here is the other valid convention: flip flat wheeled cases wheels-up for stacking. LOAD OUT follows the house rule and makes it visible.
- Steeldeck’s own product page says legs are inserted to set a platform up, platforms stack flat, and legs can be stored in the stacks or in leg racks. So “decks travel bare with legs separate” is realistic.
- TruckPacker’s truss analysis shows section size changes truck space by a factor of ~3.2 (64 × 12-inch vs 20 × 20.5-inch sections in the same trailer slice), and 8-foot vs 10-foot stock gives different weights. “Length decides the fit” is well grounded.
- “Handbag” is used as crew slang for smaller cases in an event-logistics load-plan post. I did not find “flipper”/“stacker” as standard manufacturer catalogue terms; in-game they are crew shorthand, not formal product classes.
- Heavy-at-bottom / light-on-top is standard load-practice guidance (UNECE CTU packing code: do not stow heavy goods on top of light goods). In LOAD OUT this remains guidance and top-load capacity, not a new hard rule.

## Deliberate limits of this pass

- **No hard “wheels-up only” ban.** 41 `flight_wheeled` and 29 `cable_trunk` pieces sit above the floor in the 100 existing solutions with `up: 1`. Blocking that would invalidate the stored level ladder. Existing solutions still validate (100/100), and all 100 levels remain hint-solvable.
- **No new kit types yet.** Padded speaker bags and dedicated handbags/flippers/stackers would be natural new items, but adding them means regenerating/re-solving levels; left as a follow-up.
- **`flipper` / `stacker` are not claimed as industry-standard terms.** The sourced term is handbags; the rest came from the owner’s crew experience.

## Checks

- `npm run check` — 50 unit tests passed, including new orientation/flips, default wheels-up placement, Flip toggling, and a test proving all 100 career levels remain hint-solvable. All 100 stored solutions replay.
- New Playwright spec `tests/e2e/crew-realism.spec.ts` — 3 tests × 2 browsers.
- WebKit affected suites: 13/13 (crew realism, control pass, Job 001 polish at 390/320/desktop, core gameplay).
- Chromium flip + control slice: 6/6.
