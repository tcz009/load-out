import type {HowTo} from '../ui/how-to';
/** Truss and Hoists: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_TRUSS:HowTo={
 why:'Hang a long metal frame in the roof to hold the lights.',
 from:'The truss lengths and the motors wait on the hall floor.',
 steps:[
  'Take the scissor lift up. Strap round the beam, shackle on, chain up. Do two, then park.',
  'Wheel the lengths in and pin them together.',
  'Hook the motors on at the tape.',
  'Lift it to shoulder height and hang any lights.',
  'When it is clear below, lift it to the line, both ends level.',
 ],
 controls:'Stick to drive, tap and hold to fit. The crew can take over.',
 good:'Every pin clipped, and level all the way up.',
 guesses:['The motor stays on its case while its chain goes up.','The cable goes on with the lights.'],
};
/** My First Rig: the same hall and hands, with one bar of the player's own. */
export const HOW_TO_FIRSTRIG:HowTo={
 why:'Hang your own bar with three lights, then see it at the show.',
 from:'The crew have two motor chains up. The middle one is yours.',
 steps:[
  'Take the scissor lift up and hang the last chain. Then park.',
  'Wheel the lengths in, pin them, then hook the motors on.',
  'Lift it to shoulder height. Hang each light at its tape and point it at its cross.',
  'When it is clear below, lift it to the line, both ends level.',
  'Tap [See it at the show].',
 ],
 controls:'Stick to drive, tap and hold to fit. The crew can take over.',
 good:'Level, with every light on its cross.',
 guesses:['The hall floor stands in for the stage floor.'],
};
