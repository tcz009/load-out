# LOAD OUT side job: Followspot Operator

**Pitch:** You’re up in the spot position with a small operator screen. Frame the performer, follow them across stage and ride the brightness while the show caller gives cues. This is a game design brief, not an implemented feature.

## First playable job: One song, one spot

1. Briefing: practise on a marked position with the spot closed. The stage monitor has a centre reticle and a discreet target outline in training mode.
2. Caller: “Spot one, standby … pick up singer, stage left … go.” Find the performer before lighting them. Fade up to the called level, not automatically full.
3. The singer moves across the stage, stops at the mic, then crosses with another performer. Stay on the correct person. The caller then cues a gradual rise for the chorus.
4. “Spot one, fade … out.” Follow the performer as you fade, then close the beam before they hit the wing.
5. Debrief: tracking, cue timing, smooth fades, wrong-person/spill. Retry the cue you missed rather than restarting the whole shift.

## What the player actually controls

- **Small monitor:** low-light view of the stage with the actual aim reticle. Seeing a performer in the monitor doesn’t mean you’re lighting them. Preview aim while blacked out.
- **Aim:** drag to pan and tilt on the monitor; mouse drag or keyboard arrows on Mac. No aiming reset when a finger lifts. Adjust sensitivity and offer gentle aim assist.
- **Intensity:** separate large fader (0–100%) operable with a second thumb. Give explicit **Blackout** and **Restore to fader** controls independent of aim. Modelling note: use a game dimmer control, not a claim that every practical followspot dims electronically.
- **Beam size / iris:** optional next difficulty, not a requirement for the first song. Narrow for one person, widen in a later duet or handover job.
- Spoken calls have captions and visual standby/go cues, with no reliance on colour alone. Keep all controls clear of the iPhone edges and usable on touch.

## Build acceptance

- A closed spot never lights the stage, but aim stays live. Fader changes what’s shown on the performer and stage, not the monitor camera exposure.
- Don’t penalise dark tracking on standby. Penalise a bright wrong target only when on air. Training mode can freeze practice and restart without cost.
- Same authored choreography, cues and scoring on Mac and touch. Aim + intensity respond simultaneously. Test losing and reacquiring a performer, the cross, blackout and saved best result.
- Reuse the supplied `light-followspot` asset. Treat the little monitor and controller as a framing/UI task. Prototype one indoor stage, one ~45-second route and one spot before multiple performers, roles or levels. No live deployment yet.


## The Gaffer in your headset

Use the approved Jim Gaffer voice, never the old placeholder voice. If the new lines haven’t been recorded, use timed captions in the prototype rather than substituting another voice. Give him a light headset filter, keep cues above the stage music, and caption each call as **GAFFER · COMMS**. Save jokes for before the song or the debrief, not over instructions.

| Game event | Gaffer headset line |
| --- | --- |
| Briefing | “Right, spot one. Keep it dark till I say go.” |
| Prepare pickup | “Spot one, standby. Singer at the wing on your left.” |
| First pickup | “Spot one, go. Half up. Lovely.” |
| Chorus cue | “Stay with the singer. Take it up nice and easy.” |
| Optional recovery hint | “Other one, mate. Back on the singer.” |
| Exit | “Spot one, fade out … and out.” |

Separate standby, go and out into distinct clips/events. Countdown or chatter must not delay “go”; captions and scoring should follow the same cue event.
