import type {HowTo} from '../ui/how-to';
/** Cable Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_CABLE:HowTo={
 why:'Run the cable between the stage and the sound desk, and cover it before people walk there.',
 from:'The cable is in the wheeled trunk. The ramps are on the pallet.',
 steps:[
  'Wheel the trunk to either end and park it.',
  'Carry the four ramp pieces to the path and slide them tight.',
  'Pull the cable out, wide round the corners.',
  'Lift it into the ramps.',
  'Hold each lid shut before the gates open.',
 ],
 controls:'Stick to push and walk, hold to shut a lid. The crew can take over.',
 good:'No snags, and all four lids shut.',
 guesses:['The cable is the sound desk’s.','The lids press shut.','A flick frees a snag.'],
};
