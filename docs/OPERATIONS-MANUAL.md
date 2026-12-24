# LOAD OUT Operations Manual — private beta

The **Operations Manual** opens from Crew Workshop and the Home Help screen. It is a read-only index of what is actually registered in this build, not a second inventory or an administrative backend.

## Six searchable sections

- **Kit:** the canonical Kit Showroom registry, including cargo, Blueprint models, scenery, native art, references, matching contents and actual game hire prices where registered.
- **Jobs & progression:** game modes, individual career loads, bonus loads, shifts, Workshop hubs, linked training and qualification paths, Blueprint room presets, live-event contracts, local best scores and saved-state rules.
- **Sounds:** existing sampled sound effects and procedural feedback events. Music appears as metadata only; no preview is added for music.
- **Voices:** current and optional Gaffer/Jim event mappings, take alternatives, written-only lines, and clearly labelled retained/inactive recordings.
- **Films:** existing Gaffer cut-ins and Help videos; genuine gameplay guides and concept/showcase films remain separate. Preview only on deliberate selection.
- **Connections:** documented links between records, with exact source locations where useful. Direct actions open actual parent game sections, not fabricated deep links.

Search updates each tab's count. JSON/CSV downloads contain the complete index including linked IDs and source-labelled credits, not player saves or personal information.

## Where the numbers come from

- Kit rows come from `src/showroom/kit-catalog.ts`. The registered art manifest is separately tracked and includes non-kit artwork, so the counts represent different things.
- Jobs and rewards are projected from exported game registries in `src/ops-index/jobs-index.ts`. Some private UI titles require a small explicit mapping, documented in that module. Main career stars, local stars, game-credit budgets, hire fees, wages and positive event-profit receipts are distinct concepts. Practice does not pay career credits.
- Media rows use the checked-in runtime voice/sound/video registries and generated, hash-verified file facts in `src/ops-index/media-facts.generated.json`. **Wired** means there is source evidence for a gameplay pathway, not a physical-device playback sign-off. Existing retained/unwired assets are reported honestly; registration is not proof that they trigger during gameplay.
- Regenerate the media facts after changes to runtime media or gameplay hooks: `npm run media:index:generate`. The normal check includes `npm run media:index:check`, and unit tests verify unique coverage, missing files and expected route/reward relationships.

See [media inventory audit](review/operations-manual-media-audit.md), [job registry audit](review/operations-manual-jobs-audit.md), [crew workshop checks](review/crew-workshop-progression-audit.md), [live-event audit](review/live-event-audit.md), [crew progression audit](CREW-SHIFT-PROGRESSION-AUDIT.md), [managed event gameplay](CREATIVE-EVENT-MANAGEMENT.md), and [Stadium Summer Changeover](STADIUM-SUMMER-CHANGEOVER.md). Game-only qualifications, structures and simulated operational jobs are not real workplace guidance. Physical iPhone and audibility acceptance remain separate from browser tests.
