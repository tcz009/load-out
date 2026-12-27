# Logistics radio dock independent follow-on

Frozen source 6c0ad4a195bb142f7095ebfc71bd06322149a483. This minimal patch changes only the existing src/ui/subtitles.ts component (known previous compact source e36a3c5..fd96134), a browser test and this note. **Apply after the separately archived fleet patch** (tree dd246ba4097d15cc58dbacc7a8e254647a4e9ba0), which already contains the exact .bl-shift / data-dock=workshop CSS. No App, music, voice recording, mission, fleet or physics changes in this follow-on. Source subtitles.ts differs from neither original frozen base nor fleet base before this change; if integration has moved, preserve the persistent live region and use corresponding CSS once, not duplicate rules.

Observed earlier real Shield arrival screenshot: global Gaffer subtitle and inline caption both visible, global overlay covered receive controls. Existing known solution reserves a measured in-flow radio gutter between scene/console, suppresses duplicate inline while the persistent live region is actually docked, retains pointer-events:none, polite/atomic accessibility and clears the gutter upon speech end/exit.

Actual cloud Chromium normal Workshop > SteelShield, fresh contexts, genuine existing Jim cue gaffer.v3.ops.shield.brief active/playing, no fallback, default timing, no state injection:
- 390×844: scene 540.47px, caption 8.70px below scene / 8px above console.
- 320×568: scene 205.20px, 8.53px / 8px.
- 844×390: scene 134.47px, 8.42px / 8px.
- 1280×800: scene 470.11px, 8.61px / 8px.
All four native Receive artic control centres hit, actual tap while voice still active, shift transitions to pair, single caption (inline display none), no overflow/page errors, radio layout reset on audio end. Initial run 3/4 passed; desktop high-resolution screenshot consumed the tail of actual speech before tap, so that one test alone was rerun without the pre-tap screenshot delay and passed unchanged game code. Desktop active-caption screenshot from initial run remains real valid layout evidence; measured tap proof from isolated recheck. Production TSC/Vite build passed. Existing staged truck framing remains a separate visual issue (top/cab may crop, especially the short landscape viewport; no camera changes here). No live/Mac active checkout edited or physical phone claim.
