import type {HowTo} from '../ui/how-to';
/** Site Access Crew, Last Route Check and Chippy Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_ACCESS:HowTo={
 why:'Set up the way in and keep kit moving round it.',
 from:'The fence, signs and crates come from the depot.',
 steps:[
  'First shift: put each piece on its mark, then drive through the three yellow rings.',
  'Second shift: load a crate at the depot.',
  'Go round the blocked road.',
  'Put it in the bay with the same name.',
  'Go back empty for the other one.',
 ],
 controls:'Arrows to drive, or tap the next square.',
 good:'Every crate in the right bay, with few moves.',
};
export const HOW_TO_RECOVERY:HowTo={
 why:'Clear left-behind kit off the road.',
 from:'A stillage and a ramp trolley were left on the route.',
 steps:[
  'Drive up beside the first one.',
  'Load it.',
  'Take it back to the depot.',
  'Fetch the other one. The road is open again.',
 ],
 controls:'Arrows to drive, or tap the next square.',
 good:'Road clear, both pieces back.',
};
export const HOW_TO_CHIPPY:HowTo={
 why:'Build a small shop in a shopping centre, then take it away.',
 from:'Barriers are on a rack, long timber in one bay, cases in another.',
 steps:[
  'Barriers up and the floor covered.',
  'Base and frame, then the back, sides and counter.',
  'Top board, then the sign.',
  'Keep the walkway clear, and open.',
  'On the night shift, take it apart backwards, each piece into its own bay.',
 ],
 controls:'Tap the next piece, then its bay.',
 good:'No wrong picks and the walkway clear.',
};
