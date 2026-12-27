# Sound check: every job against what is on screen

Tommy asked for every sound effect to be checked. This is the list of every job in the Workshop menu: what
moves, what played before, what was missing and what was done. Only recordings already in the game are used.
Nobody has listened to the result yet; the moments to listen to are at the bottom.

## How it works now

- `src/game/job-sound.ts` is the one shared helper. `JobSound` owns a job's contacts and loops, `MachineSound`
  an engine with its reversing beep and hydraulics (moved out of the manual forklift, which still sounds the
  same), `SpeedReader` turns the movement on screen into a speed.
- Loops stop on pause, restart, exit and completion. A hidden tab suspends all sound in the audio engine.
- A contact plays when the piece lands, not when the button is pressed. A big batch is up to four contacts, never one a piece.
- Jim: the engine already lowers loops, place beds and music while anyone talks, but not single contacts. The
  helper now lowers those too, to 55%.
- Mute, effects volume and ambience volume apply to all of it. Menu clicks, Jim's lines and the music are untouched.
- Place beds: jobs whose place never changes get one from `BED_FOR_JOB` in `src/ui/audio-mapping.ts`. Jobs that
  open to a crowd set their own.

## Jobs

| Job | What moves | Played before | Missing | Done |
| --- | --- | --- | --- | --- |
| Career loading jobs, After Hours, Scenic Shift | Cases, doors, tail lift, truck leaving | Contacts by material, straps, doors, engine, beds | Nothing found | Left alone |
| Empties | Cases parked and stacked on a plan | A click | Case contact, bed | Case contact, backstage bed |
| Touring Deliveries (receiving) | Batches roll in | Pickup and click | Rolling, landing, bed | Castors, case landing, bay bed |
| Plant Training Yard | Six machines, one step at a time | Nothing at all | Everything | Idle, pull, reverse beep, mast, boom, slew, winch, pallet landing, stop |
| Plant Drop | Low-loader, straps, two forklifts | Full set | Nothing found | Left alone |
| Forklift Frenzy | Forklifts | Full set | Nothing found | Left alone |
| Telehandler Crew | Drive, boom, pallets, Mojo handover, FOH transfer | Nothing but voice | Everything | Ignition, idle, pull with real speed, reverse beep, boom up/down/out/in, stops, forks in/out, pallet or barrier landing, pallet jack, engine stop, bed per site |
| Station to Stadium | Forklift, vans, recovery | Engines, beeps, mast, horn | Rack landing, bed | Steel rack landing, street bed |
| Signal Check, Sort It Out, Folding Kit, Red Can, Water Round, Fizzy Pop Run, Car Park Open | Crew, cages, bowser, forklift, cars | Contacts, engines and own bed | Nothing found reading the code | Left alone |
| Site Access Crew | Fence kit, utility cart, crates | Interface sounds; quiet engine in the delivery shift | Contacts, cart engine, real horn | Fence, clamp and sign contacts, cart engine in all three shifts, crate landing, horn, bay bed |
| Chippy Crew | Kiosk panels in and out | Clicks | Contacts | Wood on wood stood in by the pallet recording, barrier, floor and case contacts, warehouse bed |
| Flooring Crew | Sheets by hand, trackway by lorry crane, truck reveal | Interface sounds | Crane, contacts, joints, truck | Crane slew, trackway or sheet landing, joint pin, truck driving over, bay bed |
| Barrier Crew (training shifts) | Panels, feet, gate, delivery cart, pit show | Barrier contact on build only | Strike contacts, feet, cart, crowd | Contacts both ways, rubber feet, gate, cart engine, crowd at the pit show, bay bed |
| Barrier Crew: pit stillage, Met stillage, Ped direct stock | Forklift, straps, frames | Full set | Nothing found | Left alone |
| Barrier Crew: working site, logistics shifts | Trucks, gates, forklift | Working site has engines and gates; logistics has one barrier contact | Logistics: truck, forklift, forks, contacts | **For later**, someone else is in these files |
| Seating Crew | Chair banks, tiers, rails, steps | Interface sounds | Contacts | Metal chair and rail, deck for tiers and steps, arena bed |
| Power Crew | Trailer, distro boxes, cable, ramps, generator, lights | Interface sounds | Everything | Trailer rolling and stabiliser, box landing, cable reel, connector, ramp, generator start and run (rises with each stage, fades at dusk), crowd, beds |
| Advanced Site, Rigging and Production Contracts | Planning boards, nothing physical | Interface sounds | Bed | Bed only |
| Exhibition Crew, Venue Generator | F25, E18, T9 deliveries, batches of kit, show | One contact on the button press | Machines, timing, crowd | Diesel or electric truck with real speed, reverse beep, forks, stop, contacts as pieces drop, crowd and beds |
| Own Your Event, Exhibition Contracts | Lorry, forklift, crews fitting, show, strike | One contact at the end | Lorry, forklift, crew, crowd | Lorry and forklift engines from their real movement, air brake, mast, pallet landing, fitting contacts, strike contacts, crowd, beds. Paused means silent |
| Rigging Prep | Slings, shackles, clamps, lids | Interface sounds | Contacts | Sling, chain, shackle and clamp contacts, lid and latch, warehouse bed |
| Truss Master | Truss, pins, motors | Full set | Nothing found | Left alone |
| Cable Crew | Cable, ramps | Reel and ramps | Cable landing, bed | Cable contact, backstage bed |
| Patch Crew | Leads | Interface sounds | Cable, connector | Cable run, connector latch, bed |
| Soundcheck & Comms | Small kit into trays | Interface sounds | Contact | Light case contact, arena bed |
| Show Control | Rack units, patch leads | Interface sounds | Rack contact | Rack slide home and screw, connector, bed |
| Followspot Operator | A lamp | Voice and show music | Bed | Arena bed |
| Field to Festival | T9 delivery, 40 build steps, show | One contact on the button press | Machine, timing, truck, crowd | T9 engine with real speed, reverse beep, forks, stop, contacts as pieces drop, air brake, latch, generator start and crowd at the show, beds |
| NYE Pyro Crew | Dollies, pods, flame units | Interface sounds, one door | Castors on the dollies, cable, fence contacts, a bed, flames | **For later**, someone else is in these files |
| London Eye NYE | Pods, midnight show | Interface sounds; fireworks and crowd at midnight | Pod contacts, a bed | **For later**, someone else is in these files |
| Drone Show Crew | Cases, van, tail lift, doors, drones | One case contact | Castors, tail lift, engine, crowd | Castors, tail lift, doors and engine from the van itself in City, castors and landing elsewhere, beds, no drone sound (see below) |
| Pontoon Crew | Floats, rails, PA, wagon, show | The same thud for everything | Materials, wagon, crowd | Deck, rail, speaker and truss contacts as they settle, wagon doors and engine, crowd, beds |
| Stadium Summer Changeover | Seat banks, packs, pitch cover, forklift | The same thud for everything | Materials, forklift | Rolling then landing by material, forklift, underlay and flooring, crowd, arena bed |
| The Full Shift | Trucks, cases, rig build, repairs, live show | The same thud for everything | Trucks, timing, crowd | Artic or rigid engine, reverse beep on arrival, air brake, doors, case contact on landing, rig build, repair, crowd and beds |
| Fleet Showroom | Doors, tail lift, forks | Vehicle sounds on the buttons | Nothing found | Left alone |
| Kit Showroom | Nothing | Interface sounds | Nothing | Left alone |
| LED Technician, Ground Stack, Flown Wall | Cabinets, support steel, motors, data leads | Cabinet snap, power on | Steel, motors, cable | Steel and ballast contacts, eye and connector pin, chain hoist, data cable and connector, arena bed |

## Checked in the real game

At 390x844, 27 December 2026. Every sound call was logged with its time next to the job's own state on screen.

| Job | On screen | Heard |
| --- | --- | --- |
| Telehandler | Machine ready | Ignition and idle |
| Telehandler | Forward, then reverse | Pull rises from silent to 0.66 with real speed; beep every 0.85 s in reverse only |
| Telehandler | Boom up, down, out, in | One ram sound per move, a release when it stops, a thud at the end stop |
| Telehandler | Pause, resume, restart, finish, leave | Paused: nothing. Restart: old engine stops before the new one. Finish: engine stop. Leave: nothing |
| Telehandler | Tab hidden | All sound suspended, back on return |
| Power | Trailer, three boxes, eight cables, two ramps | Castors then stabiliser, a box each, one reel and one connector a cable, a ramp each |
| Power | Generator, two stages, show | Ignition and run, note rises at each stage, crowd under Jim, generator fades into the show |
| Venue | F25 trackway, E18 sheets, floor sheets by hand | Diesel for the F25 with a reverse beep, electric for the E18, both stop on landing, at most four contacts for the sheets |
| Festival | T9 picks up, drives, lands the stillage | Ignition, forks, engine until landing, engine stop, one pallet contact |

One fault was found this way and fixed: holding a boom key cut the hydraulics after 0.16 s and started them again.

Seventeen other changed jobs, and the Plant Yard and Empties, were opened and left: the right place bed each time, nothing playing after.
Their contacts are checked by code and unit tests only, not played through. The Venue and Festival shows were not played to the end.
The three LED jobs, Touring Deliveries and Exhibition Contracts were not opened in this check.

## Recordings the game does not have

These are stood in for, or left silent, on purpose. Nothing was made or downloaded.

1. Gas flame whoosh (NYE and Stadium Pyro). The largest gap.
2. Drone propellers, one and a swarm. The drone show has only the crowd.
3. A generator running. Power Crew uses the forklift's idle.
4. A telehandler engine. It uses the forklift's diesel.
5. Impact driver, saw and timber contacts for Chippy Crew. The pallet recording stands in.
6. Water lapping for Pontoon Crew, and water filling for the bowser.
7. Crowd murmur and a second cheer. One recorded cheer is used for every show.
8. Heras panel and clip. The Mojo barrier recording stands in.
9. Folding chairs. The barrier recording stands in.
10. A utility cart. It uses a quiet diesel idle.

## Moments to listen to

Code can prove a sound started and stopped at the right moment. It cannot prove it sounds right. On a phone, at normal volume:

1. Telehandler Crew: start, drive forward, reverse, boom up, out, then in to the stop. Is the engine under Jim, is the beep too loud?
2. Telehandler Crew, FOH: the second pallet jack move.
3. Power Crew: the four boxes landing, one cable run, then the generator start and the rise with each stage.
4. Exhibition Crew: the F25 with its trackway, then the electric E18. Does the electric one sound electric?
5. Field to Festival: pick up the stillage, drive, put it down; then the deck steps, up to four thuds each.
6. The Full Shift: the truck backing in with its beep, and pulling away.
7. Own Your Event: a lorry delivery while the crew are fitting. Is it too busy?
8. Chippy Crew: does the pallet recording pass for timber?
9. Barrier Crew training: does the Mojo recording pass for a Heras panel?
10. Any show opening: the same cheer is used everywhere. Is it too much?
