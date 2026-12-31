# LOAD OUT — Menu organisation

Five tabs, always at the top: Home, Career, Jobs, Crew, Settings.

- **Home** answers "what do I play now?". A parked shift first, then the lorry game on the big yellow card, three jobs for today, the career line and the big builds. The three jobs change at the player's midnight and are only ever finished, by hand jobs from three different trades (`src/ui/on-site-today.ts`).
- **Career** is one road in four steps: learn the crews, get your tickets, take paid shifts, run your own festival. The 100 loads and Split Load are under it.
- **Jobs** (`#screen-workshop` in the code) is the only list of every job: The lorry game (with its eight ways to play), Driving and lifting, On site, Rigging, Show crew, Big events, Look at the kit. The three screen jobs are with Show crew. In each group the jobs done by hand come first. The order and the short line on each card are in `src/ui/workshop-menu.ts`.
- **Crew** has two pages. The crew wall shows everybody with a finished 3D face; somebody the player has not worked with yet is a dark outline that says which job they are in. Your locker keeps the rank, training, tickets, awards, fleet, paint, crew kit and achievements.
- **Settings** holds sound, comfort, picture quality, installing, saves and licences.

## Look

`src/ui/menu.css` has the colours, sizes and parts. Navy site at night, yellow for the one thing to press, and two soft floodlights falling behind the top of every screen and dialog. Nothing smaller than 12 px, nothing to tap smaller than 44 px, and everything goes down when it is pressed.

## Pictures

Every picture on the menus is taken from the running game by one script: `node scripts/menu-pictures/shoot.mjs`. Run it again after any change to the game's lighting, people or lorries. The crops are at the top of the script.

## Saves

The menus add one key, `loadout.crew-met.v1`, a list of the crew the player has worked with. No other save is read differently or changed. Action names (`data-action`) are the same as before, so tests, the Operations Manual and saved shifts still find their jobs.
