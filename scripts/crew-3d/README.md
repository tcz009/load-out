# A crew person from raw model to game

Terry was the first. The person is one skin with bones, laid over the plain working figure (`src/render/crew-skin.ts`): the job still moves the plain figure, so no job changes, and if the model will not load the plain figure stays. Walk, arms, legs and blink are Jim's own code.

## Steps

1. `blender -b --factory-startup -P landmarks.py -- RAW.glb OUT` makes square-on measuring pictures.
2. Copy `terry.json` to `NAME.json` and read the joints, eyes, mouth, brows, boot tops and pads off those pictures. Left side only; the right is mirrored. This is the only real hand work.
3. `make.sh NAME RAW.glb WORKDIR` builds the light model, pictures, bones and face shapes, packs it and puts it in the game (35 seconds). `far.py` adds a lighter figure on the same bones and pictures (`triangles.far` in the json, 4,800 if not given); the game swaps to it when they are small in the picture, never while they talk.
   The lighter figure's head must look like the full one at 150 dots tall, where the change happens, and at 300. Run `blender -b --factory-startup --python-exit-code 1 -P light_head.py -- IN.glb OUT.glb` on the finished file: the lips stay exactly as they are (two folds that meet: every try at thinning them left pale specks or a broken mouth line), the triangles come from the hat, the back of the head and the inside of the mouth, 2,500 at most. Then `light_check.py IN.glb OUT.glb` proves that every other byte is the same, so it is safe on an approved person.
4. `node shoot.mjs /assets/models/crew/NAME-xxxx.glb OUT` draws every pose. Look at `face` and `hands` first. A stray strand of hair comes off with a `trim` box in the json.
5. Add NAME to `CREW_SKINS`, under the name they speak by in `crew-speakers.ts`. In a job: load it next to the kit, one `new CrewCast(audio)` for everybody, `add(NAME, actor, model)`, `update(dt, camera, picture height)` after the job has posed its people, `dispose()` with the job. Whoever is heard then moves their own mouth, with no more work. `car-park-shift.ts` is the example.
6. Register the file in `public/assets/asset-manifest.json`, then `npm run -s assets:generate` and `npm run -s media:index:generate`.
7. `node in-game.mjs OUT` shows Terry in the real job at phone size, beside Jim, with frame times. Copy it for another job.

8. `node talk.mjs NAME OUT.mp4 SOUND...` films them talking, close up and then at the job's distance, with sound. Swap the sounds to try another voice, or NAME to try another person. The words come from `crew-voices.json` by file name, or write `file.m4a=The words said.` The end of the file name (hello, well-done, careful...) sets how the face acts it. `OUT-mouths.jpg` has every mouth shape in order, and it prints how closely the lips met on each m, b and p.

9. `node heard.mjs OUT NAME` plays the real job with the game's own recordings and prints whether the mouth moved, when, and that it stayed shut with the sound off. It also pictures the words on a phone held sideways, both figures at the same size, and the cost of eight people.
10. `node cones.mjs OUT.mp4 NAME STEPS` films them walking up, setting kit down and leaving, from the front and then the side at normal speed, and prints the fastest turn, how far each boot swings and lifts, how far a boot points away from the body, and any slide. A job moves and poses its people only through `planWalk` and `CrewPose` in `src/render/crew-steps.ts`: a facing set in one frame is what makes a leg kick out.
11. `node festival.mjs OUT_FOLDER [plain]` plays the Living festival through its own menus with Maya in it (`WHO=sam` follows Sam): pictures both ways up, a clip with sound, frame rate, time to draw, turning, boot slide and the closest pass to anybody. `plain` keeps the old figure for the numbers before. A boot slide is only read while the boot is flat (`c` .12 to .4): after that the heel lifts and the toe joint rolls forward over a sole that has not moved.
12. `node ending.mjs OUT_FOLDER [colin] [sideways] [shots]` plays the last lift of Truss and Hoists (with `colin`, the last mats of Flooring Crew) and films the rigger's or Colin's ending as a player sees it, with its sound, and prints frame rate, turning, boot slide and mouth. `shots` takes pictures of each part instead of a film.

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

## Eyes

Every eye fault so far had one of three causes. The faces were made with the irises turned in towards the nose. An iris painted into the face picture cannot move. And each eye was aimed by itself at the camera, which crosses them.

**A new person must meet these before anybody is shown a picture.** They are measured straight ahead at 2.5 m. "In" is how far the middle of the iris sits towards the nose, as a share of half the opening.

| What | Must be |
|---|---|
| In, each eye | 5 to 15 of 100. The medic (11) and Sam (13) are the ones to copy |
| Difference between the two eyes | 5 of 100 at most |
| White on the nose side | Always some: 1.5 of 100 of the opening at least |
| White in all | Half the opening at most |
| White above and below the iris | Never plenty of both at once (12 of 100), or they look startled. The upper lid touches or covers the top of the iris |
| Lids | Shut right over, and no eye shows through on the way down |

- **Straight from the start:** in `NAME.json` put each `iris` 5 to 15 of 100 of `half[0]` in from `at`, the same on both sides, and use `live`, so the eyes can move. Do not copy the drawing's eyes if they turn in: drawings usually do.
- **Aim only through `src/render/eye-aim.ts`**, in the game and in films. Both eyes get the same turn. Never aim each eye by itself. For a look into a lens turn the head until the eyes need less than 5 degrees, and keep the small jumps to about half a degree in a close-up.
- **Approved faces are locked**, turned in as they are: Terry 44 and 17, Colin 26 and 31, Jim 28 and 28, the DJ 24 and 30, Rosa 20 and 31, the sound man 24 and 24, Jake 22 and 22, Maya 21 and 21, the rigger 25 and 16, Lee 23 and 17 (their left, then their right).
- **`NEW_EYES` in `eye-aim.ts` is the switch.** `jim` is on: Tommy chose the eased eyes for Jim on 30 December, in the game and in videos. While Jim talks, or has their face to the player, both irises sit 20 of 100 in; at rest 28, as approved. `on` is the four in `EASED` (Terry, the DJ, Colin, Rosa), on since Tommy chose "New for all four" on 30 December. Maya, the rigger, Lee, Sam, Jake, the medic and the sound man stay as approved: nobody can see a difference on them. On, the irises ease out to 20 of 100 while somebody looks at you or talks, and the painted eyes of Terry and the DJ can move (`painted-eyes.ts` slides a copy of the painted iris; no model or picture changes). `CrewSkin.watch` then makes somebody look at a place in the world, eyes first.
- `npx vitest run tests/crew-eyes.test.ts` measures everybody and fails on cross-eyed, wall-eyed, a dead stare, too much white, or an eye through its lid. Add a new person to `PEOPLE` in `eye-people.ts`; `faults(seen)` without an approved face is the rule for new people.
- `node eyes.mjs OUT who=NAME set=you,looks,rest` draws them close up, now and with the new eyes, and counts the pixels that differ at rest (`base=COMMIT` against an older commit).
- The pigeons' eyes are on the sides of the head (75 degrees round, the same both sides) and do not blink. The dog's are painted and blink; the dog turns its whole head to look.

## Faces: shape first, paint last

- `face.py` does the last touches after paint: `faceShape` (rounder, shorter, wider), `browPiece` (brows as solid pieces that move with the skin), `forehead` (creases left out of the light, points untouched).
- **Another person's face (`headFrom3d`, `head.py`):** `now` and `want` are this one's own landmarks before and after, `from` the same points on the other face, `iron` flattens moulded brows, `wide` is face width by height, `puff` pushes one place out, `rim` is the line it is sewn along (under the brow, before the ear, under the jaw). The build log must say `open edges 0`.
- **Fresh skin (`skin`, `skin.py`):** paints face, ears and neck by place, so nothing of either raw picture is left. `collar` puts bare neck on the head's picture down to the cloth, so no picture edge crosses skin. `lashes` are solid and follow the blink. `ball` and `last` in `headFrom3d` round the nose end and clear the mouth corners.
- **After any change to these scripts** build Terry into a scratch folder and `cmp` it with the approved file: it must stay byte for byte the same.
- **The whole build in grey:** run `build.py`, `far.py` and `pack.py` with `GREY=1` into a folder of its own, then `shoot.mjs GLB OUT head`. Never put a grey model in `public/`.
- **Check a shape in plain grey before a full build:** `blender -b --factory-startup -P grey.py -- maya.json SKIN.npz OUT.jpg`, where `SKIN.npz` comes from a build without `faceShape`.
- Never smooth the points of a finished face to lose a crease: it pinches the chin and drags the paint.
- `restLid` rests the lids part way down, `clean` evens the skin, `neckEven` the neck, `kneesOut` opens the knees in the deepest squat, `handsFrom` borrows another person's hands (`hands.py`), and `hat`, `headset`, `radio`, `curls` come from `kit.py`. `curls.soft` lights the curls as one lock instead of shiny strands, and `kitRough` sets how dull the kit is (.48 if left out).
- **Shine painted into the raw picture** (Lee's pale temples and the streaks over the sideburn) is too bright for `recolour` to know as skin, so it stays. `noShine` brings only skin brighter than `above` times the skin's own colour (`skin`) down to it; `like` and `near` say what is skin, `from` where it fades in, `wisps` [side, from, to] takes loose pale hairs over a sideburn too. Nothing is blurred and only the head's colour picture changes.
- **Count the fingers on the raw model first.** Lee's came with six. `handsFrom.from` and `reach` say where the arm is cut for borrowed hands, and `wrists` draws a thick forearm in to meet them.
- Big people: `bodyWide` keeps a wide vest off the legs, `darkSkin` evens deep skin without greying it, `drop` deletes loose scraps by box, `lipSides` keeps each lip point with its own lip when the jaw opens, `earpiece` adds a coiled lead from ear to radio.
- **Big boots:** a sole longer than Jim's is tipped less at every step (`LONG_BOOT` in `jim-gait.ts`), or the knees fold and they walk in a crouch. Always watch the real walk in the job from the side.
- Measure the raw skin colour against the drawing as soon as a raw model arrives. `recolour` fixes a wrong one for free.
- **Hidden hips:** a long coat hides where the legs start. Put `hips` and `thigh` where Terry's are for the height, or the legs come out short and the person walks with bent knees.
- **Milder raw face than the drawing:** `nudge` moves places on it a little (brows down in the middle, mouth corners down), `greyHair` brings pale brows and moustache to one grey so `clean` leaves them alone.
- **Mouth under a moustache:** put the lip line a little below the hair (5 to 10 mm). On its edge the cut comes out ragged.
- **Hair across the face:** `fringe` gives the edge of the hair as [height, x] points: `left` for the shape, `paint` for the colour. Skin behind it takes its depth from the open side of the face, so the eye rim, lids and lashes pass behind the hair. An eye can have its own `arc` and `flick`. `hairHangs` lets hair fall past the chin, `deepen` brings back washed-out hair colour.
- **Scraps of skin in the hairline:** `hairFill` paints them the hair colour. Pick the bad pixels in the viewer first and read their place: some sit behind the edge of the forehead, so only depth (`behind`) tells them from skin.
- **Bare arms and chest:** list them in `tidy.iron` and `bare`, or baked freckles and folds stay as dents. `handsFloor` keeps the person's own hands. `headphones`, `bands` and `hoops` come from `kit.py`; `trim` removes the lumpy raw ones first.
- **Short legs in long boots:** put the ankle (`foot`) about .085 above the sole line, even inside a tall boot, and the `toe` joint at the ball of the foot. Too high or too far forward and the knee folds as the heel lifts.
- **Standing in the scene:** the plain figure must be a child of the scene, not of a moved group. The 3D person plans their footsteps from its position.
- **Boots wider than the hands:** set `handsFrom.floor` and `wrists.floor`, or the cut for new hands also slices the boots and the wrist step drags them out of shape. The build log must say `open edges after sewing 0`.
- More kit in `kit.py`: `glasses`, `lanyard`, `pens`, and `goggles` and `chevrons` inside `hat`.
- **Dirty-looking face:** look at it as bare clay first; it is usually the shape, not the paint. `tidy` (`tidy.py`) irons the raw face and makes its eye rims new on the full detail, and the head then takes its bumps from that shape, not from the raw bump picture. Set `clean.flat` to 0 with it.
- **Brows and moustache:** `greyHair.shapes` are outlines measured on the shape, so the paint ends where the hair does. **Life in the skin:** `warm` puts soft colour in cheeks, nose and ears.

## Big beard over a high collar (Colin)

- `beardOver` parts head from clothes by the raw paint between two heights, because no level line can: grey is hair, skin is skin, the rest is cloth. The beard goes with the head and the collar with the chest. `face` is where red means lips, not shirt; `nape` is where the back of the collar ends.
- `beard` paints beard, moustache, brows and cap from outlines in one go: `streak` is the grey low in the beard, `cap` the edge of the cap.
- **Lips that tear or stick when the jaw opens:** the raw model has too few points there. `tidy.fine` splits it finely in a box before anything is ironed (do the eyes the same way), an iron box with `lips` goes across the lip line, `groove` presses the line back in, and `triangles.mouth` keeps the detail in the light model. `sliver` then clears the thinnest triangles; without it the build stops at "bone heat found no way", or one stray triangle fills the whole picture and the head goes blurred.
- `tidy.ownBall` keeps the raw eyeball when it is already round. `browTall` is how high a band the brows move in.
- **At a wheel:** `CrewSkin.seated` folds the legs away below the window, `thumbAt` moves the raised thumb, and `AtTheWheel.wear` puts both fists on the rim. See `src/flooring/first-vehicle.ts`.

## Too real beside the others (Jake)

- When only the face is wrong, keep the body and put an approved person's head on it with `headFrom3d`: that head is clean and already in the house style. Use the donor's `now` points as `from`, and `want` read off this person's own drawing, face shape, ears, nose and mouth included. Then fresh `skin`, own eyes and own brows, so nothing of the donor's look is left. Put them side by side afterwards.
- **A slit in a brow:** `browPiece.slit` is [side, from slice, to slice]; `taper` is how thin the end goes.
- **Short back and sides:** `skin.fade` goes from hair to skin by brightness, so there is no line. `skin.under` keeps the shade under an ear from being taken for hair, `skin.earFrom` and `live.fade` stop colour ending in a line down the side of the face.
- **Stand-up collar:** `beardOver.stiff` ties its whole height to the chest, or the top edge tears. `tee` puts the neck of a white shirt on the head's picture. The third number in `face` keeps the chin from being read as cloth.
- **Padded jacket:** `armLine` keeps the panel by the armpit still while the arm swings.
- **Hi-vis hung half on, and a chain:** `vest` and `chain` (`hivis.py`). The vest bridges the seams of the jacket and bends with the cloth under it. `chain.behind` takes the chain round the neck, or its ends stand up beside it.
- **Walking before they have a job:** `AS=jake node cones.mjs OUT.mp4 terry place:C1` puts the new model on Terry's figure. `heard.mjs` takes `AS` as well.

## Kit that bends: helmet and harness (`rigging.py`, the rigger)

- `helmet` sits over the hair, which goes in under it by itself; its chin strap goes down with the jaw. `harness` lies on the cloth all the way round: every slice of a strap takes the weights of the cloth under it, so it bends with the body and does not stretch. Points are in the raw model's space, angles in radians round the belt from the front (plus is their left).
- Whatever hangs on the belt is held out by the widest part of the hip below it. `armsIn` (.17 if left out) is how far the arms come in from Jim's: give less with things on the hips, or the hands go through them in the walk.
- The chest ring goes into the model's `extras.ring`; `CrewSkin.chestRing` finds it on the moving body. `CrewSkin.grips` close a whole fist round something that runs a given way, and `aloft` hangs the legs from the harness. `src/render/arrivals/down-a-rope.ts` uses all three.
- Fair hair on fair skin: `skin.green` tells one from the other by colour, and `lidTone` gives the lids their own colour, or a fringe over the eye tints them.
- **Hairlines on the shoulders:** cloth above `headFrom` lands in the Head picture and picks up skin at its edges. `collar.cloth` moves it to the Body picture.
- **Hair over the eye:** `tidy.fringe` is the edge of the strand and `tidy.mirror` does the job on the mirror image when it hangs over their right eye. `hairDark` tells fair hair by its red being darker. An iron box with `all` irons hair and brows too. `hairOver` paints the strand and keeps skin colour off it; its `behind` boxes are the skin just under it, found by the light model's own faces, because the bake there reaches the strand instead.
- `skin.also` boxes are skin whatever the raw colour says. `browTone` gives brow pieces their own colour.
- **A stall when somebody turns up:** a model nobody has seen yet goes to the graphics chip on its first picture (950 ms here). Draw it once while the job loads: `RiggerDown.warm`.
- **Frame rate:** `ending.mjs OUT measure`. Filming and stills slow it down, so their numbers are not fair ones.
- The front picture: ask for a "high quality 3D rendered character, FRONT VIEW, A-pose, NO outlines" with the drawing beside it. Without those words a drawing comes back as a drawing.

## The guard dog
`blender -b --factory-startup --python-exit-code 1 -P scripts/crew-3d/dog.py -- RAW.glb WORKDIR OUT.glb` lightens the raw model, bakes its picture, gives it 25 bones and eyelids (15 seconds). It has no moves in the file: `src/render/guard-dog.ts` walks, sits, looks and wags it, `src/site-service/gate-dog.ts` puts it on the car park gate, and `tests/guard-dog.test.ts` measures its paws and tail against the ground.

## The site rat
No raw model and no paid service: `rat.py` is the whole rat, as sums. `blender -b --factory-startup --python-exit-code 1 -P scripts/crew-3d/rat.py -- OUTDIR` writes `rat.glb` (30 seconds, no picture drawn, so no heavy turn needed). `rat.rgb` beside it is the picture as plain bytes, for tests only.

- **Shapes:** each part is a formula (`body`, `head`, `hand`...), turned into an even skin, thinned, and laid back on the formula. Change a number there, not in the mesh.
- **Fur:** about 9,500 locks are painted one by one on the real surface, front over back, so no seam shows. Over them stand about 610 small cards of cut-out hair (`fluff`), laid like slates, each with the colour of the paint under its root. They are what makes the outline soft. Their four little pictures are drawn by `tile`. Longer or steeper cards make a hedgehog of it, and equal ones look like roof tiles. The lighter figure has no cards, only 110 solid tips.
- **Head:** drawn at its first size and made 1.17 times bigger as the very last step (`grow`), so every number on the face stays in the first size. `onHead` in `rat-figure.ts` does the same sum.
- **Mouth:** shut by its shape, not by turning the jaw: the jaw stands up inside the muzzle and only what is hidden at rest is painted dark. The two front teeth have a bone of their own and wait inside the lip until the mouth opens.
- **Ears:** a material of their own that glows a little, and no shadow from them, or a black patch lands on the neck.
- **Bones:** 37, all with no turn at rest and all standing alone in the game, so one can be made fatter without the next. `belly` only does something when it sits: it drops the pot belly forward. `src/render/rat-figure.ts` moves them: run, creep, sniff, sit and nibble, look, blink, ears, tail. There are no moves in the file.
- **RatFar** in the same file is the lighter figure on the same bones.
- `PICTURES=FOLDER node scripts/crew-3d/rat-view.mjs RAT.glb OUT sheet film` draws the approved picture beside the model, the phone views and the film frames. `RAT_GLB=RAT.glb npx vitest run tests/rat-figure.test.ts` measures feet, tail, hands and nose on a build that is not in the game yet. `node scripts/crew-3d/rat-in-job.mjs RAT.glb OUT` stands three in the real Rubbish Round, in its own light, on both phone shapes and close up.
- **In the job:** `src/refuse/refuse-rats.ts` decides everything they do (no drawing, `RAT_SIZE` is the one number for their size) and `refuse-rats-view.ts` draws it. They look at the round and the round does not know they are there. For a dog, put it in `scares`; for a line from somebody, listen to `onEvent`. `node scripts/crew-3d/rat-shift.mjs cost|film|still OUT` measures a frame, films a messy shift, or takes sideways stills.
- The eyes face a little outwards, both the same, and both turn together. The lids slope down to the outside only a little and the mouth curves up at both ends: that is what makes it friendly, so keep both.

## The driver's hands in a forklift cab

The driver has a model of their own, made from sums and not from a crew model: `cab_hand_shape.py` holds the bones, the shape and the two grips (rim and knob), `cab_hand.py` turns it into `src/plant/driver-arm-data.ts`.

1. `blender -b --factory-startup -P cab_hand.py -- OUT.ts OUT.npz` writes the arm to OUT.ts; copy it over `driver-arm-data.ts` in `src/plant`.
2. `npx vitest run tests/f25-operator-controls.test.ts` checks that no finger is in the rim or a knob, the wrists, the reach and the size. `HANDS=FILE` in front writes every number down.
3. `node cab-view.mjs OUTDIR [night] [noshadow] [seat close front right left truck move]` draws straight, both locks and each lever.
4. `node cab-game.mjs OUTDIR upright|sideways [night] [before=COMMIT]` does the same in the real Pit Team job on a phone, and prints the frame rate.

In both forklifts the hands use the knob grip: the left on the steering knob, the right on a lever. The rim grip is kept for a machine without a knob. `cab-view.mjs OUT back` shows the driver looking over the shoulder, `cab-game.mjs` films all of it in the real job.

## Hands: what every new person must pass

Do this before anybody is shown, stage crew, band and background people alike.

The holds live in one place, `src/render/hand-holds.ts`: relaxed, flat, bar, edge, panel, tool, lever, knob, radio, mug, point, thumb, fist, wave. It reads palm length, finger thickness and joints off the model and shuts each finger until its skin is on the thing. A job asks for a hold by name (`JimArm.grip`); do not add finger angles to a job.

Only `OWN_WAY` in that file goes by name, for a hand that does not suit a hold: the medic keeps the old fist on a tool and a lever (the new one opens a tear at the knuckles), and the thumbs of the rigger and Rosa go straight across a mug. Pointing and the wheel knob are off for everybody (`NOT_YET`): the skin beside the first finger tears. Take a name out when that hand is mended, not before. A test holds each one.

1. **Count the fingers.** Four and a thumb on each hand. Generated models sometimes come with five (the DJ did).
2. **Joints inside the fingers.** `npx vitest run tests/crew-thumbs-up.test.ts` allows 9 mm off the middle of the finger. `mendHands` in `crew-hands.ts` puts joints right at load. The model file stays as it is.
3. **Every hold.** Add the person to `tests/hand-holds.test.ts`. It fails on skin inside the thing, fingers or thumb hanging off it, joints bent backwards or too far, spread fingers, and a jump from one hold to the next. Do not raise a limit to get somebody through.
4. **Look.** `node scripts/crew-3d/hands.mjs OUT name` takes close-ups of every hold from three sides, the old angles above the new. Look as a stranger: would you call it a real hand?
5. **Hands at rest.** The relaxed picture must look like the approved one.

| What you see | Where to look first |
|---|---|
| Finger folds like a broken stick, or a claw | Joint outside the finger: step 2 |
| The thing floats, or sits inside the palm | A fixed point used for a different size of hand: use `grip` |
| Skin tears between two fingers | Skin weights shared by both fingers, worst when pointing |
| Wrist snapped | The job aims the hand at a bad angle, not the hold |

## Who sits in the forklift

An approved crew person drives: `ManualForklift.create(audio, tineAt, forkTip, 'terry')`, or `fork.wear(who, model)` at any later time. From outside it is their own model, body and hands (`src/plant/seated-driver.ts`); from the seat it is the arm above in their skin and sleeve colours. The plain figure stays only if the model cannot be fetched. They change to the light figure by themselves when small on the screen, so crew-driven trucks need nothing more.

- `DRIVERS` lists who has been fitted and how they sit. Terry and the rigger fit the F25; Colin has the lorry's own forklift. Rosa and Maya touched the wheel or the roof, and Jake, Sam and Lee are too tall for the F25, so they are not on it.
- Never the same person twice in a job: `tests/seated-driver.test.ts` holds the list of who is on foot, and measures hands, wrists and every part of the cab. `SEATED=/tmp/x` writes the numbers out.
- `node cab-view.mjs OUT who=terry wide other back lever` shows them in the cab, `node driver-game.mjs OUT pit|ticket|steel upright|sideways` in the real jobs, with the frame rate and the download.

## One person made over into another (the medic, from a copy of Maya)

- `remodel` in the settings file, `remodel.py`: no new raw model, so it costs nothing. `medic.json` reads Maya's raw file; Maya's own files are not touched. `make.sh medic "…/Crew 3D/maya.glb" WORKDIR`.
- **Shape first:** the vest is pressed on to one smooth shirt shape (`shirt`: half width, front and back by height), curls are ironed into a cap with a new hairline (`hair.line`, seen from the front, and `sideLine` above the ears), and the bun is drawn out along `tail.path`. Cuffs and hems are cut straight through the mesh, or they fray.
- **Paint by place, not from the raw picture:** otherwise the first person's clothes show through. The first person's `now` points stay; `want` comes off the new drawing.
- **`heatOn`:** cloth pressed flat on itself lets no bone heat through. The heat is run on a closed stand-in and read off that.
- **`uniform`:** belt, pouch, gloves and sleeve patches as kit. The collar, lapels and T-shirt neck are now built as smooth sheets at the end of `medic_head.py`.
- **Clean light:** `hair.softLight` evens out the light on the combed hair and `hair.softJaw` on the jaw and lower cheeks, and the baked bumps are flattened over the same jaw. Smooth only one of the two and the chin goes blotchy orange. `paint.calm` does the same for the picture inside the hair.
- **Clean the seam before thinning (`hair.seam`, the height it starts at).** The ring where the new head was sewn on lies crumpled under the hair, with edges of three or more faces. Blender will not thin those, so it eats the back of the hair and the ponytail instead. If one part of a light model comes out in torn shards, count such edges first.
- `hair.chinLight` tips the chin's light less to the ground, `hair.partSoft` evens the parting too, `lashes.inward` fills the lash line to the lid, `browPiece.inner` rounds the brow's inner end, and a strand with `lock` is a flat tapered lock instead of a string.
- Hair in strands, not a cap: `hair.groups` is how many strand groups, `hair.clump` how deep the gaps are cut, `hair.fan` starts the strands along the parting on both sides, `hair.partFrom` is where the parting starts to sink, and the paint's `band` and `sheen` place the shine. `nostrilFlat`, `nostrilTo` and `nostrilMuch` soften the nostrils and `browRough` makes brows matt. All are optional: leave them out and nobody else changes by a byte.
- `faceShape.cant` tips the eyes up at their outer ends: `[[eye x, height], reach, angle]`.
- The head's picture is only for points near the middle (`|x| < .3`). Raised fingertips are as high as the chin and came out black, like the hair.
- Eyes that move (`live`) now follow `headBigger`. Before, they pointed at the floor.
- **A head sculpted from the drawing (`headScript`, in `medic.json` and `sound.json`):** three rounds of nudging a borrowed face never became the drawing, so `medic_head.py` now throws the whole raw head away and builds a new one after `build.py`. The head is one smooth formula measured off the drawing, landmarks are read in the drawing's own dots and turned back on to it through its camera, the light comes from the formula (no lumps), hair is combed strand by strand from parting to tie, and all paint is by place. The older `remodel`, `eyes`, `mouth` and brow settings for the medic's head still run but nothing of them is seen; body, hands and kit still come from there. `make.sh` runs it only for a settings file that names it, so nobody else changes.
- **The sound man (`sound_head.py`, from a copy of Colin):** the same way of working, and further: of Colin only the skeleton, the forearms and the hands are left. Head, beard, moustache, hair and bun, T-shirt, shorts, calves and shoes are all formulas in this one file. Clothes are meshed as closed solids, thinned, laid back on the formula, and every opening gets a sewn band over its edge. In `sound.json` only the body settings still count; Colin's cap and vest settings do nothing.
- Always put the two side by side at the end: face shape, eyes, brows, nose, hair and colours all have to differ.
