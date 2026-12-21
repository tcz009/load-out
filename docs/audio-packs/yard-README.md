# LOAD OUT / The Yard • Sound library 01

Open Listen.html after unzipping. Audition the two impact variants, then try the looping beds. The demo MP3 is a separate mix with Jim. The pack contains only the effects. Keep the Gaffer dialogue in its own folder and mixer bus.

These original synthesised effects are designed for a stylised game. They are not field recordings. All WAV masters are 32 kHz mono PCM. The smaller edition uses MP3 for single hits and keeps loops in PCM for clean repeat points.

## DeepSeek handover

Use sounds.json as the catalogue. The IDs are proposed audio cues. Connect them to existing events after checking the current game code. Keep original sounds as fallbacks and avoid doubling them. All gains are starting values. Listen on phone speakers and headphones before release.

- Feed the existing Web Audio context, an output GainNode, the parsed catalogue and an absolute directory URL ending in a slash to yard() in yard.mjs. Resume audio on the first user gesture. Load only the current venue and vehicle. Catch failures from handle.ready and use the fallback.
- Start loops once on state entry. Keep the returned handle, vary handle.setRate() gently with speed, and call handle.stop() on exit. Fade an outgoing venue over one second. Call stopAll() when leaving the scene and release(id) for unused buffers.
- Use one venue at a time. Use rain_on_roof as a quiet second layer if needed. Duck machinery and backgrounds by about 6 dB during speech. Give the user separate voice, machinery, ambience and music levels.
- Reverse beep is a single pulse. Repeat every 0.85 seconds only during reverse. Choose diesel or electric for the current machine. Trigger forks_in on engagement and forks_out on release. End a rising mast with hydraulic_release. End the tail lift with lift_stop.
- Play castors while rolling and stop on placement. Alternate suffixes _1 and _2 for impacts. Scale the volume with impact speed and ignore duplicate physics contacts for 150 ms. Trigger butterfly_latch on close and ratchet on securing a load. For truss joints pair spigot and truss_pin only after a valid connection.
- No app changes are included. Verify pause, resume, audio routing, browser decoding, memory, transitions and sustained play on a real iPhone. The catalogue is independent of the voice files.
