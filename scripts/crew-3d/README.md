# A crew person from raw model to game

Terry was the first. The person is one skin with bones, laid over the plain working figure (`src/render/crew-skin.ts`): the job still moves the plain figure, so no job changes, and if the model will not load the plain figure stays. Walk, arms, legs and blink are Jim's own code.

## Steps

1. `blender -b --factory-startup -P landmarks.py -- RAW.glb OUT` makes square-on measuring pictures.
2. Copy `terry.json` to `NAME.json` and read the joints, eyes, mouth, brows, boot tops and pads off those pictures. Left side only; the right is mirrored. This is the only real hand work.
3. `make.sh NAME RAW.glb WORKDIR` builds the light model, pictures, bones and face shapes, packs it and puts it in the game (35 seconds). `far.py` adds a lighter figure on the same bones and pictures (`triangles.far` in the json, 4,800 if not given); the game swaps to it when they are small in the picture, never while they talk.
4. `node shoot.mjs /assets/models/crew/NAME-xxxx.glb OUT` draws every pose. Look at `face` and `hands` first. A stray strand of hair comes off with a `trim` box in the json.
5. Add NAME to `CREW_SKINS`, under the name they speak by in `crew-speakers.ts`. In a job: load it next to the kit, one `new CrewCast(audio)` for everybody, `add(NAME, actor, model)`, `update(dt, camera, picture height)` after the job has posed its people, `dispose()` with the job. Whoever is heard then moves their own mouth, with no more work. `car-park-shift.ts` is the example.
6. Register the file in `public/assets/asset-manifest.json`, then `npm run -s assets:generate` and `npm run -s media:index:generate`.
7. `node in-game.mjs OUT` shows Terry in the real job at phone size, beside Jim, with frame times. Copy it for another job.

8. `node talk.mjs NAME OUT.mp4 SOUND...` films them talking, close up and then at the job's distance, with sound. Swap the sounds to try another voice, or NAME to try another person. The words come from `crew-voices.json` by file name, or write `file.m4a=The words said.` The end of the file name (hello, well-done, careful...) sets how the face acts it. `OUT-mouths.jpg` has every mouth shape in order, and it prints how closely the lips met on each m, b and p.

9. `node heard.mjs OUT NAME` plays the real job with the game's own recordings and prints whether the mouth moved, when, and that it stayed shut with the sound off. It also pictures the words on a phone held sideways, both figures at the same size, and the cost of eight people.
10. `node cones.mjs OUT.mp4 NAME STEPS` films them walking up, setting kit down and leaving, from the front and then the side at normal speed, and prints the fastest turn, how far each boot swings and lifts, how far a boot points away from the body, and any slide. A job moves and poses its people only through `planWalk` and `CrewPose` in `src/render/crew-steps.ts`: a facing set in one frame is what makes a leg kick out.
11. `node festival.mjs OUT_FOLDER [plain]` plays the Living festival through its own menus with Maya in it: pictures both ways up, a clip with sound, frame rate, time to draw, turning, boot slide and the closest pass to anybody. `plain` keeps the old figure for the numbers before. A boot slide is only read while the boot is flat (`c` .12 to .4): after that the heel lifts and the toe joint rolls forward over a sole that has not moved.
12. `node ending.mjs OUT_FOLDER [sideways] [shots]` plays the last lift of Truss and Hoists and films the rigger's ending as a player sees it, with its sound, and prints frame rate, turning, boot slide and mouth. `shots` takes pictures of each part instead of a film.

Speech is Jim's own mouth plan (`gaffer-speech.ts`), moved to where each sound is really heard in the recording (`speech-align.ts`) and played on the crew face (`crew-talk.ts`).

`tests/crew-skin.test.ts` holds the size, face shapes, reach, planted boots and the plain figure coming back. `tests/crew-talk.test.ts` holds the timing, the shut lips and the moods. `tests/crew-cast.test.ts` holds who speaks, when nobody's lips may move, and the lighter figure.

## What the raw model needs

- Standing straight, arms 30 to 45 degrees out, palms to the legs, feet a little apart, facing square to the front.
- Fingers apart and slightly bent, five on each hand, nothing in the hands.
- Mouth closed and relaxed, both eyes open and looking ahead, whole round irises, no lids over them.
- Even, flat light: no shadow, shine or rosy patches painted on the skin.
- Hair in solid clumps, not strands. Hats, helmets, radios and glasses as separate models, or they cannot come off and the hair under them is missing.
- Nothing hanging loose or touching the arms: straps, long coats and lanyards stick to whatever they touch.
- No freckles, stubble or spots in the picture: they come back as dents in the skin. They are painted on afterwards (`freckles`, `heal`).

## Faces: shape first, paint last

- `face.py` does the last touches after paint: `faceShape` (rounder, shorter, wider), `browPiece` (brows as solid pieces that move with the skin), `forehead` (creases left out of the light, points untouched).
- **Another person's face (`headFrom3d`, `head.py`):** `now` and `want` are this one's own landmarks before and after, `from` the same points on the other face, `iron` flattens moulded brows, `wide` is face width by height, `puff` pushes one place out, `rim` is the line it is sewn along (under the brow, before the ear, under the jaw). The build log must say `open edges 0`.
- **Fresh skin (`skin`, `skin.py`):** paints face, ears and neck by place, so nothing of either raw picture is left. `collar` puts bare neck on the head's picture down to the cloth, so no picture edge crosses skin. `lashes` are solid and follow the blink. `ball` and `last` in `headFrom3d` round the nose end and clear the mouth corners.
- **After any change to these scripts** build Terry into a scratch folder and `cmp` it with the approved file: it must stay byte for byte the same.
- **The whole build in grey:** run `build.py`, `far.py` and `pack.py` with `GREY=1` into a folder of its own, then `shoot.mjs GLB OUT head`. Never put a grey model in `public/`.
- **Check a shape in plain grey before a full build:** `blender -b --factory-startup -P grey.py -- maya.json SKIN.npz OUT.jpg`, where `SKIN.npz` comes from a build without `faceShape`.
- Never smooth the points of a finished face to lose a crease: it pinches the chin and drags the paint.
- `restLid` rests the lids part way down, `clean` evens the skin, `neckEven` the neck, `kneesOut` opens the knees in the deepest squat, `handsFrom` borrows another person's hands (`hands.py`), and `hat`, `headset`, `radio`, `curls` come from `kit.py`. `curls.soft` lights the curls as one lock instead of shiny strands, and `kitRough` sets how dull the kit is (.48 if left out).
- Measure the raw skin colour against the drawing as soon as a raw model arrives. `recolour` fixes a wrong one for free.

## Kit that bends: helmet and harness (`rigging.py`, the rigger)

- `helmet` sits over the hair, which goes in under it by itself; its chin strap goes down with the jaw. `harness` lies on the cloth all the way round: every slice of a strap takes the weights of the cloth under it, so it bends with the body and does not stretch. Points are in the raw model's space, angles in radians round the belt from the front (plus is their left).
- Whatever hangs on the belt is held out by the widest part of the hip below it. `armsIn` (.17 if left out) is how far the arms come in from Jim's: give less with things on the hips, or the hands go through them in the walk.
- The chest ring goes into the model's `extras.ring`; `CrewSkin.chestRing` finds it on the moving body. `CrewSkin.grips` close a whole fist round something that runs a given way, and `aloft` hangs the legs from the harness. `src/render/arrivals/down-a-rope.ts` uses all three.
- Fair hair on fair skin: `skin.green` tells one from the other by colour, and `lidTone` gives the lids their own colour, or a fringe over the eye tints them.
- The front picture: ask for a "high quality 3D rendered character, FRONT VIEW, A-pose, NO outlines" with the drawing beside it. Without those words a drawing comes back as a drawing.
