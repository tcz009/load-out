import type {HowTo} from '../ui/how-to';
/** Power Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_POWER:HowTo={
 why:'Get power to both stages.',
 from:'The generator, boxes, cables and covers are waiting on site.',
 steps:[
  'Put the generator, the main box and the two stage boxes on their marks.',
  'Run the three cables.',
  'Cover them where people walk.',
  'Press [Crew check].',
  'Start the generator, then the small stage, then the main one.',
 ],
 controls:'Tap the kit, then tap its place.',
 good:'Both stages on and the path covered.',
 guesses:['Small stage first.'],
};
