# Jim priority voice recordings (20) — selected authorized take

The user authorized the existing Jim – Cockney London batch; parent supplied two raw takes of the exact priority captions. One generation batch only, no follow-up provider calls or credits used by the alignment workflow.

- Selected source: jim-priority-take-2.mp3, decoded 82.16 seconds.
- Both full takes transcribed using Apple's on-device SpeechTranscriber, timestamps and word alignment; no source audio uploaded. Take 2 matches all 223 planned words after documented phonetic and token normalization (Waggons/Wagon's, higher/hire, stands/stand's, to day/today, hand over/handover, dance floor/dancefloor). Take 1 had a transcription ambiguity for work lights, so retained Take 2 for consistency.
- All 19 inter-cue cut points fall inside actual –50 dB silence intervals (0.22–0.46 seconds). The first clip has 75ms added leading silence; cuts received only gain adjustment and 8ms edge fades inside silence. No speech manipulation.
- Each resulting MP3 decoded independently; durations 2.956–5.212s. Mean −23.4 to −25.4dBFS, peaks −3.4 to −8.2dBFS. Same mono 44.1 kHz / 128 kbps as source, no clipping.
- Each final clip separately transcribed locally, with all line boundaries correct/no cross-line spill detected. Isolated ASR hears "Next slot, Stu" on both takes, while complete take 1 gives "Next slot's due" and complete take 2 gives "Next slots, due", consistent with exact provided script and joined articulation. Other normalized ambiguities: under way/underway, 90s/nineties. No subjective human listening certification claimed; physical device listening and accent approval still required.
- priority-voice-cues.json contains exact original captions, event IDs, one selected take and measured decoded duration.
- alignment-report.json, post-cut-transcripts.tsv and raw alignment logs are preserved locally. Original recordings unchanged.

Integration: add only these 20 files/cues under v3 and use actual matching IDs; no replacement for other unrecorded scripts. Generate derived audio manifest and QA docs on final branch. No paid generation beyond the already authorized original batch.
