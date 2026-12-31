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

## The driver's hands in a forklift cab

The driver has a model of their own, made from sums and not from a crew model: `cab_hand_shape.py` holds the bones, the shape and the two grips (rim and knob), `cab_hand.py` turns it into `src/plant/driver-arm-data.ts`.

1. `blender -b --factory-startup -P cab_hand.py -- OUT.ts OUT.npz` writes the arm to OUT.ts; copy it over `driver-arm-data.ts` in `src/plant`.
2. `npx vitest run tests/f25-operator-controls.test.ts` checks that no finger is in the rim or a knob, the wrists, the reach and the size. `HANDS=FILE` in front writes every number down.
3. `node cab-view.mjs OUTDIR [night] [noshadow] [seat close front right left truck move]` draws straight, both locks and each lever.
4. `node cab-game.mjs OUTDIR upright|sideways [night] [before=COMMIT]` does the same in the real Pit Team job on a phone, and prints the frame rate.

In both forklifts the hands use the knob grip: the left on the steering knob, the right on a lever. The rim grip is kept for a machine without a knob. `cab-view.mjs OUT back` shows the driver looking over the shoulder, `cab-game.mjs` films all of it in the real job.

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

## The quick route (the stage crew and the band)
For people who are mostly seen from a few metres. Five minutes of machine time and about half an hour of measuring and looking for each person, instead of a day. Nothing of an approved person is changed: the medic's finished head lends its SHAPE (skin, lids, mouth, teeth and face shapes), the hero crew's skeleton is read word for word from `build.py`.

1. **Raw model.** Front, back and side drawings (A-pose) to a multi-view maker, at most 20,000 triangles, with its pictures. Two were compared on the first person. The one kept matched the drawing, had clean folds and five separate fingers; the other was blurred and lumpy with a weak face.
2. **Two big head drawings** at the same size, `NAME-head-front` and `NAME-head-side` (facing right of the picture), flat light, eyes open, mouth shut. The face is painted from these, so they decide how good it looks close up.
3. **Settings** in `NAME.json`, in metres with the soles at 0: height, chin, collar, hem, boot tops, knee pads, where the raw neck is cut (in the middle of the neck, about 3 cm above the front of the collar: the maker's own necks and collars are clean, a cut at the collar leaves it ragged), the ears' box, the hat, the hair's colours. Read them off a straight front and side picture of the raw model.
4. `quick.sh NAME RAW.glb WORKDIR` runs all steps: `joints` (the Mac's own body and hand finder on pictures of the raw model; LOOK at `joints.jpg`, a finger or thumb can be off: `"mirror"` copies the good side, `"joints"` sets one by hand), `body` (bones, weights, hat), `head`, `pack` (far figure and game file). LOOK at `check.jpg` after `head`.

What `quick_head.py` does: finds where the two drawings lie on the raw face, reads the eyes off the drawing (whites, then the circle of the iris), stretches the clean head over with about 40 pins, fits it softly to the raw face, carries lids and lashes over eye to eye, and paints it from the drawings. Hair that stands off the head is kept from the raw model by its colour (`"hair"`), over a painted hairline.

Worth knowing: the face finder sometimes hangs (it is tried again, and what it found is kept in `marks.json`); it does not see a mouth under a big moustache, so those marks are written by hand. `"thin"` sets how much the clothes are thinned (hands and head keep every triangle). `"trunk"` is how far out the body goes before it is arm: too wide and the elbows are pinned to the chest. `"rigid"` ties a place to one bone, such as a plait on the chest.

More settings in `NAME.json`, all in metres: `"cut"` has `"drop"` (boxes of raw triangles to leave out; with `"gold": 1` only left-over jewellery goes, and cloth and hair in the box stay), `"all"` (how far over the cut everything raw goes), `"reach"` (half the width it looks at) and `"tuck": 0` (do not push the clean neck in behind the cloth; use it if points of skin show over the collar). `"face"` has `"tipDark"`, `"tipTop"`, `"beside"` and `"beforeEar"` (clearing the end of a brow or lash that the side drawing paints a second time), `"bare"` (places where the drawing has hair and the figure has skin) and `"cap"`, `"part"` (painted hair up under a hat). `"ironNeck"` smooths a creased raw neck. `"locks"` lets long hair, told by its colour, follow the head at the top and lie on the chest below, so it never swings with an arm. `"hoops"` can be silver or a diamond.

**Big hair and a bare neck** (band-3): the raw model has no skin where the hair hides the neck, and nothing covers the join. The settings for it:
- `cut.front`, `cut.side` and `cut.back` put the join close under the jaw, and `cut.round: 1` lets an oval stand in for the hidden skin. Without it the clean neck folds at the sides.
- `face.bareNeck: 1` keeps hair in the drawing off the neck paint. `neckJoin` is the colour beside the join as a share of the drawn skin (three numbers): measure the raw neck just below the cut and match it, or a pale strip shows under the jaw.
- `neckFar` is how far the raw edge may move to meet the clean neck. `face.chinSweep` smooths the creases a short chin squeezes up.
- `face.faceScale` is for a head drawing whose face is longer than the figure's: scale, height of the eyes, front of the face.
- The check picture shows the hoops white. Their colour goes on in the last step.

**A face that is right is frozen**: `quick_freeze.py keep WORK NAME.json`. From then on `quick.sh` compares every later head build and the packed file with it, points and face shapes, and stops if anything above the jaw line has moved.

`cut.whole` (all raw neck skin away, the clean neck runs down behind the clothes) was tried on band-3 on 31 December and did NOT pass: the longer neck pulled the lips and lashes out of shape. Do not use it as it is. If it is tried again, only points below the jaw may be stretched.

`face.pictures` names another set of head drawings: band-4's are without the glasses, or they are painted on to the skin under the real pair. Hands from another person: `quick_hands.py`, the giver is band-2.

**Always through the queue**, one person a turn: Blender and `quick_head.py` alike. The head step looks light but holds the 8 GB of this Mac for a minute.

Eyes: both irises are set the same share of half the eye's width in towards the nose, the drawing's own share held between .07 and .12 (`"irisIn"` sets it by hand). More looks turned in, less looks wall-eyed.

**Count the fingers first**, on the raw model, before anything is built: `quick_fingers.py count RAW.glb HEIGHT JOINTS.json PICTURE.jpg` gives every fingertip its own colour. Look at the picture as well as the number; six and seven fingers are common and are easily missed by eye. Two ways to put it right, always on a copy of the raw model:
- One extra finger: `quick_fingers.py drop RAW.glb HEIGHT JOINTS.json OUT.glb left:N right:N` smooths it away and goes on until five are counted. Find the joints again afterwards.
- More than one: `quick_hands.py RAW HEIGHT JOINTS GIVER GIVER_HEIGHT GIVER_JOINTS OUT OUT_JOINTS left:I,P right:I,P [sew]` puts another raw figure's whole hands on (I and P: that hand's numbers for the first and the little finger). `sew` is for a bare wrist. Never take hands from an approved person.

Hands in the body step: raw hands often lean all four fingers to one side, and then a fist closes with the little finger sticking out. `"fan"` turns each finger to where the hero crew's point. Every finger joint gets one more ring of points (`"knuckles": 0` leaves that out).

Thinning leaves every point on a seam of the picture alone. Joined across a seam, a triangle shows some other part of the sheet: torn specks on a vest that was clean in the raw model.

Size: `heights.json` holds every new person's height and is the only place to change one. `pack.py` scales the whole person evenly from it, then fits the walk to the legs. Run `quick.sh NAME RAW WORK pack` after a change; the settings in `NAME.json` stay in the size the person was built.

Before a file goes into the game folder, `quick_reach.mts` measures it: height, soles on the floor, and both hands round a bar, a mug and in a fist in the game's own holds. The end of the thumb must come within 41 mm of the bar and no finger more than 4.5 mm into a thing (3 mm for the soft fold at a finger's root; `"pads"` in the settings takes the flesh there down). It needs `hand-holds.ts`; set `HOLDS` if this branch has none.

The light head: a person less than 150 dots tall is drawn as the lighter figure, and its head must look like the full one there and at twice that size. `far.py` thins the body and head evenly, which breaks lips, brows and lash lines, so the `pack` step then runs `light_head.py IN.glb OUT.glb 2500`: surface nobody can see goes (teeth, under the hat), the lips stay exactly as they are (two folds that meet: every try at thinning them left pale specks or a broken mouth line), the rest is thinned, what is seen of the face is compared with the full head, and places that differ get more triangles, twelve rounds. `light_check.py OLD.glb NEW.glb` proves that every other byte of the file is the same, so both also work on a finished, approved person.

Skin: `"drawnSkin"` is the skin's colour on the approved sheet, [red, green, blue]. The game's sun lightens paint, so face, neck, arms and lids start deeper and come out as drawn. Without it the paint is left as it is.

Neck: `quick_neck.py` runs after every head build and stops it if daylight or the inside of the neck shows anywhere, standing, turned 45 degrees either way, nodding or looking up, seen from all round, above and below. The hat counts for people who wear one; without one the crown must be shut. A crease or the hidden lip may show as a hairline (0.6 and 1.2 mm). It also stops on any small tear in the head. `WORKDIR/neck.jpg` marks what it found in red. The step itself lays the raw neck's edge down on the clean neck, turns a 5 mm lip in from it on the same bones, closes folds and tears, and takes away the hidden neck below the edge.

Arms: `"upperArm"` and `"arm"` deepen the paint where the arm lies flat to the sun, [red, green, blue] as shares of 1, easing out across the elbow. Measure the daylight picture against the sheet first. `"palmTone"` is the palm against the back of the hand.

Colours: `"fleshTone"` darkens arms and neck to the painted face, `"hiVis"` is the colour a yellow vest starts from, `"lids"` in `"face"` rests the upper lids part of the way down.

`quick_check.py` runs by itself after the body step and stops the build on four faults that got through by eye: a finger that does not point where the finished crew's do, a wrist joint more than 1 cm from the middle of the arm, a thumb whose joints are shared out wrongly, and paint that differs from the raw model (blotches shown in magenta in `paint.jpg`).
