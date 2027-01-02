import type * as THREE from 'three';
import type { AudioEngine } from '../game/audio';
import { meetCrew } from '../game/crew-met';
import { CrewSkin, type CrewActor, type CrewSkinId, type CrewTemplate } from './crew-skin';
import { CrewTalk, MOODS, type Mood } from './crew-talk';
import { planSpeech, type VisemePlan } from './gaffer-speech';
import { alignSpeech } from './speech-align';

type Voice = Pick<AudioEngine, 'getCrewPlaybackState' | 'readCrewClip'>;

/** Mouth shapes already fitted to a recording. The address holds the recording's hash, so a new take is fitted afresh. */
const fitted = new Map<string, Promise<VisemePlan | null>>();
function fit(audio: Voice, url: string, words: string): Promise<VisemePlan | null> {
  let wait = fitted.get(url);
  if (!wait) {
    wait = audio.readCrewClip(url).then((clip) => clip && alignSpeech(planSpeech(words, clip.samples.length / clip.rate), clip.samples, clip.rate)).catch(() => null)
      .then((plan) => { if (!plan) fitted.delete(url); return plan; });
    fitted.set(url, wait);
  }
  return wait;
}

/** `terry-well-done` is said the way MOODS has `well-done`. */
const moodOf = (event: string | null, speaker: string): Mood | null => {
  const moment = event?.slice(speaker.length + 1) ?? '';
  return Object.hasOwn(MOODS, moment) ? moment as Mood : null;
};

/**
 * The finished 3D people of one job, by the name they speak under. Whoever is heard moves their own mouth, from their own
 * recording; everyone else keeps quiet. Captions belong to the app and are not touched. A job adds who it has and calls
 * update once a frame after posing its figures.
 */
export class CrewCast {
  private readonly people = new Map<CrewSkinId, { skin: CrewSkin; talk: CrewTalk }>();
  private token = -1;
  private speaking: CrewSkinId | null = null;

  constructor(private readonly audio: Voice, /** Everybody in it walks as they did when Tommy passed the job: see CrewSkin. */ private readonly passed = false) {}

  /** Without a model the job's plain figure simply stays. */
  add(who: CrewSkinId, actor: CrewActor, model: CrewTemplate | null, seed?: number): void {
    if (!model) return;
    meetCrew(who);
    this.people.get(who)?.skin.dispose();
    const skin = new CrewSkin(actor, model, seed, this.passed);
    this.people.set(who, { skin, talk: new CrewTalk(skin) });
  }

  /** A face to go with something they do without a word. Their next line takes over. */
  feel(who: CrewSkinId, mood: Mood | null): void { this.people.get(who)?.talk.feel(mood); }
  /** A nod or a shake of the head. */
  gesture(who: CrewSkinId, kind: 'yes' | 'no'): void { this.people.get(who)?.talk.gesture(kind); }
  skin(who: CrewSkinId): CrewSkin | null { return this.people.get(who)?.skin ?? null; }

  /** `camera` and the height of the picture in dots choose the lighter figure for anyone who is small on it. */
  /** `dt` is the clock, for faces and speech; `job` is how much of the job went by in it. At 2 or 4 times the crew's speed the body has to keep the job's time, or the hands are left behind what they hold. */
  update(dt: number, camera?: THREE.PerspectiveCamera, dots = 0, job = dt): void {
    if (!this.people.size) return;
    const voice = this.audio.getCrewPlaybackState(), who = voice?.speaker as CrewSkinId | undefined;
    if (!voice || voice.token !== this.token) {
      if (this.speaking) { const last = this.people.get(this.speaking); last?.talk.stop(); last?.talk.feel(null); this.speaking = null; }
      const now = who && this.people.get(who);
      // A recording still on its way has no sound yet.
      if (voice && who && now && voice.currentTime > 0) {
        this.token = voice.token; this.speaking = who;
        now.talk.feel(moodOf(voice.event, who)); now.talk.say(planSpeech(voice.caption, voice.duration));
        void fit(this.audio, voice.url, voice.caption).then((plan) => { if (plan && this.speaking === who && this.token === voice.token) now.talk.fit(plan); });
      } else this.token = -1;
    }
    for (const [id, { skin, talk }] of this.people) {
      if (id === this.speaking && voice) talk.update(dt, voice.currentTime, voice.amplitude); else talk.update(dt);
      if (camera && dots) skin.show(camera, dots);
      skin.update(job);
    }
  }

  dispose(): void {
    for (const { skin } of this.people.values()) skin.dispose();
    this.people.clear(); this.speaking = null;
  }
}
