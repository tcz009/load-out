import type {HowTo} from '../ui/how-to';
/** Touring Deliveries: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_DISPATCH:HowTo={
 why:'Load a tour lorry, then check it all in at the venue.',
 from:'You pick the job, and its kit waits in the tray.',
 steps:[
  'Pick a job.',
  'Load the lorry.',
  'Press [Strap & Send].',
  'At the venue, press the big button for each case in turn, until every one is checked.',
  'If the kit can be used in Blueprint, take it there and build with it.',
 ],
 controls:'Drag to load, then tap to check in.',
 good:'Every case checked in.',
};
