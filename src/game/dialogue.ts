export type GafferKey =
  | 'welcome'
  | 'start'
  | 'startTea'
  | 'startGetOut'
  | 'startPerfect'
  | 'startFestival'
  | 'startDaily'
  | 'startNightmare'
  | 'startTetris'
  | 'select'
  | 'place'
  | 'invalid'
  | 'fragile'
  | 'undo'
  | 'hint'
  | 'layer'
  | 'ready'
  | 'lowTime'
  | 'timeUp'
  | 'success'
  | 'perfectSuccess'
  | 'oneStar'
  | 'twoStar'
  | 'threeStar'
  | 'rankUp'
  | 'surprise'
  | 'tetrisLoaded'
  | 'tetrisStuck'
  | 'festivalStage'
  | 'festivalDone'
  | 'replay';

interface LineSet {
  clean: string[];
  cheeky: string[];
}

const LINES: Record<GafferKey, LineSet> = {
  welcome: {
    clean: ['Lovely jubbly. Let’s get this motor loaded!', 'Doors are open. Kettle’s on. Eventually.', 'Right, crew. Load it, stack it, strap it, send it.'],
    cheeky: ['Morning, sunshine. Try not to break anything expensive.', 'Right, crew. Let’s see what you’ve learned.'],
  },
  start: {
    clean: ['Right, let’s get this motor loaded!', 'Lovely jubbly. Doors are open.', 'Mind the paintwork and get it packed.', 'Fresh shift. Let’s have it.'],
    cheeky: ['Let’s go, superstar. The truck won’t load itself.', 'Early finish if you don’t make me come over there.'],
  },
  startTea: {
    clean: ['Tea break rules: no countdown, no panic, no dropping decks on your toes.', 'Any job, any pace. The par clock only matters if you’re chasing three stars.'],
    cheeky: ['No countdown. Just you, the truck and a dangerously large biscuit.', 'Take your time, mate. The elapsed clock only bothers the star chasers.'],
  },
  startGetOut: {
    clean: ['Clock’s running. Get it loaded and get those doors shut!', 'Against the clock now. Quick hands, sensible stacking.'],
    cheeky: ['Clock’s ticking. No pressure. Well… a bit of pressure.', 'Get a wiggle on. The driver’s got a date with a sofa.'],
  },
  startPerfect: {
    clean: ['Bonus kit means bonus points. Squeeze every gap and chase that target.', 'Perfect Load: the required job gets you home. The bonus kit gets you bragging rights.'],
    cheeky: ['Tight as a drum, this one. Use the bonus kit if you’ve got the nerve.', 'Every gap counts. Yes, even that tiny one you were ignoring.'],
  },
  startFestival: {
    clean: ['Three trucks, one shift. Keep your head and keep the crew moving.', 'Festival Chaos. Load each motor, then we’ll send the next one in.'],
    cheeky: ['Three motors. Big day. Try to still be smiling at the end of it.', 'Festival Chaos! I’ll be over here, supervising with a tea.'],
  },
  startDaily: {
    clean: ['Today’s shift is a one-off. Same puzzle for every crew. Let’s have it.', 'Fresh daily puzzle. New kit, new motor, same lovely job.'],
    cheeky: ['Daily Shift. Same puzzle for everyone, so no excuses.', 'It’s a new day. Try not to make the same mess twice.'],
  },
  startNightmare: {
    clean: ['Deep breath. This one’s a proper nightmare. You can do it.', 'Nightmare Shift. Expect the unexpected and stack accordingly.'],
    cheeky: ['Nightmare Shift. I’d say good luck, but you’ll need more than that.', 'Ah, the nightmare job. Put the kettle on, I mean the other kettle.'],
  },
  startTetris: {
    clean: ['Endless kit, endless fun. Load each piece as it lands in your queue.', 'Load of Blocks: the kit keeps coming and the queue never stops. How far can you go?'],
    cheeky: ['Endless kit. Lovely. I hope you didn’t have plans tonight.', 'Load of Blocks. No manifest, no mercy.'],
  },
  select: {
    clean: ['Good choice. Find it a home.', 'That’ll fit. Probably.', 'Right, where’s this one going?', 'Pick it up and slide it in.'],
    cheeky: ['Don’t just stare at it, mate. Give it a spot.', 'That one’s looking at you funny. Place it.'],
  },
  place: {
    clean: ['Lovely jubbly!', 'Snug as a bug in a rug.', 'That’s going nowhere, sunshine!', 'Textbook. Keep it coming.', 'Beautiful. Tight, tidy and solid.'],
    cheeky: ['Look at that. Practically furniture.', 'Get in there. Lovely stuff.', 'Tidy. Don’t let it go to your head.'],
  },
  invalid: {
    clean: ['Red means no, mate. Try another spot.', 'That won’t fit there. Have another look.', 'No room, sunshine. Check underneath and try again.'],
    cheeky: ['Who loaded this? Try opening your eyes, maybe.', 'Nope. That’s not going in there, unless you’ve got a bigger hammer.'],
  },
  fragile: {
    clean: ['Careful — that one’s fragile. Nothing goes on top.', 'Fragile kit. Keep the top clear and keep it upright.'],
    cheeky: ['Fragile. You know what that means, don’t you? Be gentle.', 'Put something on top of that and I’ll pretend I didn’t see it. I did see it.'],
  },
  undo: {
    clean: ['Back it up. No shame in a rethink.', 'Let’s take that one back.', 'Undo it. Better to fix it now than chase it down the road.'],
    cheeky: ['Blaming the tools already? Fair enough.', 'Rewind. Try not to make a habit of it.'],
  },
  hint: {
    clean: ['Try it here. Don’t tell anyone I helped.', 'This spot looks right to me.', 'Here you go. One little nudge in the right direction.'],
    cheeky: ['Alright, one free clue. No, I don’t do refunds.', 'Stick it there. I’m being generous because it’s nearly tea time.'],
  },
  layer: {
    clean: ['Raise or lower the preview to try another layer.', 'Try a different height. Mind what’s underneath.'],
    cheeky: ['Up or down, mate. It’s not a lift, just a preview.', 'Wrong floor? Try the one above or below.'],
  },
  ready: {
    clean: ['That’s the lot. Tap Strap & Send and let’s get those doors shut.', 'All loaded! Quick check, then strap it and send it.'],
    cheeky: ['Is that everything? Don’t look too pleased yet — strap it first.', 'Everything’s in. Do the sensible bit and secure it.'],
  },
  lowTime: {
    clean: ['Time’s getting tight. Finish strong!', 'Not long left. Sensible hands, quick moves.'],
    cheeky: ['Hurry up! Even the kettle’s finished.', 'Tick tock, sunshine. The driver’s getting impatient.'],
  },
  timeUp: {
    clean: ['Time’s up! Shake it off. Have another go.', 'That’s the clock. Good effort — reset and attack it again.'],
    cheeky: ['Time! Right, who’s idea was it to stop for a tea?', 'Clock beat us. Round two, and this time look alive.'],
  },
  success: {
    clean: ['Lovely jubbly!', 'Client’s happy. No complaints!', 'Get those doors shut!', 'That’s going nowhere, sunshine!', 'Beautiful load, son!'],
    cheeky: ['Look at that! I might even buy you a brew.', 'Not bad at all. Don’t make me repeat myself.', 'The doors shut first time. Miracles do happen.'],
  },
  perfectSuccess: {
    clean: ['Perfect load! Every inch earning its keep.', 'Now that is a work of art. Target well and truly hit.'],
    cheeky: ['Perfect! Show-off.', 'You’ve got one of those tight little loads. I’m almost proud.'],
  },
  oneStar: {
    clean: ['It’s in. I’ve seen neater, but it’s in. Next time, make it sing.', 'Job done. There’s room to polish that load, though.'],
    cheeky: ['Well, it’s loaded. Beautiful it is not, but it’s loaded.', 'One star. The truck deserves better, but I’ll allow it.'],
  },
  twoStar: {
    clean: ['Nice job. Solid and balanced. One more push for a classic.', 'Good shift! A little more pace and that’s three stars.'],
    cheeky: ['Two stars. Nearly a proper professional. Nearly.', 'Solid. Not a show-off yet, but solid.'],
  },
  threeStar: {
    clean: ['Three stars! That’s a proper load. Beautiful work.', 'Fast, balanced, tidy. Textbook. The client’s going to love that.'],
    cheeky: ['Three stars! Don’t get used to me being impressed.', 'Beautiful load, son! I might frame that one.'],
  },
  rankUp: {
    clean: ['New rank! You’ve earned that. Keep it coming.', 'Promotion time. The hi-vis suits you.'],
    cheeky: ['Look at you, moving up in the world. Don’t forget us little people.', 'New rank! Fancy. I’ll still make the tea, then.'],
  },
  surprise: {
    clean: ['You’ve got another six decks coming, mate! Well… a surprise case.', 'Hang on — there’s one more kit appearing! Make room.'],
    cheeky: ['Surprise! Did you really think that was everything?', 'Oh look, one more case. Who could have predicted it? Everyone.'],
  },
  tetrisLoaded: {
    clean: ['Lovely. Next one’s coming down the line.', 'Tight fit. Keep it moving.', 'That’s in. More kit on its way.'],
    cheeky: ['Still got room? Neither have I. Keep going.', 'Nice. The queue is not getting any shorter.'],
  },
  tetrisStuck: {
    clean: ['No room left! That’s the shift. Let’s see how far you got.', 'That’s the last one that fits. Cracking run.'],
    cheeky: ['Full! Who loaded this? Oh yeah, you did. Good effort.', 'No more room, sunshine. Best run yet?'],
  },
  festivalStage: {
    clean: ['That truck’s done. Next motor’s backing in — keep it rolling!', 'One down. Breathe, then get the next one loaded.'],
    cheeky: ['One loaded, two to go. I’ll keep the tea warm.', 'Truck one done! Don’t stand about admiring it.'],
  },
  festivalDone: {
    clean: ['All three trucks loaded! Festival Chaos, well and truly beaten.', 'That’s the whole festival on the road. Beautiful work.'],
    cheeky: ['All three! I’m locking the kettle away before you get ideas.', 'Festival done. The Gaffer is speechless. Almost.'],
  },
  replay: {
    clean: ['Round two? Lovely. Let’s beat that score.', 'Same job, better load. Go on then.'],
    cheeky: ['Glutton for punishment, eh? I like it.', 'Again? Good. I knew you had it in you.'],
  },
};

export function gafferLine(key: GafferKey, familyFriendly: boolean): string {
  const set = LINES[key];
  const pool = familyFriendly ? set.clean : [...set.clean, ...set.cheeky];
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Every line the Gaffer can speak; used to generate the bundled voice clip pack. */
export function allGafferTexts(): string[] {
  const texts = new Set<string>();
  for (const set of Object.values(LINES)) {
    for (const line of set.clean) texts.add(line);
    for (const line of set.cheeky) texts.add(line);
  }
  return [...texts];
}
