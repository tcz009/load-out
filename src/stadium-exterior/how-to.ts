import type {HowTo} from '../ui/how-to';
/** Station to Stadium: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_STATION:HowTo={
 why:'Guide the crowd safely from the station to the stadium.',
 from:'Ten racks of barriers are at the yard.',
 steps:[
  'Forklift a rack on to the flatbed, drive over and unload it.',
  'After two trips the crew will help.',
  'Fit each line of barriers to match the drawing.',
  'Before people leave, two lines have to move.',
  'Collect them all and send every rack back.',
 ],
 controls:'Stick to drive, tap to fit. The crew can take over.',
 good:'Every line matches, and all ten racks are back.',
};
