# Level validation report

Validated against LOAD OUT v3.4.34.

**Result: PASS — all checks succeeded.**

Every stored solution was replayed through the same `CargoState.place()` rules used by the live game. A replay must pass bounds, collision, orientation, support, stacking-load and payload checks at each step; the final state must clear that level's weight-balance minimum.

## Summary

- Career levels: **100**
- Split Load levels: **6** (198 placements across both vehicles)
- Replayed solution placements: **2635**
- Perfect Load bonus levels: **98** (471 extra placements replayed)
- Equipment types in required manifests: **33/33** (optional kit also uses 28 types)
- Locations represented: **10/10**
- Vehicles represented: **5/5** — transit: 8, luton: 12, rigid7_5: 20, rigid18: 20, artic44: 40
- Required items per level: **5–57**
- Level 1: 6 required items, 14% required fill
- Level 100: 50 required items, 71% required fill (82% with the bonus kit)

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
- [x] Split Load solutions replay in both vehicles and cannot fit one vehicle by volume

## Level table

| Level | Vehicle | Location | Items | Required fill | With bonus | Optional | Par (s) | Archive |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | transit | warehouse | 6 | 14% | — | — | 70 | PASS |
| 2 | transit | warehouse | 6 | 14% | — | — | 70 | PASS |
| 3 | transit | warehouse | 5 | 23% | 33% | 4 | 95 | PASS |
| 4 | transit | warehouse | 8 | 24% | 34% | 4 | 120 | PASS |
| 5 | transit | warehouse | 6 | 28% | 36% | 3 | 100 | PASS |
| 6 | transit | warehouse | 8 | 28% | 38% | 2 | 105 | PASS |
| 7 | transit | warehouse | 10 | 25% | 35% | 2 | 120 | PASS |
| 8 | transit | warehouse | 6 | 25% | 39% | 3 | 100 | PASS |
| 9 | luton | warehouse | 10 | 27% | 38% | 3 | 130 | PASS |
| 10 | luton | warehouse | 7 | 27% | 38% | 3 | 110 | PASS |
| 11 | luton | london_street | 8 | 29% | 40% | 3 | 120 | PASS |
| 12 | luton | london_street | 8 | 28% | 38% | 2 | 110 | PASS |
| 13 | luton | london_street | 7 | 26% | 40% | 2 | 105 | PASS |
| 14 | luton | london_street | 7 | 29% | 39% | 3 | 110 | PASS |
| 15 | luton | london_street | 9 | 26% | 40% | 3 | 125 | PASS |
| 16 | luton | london_street | 7 | 29% | 42% | 2 | 105 | PASS |
| 17 | luton | london_street | 8 | 29% | 44% | 3 | 120 | PASS |
| 18 | luton | london_street | 11 | 33% | 44% | 2 | 135 | PASS |
| 19 | luton | london_street | 11 | 32% | 45% | 2 | 135 | PASS |
| 20 | luton | london_street | 7 | 31% | 46% | 3 | 115 | PASS |
| 21 | rigid7_5 | exhibition | 13 | 33% | 46% | 4 | 175 | PASS |
| 22 | rigid7_5 | exhibition | 17 | 36% | 46% | 4 | 205 | PASS |
| 23 | rigid7_5 | exhibition | 12 | 32% | 45% | 4 | 170 | PASS |
| 24 | rigid7_5 | exhibition | 9 | 32% | 46% | 3 | 140 | PASS |
| 25 | rigid7_5 | exhibition | 14 | 36% | 49% | 3 | 180 | PASS |
| 26 | rigid7_5 | exhibition | 13 | 36% | 48% | 3 | 170 | PASS |
| 27 | rigid7_5 | exhibition | 15 | 36% | 47% | 3 | 185 | PASS |
| 28 | rigid7_5 | exhibition | 13 | 36% | 49% | 3 | 170 | PASS |
| 29 | rigid7_5 | exhibition | 15 | 38% | 49% | 3 | 185 | PASS |
| 30 | rigid7_5 | exhibition | 8 | 41% | 52% | 3 | 135 | PASS |
| 31 | rigid7_5 | arena | 19 | 38% | 49% | 3 | 215 | PASS |
| 32 | rigid7_5 | arena | 12 | 35% | 50% | 4 | 170 | PASS |
| 33 | rigid7_5 | arena | 16 | 39% | 53% | 3 | 195 | PASS |
| 34 | rigid7_5 | arena | 19 | 39% | 51% | 2 | 210 | PASS |
| 35 | rigid7_5 | arena | 14 | 41% | 52% | 2 | 175 | PASS |
| 36 | rigid7_5 | arena | 11 | 39% | 52% | 4 | 165 | PASS |
| 37 | rigid7_5 | arena | 10 | 43% | 54% | 2 | 145 | PASS |
| 38 | rigid7_5 | arena | 13 | 43% | 54% | 3 | 175 | PASS |
| 39 | rigid7_5 | arena | 17 | 44% | 56% | 3 | 205 | PASS |
| 40 | rigid7_5 | arena | 13 | 38% | 54% | 3 | 175 | PASS |
| 41 | rigid18 | stadium | 19 | 44% | 55% | 3 | 240 | PASS |
| 42 | rigid18 | stadium | 18 | 46% | 57% | 4 | 240 | PASS |
| 43 | rigid18 | stadium | 18 | 46% | 56% | 4 | 240 | PASS |
| 44 | rigid18 | stadium | 18 | 44% | 56% | 4 | 240 | PASS |
| 45 | rigid18 | stadium | 22 | 45% | 56% | 4 | 270 | PASS |
| 46 | rigid18 | stadium | 22 | 45% | 57% | 4 | 270 | PASS |
| 47 | rigid18 | stadium | 21 | 47% | 58% | 4 | 265 | PASS |
| 48 | rigid18 | stadium | 17 | 47% | 59% | 4 | 235 | PASS |
| 49 | rigid18 | stadium | 21 | 49% | 59% | 4 | 265 | PASS |
| 50 | rigid18 | stadium | 17 | 50% | 61% | 4 | 235 | PASS |
| 51 | rigid18 | festival | 19 | 49% | 61% | 4 | 250 | PASS |
| 52 | rigid18 | festival | 21 | 51% | 61% | 3 | 260 | PASS |
| 53 | rigid18 | festival | 23 | 51% | 61% | 3 | 275 | PASS |
| 54 | rigid18 | festival | 21 | 49% | 61% | 4 | 265 | PASS |
| 55 | rigid18 | festival | 24 | 51% | 61% | 4 | 290 | PASS |
| 56 | rigid18 | festival | 25 | 53% | 62% | 4 | 295 | PASS |
| 57 | rigid18 | festival | 25 | 53% | 63% | 4 | 300 | PASS |
| 58 | rigid18 | festival | 22 | 55% | 65% | 4 | 280 | PASS |
| 59 | rigid18 | festival | 22 | 52% | 65% | 5 | 285 | PASS |
| 60 | rigid18 | festival | 25 | 53% | 65% | 4 | 300 | PASS |
| 61 | artic44 | backstage | 38 | 55% | 65% | 7 | 460 | PASS |
| 62 | artic44 | backstage | 32 | 55% | 65% | 6 | 405 | PASS |
| 63 | artic44 | backstage | 38 | 55% | 66% | 7 | 460 | PASS |
| 64 | artic44 | backstage | 36 | 58% | 68% | 4 | 425 | PASS |
| 65 | artic44 | backstage | 31 | 56% | 67% | 5 | 395 | PASS |
| 66 | artic44 | backstage | 37 | 57% | 66% | 5 | 440 | PASS |
| 67 | artic44 | backstage | 34 | 57% | 67% | 6 | 425 | PASS |
| 68 | artic44 | backstage | 45 | 57% | 67% | 6 | 510 | PASS |
| 69 | artic44 | backstage | 32 | 56% | 68% | 7 | 420 | PASS |
| 70 | artic44 | backstage | 41 | 59% | 68% | 5 | 475 | PASS |
| 71 | artic44 | night_shift | 44 | 58% | 69% | 6 | 505 | PASS |
| 72 | artic44 | night_shift | 42 | 60% | 70% | 6 | 490 | PASS |
| 73 | artic44 | night_shift | 46 | 60% | 70% | 8 | 535 | PASS |
| 74 | artic44 | night_shift | 41 | 60% | 71% | 6 | 485 | PASS |
| 75 | artic44 | night_shift | 53 | 60% | 71% | 10 | 605 | PASS |
| 76 | artic44 | night_shift | 45 | 60% | 71% | 14 | 575 | PASS |
| 77 | artic44 | night_shift | 46 | 62% | 72% | 8 | 540 | PASS |
| 78 | artic44 | night_shift | 45 | 63% | 72% | 8 | 530 | PASS |
| 79 | artic44 | night_shift | 33 | 62% | 74% | 5 | 420 | PASS |
| 80 | artic44 | night_shift | 55 | 58% | 70% | 9 | 610 | PASS |
| 81 | artic44 | muddy_field | 55 | 64% | 74% | 8 | 610 | PASS |
| 82 | artic44 | muddy_field | 51 | 65% | 74% | 9 | 585 | PASS |
| 83 | artic44 | muddy_field | 44 | 64% | 75% | 7 | 520 | PASS |
| 84 | artic44 | muddy_field | 51 | 66% | 75% | 7 | 575 | PASS |
| 85 | artic44 | muddy_field | 42 | 67% | 76% | 6 | 500 | PASS |
| 86 | artic44 | muddy_field | 43 | 67% | 76% | 7 | 515 | PASS |
| 87 | artic44 | muddy_field | 43 | 67% | 77% | 6 | 510 | PASS |
| 88 | artic44 | muddy_field | 50 | 67% | 77% | 6 | 560 | PASS |
| 89 | artic44 | muddy_field | 50 | 68% | 77% | 6 | 560 | PASS |
| 90 | artic44 | muddy_field | 49 | 67% | 78% | 10 | 585 | PASS |
| 91 | artic44 | christmas | 45 | 67% | 78% | 6 | 525 | PASS |
| 92 | artic44 | christmas | 45 | 69% | 79% | 7 | 535 | PASS |
| 93 | artic44 | christmas | 49 | 70% | 79% | 7 | 565 | PASS |
| 94 | artic44 | christmas | 46 | 70% | 80% | 7 | 545 | PASS |
| 95 | artic44 | christmas | 46 | 71% | 81% | 6 | 540 | PASS |
| 96 | artic44 | christmas | 48 | 70% | 81% | 7 | 560 | PASS |
| 97 | artic44 | christmas | 52 | 71% | 81% | 7 | 590 | PASS |
| 98 | artic44 | christmas | 57 | 72% | 81% | 8 | 635 | PASS |
| 99 | artic44 | christmas | 57 | 73% | 82% | 9 | 645 | PASS |
| 100 | artic44 | christmas | 50 | 71% | 82% | 8 | 585 | PASS |

