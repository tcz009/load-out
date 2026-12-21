# LOAD OUT / Night Shift • original instrumental soundtrack 01

Each stereo track runs for 32 bars in 4/4 and returns to beat one. Pick one edition. Use the mobile AAC files in the game and keep the PCM WAVs for editing. The separate preview is a listening mix. Speech and effects are not baked into the loops.

| Cue | Title | Tempo | Scene |
|---|---|---|---|
| menu | Tea Break Shuffle | 134 | Home and garage |
| loading | Castor Groove | 112 | Standard load and truss puzzles |
| timed | Last Wagon Out | 174 | Timed shifts and final challenges |

## DeepSeek handover

Unzip in an isolated asset folder and review the existing audio manager. Keep the old music as a fallback. Map scene changes to cue IDs once. Preserve music volume, mute, voice and effects settings. Avoid running two speech duckers at once.

The optional music.mjs module accepts an existing AudioContext, the music output node, parsed tracks.json and an absolute URL for this folder ending in a slash. Resume the context inside a user gesture. Await play('menu'), play('loading') or play('timed'). Handle network or codec errors in the app. Call speaking(true) at speech start and speaking(false) after the last voice ends. The gain falls by about 9 dB. Call stop() on teardown. Reuse a single player and keep its bus separate from voices and sound effects.

Use loopEnd from the manifest to trim any AAC encoder padding. Use the WAV master if a target browser adds a gap. Test two consecutive repeats per track in iPhone Safari, rapid scene changes, mute, calls, backgrounding, offline launch and headphone playback. Do not preload the entire score as decoded audio.

Written and synthesised for LOAD OUT with original drum, bass and melody parts. No external sample packs were used. The master edition includes score.py for rebuilding both editions with Python, NumPy, SciPy and FFmpeg. Create empty mobile and masters folders next to the script before running it in a separate working copy.
