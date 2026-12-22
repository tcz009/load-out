# Physical iPhone acceptance checklist — pending

This cannot be completed by Chromium or WebKit emulation. Use the candidate preview from a real iPhone on the same Wi-Fi as the Mac.

## Before handing the phone over

1. On the Mac in `load-out`, confirm the preview is running: `npm run preview -- --host 0.0.0.0 --port 4173` (candidate URL `http://192.168.1.167:4173/`; use the Mac's current LAN address if DHCP changed it).
2. Confirm the Mac and iPhone are on the same Wi-Fi and open that URL on the iPhone. The Mac must remain awake for the test.

## Home Screen installation

1. Open `http://192.168.1.167:4173/` in **iPhone Safari**.
2. Tap **Share → Add to Home Screen**; use the LOAD OUT name and tap Add.
3. Return to the Home Screen and **launch from the LOAD OUT icon**, not from a Safari tab.
4. Check the icon/title, that the app opens portrait without a Safari banner, and that top/bottom content respects the notch/home indicator. Check Home, Career, Crew, Settings, Fleet, Blueprint, then scroll each with a thumb.

## Show Ready — full run from the installed icon

1. Home → **Truss Master** → **Play Show Ready job**.
2. Tap all four unload buttons. Check the four buttons are reachable, don't overlap captions and the LED dolly counter starts at 8 cabinets.
3. Watch the 32-beat one-piece build; confirm the eight LED cabinets count down 8→0 and no extra cabinets appear.
4. Let the centred Cockney Entertainment Power On reveal finish. Confirm the logo is clear, skip/back are reachable and replay returns to the unload state.
5. Record any clipped text, covered buttons, scrolling stalls or caption overlap.

## Followspot Operator — full run from the installed icon

1. Home → Crew section → **Followspot Operator**.
2. On the monitor, drag to aim; test arrow keys if a keyboard is paired. Confirm the reticle follows the finger and stops where it lifts.
3. Exercise the brightness slider with a second thumb; tap **Blackout**, confirm the stage stays dark while aim is still live, then **Restore to fader**.
4. Confirm the stage stays dark before GO. At GO, track the singer and set half brightness; at chorus, take it up; at fade-out, close the beam.
5. Confirm every **GAFFER · COMMS** caption is readable, one at a time, and never covers the Skip/Retry/Exit/Fader controls. Confirm the approved Jim audio is the voice heard.
6. Let the debrief appear, check best score, Retry, and Exit to Crew menu.

## Gaffer and carry-over checks

1. Home → Forklift Frenzy → shift 01: the wide-shot hatted Gaffer walks in and waves; verify the Skip button works and the fork controls still respond. Retry the shift: intro does not replay. Exit to garage and re-enter the mode: intro plays again.
2. Forklift shift with 3.5T Dropside: board opens before first lift, remains down while loading, closes on Strap & Send.
3. Home → loading job with valid load → Strap & Send: dispatch wave plus Jim “Straps on. Lovely. Send it.” appears, then result sheet buttons remain clear.
4. Open a saved Pipe & Drape bay from Studio: six placements reopen valid; old bundle remains.

## Evidence to return

- Photos/screen recordings of: Home Screen icon, Home after launch, Show Ready unload + reveal, Followspot GO + chorus, Gaffer intro/wave.
- Note device model, iOS version, whether it was Home Screen or Safari, and any safe-area/touch/FPS issue.
- Until this is done the candidate is **pending physical iPhone acceptance** and must not be called release ready.

## 2.5.0 Crew Workshop additions

- From the installed Home Screen icon, open Crew Workshop and run all five Barrier Crew shifts: pick/fit order, undo, gate/crowd/lights reveal, replay, return.
- Run Cable Crew: start route, try the blocked shortcut (should not advance), pull 3 runs, fit 2 ramps, try premature test (rejected), power up, replay.
- Run LED Technician: follow the 4×2 plan bottom row, inspect the rear link plan (8 links), reject a wrong cabinet/link, power up to the Cockney wall, run the optional fault test through isolate/swap/retest, rebuild.
- Confirm each Crew shift’s GAFFER · COMMS caption does not overlap its controls and that the approved Jim voice is heard once per event (no old voice).
- Update the existing installed PWA at the same NAS origin; confirm the service worker updates and existing save/progress remains.

## 2.6.0 Festival Expansion additions

- From the installed icon: Crew Workshop → Seating Crew; run all three shifts (Conference, Grandstand, VIP), check wrong-bay rejection, undo, reveals and replays.
- Flooring Crew → Walk This Way and The Get-In Road; confirm plan orientation, lock/covers, undo, reveal and Home. Check no horizontal overflow.
- Power Crew: wrong kit/route rejection, three routes, both covers, crew check, generator enable, independent Stage A then Stage B power-up, replay and Home. This is simulated game power, not electrical guidance.
- Confirm those six cards are reachable from the installed Home screen, captions don’t cover controls, and the existing one NAS install / save data still works.
