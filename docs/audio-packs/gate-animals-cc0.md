# The gate dog and the pigeons: sound credits

All four recordings are by **Joseph SARDIN**, [BigSoundBank.com](https://bigsoundbank.com), **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/), fetched 30 December 2026. No credit is required; it is given anyway.

| Sound | Source | Edit |
|---|---|---|
| `animal.dog_bark_1` to `_4` | [0916](https://bigsoundbank.com/barking-dog-s0916.html) | Single barks at 41.86, 157.18, 125.20 and 164.23 s, 0.36 s each |
| `animal.dog_bark_double` | 0916 | 97.76 to 98.60 s |
| `animal.dog_pant` | [1547](https://bigsoundbank.com/dogs-breathing-s1547.html) | 3.71 s loop from 3.96 s, 0.12 s crossfade at the join |
| `animal.dog_whine_1`, `_2` | [1544](https://bigsoundbank.com/dogs-barking-and-crying-1-s1544.html) | 1.00 to 1.66 s; 1.68 to 2.46 s at 0.88 speed |
| `animal.pigeon_wings_1`, `_2` | [0840](https://bigsoundbank.com/flight-of-a-pigeon-s0840.html) | 0.08 to 1.50 s, claps held down so that the feathers are heard; the second at 1.12 speed |

Everything is 32 kHz mono PCM16, with the rumble cut (110 to 200 Hz high pass) and short fades. The barks play at 0.94 speed, for a bigger dog. `src/site-service/gate-sounds.ts` decides when they are heard. There is no made-up stand-in: a sound that cannot be loaded stays quiet.
