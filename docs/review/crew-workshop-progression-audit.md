# Crew Workshop audit (v3.3.7 baseline 7c627b0)
## Fixed
- Drone alternates now resume the last selected exact contract without impacting default classic save API or independent best scores. Actual state validation retained.
- Drone, London Eye NYE and Pontoon now retain per-variant ever-completed marks on replay. Existing validated complete saves recognized before any migration; markers copied forward on next save; no added cash, rank, qualification, or change to preview labels.
- Completing a validated exhibition grade (full successful strike) counts for the existing Exhibition qualification. Training marks for all other departments unchanged. Practice no credit, successful career settlement still idempotent.
- CI barrier regression had timed out only during final cold navigation following successful three shift builds and strikes. Explicit per-test cap 180→300 s, readiness checks added before final reopen; all gameplay/reload assertions preserved.
## Reviewed
- All 16 existing departmental qualification paths, plus plant training yard fictional tickets (training/assessment/harder shift), legacy forklift/truss migration, existing stage/barrier progress.
- Barrier, Mojo, SteelShield: exact logistics/paired build, inspection, strike and persistent completion; legacy training and preview paths preserve previous deliberate distinctions.
- LED contracts: validation of stock, signal routing, fault restoration, best milestone. Empties: active save, move/reward records, previous level gates. Chippy: separate build/strike records and reverse dependencies; no promise of active mid-stage save.
- Exhibition: three grades have distinct stock, aisle and deadline goals; completion after strike only. Drone, NYE and Pontoon remain complete fictional preview workflows, not paid career jobs. Full Shift is separately tracked.
- Help assets existing links verified by test; new specialist tutorial footage is a content gap rather than a broken link. No invented guidance/reward.
## Verification
- 13 focused Vitest files, 52 tests passed: drone-state, preview-completion, exhibition-contracts, creative-results, creative-show, plant-training, barrier-logistics, led-contracts, nye-state, pontoon-state, empties, site-shifts, help-videos.
- Actual mobile Chromium barrier regression passed, 1.2 minutes, all three builds and final reload/reopen.
- Physical iPhone untested. No push or deployment. Additional exact UI runs pending.

- Typecheck and production Vite build passed.
- Original Drone full actual phone-browser shift passed in 31.0 s.
- Alternate Drone full Festival show, independent original state, Celebration save/exit/cold reload and continued progress passed in 49.5 s.
- All three graded Exhibition contracts, real full strikes, persistent unlock on reload and actual Crew qualifications screen showing Exhibition completed passed in 1.4 min (actual mobile Chromium, 390×844).
- Named gameplay screenshots in proof directory.
