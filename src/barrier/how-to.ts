import type {HowTo} from '../ui/how-to';
/** Barrier Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_BARRIERS:HowTo={
 why:'Barriers show people where to walk and hold a crowd back.',
 from:'Each shift brings its own kit, on a pack, a rack, a dolly or a lorry.',
 steps:[
  'Pick a shift. The first ones are small.',
  'Take the kit off.',
  'Carry each piece to its mark.',
  'Join it to the last one and check the line.',
  'Finish a shift to open the next.',
 ],
 controls:'Tap the kit, then its mark. The bigger jobs have a forklift to drive.',
 good:'A straight line, no gaps, nothing left behind.',
};
export const HOW_TO_PEDS:HowTo={
 why:'Make a clear line so people know where to walk.',
 from:'The forklift drops off a strapped stack.',
 steps:[
  'Signal the forklift in and take the orange strap off.',
  'Pull a barrier out of the stack.',
  'Carry it to its mark and hook it on.',
  'Bigger lines: walk it, shake every joint and fix the loose one.',
  'Afterwards five of you put them all back. Strap them up and send them home.',
 ],
 controls:'Tap the button, or tap the mark. Harder shifts: turn it and drag it.',
 good:'A straight line with no gaps, and every barrier back.',
};
export const HOW_TO_PIT:HowTo={
 why:'Hold the front of the crowd back from the stage.',
 from:'Folded sections come on a dolly.',
 steps:[
  'Two of you carry a section to the line, one each side.',
  'Set it down flat and unfold it.',
  'Bolt it to the last one, from the stage side.',
  'Bigger pits: walk the line and tighten the loose bolt.',
  'After the show, take it down the same way backwards.',
 ],
 controls:'Tap the button for each section. Harder shifts: turn it and drag it.',
 good:'Every joint bolted, and every bolt back in the tin.',
};
export const HOW_TO_CHAPTER:HowTo={
 why:'Keep people away from the road works, but let them cross.',
 from:'The plastic barriers are on a rack.',
 steps:[
  'Take one off the rack and carry it to its mark.',
  'Hook it on to the next one.',
  'Leave the middle clear so people can cross.',
  'Bigger ones: walk the line and link up the loose one.',
  'Afterwards, take them down and put them back.',
 ],
 controls:'Tap the button for each one. Harder shifts: turn it and drag it.',
 good:'Both sides closed off, the way across open.',
 guesses:['How they arrive on site, how they stack and how they link.'],
};
export const HOW_TO_MET:HowTo={
 why:'Make a strong fence, so the delivery lane stays clear.',
 from:'The Met barriers are stacked on a stillage.',
 steps:[
  'Slide one off to the side and turn it the right way up.',
  'Carry it to its mark.',
  'Join it to the last one.',
  'Bigger ones: walk the line and fix the loose joint.',
  'The buggy drives through. Afterwards, take it all down.',
 ],
 controls:'Tap the button for each one. Harder shifts: turn it and drag it.',
 good:'Lane and corner closed, buggy through clean.',
 guesses:['Whether it is turned over beside the stillage or at the line.'],
};
export const HOW_TO_HERAS:HowTo={
 why:'Fence off the site so nobody walks in.',
 from:'The panels and the feet are on a rack.',
 steps:[
  'Put the feet down on their marks.',
  'Lift a tall panel off the rack and stand it in its two feet.',
  'Stand the next one beside it, sharing the middle foot.',
  'Clips go on last. Bag of clips, rattle gun, every joint tight.',
  'To take it down: clips, then panels, then feet.',
 ],
 controls:'Tap the button for each piece. Harder shifts: turn it and drag it.',
 good:'Standing straight, with no gaps.',
 guesses:['How the fence arrives on site.'],
};
export const HOW_TO_ENTRY:HowTo={
 why:'Turn one crowd into two neat queues, with a gate each.',
 from:'Nine barriers and two gates come on the delivery.',
 steps:[
  'Take the delivery.',
  'Pick a barrier and turn it the right way.',
  'Build three lines of three. The crew then put the two gates together.',
  'Check both lanes are clear, then let people through.',
  'Take it down, last piece first.',
 ],
 controls:'Tap to pick, turn and fit, or drag it.',
 good:'Both lanes clear, both gates tried, everything back.',
};
export const HOW_TO_PITTEAM:HowTo={
 why:'Build the barrier that holds the crowd off the stage.',
 from:'The lorry brings folded sections on a dolly.',
 steps:[
  'Forklift the dolly off the tail lift and set it down at [CREW DROP].',
  'Park up, and the lorry leaves.',
  'With your mate, carry each section over, unfold it and bolt it.',
  'Put the empty dolly in the store and close the gate.',
  'After the show, do it all backwards.',
 ],
 controls:'Stick to drive, tap to carry and bolt. The crew can take over.',
 good:'Every joint bolted, then every bolt back in the tin.',
};
export const HOW_TO_STEELSHIELD:HowTo={
 why:'Put up a solid steel wall round the festival.',
 from:'The steel crew bring their own lorry, with its forklift on the back.',
 steps:[
  'Bring the forklift down and lift both stillages off.',
  'Send for two crew.',
  'Pick a part, turn it like the arrow on the drawing and fit it.',
  'Bolt it, then load the empty stillages. The forklift goes on last.',
  'After the show, last panel out first.',
 ],
 controls:'Tap to fit. [You drive] or [Crew drive] picks who has the forklift.',
 good:'No gaps, matches the drawing, all kit home.',
};
export const HOW_TO_DRAWINGS:HowTo={
 why:'Build the barrier line the drawing asks for, with its corners and gates.',
 from:'The lorry brings the pieces on the drawing.',
 steps:[
  'Read the drawing.',
  'Take the kit off the lorry and send for two crew.',
  'Fit each piece on its mark, in order. Turn it like the arrow.',
  'Do up its bolts, if it has any, and check it against the drawing.',
  'After the show, load it all back.',
 ],
 controls:'Tap to fit. Some shifts let you drive the forklift.',
 good:'It matches the drawing and nothing is left over.',
};
export const HOW_TO_ARTIC:HowTo={
 why:'Empty the big lorry so the barrier crew can start.',
 from:'The long lorry backs in with full dollies.',
 steps:[
  'Send two crew inside.',
  'They roll a dolly to the back.',
  'Get the crew clear, then pick the right machine to lift it off.',
  'Do them all.',
  'Bring each empty back, roll it on and send the lorry.',
 ],
 controls:'One button for each step.',
 good:'Every dolly out, every empty back on.',
};
export const HOW_TO_MAINSTAGE:HowTo={
 why:'Close off the whole stage area with 93 barrier sections.',
 from:'A lorry brings them on dollies.',
 steps:[
  'Drive to the next load and pick it up.',
  'Take it to its bay. The crew fit it.',
  'Take the empty dolly away.',
  'Park up, then open the show.',
  'Afterwards, take it all back.',
 ],
 controls:'Stick to drive, buttons for the forks. [Full Auto] does the lot for you.',
 good:'All 93 fitted, and all 93 home.',
};
export const HOW_TO_BIGJOB:HowTo={
 why:'Build every fence and barrier for a whole festival, then take it all away.',
 from:'Lorries bring it. The other crews put the outside fences up.',
 steps:[
  'Drive to the next load and pick it up.',
  'Take it to its bay. The crew fit it.',
  'Take the empty dolly away.',
  'Park up, then open the show.',
  'When the crowd has gone, take it all back.',
 ],
 controls:'Stick to drive, buttons for the forks. [Full Auto] does the lot for you.',
 good:'Everything fitted, and everything home.',
};
