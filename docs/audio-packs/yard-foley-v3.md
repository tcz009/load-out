# LOAD OUT: recorded Yard Foley review

First private sound-polish pass, based on v3.0.0. Original game audio remains recoverable from the verified review commit. No voice/music files or new paid services used. The sound previews were publicly playable HQ encodings of CC0-labelled recordings; changes include trimming, EQ, fades, peak control, compression on selected impacts, two-layer construction, and short crossfades for seamless mono 32kHz PCM loops. The original Yard archive remains documented as the original supplied archive, not the edited tree.

| Game cue | Source and credit | Edit |
| --- | --- | --- |
| Barn doors, sliding door | [Robo9418 – Various Vehicle Door Sounds](https://freesound.org/people/Robo9418/sounds/873238/) (CC0) | Rear door 20.70s + 21.70s, separated by .69s; sliding 15.05s. |
| Truss 1/2 | [jaimage – Metal Pipes Drop, Clank, Hit](https://freesound.org/people/jaimage/sounds/269692/) (CC0) | 2.55s and 6.42s segments. |
| Flightcases 1/2 | [Eoghan_HS – Metal case with latches](https://freesound.org/people/Eoghan_HS/sounds/875288/) (CC0) + original owner-supplied case body | 4.48s / 5.92s metallic impacts layered with filtered existing body. |
| Ratchet | [KenRT – Ratchet.wav](https://freesound.org/people/KenRT/sounds/319996/) (CC0) | Three actual mechanical turns. |
| Butterfly-style latch | [zeteny_zpx – Metallic attach, release](https://freesound.org/people/zeteny_zpx/sounds/575907/) (CC0) | Metallic attach/release around 3.10s. |
| Drape drop | [CHallSmith – Wild Cloth Movement for Foley](https://freesound.org/people/CHallSmith/sounds/870604/) (CC0) | Heavy fabric movement from 23.25s, 1.90s edit. |
| Smooth castors | [Sheyvan – Vehicle Wheels Trolley Large Medium 3](https://freesound.org/people/Sheyvan/sounds/570085/) (CC0) | 3s loop from 1.13s, 160ms seam. |
| Mast raising | [MamickaBeeGames – Forklift Raises Forks SFX](https://freesound.org/people/MamickaBeeGames/sounds/800356/) (CC0) | 2.5s loop from 1.6s, 180ms seam. |

All samples are approximations for fictional in-game equipment, not exact models or brand recordings except the recorded Sprinter vehicle source. Verify perceived loudness and timing on a real phone before promotion. No claims of real-world operating procedures are made.

## 23 December focused follow-up

- Truss pin: original 437 Hz ringing sample replaced with a 0.3 s damped recorded pipe/latch impact, using the existing CC0 jaimage and zeteny_zpx recordings; same 0.71 s container length.
- Spigot: independent recorded pipe first contact, damped highs; 0.27 s action in same 0.86 s container. Seat and pin now separated by 200 ms at restrained gains.
- Loading bay: only the original 2.04–4.14 s section containing an unrelated 1 kHz reverse alarm was repaired with matching room tone and 120 ms crossfades. Format/16 s loop seam unchanged; narrowband alarm energy reduced from 89.46% to 0.25% in affected section.
- Distinct revised URLs force fresh loading of these three sounds without invalidating the other Yard files. Original supplied archive and prior commits remain intact.
- Countdown ticks are short UI feedback; the actual vehicle reverse alarm keeps its dedicated cue.

- Dispatch ratchet is bounded to 0.5s at completion, with a short fade; closures and horn/chime follow measured sample durations. Other uses of the recorded ratchet remain intact.
- Field, seeded venue and free-build steps now select impact by kit/material instead of a generic flightcase. Managed orders use a discreet UI acknowledgement; delivery completion uses the actual kit impact. LED power and panel actions no longer layer a generic arcade reward/case effect over the dedicated foley.
- All 65 files decoded and measured; no clipping or duration mismatches were identified. The retained recorded sources remain the baseline. Tonal hydraulic/electric drive and tail-lift loops and thin recorded latches merit later listening/A/B on a physical device, not speculative replacement.
