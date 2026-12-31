import type {HowTo} from '../ui/how-to';
/** The quick rounds, the car park and Plant Drop: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_FIZZY:HowTo={
 why:'Get the bar’s drinks in before the crowd arrives.',
 from:'Colin brings four pallets on the fridge lorry.',
 steps:[
  'Call the lorry in and wait behind the white line.',
  'Colin brings a pallet down on the tail lift.',
  'Pick it up and follow the blue arrow: back through the gate, over the crossing, then nose in at the bar.',
  'Stop for anybody crossing, or sound the horn and they wait.',
  'Set it down in the yellow bay and reverse right out. Rosa puts it away.',
  'Two pallets go to each bar. Do all four, and Rosa opens up.',
 ],
 controls:'Stick to drive, buttons for the forks. The crew can take over.',
 good:'Four pallets in and nothing knocked.',
 guesses:['Colin rides the tail lift.','The lorry carries its own pallet truck.','Where Terry stands.','Two bars, and how far they are from the lorry.'],
};
export const HOW_TO_PLANTDROP:HowTo={
 why:'Deliver the machines, do a bit of work, send them home.',
 from:'Two forklifts and a scissor lift come strapped on a low lorry.',
 steps:[
  'Ramps down, straps off, and call the scissor lift off.',
  'Back each forklift down the ramps.',
  'The gas forklift came empty. Change its bottle.',
  'Take a load of barriers to the stage with each forklift.',
  'Scissor lift on first, then the forklifts. Strap them down and send the lorry.',
 ],
 controls:'Stick to drive, buttons for the forks. The crew can take over.',
 good:'All three machines back on, with every strap tight.',
};
export const HOW_TO_CARPARK:HowTo={
 why:'Park the cars safely, then let them out again.',
 from:'The cones and a bollard are in the cage.',
 steps:[
  'You are Terry. Put the cones and the bollard on their rings.',
  'Now you are Lee. Check the driver, pull the pin, lift the arm.',
  'Terry again: wave each car into its bay.',
  'After the show, wave them out and Lee lifts the arm.',
  'Pin the gate shut. Everything goes back in the cage.',
 ],
 controls:'Stick to walk and to wave, tap to use things. Lever for the arm. The crew can take over.',
 good:'Two in, two out, no bumps, all kit in the cage.',
};
export const HOW_TO_REDCAN:HowTo={
 why:'Top up the generator so the power stays on.',
 from:'The red can lives on the rack. The fuel is at the depot.',
 steps:[
  'Fetch the can.',
  'Fill it at the depot and watch the meter.',
  'Carry it to the generator and top it up.',
  'Put the empty can back on the rack.',
 ],
 controls:'One button for each step.',
 good:'Generator full, can back on the rack.',
};
export const HOW_TO_WATER:HowTo={
 why:'Fill the water tank, then a road barrier that needs water to weigh it down.',
 from:'The hose is on its reel. The water comes from the cabinet.',
 steps:[
  'Wheel the reel over, put the steps up and open the tank.',
  'Run the hose to the tank, turn the tap on and fill it.',
  'Tap off, hose wound in, steps away.',
  'Do the same at the road barrier.',
  'Shut the cabinet and put the reel back.',
 ],
 controls:'One button for each step.',
 good:'Both full, taps off, hose and steps put away.',
};
export const HOW_TO_SORT:HowTo={
 why:'Get the cardboard into the right bay so it can be recycled.',
 from:'It is in the loaded cage.',
 steps:[
  'Wheel the cage to the cardboard bay.',
  'Open the gate.',
  'Lift the bundle out into the bay.',
  'Shut the gate.',
  'Wheel the empty cage back.',
 ],
 controls:'One button for each step.',
 good:'Card in its bay, cage back in its place.',
};
export const HOW_TO_SIGNAL:HowTo={
 why:'Make sure the crew’s radios work.',
 from:'The radio kit is in its case, with the stand beside it.',
 steps:[
  'Open the case and spread the legs of the stand.',
  'Fit the aerial on top.',
  'Raise the mast, one person each side.',
  'Plug it in, wait for the lamp and check the signal.',
  'Take it all down and pack it away.',
 ],
 controls:'One button for each step.',
 good:'Lamp on, signal good, everything packed.',
};
export const HOW_TO_FOLDING:HowTo={
 why:'Set out a folding yellow bay, then put it away again.',
 from:'The bay and its two feet are on the trolley.',
 steps:[
  'Put both feet on their marks.',
  'Open the bay out and stand it on them.',
  'Check it sits right.',
  'Fold it up and put it back.',
  'Bring both feet back.',
 ],
 controls:'One button for each step.',
 good:'Stood on both feet, then all back on the trolley.',
 guesses:['What the bay is for on a real site is not written anywhere. Ask Tommy.'],
};
