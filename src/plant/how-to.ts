import type {HowTo} from '../ui/how-to';
/** Plant Training Yard: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_TICKETS:HowTo={
 why:'Get your ticket for a machine by passing its test.',
 from:'The machine is ready in the training yard.',
 steps:[
  'Pick a ticket. Working at height comes before the scissor lift and cherry picker.',
  'Do the practice.',
  'Take the test. Too many mistakes and you go again.',
  'Do the harder shift for credits.',
 ],
 controls:'You drive the forklift and scissor lift with the stick. The other four use buttons, one square at a time.',
 good:'The test passed with no mistakes.',
};
