# A crew person from raw model to game

Terry was the first. The person is one skin with bones, laid over the plain working figure (`src/render/crew-skin.ts`): the job still moves the plain figure, so no job changes, and if the model will not load the plain figure stays. Walk, arms, legs and blink are Jim's own code.

## Steps

1. `blender -b --factory-startup -P landmarks.py -- RAW.glb OUT` makes square-on measuring pictures.
2. Copy `terry.json` to `NAME.json` and read the joints, eyes, mouth, brows, boot tops and pads off those pictures. Left side only; the right is mirrored. This is the only real hand work.
3. `make.sh NAME RAW.glb WORKDIR` builds the light model, pictures, bones and face shapes, packs it and puts it in the game (35 seconds).
4. `node shoot.mjs /assets/models/crew/NAME-xxxx.glb OUT` draws every pose. Look at `face` and `hands` first. A stray strand of hair comes off with a `trim` box in the json.
5. Add NAME to `CREW_SKINS`, load it next to the job's kit, `new CrewSkin(actor, template)`, `update(dt)` after the job has posed its people, `dispose()` with the job. `car-park-shift.ts` is the example.
6. Register the file in `public/assets/asset-manifest.json`, then `npm run -s assets:generate` and `npm run -s media:index:generate`.
7. `node in-game.mjs OUT` shows Terry in the real job at phone size, beside Jim, with frame times. Copy it for another job.

8. `node talk.mjs NAME OUT.mp4 SOUND...` films them talking, close up and then at the job's distance, with sound. Swap the sounds to try another voice, or NAME to try another person. The words come from `crew-voices.json` by file name, or write `file.m4a=The words said.` The end of the file name (hello, well-done, careful...) sets how the face acts it. `OUT-mouths.jpg` has every mouth shape in order, and it prints how closely the lips met on each m, b and p.

Speech is Jim's own mouth plan (`gaffer-speech.ts`), moved to where each sound is really heard in the recording (`speech-align.ts`) and played on the crew face (`crew-talk.ts`).

`tests/crew-skin.test.ts` holds the size, face shapes, reach, planted boots and the plain figure coming back. `tests/crew-talk.test.ts` holds the timing, the shut lips and the moods.

## What the raw model needs

- Standing straight, arms 30 to 45 degrees out, palms to the legs, feet a little apart, facing square to the front.
- Fingers apart and slightly bent, five on each hand, nothing in the hands.
- Mouth closed and relaxed, both eyes open and looking ahead, whole round irises, no lids over them.
- Even, flat light: no shadow, shine or rosy patches painted on the skin.
- Hair in solid clumps, not strands. Hats, helmets, radios and glasses as separate models, or they cannot come off and the hair under them is missing.
- Nothing hanging loose or touching the arms: straps, long coats and lanyards stick to whatever they touch.
- No freckles, stubble or spots in the picture: they come back as dents in the skin. They are painted on afterwards (`freckles`, `heal`).
