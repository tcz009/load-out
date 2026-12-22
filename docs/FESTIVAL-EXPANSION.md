# Festival Expansion handover — candidate notes

Source: `LOAD OUT - Festival Expansion Complete Handover.zip` (22 Dec 2026 04:11). Branch
`feat/festival-expansion` based on `cbaa6e9` v2.5.0.

## Integrated

Applied the supplied **seating-flooring-power six-playable-shift patch**:
- Seating Crew: Conference Call, Grandstand Build, VIP Lounge (24-seat bank builds; wrong-bay rejection; undo; reveal).
- Flooring Crew: Walk This Way, The Get-In Road (rotation/plan, locks, undo, connectors/covers, reveal).
- Power Crew: generator, main distro, two stage boxes, three visual routes, two cable covers, crew check, simulated source enable, independent stage A/B power-up, replay.

New Home cards are present: `open-seating-crew`, `open-flooring-crew`, `open-power-crew`.
This is game visual simulation, not electrical or event-engineering guidance.

## Review-only

The other 72 supplied festival assets (headline stage, festoon, site infrastructure, remaining
seating/flooring/power art) are **review candidates only** per `START HERE.md`; no gameplay
and no catalogue stock was added for them. No existing IDs/saves/art were replaced.
No new recorded Jim cues were supplied for these six shifts; captions/current approved voice
director behavior remain.

## Verification

- `npm run check` (typecheck, 572 unit tests / 31 files, 100-level replay, audio and 132-asset
  check) passed.
- Production build passed (2.6.0).
- Supplied preview flows adapted to real Home cards and current preview URL:
  - Seating: desktop 1200×820 and 390×844 touch — all three shifts PASS (wrong bay, undo, Home).
  - Flooring: desktop + 390×844 touch — both shifts PASS (wrong/rotation, undo, covers, Home, no overflow).
  - Power: desktop + 390×844 touch — kit placement, 3 routes, 2 covers, check, generator, independent stages, replay, Home PASS.
- Physical iPhone Safari and candidate WebKit runs for these new shifts remain outstanding.

## Pending

- Physical iPhone Home Screen/Safari test for the six new shifts (and prior Crew/Show Ready/Followspot).
- Do not merge or deploy; one NAS install, existing saves preserved.
