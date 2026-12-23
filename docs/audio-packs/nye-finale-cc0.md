# London Eye NYE — fictional finale sound credits

Both public source recordings are **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/). They are generic celebration recordings, not London Eye or London NYE location audio.

| Runtime cue | Source and credit | Prepared edit |
|---|---|---|
| `venue.nye_fireworks` | [Eightmate — Fireworks (Distance Ambience), 21 February 2025](https://freesound.org/people/Eightmate/sounds/789562/) · CC0 | 46.15–58.55s excerpt, 32 kHz mono PCM16, mild 42 Hz HPF/8 kHz LPF, 0.4s raised-cosine wrap, gentle final burst lift. Exact 12.000s loop. |
| `venue.nye_crowd_cheer` | [BerlinGameScene — BerlinGameScene.com Crowd Cheer 4, 17 March 2015](https://freesound.org/people/BerlinGameScene/sounds/267246/) · CC0 · **BerlinGameScene.com** | First 6.4s, 32 kHz mono PCM16, 155 Hz HPF/5 kHz LPF, restrained gain, .18s entry and .85s fade. One stinger only when the player starts the show, not on resume or every loop. |

The global AudioEngine owns SFX/master mute and volume, speech ducking of the loop bus, visibility suspension, lazy fetch/decode and cache. The chapter starts the loop after show entry; it cancels both chapter sounds on strike/restart/exit, including a delayed decode. No fee, account, proprietary recordings or external service are required at runtime.
