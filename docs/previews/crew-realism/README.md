# Crew-realism pass — wheels-up tops, locked bases, side-on floors

Preview branch: `gfx/crew-realism-pass` (on top of the control pass at `f577089`). Not deployed; `main` and the live v1.2.1 site are unchanged.

## Look here

- [The three wheeled-case poses at 390px](390-job043-poses.jpg) — side (floor default), wheels-down locked (base), wheels-up (top)
- [Job 043 floor default, side pose](390-job043-side.png)
- [Job 043 after first Flip, wheels-down locked](390-job043-wheels-down.png)
- [Job 043 after second Flip, wheels-up top](390-job043-wheels-up.png)
- [Job 001 small handbag case, floor side pose](390-job001-small-case-side.png)
- [Crew know-how in the help sheet](390-help-crew-know-how.png)

## The crew rule (owner correction, 19 Dec 2026)

- **Top of a stack:** wheels up.
- **Base of a stack:** wheels down and locked.
- **Loose on the floor:** usually on its side, long edge up, castors facing the back of the truck (the rear doors, towards you).
- **Small square cases:** only stack flipped wheels-up.
- Decks usually travel with legs off; truss comes in different lengths and the length decides the fit.

## What changed

1. **Three Flip poses.** `rotation: 'flip'` now allows `up: 3` (wheels-up), `up: 0` (on its side) and `up: 1` (wheels-down locked). The Flip button (still `T`) cycles `3 → 0 → 1`; the old label was Tip. The five castor-case types are `flight_small`, `flight_medium`, `flight_large`, `flight_wheeled` and `cable_trunk`; the other three flight cases now show castors too.
2. **Height-aware auto-assist.** On the floor, auto-assist prefers the side pose with the wheel face toward the rear doors (`up: 0, yaw: 3`); above the floor, it prefers the wheels-up top pose (`up: 3`). Flip cycles to choose any other pose.
3. **Locked-base support rule.** A wheeled case on its side, or a wheels-up top, cannot have anything placed on it. A wheeled base must be flat, wheels-down locked (`up: 1`), before a load can go above it. `CargoState.canPlace` now refuses those placements with plain guidance.
4. **Stored hints now match the rule.** 159 wheeled hint poses were normalized: 100 top-layer cases to wheels-up, 59 loose floor cases to the side pose where the footprint was unchanged. Of those 59, 42 were turned to `yaw: 3` so the castors face the rear doors; 17 flight-large cases could not turn without changing their stored footprint. 251 load-bearing bases stay wheels-down; 27 floor cases remain flat because a side footprint would not fit the stored layout.
5. **Crew know-how in Help and kit copy.** Flippers (heavy base), stackers and handbags (small cases) on top, the three wheeled-case poses, bare Steeldeck decks with legs packed separately, and truss length deciding the fit.

## Deliberate limits of this pass

- Manual placement can still leave a wheeled case wheels-down even if it is on top. Auto-assist, hints and all stored solutions use wheels-up there; a hard orientation check would make hand placement awkward and add a new puzzle constraint. The support rule is enforced.
- **No new kit types yet.** Padded speaker bags and dedicated handbags/flippers/stackers would be natural new items, but adding them means regenerating/re-solving levels; left as a follow-up.
- **`flipper` / `stacker` are not claimed as manufacturer-standard terms.** `handbags` is sourced crew slang; the rest came from the owner’s crew experience.
- The earlier plan to default all castor cases wheels-up was wrong and was corrected before this branch was committed. These preview files are the final rule.

## Research notes

Added as [§8 of RESEARCH.md](../../RESEARCH.md).

- [Steinigke ROADINGER](https://www.steinigke.de/en/roadinger/) describes wheeled cases stacking with the castors seated in dishes on the case below; that is a wheels-down caster-dish convention. The crew’s top-wheels-up/base-locked convention and the floor side pose come from the owner’s photos and notes. LOAD OUT uses the crew convention.
- [Steeldeck](https://steeldeck.com/product-information/) says legs are inserted separately to build a platform, and decks stack flat. Decks travel bare, legs separately.
- [TruckPacker’s truss analysis](https://www.truckpacker.com/newsletter/truss-decides-two-trucks-or-three) shows 12-inch vs 20.5-inch box truss uses about 3.2× the trailer floor per run; 8-ft and 10-ft stock also differ. Truss length decides the fit.
- [An event-logistics post](https://www.linkedin.com/posts/gaborszalay_eventlogistics-eventproduction-liveevents-activity-7489363228251197441-N4iU) uses **handbags** for smaller cases. Flipper and stacker are treated as crew shorthand, not manufacturer-standard categories.
- Load-practice guidance (UNECE CTU packing code) says not to stow heavy goods on top of light goods.

## Checks

- `npm run check` — 51 unit tests pass; all 100 career solutions replay; 100-level hint-solvability test passes after pose normalization.
- New Playwright spec `tests/e2e/crew-realism.spec.ts` — 3 tests × 2 browsers.
- WebKit affected suites: 13/13 (crew realism, control pass, Job 001 polish at 390/320/desktop, core gameplay).
- Chromium flip + control slice: 6/6.
