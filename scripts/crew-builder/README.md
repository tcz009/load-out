# Crew builder

A page for making background people: crowds, visitors and site workers nobody talks to. The ten finished crew are not
touched and cannot be made with it.

    node scripts/crew-builder/start.mjs

Then open the address it prints. Only this computer can reach the page. `--share` lets a phone on the same home network
open it as well. Save writes one small file for each person into `scripts/crew-builder/saved/`.

## How it fits together

| File | What it does |
| --- | --- |
| `index.html`, `builder.ts` | The page |
| `start.mjs`, `saver.mjs` | Opens the page, keeps saved people |
| `people.bin` | Every part, ready for the game (about 4 MB, asked for only when somebody uses it) |
| `src/render/people-recipe.ts` | The choices, and what a saved person is |
| `src/render/crowd-people.ts` | Turns a saved person into somebody in the game |
| `run.mjs`, `shoot.mjs` | Pictures of the twelve saved people beside Terry |

In a job, with `parts = await loadPeople(url)`:

- **Crowds:** `await parts.openPictures(crowdPictures(list))`, then `new CrowdPeople(count, (i) => list[i], parts)` in place of
  `new CrowdFigures(count, look)`. `root`, `pose`, `commit` and `dispose` are the same. Each different person is one draw;
  2,500 triangles at most.
- **Somebody close by:** `await wearPerson(actor, parts, recipe)` puts a full person over a working figure, as the crew are.

No job uses it yet. When one does, copy `people.bin` to `public/assets/models/crew/` with its fingerprint in the name.

## Making the parts again

Only when a part changes. Each is run with `blender -b --factory-startup -P SCRIPT -- WORKDIR`, in this order:

1. `heads.py`: one clean head laid over the crew's heads, then ten new faces mixed from them (`faces.json`). Each new face
   takes its nose, eyes, mouth and jaw from different people and is evened out, so it is nobody's.
2. `hair.py`: seven hair styles (`hair.json`).
3. `bodies.py`: tops, trousers and boots, all fitted to one frame, with the colour taken out (`garments.json`).
4. `pack.py`: eyes, brows, hats and headsets, then everything into `people.bin`.
