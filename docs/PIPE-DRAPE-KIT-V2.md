# Pipe & Drape Kit v2 — integration notes

Source: `LOAD OUT - Complete Pipe and Drape Kit v2.zip` (21 Dec 2026, 20:42), the polish pass
that supersedes both earlier pipe-and-drape ZIPs. Handover copies and exact manifests are in
`docs/handover-pipe-drape-kit/` (`blueprint/manifest.json`, `transport/manifest.json`).
Work is on `feat/pipe-drape-kit-v2`, based on the completed Blueprint & 3D Kit handover.

## Blueprint — four independent pieces

| ID | Piece | Sockets / rule |
| --- | --- | --- |
| `pipe-drape-base` | Weighted pipe-drape base | ground support; one `pipe-drape-base` female socket at the supplied ground-centre pivot. Not `base-plate` or `fence_foot`. |
| `pipe-drape-upright` | 2 m telescopic upright | male foot at `[0,0,0]` → base socket; female crossbar socket at `[0,4,0]` grid. Two per bay. |
| `pipe-drape-crossbar` | 2 m crossbar | male ends at ±2 grid cells join the two upright heads; centre female eye at `[0,0,0]` takes the drape. |
| `pipe-drape-black` | Pleated black drape | one male hanger at its supplied top-centre pivot. **No truss/box sockets**: it can only hang from the crossbar, freestanding behind the rig. |

One bay is exactly **2 bases → 2 uprights → 1 crossbar → 1 drape**, 2.00 m wide × 2.00 m tall.
The **Pipe & drape bay (6 pieces)** Studio button loads that order (centres x=10 & x=14 at grid
y=0; crossbar and drape centre x=12,y=4). The drape's supplied top-centre pivot is retained; the
upright's bottom-centre pivot is retained; footprint is based on the manifest, not the cloth or
crossbar bounding box. Four exact PNGs and GLBs are used (the left-side upright uses the reversed yaw so its top
socket faces the crossbar end); the old `pipe_drape` truck bundle and all legacy
Blueprint IDs are untouched.

## Truck inventory — one bay, three carriers

Exact manifest IDs (distinct from the Blueprint part IDs):

| Cargo ID | Name | `blueprintContents` metadata | Packed dims (m → grid) |
| --- | --- | --- | --- |
| `cargo-pipe-drape-pole-case` | Pipe & Drape Wheeled Pole Case | 2 × `pipe-drape-upright`, 1 × `pipe-drape-crossbar` | 2.26 × 0.43 × 0.49 → `[5,1,1]` |
| `cargo-pipe-drape-bag` | Pipe & Drape Zipped Drape Bag | 1 × `pipe-drape-black` | 0.78 × 0.34 × 0.39 → `[2,1,1]` |
| `cargo-pipe-drape-base-trolley` | Pipe & Drape Two-Base Trolley | 2 × `pipe-drape-base` | 0.56 × 0.68 × 0.59 → `[2,2,2]` |

`blueprintContents` is metadata only — no cargo-to-Blueprint unpacking flow is introduced. The
three packed carriers together carry exactly one bay: 2 bases, 2 uprights, 1 crossbar, 1 drape.
They are `catalogOnly`, unlock 101, and absent from generated career manifests. The old
`pipe_drape` bundle remains unchanged in old jobs and saves. Heras `heras_fence` and `fence_foot`
are unchanged, still separate equipment, and no new item aliases, replaces or maps to either.

Each carrier displays the exact supplied 600 px PNG via the 160 px registered equipment
thumbnail (`equipment.thumb.<id>`) and the supplied GLB in the equipment model (lazy kit loader,
metres ×2 to grid cells, ground-centre pivot). A procedural fallback exists only if the GLB is
unavailable. Asset register: **126 assets, 83 production**, all 51 equipment items covered.

## Verification

- `npm run check`: 570 unit tests / 30 files, 100-level validation, audio pack and asset register
  checks; production build passes.
- `tests/pipe-drape-kit-v2.test.ts`: four IDs/sockets, exactly two bases then two uprights then
  crossbar then drape; every placement accepted; bare upright, crossbar without uprights and
  drape without crossbar rejected; the drape has no truss-compatible socket; carrier contents
  sum to exactly one bay; packed dims; catalog-only; old `pipe_drape`, Heras fence/foot preserved;
  all seven exact model + thumbnail files registered.
- `tests/e2e/pipe-drape-kit-v2.spec.ts` (Chromium + WebKit): loads the six-piece bay from the
  Studio button, asserts all six `kit:pipe-drape-*` GLBs are the placed children, checks the four
  Drape palette thumbnails load with real pixel dimensions, checks validation, saves and reloads
  and reopens the six placements; 390 × 844 portrait layout has no horizontal overflow and the
  bay button / palette stay inside the viewport.
- Existing `tests/e2e/kit-inventory.spec.ts` and `v2-truss-master.spec.ts` regressions pass.
- Screenshots and the carrier GLB review render are in `.loadout-review/pipe-drape-*.png`.
- **Physical iPhone: not tested.** WebKit at 390 × 844 is emulation; no physical-device claim.
  Live NAS and deployment were not touched.
