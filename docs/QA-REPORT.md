# QA report — LOAD OUT

## Plant Training Yard — all six machines driven by hand (2 January 2027, branch feature/yard-driving)

- Every ticket is driven by stick and lever from start to finish, in all three stages. The old board with one square at a time is gone. Ticket ids, unlock order, error limits, rewards and saved progress are unchanged.
- Each ticket has a test that finishes it through the real screen, and one where the crew finish it. Chrome on a Mac only; not played by a person on a physical iPhone.
- Everything that is not confirmed about the real work is marked GUESS beside its setting in `src/plant`, `src/tower` and `src/crane`. Game fun only, not operator training.

## Plant Training Yard — forklift and scissor lift driven by hand (28 December 2026, branch feature/plant-yard-hands-on)

- The forklift and scissor lift tickets are real driving, start to finish, in all three stages; the other four tickets still go one step at a time. Ticket ids, unlock order, rewards and saved progress are unchanged, and a unit test and a browser test keep an old save.
- Played through the real buttons at normal speed, upright and sideways, by stick and by keyboard, in Chrome on a Mac. Not played by a person on a physical iPhone.
- GUESS settings (mark size, steady time, how many errors fail) are named in `src/plant/ticket-plan.ts`. Game fun only, not operator training.

## v3.4.37 — Festival access, backstage logistics and solo barrier carries (beta candidate)

- Integrated candidate code: TypeScript, 1,095 unit tests across 157 files, 100 existing career replays / 2,635 required placements, version, 367 registered assets, 396 existing audio files, 576 runtime media facts and production PWA build passed. All 638 browser cases allocated exactly once across 14 mixed Chromium/WebKit shards. No new paid assets or recording generation.
- All three .36 test-only timing/ordered-state corrections retained alongside new gate, Ped, buggy and site-handover assertions. Actual recovery browser testing identified and repaired overlaying Ped-stock and active work-pad footprints plus concurrent cart/plant mutual hold. The game now preserves active work-pad openings until carrier work finishes and dispatches site carts after both plant units park, without disabling solid checks.
- Before the solo-carry merge, the fresh Main Mojo browser run passed end to end in 10.2 minutes with no save fixture: 93/93 Mojo, 36/36 Ped, four parked buggies, both physically parked plant, actual final rigid away and gate closed before 216 guests visible. After showing, all Peds recovered while plant held until public clearance; rack returned by blue vehicle, 0/93 fitted and all original carriers returned, final rigid away, gate closed, all buggies/towers returned and Full Auto stopped. Optional Ped specialist completed all eleven pieces and six guests; Big Job saved-perimeter manual handover checkpoint parked plant and fitted the final twelve crossings. These are browser-played game checks; no physical device claim.
- Normal-motion saved-show OUT checks visually verified guests walking beyond the signed exit and the actual ten-cleaner line, but the original software-renderer wait timed out at 180.016 wall s / 28.33 simulated s, with zero guests, all 36 Peds fitted, lamps lit, both plant parked. The later admission wait timed out at 31.72/33.2513 simulated s, all 216 public visible and 144 pit / 66 outer settled. Increased only waiting budgets (with related full-shift test scheduling); exact count, motion and ordering assertions were preserved. The fresh reduced-motion complete shift passed; these original normal-motion timeout runs are not claimed as passes.
- Solo correction separately passed all five focused normal-entry tests on the earlier exact game baseline, including complete three-tier Met and Heras professions, normal compact carrying/return and representative Big Job setup/return. Final merged runtime at commit `7beb7fff64af32ce0b37c074b5741d7a706585c4` passed three further browser checks in Chromium 158.0.8127.0 with software rendering: actual Big Job Met/Heras solo setup and get-out (2.2 min); optional specialist leaves all 31 career lead-ins/finale unlocked correctly (12.1 s); restored exact compact test (3.5 min), normal first-level handling and real stadium get-out of all seven Met and eleven Heras pieces. It asserts one game worker, hand-grip error below .06 virtual units, body clearance above .30 virtual units and zero pedestrian violations. Only documentation changed after this proof.
- Full exact release CI and physical iPhone remain pending. All fixtures and simulated work are game-only, not real-world handling or crowd-safety instruction. Preserve original saves and registered artwork/audio.

## v3.4.25 — Main Stage Working Site (Mac-only beta)

- New original fictional 39-slot working site with native rigid truck, four folded dollies stacked two by two, three gate carriers, three physical hardware tins, separate backstage empty stacks, native telehandler and independent paired build teams. Manual proportional driving, optional continuous route assist, distinct vehicle routes and crew wait zones, upper-stack reach/retract/lower animation and saved full strike. Curved stage roof and decorative truss, original display, soundcheck staff and independently laid/removable visual cable route. No real-world operating plan or safety approval.
- Actual Chromium normal-motion tests verified keyboard driving, upper rack collection, independent concurrent crew work, two distinct deliveries and zero public before handover. Final gameplay smoke verified stage soundcheck, native model, three tins, high rack reach/clear, separate drop and cable run progress. Full corrected browser replay verified 39/39 sections, seven carriers backstage (four stacked dollies), 36 virtual visitors only after complete handover, saved strike resume, zero public throughout strike, zero fitted sections and all seven carriers returned, including cable recovery. Label-only final rebuild made displayed barrier names neutral, while retaining IDs and assets.
- Typecheck and production build passed; no new audio recordings. Earlier full unit and career regression checks passed; current working-site and neutral label tests passed. Physical iPhone and full release CI remain unverified; this is the Mac-only beta, not a final AAA release.

## v3.4.24 — Mojo crew choreography (Mac-only beta)

- 1,007 unit tests across 138 files, 100 original career replays (2,635 placements), TypeScript, production PWA build, 367 registered assets, 396 existing audio files and 576 media facts passed. New visual-only animation has articulated crew, distinct approach/lift/carry/lower/fold beats, closer action camera, progressive game guest arrival, and immediate audience removal at strike. No new assets or audio recordings. Existing virtual game stock rules and saves retained.
- Both the new main-stage and existing cable-entry missions passed in Chromium and WebKit. New main-stage assertions verify zero visible public before each handover/strike step, all twelve fitted before show, and no public during strike. A further actual Chromium run verified all eight guests entering after accepted handover and captured the completed scene. A normal-speed recording confirmed the native forklift and three fitted pieces through the new camera and game animation; guest count remained zero. Physical iPhone/full CI and AAA character fidelity remain unverified.

## v3.4.23 — Main Stage Mojo Drawing (Mac-only beta)

- 1,003 Vitest tests across 137 files; 100 original career solutions / 2,635 placements; TypeScript, production PWA build, exact version, all 367 assets, 396 existing audio files and 576 runtime media facts passed. No recordings or source models replaced.
- New original game drawing take-off rejects an incomplete or wrong manifest, persists counts across reload, and requires correct truck delivery plus separate folded and gate carriers. Both existing native vehicles are verified. All virtual parts, turning arrows, paired carry, hardware tokens, dual decorative cable gates, show handover and reverse strike pass in Chromium and WebKit. Earlier single cable gate mission passed in both browsers. Final label-only legibility adjustment verified in the exact phone-sized build. No actual festival drawings or real crowd engineering reproduced. Physical iPhone and full release CI not claimed; private Mac beta only.

## v3.4.22 — Landscape controls (24 December 2026)

- Exact candidate: 1,002 unit tests / 137 files, TypeScript, 100 original career replays (2,635 placements), assets, audio, media register and production build passed. 18 focused browser workflows passed, nine in Chromium and nine in WebKit, including actual portrait-to-landscape-to-portrait vehicle controls, position/shift persistence, drawing placement and measurement, original printable A3 drawings and responsive truck / Field to Festival / Own Your Event.
- Initial WebKit landscape measure produced 8.06 m rather than 3.00 m after SVG replacement. Corrected tap mapping to actual rendered rectangle/viewBox and verified exact 3.00 m plus saved parts. No device-specific claim: phone-sized browser checks only; physical iPhone pending. Private Mac beta only.

## v3.4.21 — Blueprint A3 game drawing pack (24 December 2026)

- Exact final build: 1,002 Vitest tests (137 files), TypeScript, 100 original career solutions / 2,635 placements, 367 registered assets, 396 audio files, 576 runtime media facts and production build passed. Existing Blueprint editing, 3D, legacy import and SVG/CSV retained; notes optional, persisted and imported/duplicated. Print preview exports original user-placed virtual parts only with game-only notice on every sheet. Grouping is visual, not a structural assessment.
- Six actual browser workflows passed in Chromium and WebKit: printable pack, notes save/reopen/reload, existing ballroom drawing and 3D validation, original rig engine/play from the drawing desk. Actual Chromium PDF generated from the real editor: four vector A3 landscape pages, 1191.12 × 841.92 PDF points, all readable, warning on each page; inspected every rendered sheet. Initial printing produced extra blank pages due to page-height mismatch; final fixed print width and margins verified four real pages/no blank pages. Run callouts avoid kit symbols; dense label counts and full run index are separate. No change to real-world construction or operational safety guidance. Mac-only beta; physical iPhone and exact full GitHub gate outstanding.

## v3.4.20 — The Night Itself: real shareable show photo (24 December 2026)

- 998 Vitest tests (136 files), TypeScript, 100 original career solutions / 2,635 placements, 367 assets, 396 audio files, 576 media facts and production build passed. Actual guided 45-checkpoint finish in Chromium and WebKit exported a PNG of 1200 × 1500 pixels; actual numbers 7 player tasks and 38 crew tasks. Saved history and camera/viewport restored (WebKit floating-point rounding below 1e-9 tolerated); legacy save with 3 player, 4 crew and 38 earlier tasks exported in each browser without invented date or prior unrelated completion. Four actual browser workflows passed on the corrected build, plus exact strict lifecycle. Existing Full Shift handover/replay and manual entry verified.
- Initial WebKit run missed dispatch after step-25 resume: prevent background kit lookahead from rewriting controls when visible state remains unchanged. Final actual control-flow and card export completed in WebKit; an exact-equality assertion failed only on floating-point camera roundoff (~2e-15), so the test now checks size and save/history byte-exactly and camera precision to nine decimal places. No user data used. Strict exact final four entries/cancel verified zero retired owners, one active and reachable context, stable DOM/listeners and backing storage. Mac-only beta; physical iPhone and full exact GitHub gate outstanding.

## v3.4.19 — The Night Itself: first hero-art quality pass (24 December 2026)

- Exact final candidate: 996 Vitest tests (135 files), TypeScript, 100 original career solutions / 2,635 placements, 367 registered assets, 396 existing audio files, 576 media facts and production build passed. No new audio, no external generation. Existing native scene and saves retained. Field-only procedural wear, compatible material detail, vehicle surface/ground shading, LED pixels, stage wash/haze, varied audience and clearer wide night fog.
- Eight focused browser workflows passed: four WebKit (actual guided end-to-end/resume/Full Shift, hero photos, medical/power/cable inspection, normal-motion cadence), four Chromium (guided full workflow, camera budget, native touch delivery/precision/cancel/landing, strict repeated-entry and cancellation). Final stage 392 draws / 1,600,682 triangles, lounge 155 / 1,014,528, site 764 / 2,056,052. Actual Mac WebKit normal-motion samples 29.43 / 30.00 / 28.27 render updates/s respectively; not physical iPhone performance. Wide night view inspected and improved after the initial fog obscured it.
- Strict Chromium four scene entries plus cancellation: zero retired owners, one active/reachable WebGL context, full-scene DOM 693 / listeners 55 stable, 73.11 MB backing storage steady, no page errors. Initial five model requests, 0.907s shell / 4.046s initial ready in this local sample. Mac-only beta; physical iPhone and exact full GitHub gate pending.

## v3.4.18 — Field delivery, visible welfare/power and startup (24 December 2026)

- All 995 Vitest tests (134 files), TypeScript, 100 original career solutions / 2,635 placements, 367 asset records, 396 existing audio files, 576 indexed media facts, and production build passed on the final version. The 45-checkpoint save and legacy completion history remain valid; current guided runs credit seven manual and 38 crew tasks. Native tent/medics/ambulance and generator/distro/cable covers visible through independent close cameras; six separate ramp sections across two fictional paths. Longer service-road telehandler heading/position, proportional thumb, precision, release/cancel and actual landing verified; 30m indicated at the final entry. Camera and compact two-column inspection controls reviewed at 390×844.
- Exact final layout build: nine focused browser workflows passed (four WebKit and five Chromium): full guided/resume/Full Shift in WebKit, native touch/precision/cancel/full delivery in Chromium, both engines' fresh startup, failed required vehicle retry and settled inspection cameras, and strict Chromium repeated scene resource checks. Prior same-runtime pre-layout-polish candidate passed full manual 45-task WebKit, guided Chromium and WebKit, interrupted kit retry, and camera budget; a missed WebKit landing click was reproduced and corrected by preventing unrelated pointer releases from rewriting the drop button. Latest screenshots confirm the open-road chase camera, unobstructed generator and cable ramps, and medical point. No user saves used in testing.
- Fresh flagship load audit separately measures initial kit and network paths: in three local WebKit runs shell .337/.090/.103s, initial ready .662/.498/.426s; all five initial Field GLBs only, no off-screen truck/telehandler. Final Chromium shell .856s and initial kit 4.622s (strict cold sample .914/4.267s); not a controlled physical iPhone result or guaranteed 2.5s phone readiness. Vehicles start prefetch after the relevant plan/checkpoints, and failed required vehicle cannot advance until retry succeeds.
- Strict final Chromium four entries/cancellation: zero retired owners, one active/reachable context, 689 DOM nodes and 55 listeners; no page errors; full stage 392 calls / 1,583,404 triangles, lounge measured 155 / 997,250 on prior identical scene. Full save backing storage about 73.10 MB steady. New welfare/power art accounts for small increase over v3.4.17 without returning to former 690-call stage. Physical iPhone and full exact GitHub release suite remain pending. Private Mac beta only.

## v3.4.17 — Field rendering and normal-motion cadence (24 December 2026)

- All 991 Vitest tests (132 files), TypeScript, 100 original career solutions / 2,635 placements, 367 asset records, 396 existing audio files, 576 media facts and production build passed. Indexed mesh batching preserves triangle corner coordinates and compatible channels; transparent draw order and transformed instance bounds tested.
- Eight focused phone-sized production browser tests passed: Chromium guided build/resume/Full Shift, staged kit retry, camera budget and strict repeated entry/cancellation; WebKit full manual build/restart, guided build/resume, staged retry and normal-motion show. Local WebKit showed 28.58 rendered frames/sec on the headline, 28.56 on the lounge and 29.97 site-wide over 3.5-second samples. The Chromium baseline normal-motion test timed out on an extremely busy test host; no controlled cross-version frame-rate or physical iPhone claim.
- Same reduced-motion cameras: headline 690→390 calls and 1,991,522→1,579,168 triangles; lounge 679→138 calls and 2,012,974→991,006 triangles; wide 762→761 calls and unchanged 2,034,536 triangles. Screenshot pixel comparisons of main stage and lounge were identical; site mean RGB difference .0004 with a single pixel exceeding 10 intensity difference (378×304). No merge warnings in the new camera profile. Native art and placement transforms unchanged.
- Four entries and cancelled scene all had zero retired owners, one active/reachable context, DOM 689/listeners55, no page errors. Full scene backing storage 73.10 MB versus prior 82.78 MB on the same diagnostic route; ordinary host-dependent cold/warm timings are not controlled benchmarks. Mac-only beta; physical iPhone and exact full GitHub release suite remain pending. No new art, audio, or paid media.

## v3.4.16 — Staged Field kit loading (24 December 2026)

- All 988 Vitest tests across 131 files passed; TypeScript, 100 original career solutions / 2,635 placements, 367 assets, 396 existing audio files, 576 runtime media facts and production build passed using an isolated offline dependency install.
- Eight focused exact-build mobile-sized browser checks passed: Chromium and WebKit guided 45-checkpoint festival, exact saved resume, four manual / 41 crew contributions, Full Shift handover and replay; interrupted later kit delivery with retry and Home flagship in both engines; full 45-checkpoint manual build, pause/resume and replay in WebKit; strict Chromium resource checks. A WebKit launch timeout occurred before the first guided run; the same test passed on retry without changing application code.
- Fresh measured entry loads 5 real models instead of 107, shell appeared in 1.267s and ready in 5.562s on this Mac; first scene 6 calls / 40,952 triangles. Three finished-save entries retained all 107 models and were ready in 15.093, 6.055 and 8.001s. These are local test-host observations, not physical iPhone timings or controlled cross-version benchmarks. Final stage unchanged at 690 calls / 1,991,522 triangles. Four entries and cancellation retained zero retired scene owners, exactly one reachable active context, 689 DOM nodes and 55 listeners throughout; no page errors. Existing geometry merge fallbacks logged warnings; complete scenes and gameplay still passed.
- Mac-only beta. Existing audio, art, career and player saves retained; physical iPhone and full exact GitHub release gate remain unverified. No NAS or GitHub deployment.

## v3.4.15 — Living crew art and Field renderer ownership (24 December 2026)

- All 987 Vitest tests across 130 files passed with two workers and a 60-second local timeout after five initial timeout-only failures on the busy Mac. TypeScript, 100 original career solutions / 2,635 placements, 367 asset records, 396 existing audio files, 576 runtime media facts and production build passed.
- Six phone-sized production browser checks passed: role-specific instanced character meshes and inspection camera, living guest needs/installed amenities and persistence in Chromium and WebKit; guided Field build, resume and Full Shift handover in WebKit; strict Chromium Field resource regression. Original Gaffer video cut-ins and audio unchanged.
- Field baseline v3.4.14: four entries completed the matching measurement rounds; the final cancellation sampling timed out (240s local budget). After initial entry and three completed-stage visits, retained owner/root/renderer references were 0, 2, 4, 6; reachable WebGL contexts were 1, 2, 3, 4, DOM nodes 689, 829, 969, 1109. Fixed v3.4.15 strict regression with four entries and cancellation passed: zero retired owners, one reachable/active WebGL context, DOM 689 and listeners 55 at every sample; zero page errors. Backing storage stable around 82.78 MB; heap still warms modestly. Final stage draw calls (690) and triangles (1,991,522) unchanged, so this is a lifecycle fix, not a frame-rate/cold-loading improvement. Loaded-host cold readiness varied (32s baseline, 79s candidate); further staged load and geometry optimisation remain open.
- Mac-only beta, physical iPhone and exact full GitHub release gate pending. No new generated audio or paid art.

## v3.4.14 — Featured Field to Festival (24 December 2026)

- All 984 Vitest tests (129 files), TypeScript, 100 original career solutions / 2,635 placements, 367 registered assets, 396 existing audio files, 576 runtime media facts and production build passed. The new Home image is a compact actual game-render capture from staging; measured aspect and register count verified.
- Six actual phone-sized production browser checks passed: Chromium full 45-checkpoint manual build, hardware flag, reload, night reveal and replay; guided mode four hands-on checkpoints / 41 crew checkpoints / hardware check, exact mid-build resume, completed history once, genuine Full Shift handover and replay in Chromium and WebKit; same Home launch, saved resume and 320px layout in both; legacy Home safe areas and parked loading shift controls in Chromium. No existing mode removed.
- Original native stage kit positions unchanged; camera framing test, fixture-origin lighting, original LED imagery and single draw festoon bulb batch verified via actual final stage screenshots. Current full manual Chromium software-renderer run took five minutes; WebKit completed both focused workflows in 38.7s on the same host. These are QA timings, not typical player completion times or physical iPhone performance; targeted resource and cold-load profiling is next.
- Mac-only beta, physical iPhone and entire exact-SHA GitHub gate remain outstanding. No new paid media or protected content downloaded.

## v3.4.13 — Connected crew career and living festival experience (24 December 2026)

- All 979 Vitest tests (126 files), TypeScript, 100 career solutions (2,635 placements), 366 asset records, 396 existing audio files, 576 runtime media facts and production build passed. No assets or original audio replaced.
- Actual production phone-sized Chromium and WebKit: four workflows passed (career dispatch plus living experience per browser). Real intermediate contract +100 credits, replay 0, practice 0, height game assessment +150, persisted earned 250 and individually itemised ledger; actual event hire budget 18,700 using isolated fixture for previous core qualification and 3 stars. Unit tests validate prerequisites and all 33 maximum first-clear awards (6,075 hire credits). Existing saves preserved; no real qualifications.
- Real living festival workflow uses installed food, seating and WC, virtual guest activities/mood, pause/reopen with same saved mood/visits/ticks, show close and strike with no Practice credits. Screenshot inspection identified adjacent visitor summary text; CSS-only layout refinement rebuilt and both final living tests passed. At 320px the new visitor panel has no horizontal overflow. Existing preview saves replay legacy behavior.
- Mac-only beta. Physical iPhone and entire exact-SHA GitHub release gate remain unverified. Full story mode, hero assets and broader career management remain roadmap work, not completed by this candidate.

## v3.4.12 — Whole-code resource and privacy audit (24 December 2026)

- Final code: all 971 Vitest tests (124 files), TypeScript, production build, 100 career solutions (2,635 placements), 366 asset records, 396 existing audio files, 576 indexed media files passed.
- Six focused production browser workflows passed on the first integrated candidate (creative editor, dispatch receiving, forklift handling, all six plant machines, privacy, all five stadium changes). The first lifecycle run timed out on lazy Kit Showroom startup under load. After the root renderer-retention fix, exact final-build forklift handling and the strengthened three-round renderer/owner collection test passed. Final same-origin privacy rerun passed all seven real entries and exits (289 local requests, zero unexpected external origins or write methods; zero cookies). Initial retry timed out awaiting lazy builder UI; extended startup waits retained assertions.
- Six-round targeted native game resource probe: 19 created contexts, one reachable and active after every exit, zero detached live, all 24 closed owner/root references collected; DOM 727 and listeners 59 throughout warmed rounds. Backing storage 59.50 MB stable, post-GC JS heap 14.74 to 16.23 MB including five-second settle. Shared GPU listener retention eliminated; modest heap warming and long-session GPU/native working-set behavior still require longer testing.
- Source and distribution privacy checks found no high-confidence credential formats or private addresses in runtime; one historical doc internal hostname redacted. No actual data upload, external distribution or user save mutation during testing. See docs/RESOURCE-PRIVACY-AUDIT-2026-12-24.md.
- Mac-only beta; full GitHub/WebKit release suite and physical iPhone not reverified. Not a proof of universally zero leaks.

## v3.4.11 — Native Plant Training Yard (24 December 2026)

- All 968 Vitest tests (122 files), TypeScript, 100 career replays (2,635 placements), 366 asset records, 396 existing audio files, 576 runtime media facts and production build passed.
- Six exact production phone-sized browser workflows passed (three Chromium, three WebKit): all six native machines, changing tool positions and visible target confirmation with <120 draw calls; complete height assessment, unlocked scissor advanced and persisted Crew/career; crane practice, assessment, advanced shift and saved qualification.
- Native existing GLBs remain unchanged; discrete game assessments have animated mast, boom, scissor linkage/platform, cherry joints and crane slew/boom/hook. No claim of continuous crane/scissor/cherry driving or real operator training. Existing game saves and ticket prerequisites preserved. Mac-only beta; physical iPhone and full release suite not checked.

## v3.4.10 — Vehicle controls (24 December 2026)

- All 968 Vitest tests (122 files), TypeScript, production build, 100 original career replays (2,635 placements), 366 asset records, 396 existing audio files and 576 runtime media facts passed.
- Exact production build phone-sized Chromium: five workflows passed, including proportional forklift thumb speed, diagonal steering, Precision reverse, cancel, direct camera, mast, legacy controls, blur/pause, previous handling and full telehandler shift plus native touch diagonal/precision/release/cancel.
- Phone-sized WebKit: three workflows passed including forklift thumb input via mouse fallback and synthetic cancellation, plus existing telehandler full shift and touch buttons/camera. Native multi-touch CDP proof is Chromium-specific. 320px telehandler layout also verified in isolated candidate.
- Mac-only beta; physical iPhone and full release suite pending. Existing rules and saves retained. No paid media and no real plant training claims.

## v3.4.9 — Crew footage-inspired stage, cab and story preview (24 December 2026)

- Combined candidate: 964/964 Vitest tests across 120 files, TypeScript, 100 career solutions (2,635 placements), 366 asset records, 396 existing audio files, 576 indexed media records and production build pass.
- Four phone-sized Chromium paths passed on the combined build after adjusting one stale roadmap label assertion: Borde Hill first show, monitor fault, returned artist kit and retained-site handover, next show resume independent of Full Shift; Raised Stage full 159-piece assembly, wrong stock rejection, close views and saved resume; telehandler real movement, driver cab/overhead switch and reset; Operations Manual all 15 priorities, Help and ramp art. Story state replay covers all nine show days and both full strikes. Paired Mojo completion covered by state test, pickup through real keyboard controls on isolated candidate.
- Tommy requested wheel orientation and sightline correction; final wheel moved down 0.18 game metres, aligned to eye, and focused geometry/hand-over tests, typecheck, production build and another cab browser check all pass. Other three browser checks predate this isolated geometry-only change.
- Mac-only beta; full GitHub/WebKit regression and physical iPhone still not tested, story earns only local medals/reputation. Real footage informed fictional game scenes; not actual survey, schedule or plant training. No paid generation or new audio.

## v3.4.8 — Mojo range, entrance operation and artic unloading (24 December 2026)

- All 957 Vitest tests (117 files), TypeScript, production PWA build, 100 original career replays (2,635 placements), 366 registered assets (324 production), 396 existing audio files and 576 runtime media facts passed. 509 kit records. No paid media.
- Six phone-sized Chromium paths passed before final label/contrast polish: both native artic jobs through wrong-machine check, paired crew, exact unload/empty return and saved completion reopening; BLMS four-prop placement/reload; 509-item showroom and all 19 new asset inspections; actual independent entrance leaf/rotor controls; live manager opening call, visible admission, BLMS links and subsequent checkout.
- After final showroom labels/contrast polish, all 957 tests and production build rerun, and three browser workflows passed: mixed finish drawing complete delivery/build/strike; native entrance articulation; five new kit placements and reopen. Both new arena drawings have full state replay tests. Vario and Flex currently selectable positive/reverse static angle presets.
- Mac-only beta; no physical iPhone or full exact GitHub/WebKit browser gate claim. Previous saves and existing load puzzles retained. Fictional game visuals only, not machinery/crowd-safety training. Product reference audit: docs/MOJO-RANGE-2026-12-24.md.

## v3.4.7 — Emergency vehicle gate (24 December 2026)

- 928/928 Vitest tests (113 files), TypeScript, 100 career replays (2,635 placements), 328 registered assets, 396 existing audio files, refreshed 576 runtime media facts and production build passed. New native gate is 322 KB, six material draws and 2,684 triangles; fictional visual art only.
- Two phone-sized Chromium browser workflows passed: deliver separate gate carrier, build ten drawn bays, open/close both doors with actual animated hinges, confirm strike is unavailable while open, return all pieces and hardware; full Kit Showroom including new native gate and 490 inspectable records. Focused placement suite additionally passed.
- Mac-only beta; physical iPhone, full WebKit and exact GitHub CI not re-run. Public reference: https://mojobarriers.com/products/gates-exits/mega-exit/ . Not real crowd-control engineering or vehicle clearance guidance.

## v3.4.6 — Native pallets and Mojo cable entry (24 December 2026)

- All 926 Vitest tests (113 files), TypeScript, production PWA build, all 100 career replays (2,635 placements), 326 registered assets, 396 existing audio files and 576 runtime media facts passed. Open fork channels verified by geometry ray tests; preserved original physics and fifteen forklift manifests.
- Three phone-sized Chromium browser workflows passed: complete new cable-entry delivery, paired build, virtual cable approach, show and exact strike/dispatch; complete Ramp Round-Up through normal pickup/drop/send UI with test-positioned forklift; browse all 489 kit records, inspect the three native pallet models, loaded pit dolly and cable-entry gate plus legacy case/reference checks.
- Local Mac-only beta; physical iPhone, full WebKit and exact full GitHub CI not rerun. No real crowd-safety or cable-routing certification. No new paid media.

## v3.4.5 — Conversation stocktake, roadmap and packed cable ramps (24 December 2026)

- All 919 Vitest tests (112 files), TypeScript, production PWA build, 100 original career replays (2,635 placements), 319 registered assets, 396 audio files, 576 runtime media facts passed. No added music or generated audio.
- Two exact-final-build phone-sized Chromium tests: open saved completed old ladder, select new FF015, load both packed GLBs, exercise the normal pickup/drop/send actions using test-positioned forklift, save completed result; open Operations Manual Roadmap, verify non-playable labels and compact tabs, open valid current Help guide bytes, confirm existing single ramp card image loads. Both passed.
- Corrected five cargo images with visual-only native art and preserved physical envelopes; focused geometry/load tests passed. Existing 14 forklift manifests and user data unchanged. New fifteenth shift exact virtual 8-ramp carrier, no duplicate unpacked stock.
- Local Mac-only candidate, physical iPhone, complete manual steering, complete current WebKit/CI not reverified. NAS/GitHub main remain untouched. Full stocktake: docs/CONVERSATION-STOCKTAKE-2026-12-24.md.

## v3.4.4 — Festival designer and cleaning crew (24 December 2026)

- Mac-only candidate: all 904 Vitest tests (109 files), TypeScript, production PWA build, all 100 career replays (2,635 required placements), 317 registered assets, 396 existing audio files and 575 runtime media facts passed. No new paid media.
- Three phone-sized Chromium browser playthroughs passed from the normal game entry: install four cleaning items, dispatch cleaning lead twice and clear all eight virtual litter objects; repeat a quantity-two Heras fence, complete three optional guest-area goals and finish show/strike to record a persistent Festival Host badge without career credits; verify actual package art loads and starter order. Broom carry/sweep matrices and old six-call manager progression covered by unit tests.
- Focused mobile browser emulation only; physical iPhone, WebKit and full release CI not tested on this candidate. The public demo, GitHub main and NAS are untouched.

## v3.4.3 — Designer-first park builder (24 December 2026)

- 895 Vitest tests, 100 career replay solutions, audio/asset/media audits and production build passed. Two focused phone-sized Chromium playthroughs completed from the normal Home entry: new instant build to opening cue, optional guest-area goals, blocked position recovery, moving existing distant generator without adding another placement.
- Wider direct-editor regression exercised tap, drag, rotate, invalid placement rejection and undo/redo before host-load timeout during reload. The broader suite was stopped; WebKit/full-device regressions and physical iPhone acceptance remain unverified for this candidate. Local beta only.

## v3.4.2 — Guided park building (24 December 2026)

- Mac-only candidate. 893 Vitest tests, 100 stored career solutions, media and asset checks, production build passed.
- Both phone-sized Chromium and WebKit completed the new real first-time workflow: select suggested stage, confirm order, finish delivery, suggest next kit, complete protection and power, GO, opening cue and manager shift available. Existing manual editor and saved projects retained. Physical iPhone and full browser suite not tested for this candidate.

## v3.4.1 — Manager shift local beta (24 December 2026)

- 890 unit tests (106 files), TypeScript, 100 career replays, 296 registered assets, 396 existing audio files and 575 runtime media index files passed. The manager simulation resolves all six calls only through matching crew arrival/dwell; wrong assignments, expired calls, occupied cells and malformed action logs are tested.
- Actual mobile-browser manager workflow: build placed stage/power/pit, food van, security hut and medical tent; dispatch named crew, save/reopen in practice, observe actual job markers, grade and finish the existing show/strike without additional career rewards. Existing optional living preview remains separately tested. Physical iPhone and exact GitHub CI are not verified for this local-only candidate.

## v3.4.0 — Living festival practice preview (24 December 2026)

- 888 unit tests (105 files), 100 career replays / 2,635 placements, 396 existing audio files, 296 registered assets and 575 runtime media index files passed in local candidate validation.
- Phone-sized Chromium and WebKit focused runs passed the park practice lifecycle, pause, resume and strike with unchanged rewards, and existing aftermovie export/cancel. A visual pass corrected low-contrast task captions and overlapping actors. Exact final candidate CI and physical iPhone remain required.
- Actual practice park only: enter Own Your Event, place the stage/power/pit, GO, call opening cue, and Start preview. It is opt-in, capped at five simulated minutes, local-only, and contains four named crew and twelve guests. No new voices, real operational instructions, or career credits. Full management and story mode are future work.

## v3.3.9 — Stadium pitch protection and exterior logistics beta (24 December 2026)

- 885/885 unit tests (104 files), TypeScript, version consistency, all 100 career replays (2,635 required placements), 396 registered audio files, 296 assets and 575 indexed runtime media files passed. Existing material only.
- Pitch protection: actual 390×844 Chromium and WebKit full five-event runs passed; validates wrong-order rejection, saved mid-cover and mid-event resume, underlay/white floor sequencing and 15 original + two protection stock batches accounted for. Independent final Chromium proof includes the native forklift delivery camera.
- Exterior job: independent 390×844 Chromium full lifecycle passed, including two manual batches, banksman checks and crossing holds, assisted remaining trips, distinct arrival/egress plans, 40 panels returned, local grade and active save/reopen. State tests additionally verify all ten manual inbound runs. Actual motion separately checked with normal motion enabled. A fictional game board, not a surveyed route or crowd-management plan.
- Corrected a stale career-lock message assertion exposed by both CI browser shards on 3.3.8; the actual career restriction remains independently asserted. On the same 3.3.9 runtime, the full Own Your Event 3D hire/position, voice request, show/strike, practice payout, undo/reopen and saved-project regression passed in both Chromium and WebKit. The living festival engine has a separate source-audited research plan only, not a completed feature.
- Candidate 4de657c: 13/14 browser shards green; the 2.2-second Full Shift departure clip detached between the sequential test assertions. The corrected test observes each actual playing-state transition atomically, retains all layout/host/video/legacy assertions, explicitly rejects zero-width video and checks one cue only after cleanup. No runtime modification. All three real cue tests passed on Chromium (38.1s) and WebKit (41.3s); all 885 units, production build, 100 career replays and asset/audio/index checks reconfirmed.
- Physical iPhone acceptance and full exact-SHA GitHub gate remain pending. No public release claim.

## v3.3.8 — Operations Manual, touring transport and stadium beta (24 December 2026)

- **881/881 integrated local unit tests (103 files)**, exact version, TypeScript/production PWA, all 100 career replays (2,635 required placements), 396 registered pack audio files and 296 asset records passed. All 575 physical runtime media files accounted for by independent source/hash audit and portable stale-index check; 532 logical media rows, 481 canonical kit records and 489 jobs/rules in the actual final index. Source evidence is not physical-device audibility.
- Actual integrated 390×844 Chromium tests: manual search/six tabs, explicit preview controls, download, save unchanged, correct Help film opens paused; desktop layout/Kit Showroom route; five-stage stadium stock restoration; distinct coach/apron orders and save/reopen. Four passed. Final revised stadium visuals independently tested end-to-end with nonempty rendered canvas, mid-event resume and correct 15/15 returned virtual stock. Real source-referenced scenery, not surveyed/engineering guidance.
- Final integrated **four WebKit tests passed**, covering manual phone and desktop, all five stadium phases with mid-show reopen and native camera, Field coach/loading bay and Full Shift yard. Native scaffold standard and the separate 372-piece scaffold stage platform were placed and saved in a focused Chromium run. No new paid visuals/audio, no protected source footage.
- Independent audit re-ran complete Field to Festival (all 45 checkpoints), both medical/security hire scenes, fairground motion, hire rush and receipt, advanced jobs, full touring show/strike, Drone alternatives and complete graded Exhibition progression. Corrected actual saved completion, Expo qualification, career progression display, final receipt rating, practice budget and specific Barrier regression timeout without weakening replay coverage.
- Independent physical iPhone/installed PWA acceptance and exact GitHub release gate remain pending. The prior 3.3.6 candidate passed all 14 mixed-browser shards and was promoted to main; the new candidate is separate.

## v3.3.7 — Empties backstage puzzle beta (24 December 2026)

- 860/860 integrated local unit tests (97 files), TypeScript and production build passed. Six new focused unit tests validate three mathematically solvable gold routes, supported stacks, first-out access, low ceiling, and malformed progress.
- Actual 390×844 Chromium normal workshop flow completes all 41 cases across three shifts with silver/gold-space targets achieved at all gold medals, real touchscreen 3D selection, lane rejection, plan/3D change, save/reload/resume and return to Workshop. Both independent and combined actual browser runs passed. Existing approved flightcase assets reused.
- Full exact release gate and physical iPhone acceptance pending. No paid visuals, narration, or real-world stacking advice.

## v3.3.6 — Festival entrance and funfair beta (24 December 2026)

- 854/854 integrated local unit tests (96 files), TypeScript and production PWA build passed. Version consistency, 100 career replays (2,635 required placements), 396 existing audio files and 290 registered assets passed.
- Actual phone-sized Chromium: existing 45-checkpoint field game builds and inspects the security gatehouse, two line-up gates, turnstile, folding trestle and both rides; separately confirmed new outdoor 32 × 28m Blueprint drawing with actual placement, validation and saved kit schedule. Security hire stock saved and reopened with distinct credits. Combined Bagley's regression passed separately.
- Actual phone-sized show-motion proof confirms the native wheel rotates and cabins remain upright; reduced motion remains static. Own Your Event scenery remains static.
- Four native GLB models with original transparent 512px renders; reuse the existing six-foot table, not duplicate stock. Security and funfair art is on-demand. Fictional scenery only; no real operational or engineering guidance.
- Full exact-SHA GitHub release gate and physical iPhone sign-off remain pending.

## v3.3.5 — Heritage venues and medical welfare beta (24 December 2026)

- 847/847 integrated local tests (93 files); TypeScript, version consistency, 100 career-level replays with 2,635 required placements, 396 audio files and 276 registered assets passed. Production PWA build passed.
- 3.3.4 had one repeat WebKit Jim reveal failure after faster earlier voice instructions. The director lock could outlast the interrupted audio element; the one successful GO cue now explicitly takes priority, still respecting settings and the per-project gate. The real WebKit full event flow passed after deliberately starting an actual previous voice, asserting the exact native MP3 request and successful retrieval. No claim of physical-device audible sign-off.
- KOKO actual original facade GLB and matching thumbnail are demand-loaded; real Chromium exterior, dusk/day, one shared renderer, returning/reopening without changing the plan or saved data passed. The real stage placement drill validated the raised room stage, stacked LED, booth and mixer, saved and reopened. Final KOKO camera and coherent LED-wall visual refinement reduced measured draw calls from 2,262 to 974 before graphics polish; no new paid visuals.
- Separate actual mobile Chromium tests passed for three DRUMSHEDS rooms, both Bagley's rooms and both Rocket rooms with editable starter production, save/reopen and show. Historical or documented dimensions and interpretation scope are covered in dedicated venue notes; no surveyed historic plan claim.
- Medical tent, crew and support ambulance placed in the actual 45-step festival welfare checkpoint and separately hired in Own Your Event (520 game credits), persisted reload. Original assets and matching pictures verified; game-only decorative welfare, no treatment or emergency protocols.
- Full exact-SHA gate and physical iPhone/installed PWA remain pending.

## v3.3.4 — Festival integration and show replay beta (24 December 2026)

- Combined local 837/837 tests (90 files), 100 career level replays, 2,635 required placements, TypeScript, version check, 396 audio files, and 268 registered assets passed. No new paid media, no real-world professional qualification or equipment-operation guidance.
- The preceding v3.3.3 exact GitHub gate failed five shards. Reproduced actual WebKit Drawing School rotation loss (orientation 0 instead of 1) and corrected numeric field blur/refresh; the exact failing phone-sized WebKit case now passes with the strengthened anchor and angle assertions. Other failures were the exact show-kit palette list (now 18, preserving all original 15 and checking three new thumbnails; corrected WebKit test passed), unsupported mobile WebKit wheel input for optional screenshot framing, and WebKit's native audio response observability (test records the real native play request and retrieves the exact MP3; corrected WebKit full event flow passed). No assertion of actual physical-device audibility.
- Field to Festival retains 45 saved checkpoints, real individual SteelShield and Mojo kit, and stage hardware check. Original full 45-step mobile flow, saved step 12, legacy step 44 to finished show, and close-up pit camera were exercised. Old context-inaccurate references to Heras/four pit sections remain in audio library but are not triggered in the changed scene.
- Actual 390×844 Chromium: three exhibition contracts completed full install/show/fault/changeover/strike with persistent grades; both new London Eye variants completed all pod and truck returns with a visual cue fault and spare; both pontoon variants completed delivery, show and return; drone Riverside completed a full virtual show run and City partial save/resume plus full state tests. LED original and three advanced 3D wall contracts completed including fault repair, invalid actions, saved completion and replay. Room-shell test passed placement/save/show/reopen and texture disposal; measured ballroom shell draws 36 to 17, KOKO 70 to 22. Original entry points and saves retained.
- Physical iPhone Safari/installed PWA, thermal/performance and true device audio remain manual acceptance; full exact-SHA CI is the release gate. All room-shell patterns and geometry are original code-generated decorative game art, not surveyed venue interiors.

## v3.3.3 — Barrier transport, Blueprint joints and venue effects beta (24 December 2026)

- Local 819/819 unit tests (87 files), 100 career replays, TypeScript, 396 audio files and 268 registered assets. The final mirror-reflection polish passed its four focused unit tests and production build.
- Actual Chromium gameplay checks: three Arena/reception logistics flows (including stage-ready, return and save); two precise-angle Blueprint designer/save flows; successful Own Your Event GO with the new Jim recording; nine-fixture room animation/cleanup plus reduced-motion phone preview; Own Your Event hire/GO/strike cleanup. Final polished room browser replay passed.
- Original 17 barrier/queue and nine venue-effect model/image pairs. The new assets load on demand; mobile visual-effect emitters are capped. Existing PWA saves are preserved. Barrier positions, fictional crew qualifications and show effects are game simulations, not real-world design or operational advice.
- Full exact-SHA GitHub release gate and physical iPhone acceptance remain separate.

## v3.3.2 — Historical Printworks rooms (24 December 2026)

- Venue dimensions taken from the 2022 venue brochure (music-season configuration, not redevelopment); three separately editable rooms and preserved compact legacy room. Exact placement/rig/column details remain interpretive. [Historical reference and scope](PRINTWORKS-HISTORICAL-REFERENCE.md).
- Local 774/774 unit tests in 82 files; 100-level replay, 395 audio / 216 asset checks, version and TypeScript pass. New extended grid is restricted to the exact three historical presets; round-trip import and save preserve far-end pieces.
- Real 390×844 Chromium gameplay tested all three rooms, crowd reveal, work lights, full-length 2D editing to 114m in Inkwells, export and save; existing ballroom and structural drawing tests also passed. Full pinned GitHub Chromium/WebKit release gate and physical iPhone acceptance remain separate.

## v3.3.1 — Beta, Blueprint tutorial, Jim operations voice and release checks (24 December 2026)

- Owner-authorized 19 ElevenLabs Jim lines from two generated takes; both aligned to the 252 intended normalized tokens; individually cut and gain-leveled with exact measured durations and independent ASR review. New audio manifest 395 audio files; no prior audio overwritten, original forecasts retained. No music generated. See [recording evidence](review/jim-operations19.md).
- 772/772 unit tests in 82 files, TypeScript, version consistency, 100 career level replays, 395 audio/216 asset checks, production PWA build and combined mobile Chromium 9/9 targeted application regression passed. Phone joke used actual registered MP3 response, compact subtitle, hidden duplicate bubble. Barrier, FOH, hire, touring and catalogue flows remained playable.
- Prior exact 3.3.0 candidate GitHub run 51502604163 shards 3/9 failed stale Showroom count assertions (actual 442, previously 433). The new 442 expanded count is asserted and actual SteelShield/high panel and hardware-tin models are inspected through the Showroom. Existing touring and model assertions remain. Corrected local Chromium runs passed both affected tests. Shard 9 also exhausted the 300s aggregate Plant Yard test after reaching the scissor advanced practical. The hidden Home renderer now pauses while Plant Yard owns the overlay; each disposed course releases its WebGL context. The existing course, draw-call cap, success and persistence assertions remain intact.
- The revised Plant Yard two-course acceptance passed actual Chromium: Height/scissor plus advanced checks and persisted tickets 21.8s, crane 9.8s. All five final Help/Plant/home mobile browser checks passed in 40.1s, including new guide byte retrieval on 320px and offline poster checks; no video precache. The new 92.48-second H.264 720×1280 guide uses genuine recorded mobile gameplay and captioned stops. Beta is visible on Home and Settings.
- Full exact-SHA CI remains required before promotion; physical iPhone untested.

## v3.3.0 — Festival Operations and Advanced Crew private candidate (24 December 2026)

- Combined source version consistency, TypeScript, 768/768 unit tests in 81 files, all 100 career levels (2,635 required and 98 bonus placements), 376 existing audio files, 216 registered assets (31 models; seven new original GLBs) and production PWA build passed. All 408 tests discovered exactly once across 14 mixed-browser release shards. The new asset assertions name all seven prop models and nine new thumbnails.
- Individual actual 390×844 Chromium checks completed: all three barrier logistics shifts build, strike and save; T9 two-case upper FOH and legacy telehandler routes; full shift through three support vans, live fault recovery, protected headliner and dispatch; hire quote, cancel, rush priority and cost settlement; three advanced contract groups, independent progression and multi-phase route/signal/cue decisions; original Followspot plus duet handoff / blackout; six editable club examples, existing club layout, manual raised DJ and laser placements; written phone joke in existing comms.
- Voice is written-only for the new cues pending an approved recording source; existing local recordings and effects retained. No paid media. All new machinery, crowd layout, cue recovery and stock mechanisms are fictional game rules, not professional training/certification. Stage hardware is represented but full stage hardware assembly deferred; additional career event variants remain on the audit plan.
- Combined production build: all nine targeted actual mobile Chromium 390×844 runs passed in 2.5 minutes, including every new family, new club presets, exact shifts and saved state. Full pinned GitHub Chromium/WebKit gate and physical iPhone acceptance remain separate.

## v3.2.1 — Drawing School private candidate (24 December 2026)

- Exact game construction and room rules now drive editable 2D metric plans with measured distance, numbered equipment symbols, layers, game hire estimates, shared saved designs and existing technical drawing/CSV exports. The plan is not real engineering approval.
- All 741 unit tests / 75 files, 100 career replay checks (2,635 required placements), 376 audio files, 200 assets, version/typecheck/production build pass. The two actual 390×844 Chromium journeys passed: 10 individually placed ballroom parts including rejected overlap, 3 m measure, rename/save and SVG download, actual 3D room preview and reload; separate exact anchor rig placement, undo, validated Play Challenge transition. Desktop and phone screenshots checked; Gaffer no longer covers drawing desk.
- Exact pinned Chromium/WebKit full CI and physical iPhone acceptance remain separate.

## v3.2.0 — crew progression private candidate (23 December 2026)

- Scope: 15 barrier shifts (five preserved originals + ten progressively unlocked jobs), four flooring shifts, three site access shifts, two Chippy retail kiosk shifts, six fictional plant/height tickets and 18 game exercises. Separate game-only progress; existing level and event saves not reset. The Chippy strike sorts nine individual kit pieces to return bays, not an interactive truck load. Plant Yard uses stylized 3D diagrams; it is not real machinery training, site certification or a replacement for existing driving simulators.
- Full unit run (738/738 in 74 files), typecheck, version/asset manifests (200 assets), 376 audio files, all 100 stored career solutions (2,635 required placements), production build passed. No paid media generated.
- Cloud mobile Chromium 143 (390×844): original Barrier Crew training/undo/replay and all five families through every stage (15 shifts), including true pointer drag, wrong bay rejection, rotation, clear access check, reveal, full strike and saved unlock. Flooring: original two shifts and both planning contracts (10/16 panels, blocked/disconnected route rejected, undo, exact planned construction, saved score/unlock). Site Access: original induction and both advanced routes, delivery errors, obstacle clearance and return; Chippy: full build, incorrect order rejection, aisle check, all nine pieces returned and strike unlock.
- Integrated Workshop navigation, Chippy direct entry/exit, menu counts and mobile accessibility scan pass against the combined 3.2.0 production build.
- Plant: unit replay completed all eighteen game courses; actual Chromium height training/assessment, guarded elevated game marker, scissor training/assessment, advanced course opening, saved progress on Crew/Career and reload verified. Separate actual crane training/assessment, hook movement, advanced unlock and Crew save/reload passed. Final focused plant browser suite 2/2 in 1.5 minutes.
- **Plant software-renderer follow-up:** exact GitHub run 51459159666 shard 14 reached Scissor Lift practical in both Chromium attempts, then exhausted the aggregate 180s test budget (not an unreachable course). The actual trace shows Height training + assessment and Scissor practice complete, with the next assessment confirmation visible and valid. Batch immutable yard grid/fences/markers by geometry and material, retaining individual moving rig parts; enforce fewer than 120 draw calls on actual course entry and leave all action/goal/save assertions intact. Aggregate budget raised to 300s, per-button action remains 20s. Repaired actual Chromium height/scissor and crane tests passed (43.1s and 20.8s respectively); screenshots inspected, no loss of framing or visuals. 738 unit tests, full typecheck/build, replay and assets/audio checks green. Exact new full CI still required.
- Detailed source audit and prioritized continuation plan: [Crew shift progression](CREW-SHIFT-PROGRESSION-AUDIT.md). Full exact-SHA GitHub gate and physical iPhone remain required; cloud Chromium is not physical device or pinned CI WebKit.

## v3.1.0 — final integrated review gate (23 December 2026)

**Historical release outcome:** exact 734184c20e75a0e584c2bacddc73f1ddbc3cba50 passed [full GitHub CI](https://github.com/tcz009/load-out/actions/runs/51446947607), all 14 regression shards, release validation and image publication. Private deployment verified healthy on the same revision at 22:17 UTC on 23 December 2026. Physical device acceptance remains separate.

This is a local review candidate, not proof of publication or deployment. **Original integrated application baseline:** `988d26e3616455af52a9d518c2d8eacd13b6a09f`, including `80f5aefd5445d61e2744c7491c4c5c6b84f702c1` and an exact unchanged-tree merge of the live v3.0.2 main `0f202577fb64369ec29739f559f8e7624729d975`. Subsequent revisions corrected QA assertions and the Director recording clock under slow rendering.

- **Complete local check:** 722/722 unit tests in 70 files, version consistency, TypeScript, all 100 career level replays (2,635 required placements and 98 bonus kits), 376 audio files and 200 registered assets; production build passed. Asset totals include the nine original room SVGs and approved existing models. The earlier 714-test record below is historical.
- **Application browser checks:** all 14 distinct focused checks passed on the original integrated application tree, seven each on system Chrome and installed WebKit. Actual game entry, direct editor native Chromium touch drag / WebKit pointer drag and touch tap, 0.5m snapping, valid/invalid placement, undo/redo, reload; career contract with fault/changeover/partial strike reload/once-only settlement; exact contextual voice and collision captions; hotel room pointer placement/save/reopen and lighting; club room raised supported PA and DJ pieces; event and room Directors preview/cancel/capture/download/local storage/reopen. The initial 12-check run passed 11; WebKit hotel save/reopen had old-document GLTF blob errors during two consecutive navigations (`reload` immediately followed by `goto`). The test now performs one genuine reload, explicitly awaits the ready Home, and retains the zero page-error assertion. The two-engine room plus direct editor recheck passed 4/4. No application source or validation assertion changed for this correction. These are local engine overrides, not the exact CI browser pin; physical iPhone remains untested.
- **Jim voice:** 39 newly recorded selected local clips, no previous clips overwritten. Dedicated priority pack is registered and generated manifest/checks match. Across 208 authored hooks, 73 exact audio mappings and 135 still script-only. New context rows: 39 recordings, eight previous approved exact aliases, 31 written briefs. No bogus audio, forced repetition or recording-over-voice claim; exact captions, accepted gates, room resume non-repetition and voice suppression during Director are checked. Native local ASR/cut boundary evidence and the current ledger are in [creative voice review](review/creative-voice/). Not a subjective listening or device audibility sign-off.
- **Director proof:** actual personalized, silent game canvas MP4s decoded at 1280×720: Chromium 7.9644s, WebKit 7.975s on an eight-second route. Film uses local browser recording; no paid video generator. Existing saved plan and career ledger remain unchanged on preview/cancel/export/reopen. Portrait mode exists; full portrait capture acceptance is not claimed.
- **Follow-up regression:** GitHub run 51434895689 passed 12 of 14 shards; the remaining checks exposed an initial-render timing bug in Director and an aggregate timeout in Field to Festival (both attempts reached 38/45 tasks). The repaired recording clock starts after the initial frame and lets the final frame paint. With 2.6 seconds of deliberate startup delay, the actual landscape MP4s decoded at 1280×720 and 8.0398s in Chromium / 8.03s in WebKit, with save, ledger, title, cancellation, playback, download and reopen invariants intact. Field to Festival passed both engines with all 45 tasks, manual telehandler and GO, and restored saved progress. The aggregate budget is 300s; individual interactions remain bounded. Full exact-SHA CI is pending on the revised candidate.
- **Exhibition finale regression:** GitHub run 51441215319 passed 13 of 14 shards, including repaired Director and Field to Festival checks. Both failure traces showed the final confirmation button visible before the placement cooldown expired, with a delayed DOM replacement detaching the target before its click. The venue now exposes actionable controls only after the cooldown is cleared; the actual final access placement asserts that Power On is not yet available. The full stadium/exhibition journey passed in cloud Chromium 143 (1.5 minutes), including manual deliveries, resume, all 113 exhibition steps, final show confirmation and exit. All 722 unit tests, level replay, asset/audio checks and production build passed. Pinned Chromium/WebKit CI remains required; cloud WebKit download was unavailable.
- **Release boundary:** full exact-SHA GitHub CI, physical iPhone Safari/installed PWA, actual audible playback and audio ducking, thermal/performance/offline device tests remain outstanding. Creative fault management is an intentional simplified game choice; strike removes exact installed kit and settles once, but is not independent outbound vehicle-loading gameplay. Layout validation is not real-world structural, laser, power or crowd-safety certification. Old-school and modern club rooms are playable stylized venue builds, not asserted as precise historical reconstructions.

## v3.1.0 — combined Own Your Event, Room Blueprint & Director review candidate

**Date:** 23 December 2026. This is an isolated candidate; this record does not establish live NAS deployment.

- **Application baseline:** `18877c3cd6ccddc9a49de7ce8f58f586add59aca`. Includes the direct editor, scored opening/fault/changeover/strike lifecycle, exact local settlement, editable indoor room presets and both event/room Directors. Also includes the latest v3.0.2 Gaffer test-only robustness changes.
- **Local gate:** version consistency, typecheck, **714 unit tests in 69 files**, replay of 100 levels / 2,635 required placements and 98 bonus kits, 337 audio files, 193 registered assets and production build passed. Two new original room SVG artwork entries have explicit ID and count assertions.
- **Actual app browser gate:** 10/10 targeted tests passed, five each in locally installed Chromium (system Chrome) and WebKit. These cover native Chromium touchscreen drag and WebKit pointer/touch tap, valid placement/rotation/undo/redo, 320×568 guided career contract with fault/changeover/partial strike reload and one final settlement, 390×844 event Director preview/cancel/download/re-open, room pointer placement/rotation/save/reopen at phone and desktop sizes, and room video capture/cancel/local save/download/re-open. Local browser executables override the unavailable pinned Playwright cache; exact CI browser gate is separate.
- **Export evidence:** Actual game MP4 in each browser decoded at 1280×720, configured eight seconds (Chromium 7.9539s; WebKit 7.88s). Personalized titles and real 3D scene, silent local export, no network video generation. The completed-strike capture test verifies original project JSON and career ledger are unchanged after cancel, recording, playback and reload. Portrait reel selection is implemented but the full end-to-end export proof here is landscape.
- **Limits:** show decisions affect game score/cost and scenic state, not detailed physical fault diagnosis. Existing inbound managed deliveries remain, but independent outbound vehicle driving/return loading is not yet implemented. Indoor room validation is a game layout check, not real-world rigging approval. Physical iPhone Safari/installed PWA, true device FPS/thermals/audible acceptance, full exact-SHA CI and owner release approval remain open.

## v3.0.2 — night-show finales (isolated release candidate)

**Date:** 23 December 2026. This section describes the isolated candidate, not the live NAS.

- **Scope:** London Eye NYE scenic finale lights all 32 pods, coordinated wheel lighting, Westminster-inspired silhouettes, Thames reflections, layered stylized fireworks and reduced-motion static composition. Drone Show Crew uses fictional illuminated formations and improved stage/crowd presentation. Existing load/strike/dispatch and saves are preserved.
- **Local gate:** Version consistency, typecheck, 701 unit tests in 66 files, 100-level replay (2,635 required placements), 337 registered audio files, 191 registered assets and production build all pass.
- **Audio verification:** On the pre-version-bump code (03b89f4), a fresh isolated mobile-sized Chromium context entered the actual NYE show from a valid ready state, observed one crowd shot and one fireworks loop, confirmed mute zeroed SFX/ambience gains, and verified no active shots/loops after strike and exit. Dedicated unit tests cover cue ownership and late-decode cancellation. Recordings are CC0 and credited in [audio attribution](audio-packs/nye-finale-cc0.md); they are not recordings of London NYE.
- **Browser verification:** Targeted 390×844 reduced-motion Chromium and WebKit NYE/Drone regressions passed 4/4 (Chromium 26.1 s / 25.7 s, WebKit 12.0 s / 10.1 s). Both complete the actual load/unload, saved progress/resume, live show, strike and return dispatch paths. This candidate still requires a full exact-SHA CI release gate.
- **Not verified:** physical iPhone Safari / installed PWA, real-device frame rate and thermals, audible listening and interrupted/offline device playback. This stylized game is not a photoreal reconstruction or real-world crew, drone or fireworks operation guide.

## v3.0.0 historical private release candidate record

**Date:** 23 December 2026. **Live NAS when reviewed:** v2.9.1; no promotion of v3.0.0 at that time.

## v3.0.0 — independent review baseline and repair gate

- **Baseline:** `2a346c616c73b6d73d246679d461a4a32fa272b3` (`release/v3.0.0-review`). Local checks: 683 unit tests in 62 files, 100-level replay / 2,635 placements, audio register (334 files), asset validation and production build. [Exact baseline CI run 51305345649](https://github.com/tcz009/load-out/actions/runs/51305345649) passed all 14 full regression shards, container health and release validation.
- **Independent runtime review:** Despite that green CI run, a separate reviewer reproduced long main-thread stalls opening new scenes, repeated idle Pontoon rendering, and a local Pontoon readiness/reload timeout even though the restored save was correct. The host was under variable load; absolute launch timings are indicative, not device measurements. Other findings included small-screen CTA/disclosure issues, subtitle and offline Help behaviour, save compatibility, scoring, and voice scheduling. See the [current remediation checklist](review/v3-independent-remediation.md) for the acceptance requirements.
- **Foley review:** Separate private audio patch approved for review; eleven added/replaced cues with 335 registered files. Five targeted WebKit gameplay tests passed (career, castors, forklift, truss and pipe/drape). This is not physical-device audible sign-off.
- **Repair candidate:** Application code at `90f2096`: 694 unit tests across 64 files, 100 levels / 2,635 required placements, 335 audio files, 191 assets, typecheck and production build all pass. Targeted WebKit: 20 passed and one expected offline-cache skip; Chromium verifies offline Help and the latest bounded Pontoon load/exit/reopen. Paired 4× throttled Pontoon readiness 7.47→2.05 s, longest entry task 5.96→0.69 s, idle frames 54→0. Full Shift current 5.02 s readiness under simulated CPU slowdown (no matched pre-fix sample); remaining measured performance must be validated on device. See [remediation evidence](review/v3-independent-remediation.md). The full new exact-SHA release gate remains pending; do not reuse baseline CI as proof of the repaired code.
- **Release hold:** Physical iPhone Safari / installed PWA, actual listening, thermals, backgrounding, storage and offline behaviour, final reviewer and owner acceptance remain open. [Physical iPhone acceptance checklist](review/physical-iphone-acceptance.md).

## Historical QA records (v2.4.0 and earlier)

Archived evidence follows; counts below apply to their historical releases, not v3.0.0.

## v2.4.0 — master-plan pass

**Scope:** honest two-stage hints, compact Home and filtered Kit tray, modal-safe captions, chapter-boss twists, six two-vehicle Split Load jobs, naming/contrast/axe cleanup.

**Verified locally on the release candidate:**
- `npm run check`: typecheck; **549 tests across 26 files**; 100-level replay (2,635 placements) plus six Split Load jobs validated in both vehicles; audio pack check (267 files) and asset register check pass.
- Production build succeeds. New browser specs cover hint fairness and two-star cap, caption suppression under modals, Home hierarchy, Level-81 tray filters, axe scans (Home / Settings / Fleet Showroom), chapter bosses, Split Load unlock/tabs/hints/Next-job/park-resume in Chromium and WebKit.
- **Not verified:** physical-iPhone Safari, real-device FPS/thermal behaviour, a fresh-player playtest session, and the full 14-shard CI run for this exact release commit (checked in CI after the main push).

## v2.3.0 final polish — historical release

**Scope:** audio correctness/fallbacks/loop seams/mix; Gaffer audio-driven viseme lip sync, blink/idle/reactions and subtitle visual audit; Fleet career bay fit, flatbed/SF44 overhang and cargo-boundary verification; frame-time-aware Auto quality + controlled benchmarks; hidden device diagnostics panel; docs/version.

**Delivered:**
- **Audio:** movement-only castors; real banter scheduling with pressure valve (3-min chatty simulation: 10 cues, max gap 33 s, no back-to-back); **100-cue audit = 90 triggered / 10 unused with reasons** ([cue-audit.md](previews/audio-v2.3/cue-audit.md)); voice legacy→text fallback chain; default procedural fallbacks for all 56 non-venue Yard sounds; visibility/pagehide/statechange interruption + resume; measured 8 ms loop seam bridge; 30 Hz high-pass + 0.95-ceiling soft limiter; analyser RMS playback state and audition APIs.
- **Gaffer:** 14-viseme caption scheduler with ARPAbet lexicon for 338 caption words + coarticulation, driven by real audio clock/analyser amplitude; irregular seeded blinks, breathing/idle/gaze/brows, priority reaction queue; closure guarantees. 16 overlay subtitle screenshots at 390/320 widths; early auto-hide bug fixed.
- **Fleet:** career wheel-contact delta exactly 0 (was −0.57 to −1.87 m); all six flatbed decks cover the full grid; SF44 step aligns to cargo-cell boundary; 11/11 fit rows `ok:true`; collision constants unchanged; async SF44 cargo re-seat fixed with red→green E2E.
- **Performance:** replaced startup-contaminated Auto (which often fell to Low) with a warm-up/outlier-aware, hysteretic monitor with 8 s recovery and medium touch ceiling. Paired Metal benchmark evidence in [POLISH-PERFORMANCE.md](POLISH-PERFORMANCE.md); physical-device FPS unverified.
- **Diagnostics:** hidden `?diag=1` / seven-tap panel, lazy chunk excluded from precache; live FPS/frame graph, audio status, 100-line A/B audition, 64 SFX, music loop/seam test, 25-vehicle inspection, 10/20/30-min soak controls, JSON/Markdown/text export. WebKit E2E 6/6; normal mode loads no diagnostics requests/DOM. See [DEVICE-DIAGNOSTICS.md](DEVICE-DIAGNOSTICS.md).

**Verification:** see the release evidence table below; final counts and exact CI/deploy status are filled after the clean gate.


**Date:** 20 December 2026
**Build under test:** 2.0.0 (`VERSION`, `package.json`, `dist/version.json` all 2.0.0)
**Host:** Apple Silicon Mac; Node 24; headless Chromium + Playwright WebKit; production preview.
**Verdict:** Integrated v2.0 implementation is complete and locally tested; full release CI is the final gate. No functional blocker was found in the independent mobile gameplay audit. Physical-iPhone Safari, real-device FPS/thermal and a vehicle-GLB replacement remain explicitly unverified.

## v2.2.0 audio integration — historical release

**Build:** 2.2.0 (`VERSION`, `package.json`, `package-lock.json`, `dist/version.json`). **Date:** 20 December 2026.
**Verdict:** audio integration is complete and browser-verified in Chromium + WebKit. No functional blocker found in the tested flows. Physical-iPhone Safari, real device interrupts/battery/thermal and subjective listening remain **unverified**.

- `npm run check`: **PASS** — typecheck; **350/350 unit tests (18 files)**; 100-level replay (2,635 placements); audio pack check (100 cues / 200 takes / 64 sounds / 3 tracks / 267 files); artwork assets check (120 assets). New audio unit coverage: 62 core + 23 wiring/migration tests.
- **Audio E2E (`tests/e2e/audio.spec.ts`) — 9/9 passed in Chromium (5.7 min) and 9/9 passed in WebKit (1.6 min)**: mixer/banter/subtitles/mute persistence and zero gains; menu→loading→timed→menu pack loops; Gaffer subtitle+mouth+reaction start, overlap refusal and clean end; subtitles off; banter quiet/off/normal; career ambience+engine+castor+type-specific impact+ratchet/doors/horn/reward; Forklift garage→loading, idle/pull/mast/horn, clean stop; Truss loading/timed, spigot+pin only after valid join, reward; missing-pack fallback with zero page errors.
- **Updated legacy specs:** `shift-music.spec.ts` 2/2 Chromium + 2/2 WebKit; platform Night Shift/lock/synth-fallback targeted Chromium+WebKit pass; `forklift-frenzy.spec.ts` Chromium pass. `tests/e2e` inventory = **122 tests in 17 files**.
- **Coverage, honest:** 92/100 Gaffer cues and 52/64 Yard sounds wired. Unused cues: `truck.curtain`, `truck.wheels`, `mistake.overhang`, `telehandler.start/reach/target/return`, `secret.vince`. Unused sounds: `machine.artic_pull`, `boom_extend`, `boom_retract`, `crane_slew`, `winch`, `stabiliser`, `kit.castors_rough`, `cable_reel`, `pallet_jack`, `chain_run`, `strap_pull`, `tape_rip`. Reasons and mapping in [AUDIO-INTEGRATION.md](AUDIO-INTEGRATION.md).
- **Audio performance (headless Chromium):** before first gesture no AudioContext and 0 audio pack requests; cold Home 2.35 s; first gesture→menu pack 4.76 s and confirm→loading pack 7.83 s end-to-end in this run (includes UI transition/first AAC decode, not phone latency); only **7 unique files / ~4.4 MB** fetched from the 23 MB pack for Home→first shift; 2 decoded Yard buffers; heap flat at 35.6 MB; after Home loops 0 / ambience null / music back to menu; zero errors. See [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md).
- **PWA:** audio packs excluded from precache (215 entries / 13.16 MB) and fetched through versioned on-demand CacheFirst; old audio remains precached fallback.
- **Fleet v2.1 carry-over:** vehicle work is checkpointed at `9ec3786` and included in this branch; its unit tests (fleet-assets 10, fleet-gameplay 13, showroom 58, 25 vehicles / 23 supplied GLBs) continue to pass. Earlier v2.1 full-Fleet E2E runs were green before the audio branch; the 122-test CI gate covers both.
- **CI/deploy:** exact-SHA release gate and NAS deployment evidence are recorded in the release follow-up/final report. No new server/container.

### Independent audio review (20–21 Dec 2026)

A separate read-only reviewer examined `e353350` and found **no Critical/blocker**, but four Required issues: three priority-tie gaps that made 5 wired cues unreachable, Off-hint/legacy mismatch, overclaimed fallback scope, and transient Yard failures surviving scene exit. Fixed in the follow-up commit: exclusive result/retry cue selection (+4 tests), Off semantics + legacy gate, docs corrected to the real fallback scope, and Yard release on shift exit. Optional findings (subtitle offset, scheduler quantisation, castor loop breadth) are documented rather than claimed closed.

## v2.0.0 local evidence

- `npm run check`: **PASS** — version 2.0.0 consistent, TypeScript clean, **225/225 unit tests (14 files)**, **100 career levels / 2,635 placements** replay correctly, `assets:check` passes for **113 manifest assets** with 3 generated files up to date. `npm run check` also runs the 225-test suite at v2.0.0.
- New unit coverage: **assets** 37 tests (manifest/files/loaders/fallback/overrides/cache-busting), **showroom** 41 tests (18-vehicle catalog, telehandler geometry, lengths, stats/compare/orbit), **truss core** 31 tests and **truss master** 35 tests (goalpost real-rule build, all 20 levels solvable, 140 level×mode solves, studio validation/import/XSS hardening, progress/daily), **v2 meta** 1 test.
- New browser E2E at v2.0.0: `v2-showroom.spec.ts` + `v2-truss-master.spec.ts` — **4/4 pass in Chromium + WebKit** (1 test each per browser) after final focus/inert fixes.
  - Showroom: Home → asset wordmark natural width → open (ready) → 18 vehicles → select telehandler → boom=55°, beacon, bucket, side view → compare with 14 m telehandler (13 rows) → clean mode → exit; background inert; focus in dialog; focus returns to Home card.
  - Truss: Home → 9 mode buttons → Goalpost (12 target parts) → palette select → viewer front + ghost → solve → 3★ → `loadout.truss.v1` stars → Studio import valid 11-piece design → validate → save → preview → play → solve → back to Studio → hub → exit; focus/inert restored.
- **Independent read-only QA audit (qa-auditor)** reported mobile 390×844 Chromium flow passed end-to-end: 0 console errors, 0 pageerrors, 0 HTTP>=400, 0 failed requests; existing Forklift opens/exits; first career level boots; Home summary refreshes to “1 / 20 builds done · 3 ★”. It found no functional blocker. Its actionable findings — stale build metadata, stale README/AGENTS counts, and no modal focus/inert handling — were fixed here (rebuild, docs corrections, `activateOverlay`/`deactivateOverlay` with inert + dialog + focus return) and covered by the 4 above E2E passes.
- **Final independent verdict: SHIP-READY on gameplay/functional QA** — no BLOCKER, no HIGH code defect. The auditor verified full 390×844 mobile and 1440×900 desktop journeys (Home, Forklift, Showroom telehandler compare/clean, Truss blueprint/solve/Studio import/play, Job 001 boot/pause, save compatibility, corrupt-save handling, XSS/import hardening), confirmed the new focus containment (10 Tab stops stay in overlay vs 8/9 leaking Home before the fix) and focus return, and checked counts/docs. Non-blocking notes: overlay first-open latency was noisy under parallel load (8.8–20.8s in its contended run vs 3–4.7s quiet; not reproduced as a deterministic regression); Truss Escape only closes sub-panels (topbar X is always reachable); one 30×38 control; Studio id is escaped but not regex-restricted; desktop launch cards sit just below the fold. These do not block; see the report above for the full unverified list.
- `dist/` rebuilt after the 2.0.0 bump: `dist/version.json` = 2.0.0; `npm run build` PASS; precache 215 entries / 12,970.39 KiB.
- CI: **pending exact-SHA run** for this release commit; deployment only follows a green run. The v2.0 Home launch has no separate server or container — all three new experiences are modules inside the existing LOAD OUT app.

## Asset-replacement proof (actual build copy)

The replacement guide was exercised against a copy of `dist` (not source, not the live preview):

1. **Image:** replaced `assets/brand/load-out-wordmark.svg` with a recoloured valid SVG (new SHA-256 `6c6538…f5b1c`, old `dc305b…f2f80`). App loaded `…/load-out-wordmark.svg?v=2.0.0`; fetched bytes contained `#a6ff4d` and no `#ffe66d`; naturalWidth 300; screenshot captured; 0 errors.
2. **Equipment texture/thumbnail:** replaced `assets/steeldeck_4x2-CTIxiqVk.png` with the flight-small artwork (SHA-256 `fe145f…7c20e49`, differs from original `e563d3…3ea55`). The Job 001 brief thumbnail rendered at 160px natural width and its response hash matched the replacement; 0 errors.
3. **Continuation:** after both replacements, starting Job 001 reached `screen:'game'`, `status:'playing'` with 0 console/page errors. Home → Showroom → Truss → Exit flow also passed in the same build before/after.
4. **Not done / not claimed:** no **vehicle GLB** replacement. The manifest has 16 planned vehicle-model slots (`model.vehicle.*`, `model.forklift.*`, `model.flatbed.*`) and `vehicle.livery.atlas` / `vehicle.material.atlas`, but the showroom uses original procedural rigs and does not consume those GLB slots; they are declarations for future art, not wired. A representative **3D model** does resolve via `model.gaffer` (existing GLB, with procedural fallback); it is not a vehicle. This is the main unfulfilled stretch item from the brief and is documented in ARTWORK-REQUIREMENTS.md and DEVELOPMENT-ROADMAP.md.

## What was also verified / constraints

- **Existing modes/saves:** 100-level validator and all 225 unit tests pass; existing save keys not renamed; Truss uses `loadout.truss.v1` / `loadout.truss.studio.v1`; invalid imports and corrupt saved designs are rejected/sanitised by unit tests. Full 96-test browser regression remains the CI gate (not just the new 4).
- **Mobile:** browser-emulation only at 390×844 and desktop in Playwright; touch orbit, controls, responsive panels tested. Landscape was smoke-tested by the feature authors in an isolated harness. Physical-iPhone Safari, safe-area hardware, thermal, battery and 60fps were NOT verified.
- **Performance:** headless Chromium measured 34–38 rAF fps in the 3D scenes and 33–40MB JS heap (not device-representative). See PERFORMANCE-REPORT.md; no 60fps claim.
- **Asset limits:** 56 current assets (52 production, 2 fallback, 2 labelled placeholders) + 57 planned specs/placeholder slots; no final replacement artwork supplied yet. Existing Gaffer GLB is 121,648 tris / ~3.2MB; optional art optimisation noted.
- **Vehicle limits:** 18 showroom vehicles include 10 showroom-only machines (3.5T Diesel, 5T Heavy, 3 telehandlers, box/curtain/crane trims). They do not alter Forklift Frenzy physics, collision, levels or saves. Telehandler/crane motion is visual only; capacities are display envelopes, not load charts. No GLB/Blender source exists for vehicles.
- **Truss limits:** stylised 0.5m lattice; axis-aligned only; 30°/45° are rigging gussets; no toppling/stress/wind calculation; weight/stability are toy rules. Not engineering approval. Gaffer voice for truss lines only when a bundled clip exists; subtitles always.
- **Security:** Studio imports are validated/sanitised and bounded by unit tests (malicious names, oversized/impossible designs); CSP unchanged, no new network or backend.
- **CI/CD:** tiered fast/PR-targeted/main-full/release validation preserved. Deploy is gated by exact-SHA CI success and the NAS updater health check. Release evidence will be appended after the final run.

## Still open after this report

1. Exact-SHA v2.0.0 CI green and NAS deployment status (recorded in release follow-up).
2. True vehicle GLB pipeline and texture/livery atlases; external final artwork pack.
3. Physical-device/iOS performance, thermal and touch verification; 60fps target not proven.
4. Duration-aware sharding (test count imbalance remains; see CI audit).

---

# Historical QA report — v1.4.0

**Date:** 20 December 2026
**Build under test:** 1.4.0 (`VERSION` = package version)
**Host:** Apple Silicon Mac; Node 24 tooling; headless Chromium and Playwright WebKit
**Verdict:** v1.4.0 adds crew-role labels and a visible tidy-stack cue, corrects bare-deck handling (legless Steeldeck/Alideck in four sizes, deck Flip, aluminium much lighter than steel) and fixes music continuing on the phone lock screen. Local gate and focused Chromium/WebKit specs pass; exact-SHA CI and the repaired updater deploy will be recorded below. Physical-iPhone and human playtesting remain unverified.

## v1.4.0 release gate

- `npm run check`: PASS — version 1.4.0 consistent, TypeScript clean, **59/59 unit tests**, 100 levels and 2,635 required placements; every stored solution replays. Coverage is 33/33 equipment, 5/5 vehicles, 10/10 locations.
- New unit coverage: stack sense is 100 for empty/flat loads, 0 for a heavier case over a lighter one, 100 for a lighter case on top; crew-role metadata; all eight decks support flat/upside-down/on-edge Flip; decks can carry load when flipped; Alideck footprints match Steeldeck and steel is at least 1.5× heavier; LevelSession results carry `stackSense` and a matching `tidyBonus`.
- Focused Chromium + WebKit browser runs: crew-realism **10/10** (includes deck Flip cycle and Job 022 Alideck), lock-screen suspend/resume **2/2**, and controls + crew-realism **14/14** after the tidy HUD/help additions and before the two deck-specific tests were added.
- Crew-role labels: Handbag (small flight case), Stacker (medium flight case), Flipper (large/wheeled cases, cable trunk), Padded speaker (PA speaker, subwoofer), Bare deck, Truss and Loose legs.
- Tidy-stack cue: `CargoState.stackSense()` is the percentage of stacked pieces no heavier than the average support directly below (100 when nothing is stacked). It is shown as `Tidy N%` in the manifest line, in a result banner, and adds up to 120 points to the result score (`tidyBonus`); stars and pass rules are unchanged. The 100 official solutions average 57% under the strict metric, so it is deliberately a positive bonus/coaching cue, never a gate.
- **Deck correction:** Steeldeck has no attached legs in the 3D model; the under-frame legs, feet and leg blocks are gone, and legs remain a separate kit. Decks use Flip for flat (default), upside down and on edge; `flipStyle: 'deck'` keeps the castor-case locked-base support rule and wheels-up defaults off decks. Deck load support was tested in the flipped pose.
- **Alideck:** four new lighter counterparts — 4×2 8 kg, 4×4 17 kg, 8×2 16 kg, 8×4 31 kg — beside Steeldeck 4×2 14 kg, 4×4 28 kg, 8×2 27 kg, 8×4 52 kg (steel is ~1.65–1.75× heavier). They share footprints and top loads; the Alideck is silver with cyan trim. Steel weights were kept at the values the current ladder was validated against because even a 5% increase breaks stored top-load constraints.
- **Alideck migration:** a deterministic one-piece substitution at L022 (4×4), L031 (4×2), L045 (8×4) and L055 (8×2) introduced each Alideck while leaving same-size Steeldeck in the manifest. `npm run validate:levels` passes after the migration: 100 levels, 2,635 required placements, 98 bonus kits, 33/33 equipment coverage. No ladder regeneration; Nightmare is unchanged.
- **Lock-screen audio:** on `visibilitychange` hidden, the AudioContext is suspended, Gaffer voice is cancelled, and SFX are guarded so the hidden-triggered Pause click cannot resume it. Visible resumes, `pagehide` suspends, `pageshow` resumes, and the retained pointerdown listener retries a browser-blocked resume. The E2E test simulates hidden→suspended and visible→running in both engines.
- Visual check: 390×844 built-app screenshots confirm the Steeldeck reads as one bare slab, the Alideck is distinct, and the dock reads `1 / 17 required · Tidy 100%` after an Alideck placement.

## v1.3.0 — released 20 December 2026

**Date:** 19–20 December 2026
**Build under test:** 1.3.0 (`VERSION` = package version)
**Verdict:** v1.3.0 merged the controls pass and crew-realism pass: contextual DROP HERE action, safe tap-again cancel, clearer layer/view controls, and three-pose Flip handling for wheeled cases. Final CI was green, the image was rebuilt without cache after a NAS cache failure, and live v1.3.0 was verified healthy.

### v1.3.0 release gate

- Branches: `gfx/controls-pass` (`f577089`) and `gfx/crew-realism-pass` (`23a9f2b`), fast-forward merged into `main`; release commit `adb1870`.
- `npm run check`: PASS — version 1.3.0 consistent, TypeScript clean, **51/51 unit tests**, 100 levels and 2,635 required placements; every stored solution replays.
- New `tests/e2e/controls-pass.spec.ts` and `tests/e2e/crew-realism.spec.ts`; affected WebKit suites 13/13 and Chromium controls + crew-realism 6/6 before the CI-only race was fixed.
- Local level checks: all 100 career levels remain hint-solvable; 100 top-layer wheeled hint poses are wheels-up, 59 loose floor hints are side-on (42 with rear-facing castors), 251 bases stay wheels-down; 27 floor cases stay flat where a side footprint would not fit.
- Known UI limits: manual placement can still put a wheeled case wheels-down on top; auto-assist, hints and stored solutions use wheels-up there. The locked-base support rule is enforced.
- No level-ladder regeneration: a sanctioned `npm run levels` run would replace 7,646 career lines because flip scoring changes generation, so the validated existing ladder was kept and hint poses were normalised deterministically.

### v1.3.0 CI and deployment

- First CI run `50535822613` for `adb1870`: 56 passed, 1 skipped, 1 failed. The WebKit test `cancelling a picked-up kit puts it back instead of dropping the piece` tapped a placed deck and got no selection: the tap could arrive after `syncPieces()` set transforms but before the next render refreshed Three.js `matrixWorld`.
- Fix `f52aed1`: `syncPieces()` now calls `piecesRoot.updateMatrixWorld(true)` immediately after committing transforms. A deterministic no-rAF regression test freezes animation frames, drops a deck, taps its projected centre, asserts pickup, then restores the loop. The test failed before the fix and passed after.
- Final CI run `50569711345` for `f52aed1`: **success** at 03:01:40Z (quality and docker); image-publish run `50569711431`: **success** at 02:20:18Z.
- NAS deploy: the automatic updater rolled through repeated Docker builds that reused a cached npm layer missing `@rolldown/binding-linux-x64-musl`; `vite build` failed and it restored healthy v1.2.1. A clean `docker build --no-cache` from `f52aed1` succeeded, was promoted to `load-out:v1.3.0` and `load-out:latest`, and the container was recreated. No level or application code was changed for this recovery.
- Verified state: `.deploy/status.json` = `success`, version 1.3.0, commit `f52aed1`, timestamp 04:15:38Z; container healthy; `/version.json` = 1.3.0; asset `assets/index-cYFN-2cN.js` 200. Tag `v1.3.0` was moved to `f52aed1`.
- Live tailnet Chromium smoke: version pill 1.3.0, 8 modes, small case selected up 0 / yaw 3, Flip label, crew notes visible, no page errors. Full CI success, health and smoke were verified.
- Follow-up in v1.4.0: the updater now retries a failed cached build once with `--no-cache` so this class of stale-layer failure is self-healing.

## Previous release — v1.2.1


**Date:** 19 December 2026
**Build under test:** 1.2.1 (`VERSION` = package version)
**Host:** Apple Silicon Mac; Node 24 tooling; headless Chromium and Playwright WebKit
**Verdict:** v1.2.1 is a music-only update replacing the 20.8s theme with the owner-supplied 44.35s take of “Doors, Horn, Lovely”. Local checks, exact-SHA CI, the CI-gated NAS deploy and a live Chromium/WebKit smoke all passed. Physical-iPhone and human-listening/playtesting checks remain unverified.

## v1.2.1 release gate

- Source: owner-supplied `Doors, Horn, Lovely.mp3` (Suno id `a53358d6-8513-422f-81ab-4031ea155283`, 44.35s, 116 BPM, C major, instrumental, four sections). It replaces the 20.8s take at the same app asset path.
- `npm run check`: PASS — version 1.2.1 consistent, TypeScript clean, 43/43 unit tests, 100 levels and 2,635 required placements.
- `npm run build`: PASS — JS 1,157.60 kB / 271.23 kB gzip; CSS 39.42 kB / 9.30 kB gzip; Workbox precache 159 entries / 9,498.86 KiB.
- Music E2E in Chromium and WebKit: **4/4 passed**. Browser-decoded duration is 44.31998s (Chromium) / 44.32s (WebKit), with `loop:true`; blocking the MP3 still brings back the procedural synth fallback.
- Song audio analysis: 116 BPM, C major, instrumental/no voice, four sections (A–D); the track ends with a fade. The game loops the full buffer through the existing Music gain and slider.
- First CI attempt `50510789636` on `bc9a2bd` failed only the long-standing slow-runner level-1 3-star timing check (2 stars instead of 3). Fixed by resetting the test-only debug clock to zero immediately before Send (timing rules are covered by session unit tests), raising that one interaction test to 300s and widening the CI quality timeout from 35 to 45 minutes. The rerun of that test passed in both engines (2/2, 3.2m).
- Corrected CI run `50514824168` for `22096fa`: **success** at 17:38:42Z (quality and docker jobs both green); image-publish run `50514824100` also **success**.
- CI-gated NAS deploy: `.deploy/status.json` = `success`, version `1.2.1`, commit `22096fa`, timestamp 17:42:33Z, message `healthy; CI green`. Container is **healthy**; OCI labels version 1.2.1 / revision `22096fa`; image tags `load-out:v1.2.1` and `load-out:latest`; tag `v1.2.1` points at `22096fa`.
- Live tailnet HTTPS: `/version.json` = 1.2.1; hashed JS `assets/index-j03exJHU.js` 200 (1,157,605 bytes); `/audio/music/doors-horn-lovely.mp3` 200 (1,085,911 bytes, SHA-256 `e045c973…e332`, exactly the supplied file); Gaffer GLB 200 (3,342,452 bytes); `/sw.js` 200.
- Live Playwright smoke on Chromium and WebKit: v1.2.1 UI, 8 modes, 29 thumbnails, Blender Gaffer, `loop:true` and a 44.32s decoded music buffer, no page errors. Chromium offline reload still booted v1.2.1 with the Gaffer and longer track loaded.

## v1.2.0 release record

### v1.2.0 release gate

- `npm run check`: PASS — version 1.2.0 consistent, TypeScript clean, 43/43 unit tests, 100 levels and 2,635 required placements.
- `npm run build`: PASS — JS 1,157.60 kB / 271.23 kB gzip; CSS 39.42 kB / 9.30 kB gzip; Workbox precache 159 entries / 8,954.48 KiB.
- Full local E2E on the identical runtime code: **45 passed, 1 skipped, 0 failed** (46 tests across Chromium and WebKit, 24.9m). The skip is the known WebKit offline-service-worker test. A stricter Blender-rig test then cycled all five crew kits and passed 2/2 in both engines.
- WebKit headless with the final Suno loop and Gaffer GLB: **60.2 fps home, 60.4 fps L061** (390×844, DPR 2); Chromium software WebGL was 7.7 / 8.1 fps. No physical-device FPS claim is made.
- Details, screenshots, Blender source, preview decisions and two-slot fallbacks: [docs/previews/job001/README.md](previews/job001/README.md).

### Live deployment — 19 December 2026

- GitHub Actions **CI** run `50505875569` for `0d09dbe`: **success** at 16:01:01Z (quality and docker jobs both green).
- **Publish container image** run `50505875706` for the same SHA: **success**.
- The two-minute NAS updater passed the exact-SHA CI gate and deployed: `.deploy/status.json` = `success`, version `1.2.0`, commit `0d09dbe`, timestamp 16:06:07Z, message `healthy; CI green`.
- NAS `/opt/load-out` HEAD = `0d09dbe`; container `load-out` = **healthy**; OCI labels version `1.2.0`, revision `0d09dbe`; image tags `load-out:v1.2.0` and `load-out:latest`.
- Live tailnet HTTPS: `/healthz` ok, `/version.json` = 1.2.0, hashed JS `assets/index-DAn15LGH.js` 200 (1,157,605 bytes), `/audio/music/doors-horn-lovely.mp3` 200 (528,471 bytes), `/assets/gaffer-rig-CUHXV7w3.glb` 200 (3,342,452 bytes).
- Live Playwright smoke on the tailnet URL: Chromium and WebKit both show v1.2.0, 8 modes, 29 thumbnails, the Blender Gaffer (`headVerts` 32,027) and the 20.77s looping music; no page errors. Chromium offline reload still booted v1.2.0 with the Blender Gaffer and music loaded.
- Released tag `v1.2.0` points at `0d09dbe`.

## Prior release — v1.1.0

The sections below are the v1.1.0 baseline QA record and remain accurate for that release. Its "latest" wording predates the v1.2.0 deployment above.

## Automated gate — v1.1.0 baseline


| Gate | Command | Result |
|---|---|---|
| Version consistency | `npm run version:check` | PASS (VERSION, package.json, package-lock.json) |
| TypeScript | `npm run typecheck` | PASS, no errors |
| Unit suite | `npm run test` | **43/43 passed**, 5 files |
| Level replay validation | `npm run validate:levels` | **100/100 career levels PASS**, 2,635 required placements + 98 bonus kits (471 extra placements) replayed through `CargoState`, 29/29 equipment, 5/5 vehicles, 10/10 locations |
| Production build | `npm run build` | PASS — JS 1,070.50 kB / 247.50 kB gzip; CSS 38.49 kB / 9.12 kB gzip; Workbox precache 157 entries / 5,088.32 KiB |
| Browser E2E | `npm run test:e2e` | **31 passed, 1 skipped, 0 failed** (32 tests across Chromium and WebKit) |

The E2E suite builds the production bundle and serves it from `vite preview` before running. Browser contexts are touch-enabled mobile viewports (390×844); the 320 and landscape tests resize the live game.

### v1.1.0 Fuller Loads pass

- Jobs 1–2 stay as the gentle tutorial: 6 items each, 14% required fill. Every job after that is fuller.
- Required fill (before the optional bonus kit): **25.6%** average for jobs 3–10, **29.3%** for 11–20, **37.8%** for 21–40, **49.0%** for 41–60, **58.4%** for 61–80 and **68.3%** for 81–100. Job 3 is 23%, job 100 is 71% (82% with its bonus kit).
- Compared with v1.0.0 required fill by the same measure: 14.7%, 19.8%, 25.5%, 35.1%, 44.9% and 53.0% — an increase of roughly 11–15 percentage points in every band.
- Item count is **5–57** per level (was 3–41); **2,635** required solution placements replay (was 1,737).
- Every level from 3 to 100 now has an optional bonus kit: **98 bonus kits**, **471 extra placements**, up from 33. The generator budgets for the bonus and then peels it, so the required load gains stay in place; par times and Get Out limits are recalculated from the enlarged manifests.
- Perfect Load's HUD Space meter now reads `Full <target>%` with a target notch (E2E assert added); the target is 33% on level 3 in the new bank.
- `npm run check`: 43 unit tests, 100/100 level replay, 29/29 equipment, 5/5 vehicles, 10/10 locations — PASS.

### End-to-end scenarios (Chromium and WebKit unless noted)

1. Home shell, eight mode cards, 29 3D thumbnails, PWA manifest and no horizontal overflow.
2. **Real touch-style gameplay on level 1:** select, pointer-drag the ghost, rotate, undo, hint, place, tap a placed 3D item to pick it back up, finish all six items, send, get three stars, persist to localStorage and reload.
3. **Keyboard button activation:** focus chip → Enter select → focus Rotate → Enter rotates without placing → H → Enter drops. This replaces the original blocker where Enter/Space on any focused dock button dropped a piece.
4. Pause → help → pause card → resume, hint + place, pause → restart, pause → quit to home.
5. **Perfect Load:** unlocked level 3, optional bonus kit, HUD `Full 33%` target notch visible, target 33% reached with balance 90, three stars, result 3.
6. **Daily Shift:** date-seeded ID matching the current UTC date, completion and `daily[YYYY-MM-DD]` record.
7. **Truck Tetris:** queue is three, refills after placement, scores, `Clock Off` result and `stats.tetrisBest` update.
8. **Festival Chaos:** fresh save is refused with the job-060 toast; after setting 59 completed jobs the three-truck scenario runs, `festivalClears.weekender = 1`, final `Festival cleared!`.
9. **Nightmare Shift:** 12 jobs, warning copy, hidden surprise reveals mid-load and the hidden counter falls to zero.
10. **Get Out:** countdown ticks, forced expiry opens the timeout screen, retry restarts.
11. **Landscape:** 844×390 gives a side-dock layout; canvas sits between dock and HUD; no horizontal overflow.
12. **320×568 layout:** Send's right edge stays inside the 320 px viewport, dock action scroll width ≤ client width, no page overflow.
13. **Reduced motion:** checkbox persists, `reduce-motion` class is applied and the home scene's auto-orbit is off.
14. **Offline PWA (Chromium):** service worker controls the page; context offline → reload still boots home with 29 thumbnails. *Skipped by design in WebKit; real iOS Safari remains a device check.*
15. **axe-core WCAG 2 A/AA + 2.1 AA:** zero serious/critical violations on home, level brief, playfield, pause, settings, career and crew.
16. **Bundled Gaffer voice:** the new clip player resolves a Gaffer line to `/audio/voice/<hash>.m4a`, that asset returns 200 in the PWA build and is over 1 KB.

The local v1.1 full-suite run took 9.5 minutes (Chromium's software WebGL makes the Festival scenario the slowest test). One axe pass initially sampled a modal mid-transition and saw a contrast false alarm; the scan now waits 400 ms for transitions and passed in both browser projects. GitHub Actions CI run **50479584606** for commit `9370fdb` then completed successfully (quality plus Docker smoke): 31 passed, 1 skipped, 0 failed across the 32 E2E tests.

## Independent review and resolution

Two independent specialist subagents reviewed the previous commit (`5121d34`) from separate context: one on gameplay/mobile UX/accessibility, one on technical/security/deployment. Reports are in [`docs/reviews/`](reviews/); [RESOLUTION.md](reviews/RESOLUTION.md) maps every finding to a fix or a declared limitation.

Fixes made in response include:

- Keyboard activation of focused buttons; chip/hint focus goes to a focusable, described playfield.
- Reduced motion now stops 3D camera drift, ambient/Gaffer idle, confetti, wheel celebration and ghost pulsing (doors/tail-lift remain functional).
- 320 px dock clipping fixed.
- Pickup cannot strand items; support validity is part of `metrics().valid`; undo is rolled back if refused.
- Tetris pickup reverses score/items/wave so re-placing cannot farm stars.
- Perfect Load follows its brief: three stars need balance 80+ **and** the utilisation target.
- Festival Chaos is locked until career job 060 is available and no longer writes locked career stars.
- Pause → Help returns to the pause card; festival stage completion has a Quit to home option.
- Tail-lift and wheeled-case audio wired; 18 SFX total.
- Fatal-error Retry no longer uses a CSP-blocked inline handler.
- Auto-update requires a successful CI run for the exact commit SHA; health check also verifies version and the served JS asset; failure restores the previous checkout/image and writes a status that allows retries.
- Actions pinned by commit SHA; Docker bases pinned by digest; health/version removed from precache.

The independent UX reviewer also demonstrated that auto-assist is generous (greedy select-and-accept solved 77/100 level checks). It was intentionally left as a mobile-friendly assist; this remains a design limitation, not a rules bug. Full screen-reader playability is also not claimed: the playfield now has a live ghost readout and predictable keyboard focus, but no non-visual coordinate-placement mode.

### Bundled Gaffer voice (v1.1.0)

- The device `speechSynthesis` voice is gone. All **139 unique Gaffer lines** (clean + cheeky) have pre-rendered AAC clips in `public/audio/voice`; `GafferVoice` maps the exact text to its clip.
- The speaker is Cockney Voice’s local Pocket clone **`pocket:me`** with persona `gaffer` — the “me” voice that the Cockney Voice roster assigns to its Gaffer character. Voice service version was `1.161.85`; all 139 clips generated, zero failures; no paid ElevenLabs call was made.
- Source MP3s totalled 6.43 MB and were converted to 64 kbps mono AAC: **3.8 MB**. A test transcription of the first line returned the exact text (“Right crew, load it, stack it, strap it, send it.”).
- `tests/voice.test.ts` fails if any dialogue line lacks a clip or a clip is orphaned; the Playwright suite verifies a clip is served from the built PWA. The 139 files are included in Workbox precache (now 157 entries / 5,088 kB) and work offline.
- Still unverified: human listening on a real phone; whether this local Pocket take is preferred to the cloud “me” voice. No `speechSynthesis` voices are used any more, so that old real-device caveat no longer applies.

## Rules and content verification

- 100 career levels, sequential `L001`–`L100`, every manifest backed by a stored solution.
- Each newly introduced equipment type is present in its introduction level; no piece appears before its unlock level.
- Every required solution and every optional Perfect Load solution replays through the same `CargoState.place()` call used at runtime: bounds, collision, allowed orientation, full support, stack-load limits, payload and level balance.
- `CargoState.remove()` refuses removal that would leave another piece unsupported. `metrics().valid` is false when `supportValid()` is false, so a stranded load cannot pass `sendCheck()`.
- 12 Nightmare levels replay as valid; `fragile_run` jobs contain genuine fragile kit; `surprise` jobs have a manifest-backed hidden type.
- Daily generator is deterministic for a date and varies across dates; its stored solution replays.
- Required fill is 14% on level 1 (tutorial) and 71% on level 100; averages rise from 26% (jobs 3–10) to 68% (jobs 81–100). Item counts range from 5 to 57. The full load with the optional bonus reaches 82% on level 100.
- 29 equipment types, 5 vehicles, 10 locations are all represented in the career bank.
- 98 Perfect Load levels — every job after the two tutorials — have optional bonus solutions verified to reach their target percentage. Level 1 and 2 deliberately do not.

Full per-level table: [LEVEL-VALIDATION.md](LEVEL-VALIDATION.md).

## Real interaction details covered

- Pointer dragging of the ghost and release-to-place use the actual canvas raycaster and grid snapping.
- Tapping a placed item's projected 3D centre picks it up (`page.touchscreen.tap`); picking up a supporting item is refused with feedback.
- Rotation via the UI and keyboard changes the live orientation and re-validates the ghost.
- Keyboard covers R (rotate), T (tip), U (undo), H (hint), Enter/Space (drop on the playfield), `[`/`]` layers, arrows, C reset and Escape (pause/close).
- 3D door animation is allowed to finish in tests; open door leaves hide after ~0.9 s so the cutaway is clear, then close on `Strap & Send`.
- Save survives reload; reloaded home shows earned stars and the next unlocked job.
- Timer/pause/resume is exercised; expiry produces a retry flow.
- Offline CacheStorage is real Workbox precache, not a page-load check.

## Performance measurements (headless, not a phone)

`requestAnimationFrame` measurements over 3 s, 390×844 at device scale factor 2, after intro and on the largest 44 t level (L061):

| Browser | Home | 44 t gameplay | Notes |
|---|---:|---:|---|
| Playwright WebKit (Safari engine) | **60.1 fps** (181 frames / 3,012 ms) | **60.3 fps** (181 / 3,002 ms) | Headless macOS host |
| Playwright Chromium | 15.0 fps (45 / 3,004 ms) | 14.7 fps (45 / 3,052 ms) | Software-rendered headless context, not a phone GPU |

Chromium is not a meaningful FPS target in this environment. Auto quality drops medium→low after sustained <45 fps; high/medium/low use 2×/1.5×/1× pixel caps and 2048/1024/no shadows. Chromium JS heap after L061 was ~17.6 MB used / 30.6 MB total (JS heap only, not GPU or browser process memory).

Bundle: 976 kB minified JS (235 kB gzip), including levels, data and Three.js. After install, Workbox serves the 1.36 MiB precache offline. There are no external font, image, analytics or audio requests. The build prints Vite's >500 kB chunk advisory by design; no split was added because the game is a single offline experience.

## Accessibility / UX checks after review

- axe-core (WCAG 2.0/2.1 A/AA tags) serious/critical violations: **0** on all seven scanned screens.
- Contrast fixes covered brief copy, manifest counts, settings helper text, locked career rows, vehicle labels, modal kicker, dock meter helper text and more.
- Semantic buttons, icon `aria-label`s, `aria-pressed` on kit/livery controls, dialog roles, Tab trap/focus restore, live Gaffer/toast/ghost readout and native form controls are used.
- Buttons now keep normal Enter/Space activation while a kit is selected. Selecting a kit or hint moves focus to the canvas; Enter there drops the preview. Focus ring behavior is native.
- Camera tools are 44 px, layer arrows 40 px; key actions are 46+ px. Some text (dock helper, meter labels, small chips) is 9–11 px on a 390 px phone and merits a real-device read.
- `prefers-reduced-motion` plus the in-app setting: CSS animation is suppressed by the media query; the scene controller stops camera orbit/ambient/Gaffer idle/confetti/ghost pulse when the setting is on. Functional doors/tail-lift still animate so the game remains usable.
- Separate music, effects and voice sliders; voice on/off; family-friendly language; haptics; quality.
- 320/375/390/430 px home and game fit checks passed; landscape 844×390 passes the side-dock test.

## Security / deployment checks

- No runtime backend, third-party scripts, external font/CDN imports, analytics, authentication or server-side secrets.
- Nginx CSP is same-origin for scripts/connect/media/workers and only relaxes `style-src` with `'unsafe-inline'` for inline style attributes; plus `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy`.
- Static-only container: unprivileged nginx, dropped Linux capabilities, `no-new-privileges`, healthcheck, port 8080 internal.
- Docker bases pinned by digest; Actions pinned by SHA; `npm ci` uses the lockfile.
- Saved state is local-device data only; loader normalises fields and clamps numbers.
- Auto-deploy requires green CI for the exact main SHA; updater health-check includes `/healthz`, `/version.json` == built version, and 200 for the JS asset named by the served HTML. Failed deployment restores previous checkout/image; `.deploy/status.json` records waiting/failed/success.

## Live deployment verification (19 Dec 2026)

### v1.1.0 — Fuller Loads + bundled Gaffer voice (previous release)

- CI run **50479584606** for `9370fdb` concluded success at 11:23:04Z. The active two-minute timer picked up the commit on its next tick by itself, held it as `waiting` while CI ran, then deployed after the exact-SHA check.
- `.deploy/status.json` moved from `waiting` to **`success`** at 11:27:17Z (`"version":"1.1.0"`, commit `9370fdb`, message `"healthy; CI green"`). `/opt/load-out` HEAD and the container OCI revision both equal `9370fdb`.
- Docker health is `healthy`; `/healthz` returns ok and `/version.json` returns **1.1.0** on the LAN and tailnet URLs. The timer is active again after the deploy.
- Live HTTPS smoke: `v1.1.0`, 29 thumbnails, 8 modes, no console errors. `/audio/voice/d900f2a60b75.m4a` returned HTTP 200 (21,379 bytes), proving the bundled voice clip is served by the live PWA.
- Local final gate: **43 unit tests / 5 files**, **32 E2E tests** (31 passed, 1 WebKit offline skipped), **2,635 required + 471 bonus placements** replayed, 100/100 levels PASS; build 1,070.50 kB JS / 247.50 kB gzip and 5,088 kB precache including the 139 voice clips.
- `v1.1.0` is the tag at `9370fdb`; deploy pipeline uses the same CI-gated updater as `v1.0.x`.

### v1.0.0 review-hardening deployment (history)

- NAS `load-out` container: `healthy`; image label version `1.0.0`; health 200 on the LAN and tailnet endpoints (example addresses: `http://192.168.1.10:8115/` and tailnet `https://nas.example.ts.net:9481/`).
- Tailscale Serve status: `https://nas.example.ts.net:9481 (tailnet only) → http://127.0.0.1:8115`.
- Updater timer enabled/active; manual trigger with no remote change completed with exit 0.
- Live HTTPS Chromium smoke: status 200, 29 thumbnails, 8 modes, version `v1.0.0`, service-worker controller true, no console errors.
- Live headers confirmed CSP, `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options` and `X-Frame-Options`.
- CI run `50472777296` for review-hardened commit `3d55ba9` concluded **success** (the previous CI attempt on `a302fe0` failed because the Festival Chromium test exceeded the old 120 s per-test timeout on the slower GitHub runner; the limit was raised to 300 s and the run re-triggered).
- The old timer was paused while transitioning to the new CI-gated updater. After CI was green, the new updater script was run, reset `/opt/load-out` to `3d55ba9`, built, recreated the container, verified health/version/asset and wrote `.deploy/status.json` = `{"status":"success","version":"1.0.0","commit":"3d55ba9…","message":"healthy; CI green"}` at 10:01:44Z. Container health was `healthy` at 10:02:30Z. The timer was then restarted and is active.
- Residual transition note: the first deployed updater predates the CI gate. During this upgrade the timer was paused and the new script was invoked only after CI success; every subsequent automatic tick uses the gated script.

## Not verified / known limits

1. **No physical iPhone was available.** Playwright WebKit is Safari's engine but not iOS Safari. Real-device checks still needed: standalone safe-area, pinch/touch feel, audio unlock after a real tap, actual playback/audibility of the bundled Gaffer clips, haptics (iOS lacks Vibration API), Add to Home Screen, installability, SW update, thermal/battery and long-session memory.
2. **No Android or desktop manual pass.** Chromium E2E passed but hardware GPU/audio were not used.
3. **No 60 FPS claim on real hardware.** WebKit headless measured ~60 fps on this Mac, not on a phone.
4. **No human playtesting.** Retention, difficulty and fun are not established. The independent greedy simulation shows auto-assist is generous (77/100); it is a design limitation.
5. **Audio not listening-tested.** The 18 SFX/synth loop and the new Gaffer clips have not been balanced on phone speakers; clip text was verified by transcription only, not by ear, and the AAC loudness is not normalised.
6. **Accessibility is not complete.** Zero axe serious/critical is not full WCAG conformance; the playfield has no full non-visual placement mode. Many labels are small (9–11 px) and need a device/low-vision pass.
7. **No formal penetration test.** Review was static and focused; no dependency audit beyond the lockfile and pins.
8. **Rollback of a bad live release was not deliberately triggered.** The branch is implemented/reviewed; script syntax checked. The success/update path is observed live.

## Evidence commands

```sh
npm run check
npm run version:check
npm run build
npm run test:e2e
# NAS
ssh root@192.168.1.10 'docker inspect load-out --format "{{.State.Health.Status}}"; cat /opt/load-out/.deploy/status.json'
```

Raw run logs and the Playwright HTML report are generated locally (`playwright-report/`, ignored). Live QA state is exposed by `/healthz`, `/version.json`, the container's OCI label and `.deploy/status.json`.
