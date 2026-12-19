# Level validation report

Generated: 2026-12-19T09:24:21.733Z

**Result: PASS — all checks succeeded.**

Every stored solution was replayed through the same `CargoState.place()` rules used by the live game. A replay must pass bounds, collision, orientation, support, stacking-load and payload checks at each step; the final state must clear that level's weight-balance minimum.

## Summary

- Career levels: **100**
- Replayed solution placements: **1737**
- Perfect Load bonus levels: **33** (124 extra placements replayed)
- Equipment types in required manifests: **29/29** (optional kit also uses 16 types)
- Locations represented: **10/10**
- Vehicles represented: **5/5** — transit: 8, luton: 12, rigid7_5: 20, rigid18: 20, artic44: 40
- Required items per level: **3–41**
- Level 1: 6 items, 14% of the cargo cells
- Level 100: 35 items, 60% of the cargo cells

## Checks

- [x] 100 sequential unique level IDs
- [x] Manifest counts match the stored valid solution
- [x] Every solution placement accepted sequentially by the live rule engine
- [x] Final state clears the level balance minimum and vehicle payload
- [x] Every newly introduced item appears in its introduction level
- [x] No item appears before its unlock level
- [x] All five vehicles and all ten locations represented
- [x] All equipment types represented in required manifests
- [x] Perfect bonus kit manifests match bonus solutions and reach their targets

## Level table

| Level | Vehicle | Location | Items | Cells used | Optional | Par (s) | Archive |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | transit | warehouse | 6 | 14% | — | 70 | PASS |
| 2 | transit | warehouse | 6 | 14% | — | 70 | PASS |
| 3 | transit | warehouse | 3 | 18% | 1 | 55 | PASS |
| 4 | transit | warehouse | 6 | 15% | — | 70 | PASS |
| 5 | transit | warehouse | 4 | 15% | — | 55 | PASS |
| 6 | transit | warehouse | 3 | 19% | 3 | 70 | PASS |
| 7 | transit | warehouse | 6 | 18% | — | 70 | PASS |
| 8 | transit | warehouse | 4 | 20% | — | 55 | PASS |
| 9 | luton | warehouse | 4 | 20% | 3 | 80 | PASS |
| 10 | luton | warehouse | 5 | 20% | — | 65 | PASS |
| 11 | luton | london_street | 5 | 21% | — | 65 | PASS |
| 12 | luton | london_street | 3 | 20% | 2 | 65 | PASS |
| 13 | luton | london_street | 5 | 21% | — | 65 | PASS |
| 14 | luton | london_street | 5 | 21% | — | 65 | PASS |
| 15 | luton | london_street | 5 | 23% | 2 | 80 | PASS |
| 16 | luton | london_street | 4 | 23% | — | 60 | PASS |
| 17 | luton | london_street | 6 | 25% | — | 75 | PASS |
| 18 | luton | london_street | 6 | 25% | 2 | 90 | PASS |
| 19 | luton | london_street | 7 | 23% | — | 80 | PASS |
| 20 | luton | london_street | 5 | 24% | — | 65 | PASS |
| 21 | rigid7_5 | exhibition | 6 | 26% | 3 | 105 | PASS |
| 22 | rigid7_5 | exhibition | 12 | 27% | — | 125 | PASS |
| 23 | rigid7_5 | exhibition | 10 | 27% | — | 110 | PASS |
| 24 | rigid7_5 | exhibition | 5 | 29% | 3 | 100 | PASS |
| 25 | rigid7_5 | exhibition | 9 | 29% | — | 105 | PASS |
| 26 | rigid7_5 | exhibition | 9 | 27% | — | 105 | PASS |
| 27 | rigid7_5 | exhibition | 7 | 27% | 3 | 110 | PASS |
| 28 | rigid7_5 | exhibition | 9 | 29% | — | 105 | PASS |
| 29 | rigid7_5 | exhibition | 11 | 32% | — | 120 | PASS |
| 30 | rigid7_5 | exhibition | 3 | 30% | 3 | 85 | PASS |
| 31 | rigid7_5 | arena | 10 | 31% | — | 115 | PASS |
| 32 | rigid7_5 | arena | 10 | 33% | — | 115 | PASS |
| 33 | rigid7_5 | arena | 8 | 31% | 2 | 115 | PASS |
| 34 | rigid7_5 | arena | 10 | 31% | — | 115 | PASS |
| 35 | rigid7_5 | arena | 10 | 32% | — | 115 | PASS |
| 36 | rigid7_5 | arena | 4 | 32% | 3 | 95 | PASS |
| 37 | rigid7_5 | arena | 7 | 33% | — | 95 | PASS |
| 38 | rigid7_5 | arena | 10 | 32% | — | 115 | PASS |
| 39 | rigid7_5 | arena | 7 | 34% | 3 | 115 | PASS |
| 40 | rigid7_5 | arena | 8 | 33% | — | 100 | PASS |
| 41 | rigid18 | stadium | 16 | 35% | — | 175 | PASS |
| 42 | rigid18 | stadium | 9 | 35% | 3 | 145 | PASS |
| 43 | rigid18 | stadium | 13 | 36% | — | 155 | PASS |
| 44 | rigid18 | stadium | 14 | 38% | — | 160 | PASS |
| 45 | rigid18 | stadium | 12 | 37% | 3 | 170 | PASS |
| 46 | rigid18 | stadium | 16 | 38% | — | 175 | PASS |
| 47 | rigid18 | stadium | 16 | 37% | — | 175 | PASS |
| 48 | rigid18 | stadium | 10 | 37% | 3 | 155 | PASS |
| 49 | rigid18 | stadium | 15 | 37% | — | 170 | PASS |
| 50 | rigid18 | stadium | 13 | 39% | — | 155 | PASS |
| 51 | rigid18 | festival | 12 | 39% | 3 | 170 | PASS |
| 52 | rigid18 | festival | 15 | 39% | — | 170 | PASS |
| 53 | rigid18 | festival | 18 | 39% | — | 195 | PASS |
| 54 | rigid18 | festival | 13 | 41% | 3 | 180 | PASS |
| 55 | rigid18 | festival | 19 | 41% | — | 200 | PASS |
| 56 | rigid18 | festival | 16 | 41% | — | 180 | PASS |
| 57 | rigid18 | festival | 11 | 43% | 4 | 175 | PASS |
| 58 | rigid18 | festival | 17 | 43% | — | 190 | PASS |
| 59 | rigid18 | festival | 17 | 44% | — | 190 | PASS |
| 60 | rigid18 | festival | 14 | 45% | 4 | 200 | PASS |
| 61 | artic44 | backstage | 28 | 45% | — | 300 | PASS |
| 62 | artic44 | backstage | 22 | 44% | — | 255 | PASS |
| 63 | artic44 | backstage | 22 | 44% | 5 | 290 | PASS |
| 64 | artic44 | backstage | 27 | 44% | — | 290 | PASS |
| 65 | artic44 | backstage | 25 | 45% | — | 280 | PASS |
| 66 | artic44 | backstage | 22 | 46% | 4 | 285 | PASS |
| 67 | artic44 | backstage | 25 | 48% | — | 285 | PASS |
| 68 | artic44 | backstage | 35 | 46% | — | 355 | PASS |
| 69 | artic44 | backstage | 19 | 46% | 5 | 275 | PASS |
| 70 | artic44 | backstage | 27 | 49% | — | 300 | PASS |
| 71 | artic44 | night_shift | 28 | 48% | — | 305 | PASS |
| 72 | artic44 | night_shift | 24 | 48% | 6 | 320 | PASS |
| 73 | artic44 | night_shift | 31 | 49% | — | 330 | PASS |
| 74 | artic44 | night_shift | 28 | 49% | — | 310 | PASS |
| 75 | artic44 | night_shift | 30 | 50% | 6 | 370 | PASS |
| 76 | artic44 | night_shift | 28 | 50% | — | 310 | PASS |
| 77 | artic44 | night_shift | 31 | 51% | — | 330 | PASS |
| 78 | artic44 | night_shift | 28 | 51% | 4 | 340 | PASS |
| 79 | artic44 | night_shift | 28 | 53% | — | 315 | PASS |
| 80 | artic44 | night_shift | 41 | 52% | — | 410 | PASS |
| 81 | artic44 | muddy_field | 28 | 54% | 6 | 360 | PASS |
| 82 | artic44 | muddy_field | 29 | 53% | — | 320 | PASS |
| 83 | artic44 | muddy_field | 31 | 54% | — | 335 | PASS |
| 84 | artic44 | muddy_field | 29 | 53% | 6 | 365 | PASS |
| 85 | artic44 | muddy_field | 33 | 54% | — | 355 | PASS |
| 86 | artic44 | muddy_field | 33 | 56% | — | 355 | PASS |
| 87 | artic44 | muddy_field | 27 | 55% | 5 | 345 | PASS |
| 88 | artic44 | muddy_field | 32 | 55% | — | 345 | PASS |
| 89 | artic44 | muddy_field | 34 | 55% | — | 360 | PASS |
| 90 | artic44 | muddy_field | 31 | 57% | 4 | 375 | PASS |
| 91 | artic44 | christmas | 34 | 57% | — | 365 | PASS |
| 92 | artic44 | christmas | 33 | 57% | — | 355 | PASS |
| 93 | artic44 | christmas | 30 | 58% | 6 | 380 | PASS |
| 94 | artic44 | christmas | 36 | 58% | — | 380 | PASS |
| 95 | artic44 | christmas | 32 | 58% | — | 350 | PASS |
| 96 | artic44 | christmas | 32 | 59% | 6 | 400 | PASS |
| 97 | artic44 | christmas | 33 | 59% | — | 360 | PASS |
| 98 | artic44 | christmas | 38 | 59% | — | 400 | PASS |
| 99 | artic44 | christmas | 29 | 61% | 5 | 370 | PASS |
| 100 | artic44 | christmas | 35 | 60% | — | 375 | PASS |

