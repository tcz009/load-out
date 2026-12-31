import type {HowTo} from '../ui/how-to';
/** The two flame jobs and the big wheel: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_RIVERSIDE:HowTo={
 why:'Set up the lights and flames for midnight on the river.',
 from:'Three vans, with a number on each light and flame unit.',
 steps:[
  'Close the fence, then put out twelve lights.',
  'Run the cable, put ramps over it and check the lights.',
  'Mats and extinguishers, then fifteen flame units.',
  'Everybody clear. Press each cue when Jim says go.',
  'After the all clear, load it back in reverse.',
 ],
 controls:'Tap the mark with the next number. Buttons [1] to [5] are the cues. The crew can take over.',
 good:'No wrong numbers, every cue on time, all three vans full.',
 guesses:['Whether every flame unit is checked afterwards, as at the stadium.'],
};
export const HOW_TO_STADIUMPYRO:HowTo={
 why:'Set fifteen flame units round the pitch, fire them and get them all home.',
 from:'They come off the van, each with a number.',
 steps:[
  'Units to the bay, mats and extinguishers by the pitch. Then crew go out while the ground fills up.',
  'Back in. Push yours out behind number 7, on to its own mat.',
  'Stand back. Now you are on the controls: press each cue on Jim’s go.',
  'Run on and put out any still alight.',
  'Wheel out, check all fifteen, load the van.',
 ],
 controls:'Stick to push, hold to spray, tap the cues. The crew can take over.',
 good:'Every cue on time, all fifteen checked and home.',
};
export const HOW_TO_WHEEL:HowTo={
 why:'Put a light in every pod of the big wheel for midnight. The wheel never stops.',
 from:'Two trucks side by side. Every light has its pod number on it.',
 steps:[
  'Roll your light on to the tail lift, then hold [LET IT DOWN].',
  'Push it up the walkway to the yellow line.',
  'When your number comes level, push in with your mate, right to the far end. [BRAKE ON], then step out.',
  'If a pod goes dark, carry the right spare to it.',
  'Roll the lights out again and load them on the trucks.',
 ],
 controls:'Stick to walk and push. Press [TAKE HOLD] and [BRAKE ON] when they light up. The crew can take over.',
 good:'Every light in its own pod, and all of them home.',
 guesses:['Whether they get out before the pod leaves the platform, or ride round.'],
};
