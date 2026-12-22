# LOAD OUT — kit-to-gameplay coverage (22 December 2026)

Baseline Show Control audit: **338 showroom entries**: 96 cargo, 226 Blueprint and 16 non-stock references.

**Wireless/comms follow-up:** 355 entries (101 cargo, 238 Blueprint, 16 non-stock references). 12 additional unique devices are explicitly used in the new Soundcheck & Comms plan, bringing explicit plan coverage to 193 records. Five new carrier IDs are not yet assigned to truck jobs; the candidate assignment/verification count rises to 138, before a wider re-scan.

**Patch Crew follow-up:** 369 entries (104 cargo, 249 Blueprint, 16 references). 11 additional unique leads appear in the explicit Patch Crew plan, bringing explicit plan coverage to 204. Three new carrier IDs await truck job assignment, so the provisional assignment/verification count is 141 before re-scanning all side jobs.

**Rigging Prep follow-up:** 383 entries (107 cargo, 260 Blueprint, 16 references). Eleven individual lifting items and three actual packed cases now occur in the explicit 25-piece Rigging Prep game manifest, taking explicit coverage to 218 records, without increasing the provisional unassigned count.

**Site Access Crew follow-up:** 394 entries (107 cargo, 271 Blueprint, 16 references). Ten site items placed individually and a utility cart driven through three checkpoints; all 11 new IDs have an explicit role, taking provisional explicit plan coverage to 229. Existing fence/cargo IDs were not duplicated. Scissor lift and access tower are parked game models, not operating simulations.

**Touring Deliveries follow-up:** ten new untimed truck jobs assign 61 of the 62 previously catalogue-only cargo IDs. All ten stored manifests replay through the normal cargo rules with balance ≥75. The grandstand seat stillage is 6 × 3 × 8 grid cells; no stock truck offers a 6-cell width, so it remains a seating-side asset rather than a truck load. No carrier dimensions were changed. The delivered stock receipt is generated only after a successful dispatch, checks each linked contents batch and saves/resumes locally; unlinked carriers do not invent contents. The limited-stock Blueprint Studio design preserves stock counts and rejects over-use after export/reopening. Existing references and generated career levels are unchanged. All 394 catalogue entries remain registered. This is the first cargo-to-Blueprint integration, not a completed full stadium/festival regression.

## What was actually checked

This is a code/data audit of current runtime catalogues and explicit game manifests, not a claim that every piece has been physically tested. Catalogue-only in Blueprint means no structural simulation rule; it does not exclude use in a separate gameplay plan. Generic renderer references are intentionally not counted as player-owned stock.

| Plan | Distinct catalogue IDs | Scope |
|---|---:|---|
| Truck career + bonus manifests | 33 | 100 required and bonus manifests |
| Expanded truck manifest coverage | 45 | 120 level definitions incl. extra truck jobs |
| Truss Master target pieces | 33 | 20 target builds |
| Field to Festival placement plan | 81 | 1,186 animated placements (some repeated) |
| LED Technician rigging plans | 10 | Separate LED cabinet and support fit |
| Show Control fit/rack plan | 16 | 13 modules and three rack chassis |

Across the 322 stock/Blueprint records, **181** occur in at least one of those explicit plans; **8** more occur as exact references in other reviewed side-job source (role not proven); **133** were not located by either method. These latter items are candidates for assignment/verification, not proof of absence because references can be generated dynamically.

## Recommended next work

1. Wireless handhelds, beltpacks, headset/lapel mics, paddle aerials, IEMs, intercom and radios are now added in Soundcheck & Comms. XLR/DMX/network/fibre leads and a dedicated Patch Crew job are now added; cross-job integration remains. Existing receiver/amp/processor/stagebox racks must not be duplicated.
2. Slings, safety bonds, non-LED shackles, couplers, beam clamps and chain bags are now in the 25-piece Rigging Prep job. Site Access Crew now covers fence gates/clips, pallet truck, utility vehicle, access plant and signage. No real lifting or electrical calculations.
3. Assign or verify remaining stock against dedicated short jobs; do not make every piece mandatory in every flagship. Verify the actual camera, placement, saved progress, voice and mobile constraints.
4. Before release: browser regression across all job families and physical iPhone Safari, sound/subtitles and offline checks. No main/NAS deployment from this local candidate.

## Baseline inventory needing explicit job assignment or verification

This historical list predates Touring Deliveries; cargo assignments are superseded by the new manifests. The remaining Blueprint entries still need job-by-job verification.

### Blueprint — Box truss (2)

- Box truss 0.5 m — `box-0.5`
- Box truss 1 m — `box-1`

### Blueprint — Festival & band kit — catalogue only (29)

- Multi-cubicle toilet trailer — `welfare-toilet-trailer`
- Privacy-screen urinal pod — `welfare-urinal-pod`
- Waste storage tank — `welfare-waste-tank`
- Modular bar counter — `festival-bar-counter`
- Glamping bell tent — `festival-camping-bell`
- Ground spike alternative — `festoon-ground-spike`
- 10m festoon bulb string — `festoon-string-10m`
- Rosette standard 2 m — `festival-standard-2m`
- Rosette standard 3 m — `festival-standard-3m`
- Scaffold ledger 1 m — `festival-ledger-1m`
- Modular stage deck 2 × 1 — `festival-deck-2x1`
- Heavy-duty truss 2 m — `festival-truss-2m`
- Stage guardrail 2 m — `festival-guardrail`
- DI box — `band-di`
- Grandstand tip-up seat — `seating-grandstand-tip-up-seat`
- VIP padded chair — `seating-vip-padded-chair`
- Seat row linking bar — `seating-row-link-bar`
- Grandstand tier 1 — `seating-grandstand-tier-low`
- Grandstand tier 2 — `seating-grandstand-tier-middle`
- Grandstand tier 3 — `seating-grandstand-tier-high`
- Grandstand stairs — `seating-grandstand-stair-module`
- Grandstand rear guardrail — `seating-grandstand-rear-rail`
- Pedestrian edge ramp — `flooring-pedestrian-edge-ramp`
- Pedestrian red clip — `flooring-pedestrian-red-clip`
- Heavy trackway ramp — `flooring-heavy-edge-ramp`
- Heavy metal joint — `flooring-heavy-metal-joint`
- Heavy feeder coil — `power-feeder-coil`
- Lounge feed coil — `power-lounge-feed-coil`
- Main feed coil — `power-main-feed-coil`

### Blueprint — Kit bench — set dressing (2)

- Nested pedestrian barrier stack — `review-ped-stack`
- Met barrier stillage — `review-met-stillage`

### Blueprint — LED rigging (3)

- LED single-width flying bar — `led-flying-bar-500`
- LED adjustable curve plate — `led-curve-connector`
- Large touring electric chain motor — `rig-chain-motor-heavy`

### Blueprint — Ladder truss (7)

- Ladder truss 0.5 m — `ladder-0.5`
- Ladder truss 1 m — `ladder-1`
- Ladder truss 2.5 m — `ladder-2.5`
- 90° corner (2-way) (ladder) — `ladder-corner-2way`
- 4-way cross (ladder) — `ladder-cross`
- Curved 90° corner (ladder) — `ladder-curve-90`
- Spigot coupler (ladder) — `ladder-coupler`

### Blueprint — Lighting & LED (3)

- Moving-head profile — `light-moving-profile`
- LED batten — `light-led-batten`
- LED cabinet 500 × 1000 mm — `led-cabinet-1000`

### Blueprint — PA & speakers (5)

- Line-array flying frame — `pa-flying-frame`
- Flown line-array cabinet — `pa-flown-array-box`
- Front-fill speaker — `pa-front-fill`
- PA ground-stack adapter — `pa-stack-adapter`
- Handheld vocal microphone — `audio-handheld-mic`

### Blueprint — Pipe & drape (4)

- Weighted pipe-drape base — `pipe-drape-base`
- Pipe-drape telescopic upright — `pipe-drape-upright`
- 2 m pipe-drape crossbar — `pipe-drape-crossbar`
- Pleated black drape — `pipe-drape-black`

### Blueprint — Rigging (4)

- 30° corner brace — `brace-30`
- Electric chain motor — `rig-chain-motor`
- Truss spigot pin — `truss-spigot-pin`
- Truss hammer — `truss-hammer`

### Blueprint — Show kit — catalogue only (13)

- FOH sound desk — `foh-sound-desk`
- Speaker tripod stand — `stand-speaker-tripod`
- TV floor stand — `stand-tv-floor`
- TV screen 43″ — `screen-tv-43`
- TV screen 55″ — `screen-tv-55`
- TV screen 65″ — `screen-tv-65`
- TV screen 75″ — `screen-tv-75`
- Followspot and stand — `light-followspot`
- LED strobe — `light-led-strobe`
- LED floor uplight bar — `light-led-uplight-bar`
- 1210-style DJ turntable — `dj-turntable-1210`
- CDJ-style media player — `dj-cdj-player`
- DJ mixer — `dj-mixer`

### Blueprint — Stage & access (5)

- Steel deck · 8×4 — `steel-deck-8x4`
- Light deck · 4×4 — `light-deck-4x4`
- Stage leg — `stage-leg-low`
- Stage steps — `stage-steps`
- Clip-on stage handrail — `stage-handrail`

### Blueprint — Tri truss (9)

- Tri truss 0.5 m — `tri-0.5`
- Tri truss 1.5 m — `tri-1.5`
- Tri truss 2.5 m — `tri-2.5`
- Tri truss 3 m — `tri-3`
- Tri truss 4 m — `tri-4`
- 90° corner (2-way) (tri) — `tri-corner-2way`
- 3-way corner (tri) — `tri-corner-3way`
- 4-way cross (tri) — `tri-cross`
- Curved 90° corner (tri) — `tri-curve-90`

### Cargo — Cases (28)

- Touring Rack on Castors — `touring_rack`
- Lighting desk flight case — `foh-lighting-desk-case`
- Sound desk flight case — `foh-sound-desk-case`
- Turntable flight case — `dj-turntable-case`
- DJ mixer flight case — `dj-mixer-case`
- Packed festoon reel — `festoon-reel-loaded`
- Festoon spare lamp case — `festoon-spares-case`
- Bass drum road case — `band-drum-case`
- Tom & snare flight case — `band-tom-case`
- Drum hardware trunk — `band-hardware-case`
- Cymbal road case — `band-cymbal-case`
- Guitar flight case — `band-guitar-case`
- Bass guitar flight case — `band-bass-case`
- Guitar combo flight case — `band-amp-case`
- Bass stack flight case — `band-bass-amp-case`
- Keyboard flight case — `band-keyboard-case`
- Microphone & stand trunk — `band-mic-case`
- Pedal / DI case — `band-pedal-case`
- Monitor flight case — `band-wedge-case`
- Cable reel — `power-cable-reel`
- Loaded power cable basket — `power-cable-basket-loaded`
- LED ground support stillage — `led-stack-hardware-stillage`
- LED flying hardware flight case — `led-flying-hardware-case`
- Compact chain motor flight case — `rig-motor-compact-case`
- Standard chain motor flight case — `rig-motor-standard-case`
- Large touring chain motor flight case — `rig-motor-heavy-case`
- Truss hardware flightcase — `rig-truss-hardware-case`
- Microphone flightcase — `audio-microphone-case`

### Cargo — Site kit (2)

- Pedestrian barrier stillage — `pedestrian-barrier-stillage`
- Heras fence stillage — `heras-stillage`

### Cargo — Staging (17)

- LED Panel Dolly — `led_dolly`
- Base Plate Dolly — Four Loaded — `base_plate_dolly`
- Pipe & Drape Wheeled Pole Case — `cargo-pipe-drape-pole-case`
- Pipe & Drape Zipped Drape Bag — `cargo-pipe-drape-bag`
- Pipe & Drape Two-Base Trolley — `cargo-pipe-drape-base-trolley`
- Folding chair (folded) — `seating-folded-chair`
- VIP chair (folded) — `seating-vip-folded-chair`
- Empty chair trolley — `seating-chair-trolley-empty`
- Trolley · 24 folding chairs — `seating-chair-trolley-loaded`
- Trolley · 24 VIP chairs — `seating-vip-trolley-loaded`
- Stillage · 24 tip-up seats — `seating-grandstand-seat-stillage`
- Carrier · 3 tier modules — `seating-grandstand-tier-pack`
- Empty flooring pallet — `flooring-pallet-empty`
- Pallet · 8 white sheets — `flooring-pedestrian-pallet-loaded`
- Pallet · 5 trackway mats — `flooring-heavy-pallet-loaded`
- Stack · 2 pedestrian ramps — `flooring-pedestrian-ramp-stack`
- Stack · 2 heavy ramps — `flooring-heavy-ramp-stack`

## Additional side-job source references (role must be verified)

- Moving-head wash — `light-moving-wash` — power-on-demo.ts
- Four-cell audience blinder — `light-audience-blinder` — power-on-demo.ts
- Ground subwoofer — `pa-ground-sub` — power-on-demo.ts
- Galvanised pedestrian barrier — `review-ped-barrier` — barrier-shift.ts
- Chapter 8 works barrier — `review-chapter-8` — barrier-shift.ts
- Met mesh barrier — `review-met-barrier` — barrier-shift.ts
- FOH lighting desk — `foh-lighting-desk` — cable-crew.ts
- Static profile spot — `light-profile-static` — cable-crew.ts

## Test evidence

- Full check: 593 unit tests, 100 career replay, asset register and audio validation.
- Show Control and Kit Showroom phone-sized WebKit end-to-end passed: every module fitted, wrong selections rejected, all three simulated links, power-up, restart, case inspection.
- Physical iPhone and a complete release regression remain outstanding.
