# Barrier Crew career · v3.4.37 beta candidate

The 30 existing lead-in jobs remain playable and keep their saved completion IDs. The former Main Stage Full Build is the final **Mojo specialist** job, not the all-department finale. The new **Big Job · Complete Festival** is mission 31, unlocked after all 30 lead-ins have been completed. The Home shortcut still opens the original Mojo shift so returning players can test it directly.

Open **Barrier Crew → Pick your shift**; the Career section groups the 31 missions by venue scale.

## Career path

| Tier | Venue | Progression |
|---|---|---|
| 1 | Community hall, local club, high street, small service bay and compound, reception | Correct worker count and basic kit |
| 2 | Theatre, music hall, civic square, exhibition and arena | Plan, turn, separate carriers, paired crew and delivery choices |
| 3 | Stadium gates, approach, stage and service/production compounds | Larger layouts, drawing check, show handover and complete strike |
| 4 | Festival field | Full festival drawing, artic get-in, and the existing 93-section Final Mojo working site |
| 5 | Complete Festival | Five outer zones built and checked before the Mojo build, show, egress and return of every outer run |

Compact stock counts: Ped 4→5→7; Mojo 4→6→9; Chapter 8 4→6→8; Met 4→5→7; Heras 5→7→11 (including separate bases). The five family-specific progression keys are unchanged. All other jobs keep their existing local saves and per-job prerequisites.

## Complete Festival

A separate, persistent game-only site begins with an empty outer barrier layout. The virtual player chooses each delivery zone and the correct crew, dispatches visibly fitted runs, and checks the drawing. SteelShield, Heras, Chapter 8, Met and Ped tasks unlock the original 93-section Mojo build within the same scene. After the existing show and get-out, the outer crews return all their runs in reverse. Stars reflect game corrections. Manual/Full Auto are supported; saved specialist progress is never overwritten.

The earlier 30-job review confirmed reachable game completion; venue diversity and increased layout sizes address repetitive play, not a claim of subjective fun. All plans, dimensions and crew flows are arcade simulation only, not real-world event safety or machinery instruction. Physical iPhone testing is still separate from browser regression.

Shared site behaviour and future live-event foundations are tracked in [Common simulation rules](LIVE-EVENT-SIM-RULES.md). The original specialist and all-department festival share these game-only working-site updates: coordinated drivers, real IN/OUT routes, crowd-clear before cleaning/strike, site tower crew, and solid-object movement rules.

## Festival access and backstage readiness

The optional Festival Entry Lanes specialist follows the Ped stadium shift; it does not add a career prerequisite. Main Mojo and Big Job now share working public and rigid gates, backstage Ped panel delivery and solo fitting, separate plant parking, production/welfare cabins, site buggy parking, and saved reverse get-out. The last crossing closes only after the rigid has left and plant and lights/buggies are ready. See [shared game rules](LIVE-EVENT-SIM-RULES.md) and [entry specialist](PED-ENTRY-SPECIALIST.md).

## SteelShield: its own lorry, crew and forklift

From Tommy: the SteelShield crew come with their own truck with a truck-mounted forklift on the back, and the site's forks work too. In `shield-stillage` the player takes that machine down off the lorry, lifts both stillages of panels to their marks, parks it, and does it all in reverse for the empties, the return and the load-out; the forklift goes back on the lorry last. It uses the shared `ForkliftMotion` and `DriveControls`, with an optional assist, a button that calls the site forklift over for the front stillage, and a "Crew drive" choice for anyone who would rather watch. That choice is a preference and is not part of the saved job. Points still to be confirmed with Tommy are marked `GUESS` in `src/barrier/steelshield-moves.ts`, `steelshield-crew.ts` and `steelshield-scene.ts`. Game only, not operating guidance.
