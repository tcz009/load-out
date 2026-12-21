# LOAD OUT / The Gaffer 100

Jim – Cockney London, Eleven v4. This replaces the 14-cue voice pack. A and B contain the same lines with alternate delivery. The first 14 cues retain the earlier takes. Use one edition only. The small MP3 edition has the same paths except for file extensions. Open Listen.html after extracting the folder to audition both performances side by side.

## Integration for DeepSeek

Load cues.json once. Map event names to current game events. Instantiate director(cues) from banter.mjs once per session. At each event, call the returned function with a list of currently appropriate cue IDs, a monotonic clock in seconds and a mode. It returns null or an object with event, caption, file and seconds. Play that file relative to this folder and send its caption to the subtitle layer. Use the app's actual playback end event as a final guard against overlap. Run node check.mjs to verify the pack.

- Modes are off, quiet, normal and chatty. Quiet excludes optional lines. Normal allows a joke 35 seconds after the last one ends. Chatty uses 12 seconds. The same optional line cannot play twice in a row. Secret lines have a five-minute cooldown per line. Gate them separately in the game, for example secret.tea on a third tea break or secret.midnight during a late shift.
- Pass only cues that match the actual state. Check the HUD and controls before enabling tutorial hints. Limit shift.start to a ten-minute call, truck.start to the Transit, truss.arch to an arch, and placement hints to the correct piece and orientation. Treat these as puzzle prompts. Suppress any unsupported trigger.
- Play locally with no speech service calls. Use separate voice volume and subtitles, unlock audio on a user gesture, duck the music during speech, and avoid preloading all 200 clips. Gameplay uses edition A only; edition B is available for explicit audition. If a recording fails, hold its original caption instead of substituting an older voice clip. Static guidance that has no matching recording remains text-only.
- Captions are the recording script. Splits were made using pauses and checked for duration and file integrity. Audition for pronunciation and caption accuracy before release. No live game changes are included.
