import type {HowTo} from '../ui/how-to';
/** The lorry game, and Load of Blocks: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_LORRY:HowTo={
 why:'Get all the kit in the lorry, so it gets there in one piece.',
 from:'It waits in the tray at the bottom.',
 steps:[
  'Tap a piece of kit.',
  'Drag it until the outline goes green.',
  'Turn it, tip it or move it up a layer if it won’t fit. A layer is one level of the stack.',
  'Press [DROP HERE].',
  'When it is all in, press [Strap & Send].',
 ],
 controls:'Drag to move. Buttons turn, tip and change layer.',
 good:'Everything in, packed tight from the cab end with no gaps. Three stars means tidy, inside the time and no placement hints.',
};
export const HOW_TO_BLOCKS:HowTo={
 why:'See how much you can fit before you run out of room.',
 from:'Three pieces wait in line. Load one and another rolls in.',
 steps:[
  'Look at all three.',
  'Pick the one that fits best.',
  'Turn it or tip it.',
  'Press [DROP HERE], tight against the rest.',
 ],
 controls:'Drag to move. Buttons turn, tip and change layer.',
 good:'5 pieces is one star, 10 is two, 20 is three.',
};
