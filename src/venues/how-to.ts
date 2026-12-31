import type {HowTo} from '../ui/how-to';
/** Venue Generator, Exhibition Crew, Exhibition Contracts and Own Your Event: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_VENUE:HowTo={
 why:'Turn an empty venue into a working event, one step at a time.',
 from:'A machine brings the first loads. The crew have the rest ready.',
 steps:[
  'Look at the plan and say yes to it.',
  'Pick the load the task asks for.',
  'If it is on a machine, drive it to the ring.',
  'Tap [PLACE HERE].',
  'When it is all in, switch the power on.',
 ],
 controls:'Tap the load, arrows to drive, then [PLACE HERE].',
 good:'Every load on its mark and the show running.',
};
export const HOW_TO_EXPO:HowTo={
 why:'Build stands for a client’s show, against the clock.',
 from:'You order each stand and a lorry brings it.',
 steps:[
  'Read what the client wants.',
  'Pick a stand, then tap its numbered bay.',
  'Put a power point close enough to reach it.',
  'When it is all built, open the hall.',
  'Finish the show and send the kit back.',
 ],
 controls:'Tap a stand, tap a bay, then confirm.',
 good:'What they asked for, on time and inside the money.',
};
export const HOW_TO_OWN:HowTo={
 why:'Build and run your own show.',
 from:'You order the kit. It lands straight away, or a crew brings it.',
 steps:[
  'Pick a place.',
  'Add a stage, sound, lights, a front barrier and power.',
  'Wait for any deliveries, then press [GO · SHOWTIME].',
  'Run the show and sort out what goes wrong.',
  'Send all the kit back.',
 ],
 controls:'Tap an item, tap the ground, then confirm.',
 good:'The client happy, the kit home and money left.',
};
