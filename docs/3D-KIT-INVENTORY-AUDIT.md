# 3D Kit inventory audit

The new Kit Showroom is accessible from Home and Crew, alongside Fleet Showroom. It is read-only and preserves career progress and existing IDs.

## Scope and findings

- 86 truck equipment definitions, 199 Blueprint components, 16 assembly/reference items. The 16 references are not duplicate stock.
- 169 registered GLB entries, 116 runtime-generated entries, 16 reference entries. References and catalogue-only items are labelled. Cargo contents resolve to existing Blueprint IDs, including eight separate cabinets on the LED dolly.
- All 259 shipped GLB files checked for GLB v2 headers, embedded resource references, meshes/scenes and nonempty accessors. All catalogue and Fleet paths verified.
- 22 previously missing Blueprint thumbnails now use transparent pictures rendered from the actual procedural geometry. The existing palette and showroom share the same pictures.
- Removed rounded junction placeholders for standard non-curved tees/crosses and triangle/ladder junctions. Geometry remains aligned to the original socket definitions; deliberately curved fittings remain curved.
- 44 supplied artwork GLBs exist alongside older runtime-generated items. The showroom explicitly offers comparison rather than claiming those files are already in gameplay; these require individual visual and socket-fit review before replacing runtime geometry.
- Only the selected GLB is loaded. Inspection supports orbit, zoom, front/side/top views and spin; no additional stock or persistent state is created.

## Limits

File integrity and catalogue linkage checks are not a frame-by-frame visual acceptance review of all 259 files. Existing procedural items may differ from thumbnails or approved comparison artwork. Stadium/Brockwell/Weekender concept-film locations are not added as playable jobs by this change. Physical iPhone testing, full browser regression and final AAA art sign-off are separate gates. Nothing is merged to main or deployed by this audit.

## Art quality pass 01

- Restored the exact 68-mesh chain motor from the supplied combined handover and linked six previously disconnected lighting GLBs. The actual fixture mount is aligned to the existing grid anchor and the Power On effects use the actual lens meshes. Rounded housings, vents, fasteners and control displays add close-up detail.
- Rebuilt the 25 kg cast ballast, half-coupler, structural stage leg, short cosmetic deck leg and both deck panels. The short leg is a real replacement GLB, preserving its 0.1235 m original height; its use in the festival scene and Power On bench follows the same file. All gameplay IDs, sockets, rules and save formats stay unchanged.
- Updated thirteen thumbnails from the actual model art. More work remains: individually review the older truss lengths and junctions, PA and LED cabinet geometry, and support hardware such as tower masts and outriggers. Do not call all 301 entries visually signed off.

## Art quality pass 02

- Recovered both modular LED cabinet GLBs and the PA stack adapter, and linked those plus the four existing PA models to their real gameplay IDs. Authored screens have the actual rear handles, latches, ventilation and connectors. PA parts include distinct line-array / ground-sub proportions, perforated grilles, visible rigging and rear input panels. The supplied fine mesh details are merged by material to avoid scores of draw calls per cabinet.
- Fitted cabinet front and top-left origins to the existing 500 mm / 1000 mm grid; Power On now finds each actual textured pixel face and derives the front overlay position from that mesh. More accurate logo tiling also supports tall cabinets. No inventory ID or structural placement rule changed.
- Rebuilt all 39 truss lengths, junctions and couplers as round metallic chord geometry with separate spigot sleeves and pins. Only the designated curved fittings are swept; other junctions are square or use their family's actual rail profile. The existing grid socket geometry is unchanged; larger source junction models remain comparison art rather than being blindly installed.
- Updated the tower mast, outrigger, legacy LED wall panel (eight cabinet visuals without extra stock) and hoop. All 50 affected thumbnails were rendered from the upgraded in-game models. The kit showroom also displays the actual LED back.
- Remaining visual review: smaller rigging hardware, stage handrails/steps, older truck cargo and cosmetic reference assemblies, plus physical-iPhone acceptance.
