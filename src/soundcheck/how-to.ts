import type {HowTo} from '../ui/how-to';
/** Soundcheck: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_SOUND:HowTo={
 why:'Check the lights, then the sound, before the gates open.',
 from:'Everything is up and plugged in. You work from the desks beside the stage.',
 steps:[
  'Bring each light up and look at it.',
  'If it is dead, the wrong colour or off its mark, put it right by hand.',
  'Then the sound. Tap an instrument and listen.',
  'If it sounds wrong, find out why, fix it, then set its level.',
  'Last, the whole band. Find the one gone wrong.',
 ],
 controls:'Drag to walk or swing a light. Slide along the pad for the rest. Hold [Hold CLAMP] to lock a light.',
 good:'Every light on its mark and every line clear.',
 guesses:['Does the sound man check the lights too, or is that the lighting tech?','What order do you check the instruments in?','Do the front lights stand low enough to reach by hand?'],
};
