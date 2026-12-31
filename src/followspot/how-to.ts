import type {HowTo} from '../ui/how-to';
/** Followspot Operator: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_SPOT:HowTo={
 why:'Keep the light on the singer.',
 from:'Your light is already up. You work it from the desk.',
 steps:[
  'With the light off, aim at the singer, waiting on the left.',
  'On “Spot one, go”, bring it up to half.',
  'Keep them in the circle.',
  'Up for the chorus, down at the end.',
  'When you hear a handoff, follow the blue jacket, then go back.',
 ],
 controls:'Drag to aim, slider for brightness.',
 good:'60% on the singer, on the brightness and on the extra cue opens the next song.',
};
