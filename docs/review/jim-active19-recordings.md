# LOAD OUT — second authorized Jim batch (19 active lines)

**Prepared in Dot Cloud while Mac was offline, no new generation/provider calls.** Raw two authorized takes and the exact captions are in the parent task folder and preserved. These are the nineteen active gameplay hooks selected specifically from integrated 3.1 code, not speculative recordings.

All 19 selected MP3 cues use the second authorized raw take (71.68s). Both full takes were separately word-aligned with PocketSphinx's bundled English acoustic model: each line's 201 normalized tokens align in order to substantially matching actual temporal regions in both recordings. All 18 actual cut points land at the midpoint of quiet intervals detected below −50dBFS (≥0.25s), with no extra cue spill detected. Clip edges only receive 8ms micro fades inside quiet regions; the first clip gets 75ms initial silence. Uniform per-clip mean level around −23.45dBFS, peak below −3.4dBFS, no clipping, mono 44.1kHz/128kbps MP3. The output manifest measures decoded durations.

The independent Vosk en-US offline recognizer then transcribed both raw takes and every final isolated clip. All nineteen isolated results contain the intended line context, no adjacent line detected. Several words are recognized as accent/homophone variants, e.g. mate/my, hire/higher, last/loss, not/no, spot's/sports; the US-English recognizer is not a definitive exact-word adjudicator for Cockney accent. These are not claimed as 19 verbatim ASR passes. Complete raw and isolated recognition, forced alignment, cut boundary and level evidence attached. Native Apple UK-English/human audition of individual words is recommended on reconnect, notably the budget line's initial "Not", crew name's mate, and "Back to the hire list". No subjective listening claimed.

- active19-voice-cues.json: exact supplied caption, ID and measured seconds. No speech synthesis or replacement.
- alignment-report.json: actual cuts, levels, aligned words and before/after silence intervals.
- post-cut-transcripts.tsv and post-cut-vosk.json: unprompted independent isolated speech recognition.
- sphinx-take-*.json and vosk-raw*.json: full raw alignment/recognition evidence.
- install-active19.py: incremental handoff for registered prior20 branch. Run only after acceptance; preserves earlier assets and registry, corrects exact blueprint.crew caption, updates registry/checker and tests, then run npm run audio:generate and focused tests. This script is not executed against the Mac checkout yet.

The 39 new priority cues total (prior20 + current19) are distinct. Revised crew line is truthful for either hire or release. No remaining speculative future voice work authorized or generated here. For active 3.1 hooks two intentionally redundant lines stay written-only.

## Mac reconnect: final acceptance (23 Dec 2026)

Native Apple on-device UK-English SpeechTranscriber verified both raw takes and all individually decoded final clips. Both full recordings have all intended words, with site/sight a true homophone. Budget's initial **Not**, crew **mate**, and **hire list** are explicitly confirmed. The isolated drag line was misrecognised on take2, so it was replaced only with the independently verified take1 excerpt, cut at 3.80s (quiet interval 3.509–4.095s), no adjacent words, decoded 3.800s, mean −23.8 dBFS and peak −4.4 dBFS. Final isolated native ASR matches all 19 intended lines with punctuation/compound spacing/homophone normalization. Native evidence files included. Cloud checks above refer to the original take2 selection; native evidence supersedes its drag excerpt. No subjective listening certification or paid provider calls.
