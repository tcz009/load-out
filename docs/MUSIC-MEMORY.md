# Music memory follow-up to v2.3

The original career soak read 35.6 versus 98.2 MiB in Chromium. The music-only block in the probe table still read 68.9 MiB. Legacy loading music also has a seam bridge. A flat minute cannot determine long-term retention.

The engine now edits the final 8 ms of each newly decoded loop directly, before it reaches the cache or a source. The cache keeps one track by default. The pure copy helper is still available for measurement. No runtime bridge allocates another full PCM track. At 48 kHz the 68.57-second stereo loading cue previously requested an extra 25.11 MiB of destination PCM plus 25.11 MiB of temporary arrays across both channels. Those figures describe allocation volume, not a measured heap reduction.

## Verification

Open the diagnostics audio tab with ?diag=1. Music cache MiB counts sample frames × channels × 4 once per cached buffer, including decoder padding. It excludes the decoder, compressed files, browser-owned playback copies and uncached fades. Pending counts loads, fading counts sources waiting for their scheduled stop. Yard ambience and other cached samples are counted separately. Gaffer media elements have browser-managed backing storage with no PCM byte count exposed here.

Compare both builds under the same manual quality, sample rate and device settings. Use fresh profiles, service workers blocked and identical warm-up and sampling schedules. Run the menu, career and timed scenes, repeat 20 transitions, suspend and resume, then run a 10-minute soak. Repeat with music pack requests blocked to exercise legacy audio, then with all audio blocked. Check after fades settle that pending and fading reach zero and the default music cache holds at most one track. Check both cached replays and freshly decoded loops.

Capture heap snapshots and ArrayBuffer backing storage before unlock, after steady playback, and after the soak. Compare retained buffers, renderer process memory and frame times. Record real phone results separately. Report measured changes only.
