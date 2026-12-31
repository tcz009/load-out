import type {HowTo} from '../ui/how-to';
/** Field to Festival: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_FIELD:HowTo={
 why:'Turn an empty field into a festival.',
 from:'A lorry brings the first load. You bring it over with the telehandler.',
 steps:[
  'Mark out the site, lay the road and put the fence up.',
  'Drive the scaffold load to the yellow ring.',
  'Stages first, then screens, lights and sound.',
  'Tents, first aid, food and drink.',
  'Power, front barriers, then switch it on.',
 ],
 controls:'Stick or arrows to drive. Pick a load up, then [PLACE HERE].',
 good:'Every place on the plan filled and both stages on.',
 guesses:['When the power goes in on a real site.'],
};
