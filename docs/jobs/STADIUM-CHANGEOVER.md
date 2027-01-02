# Stadium changeover: job plan

Status: first hands-on slice built (29 December 2026): in shift 1, the end of the stadium with **no crane**, taken down by hand and run out on forklifts. The five linked shifts, their saves and the transfer board are unchanged; the hands-on end is opened from the board and clears batches S1, S2 and R2 when that end is clear. The crane end is a later slice and is not built.
KNOWN means the owner said so. **GUESS** must be confirmed before it is fixed in the game. Rule numbers are from `docs/RULE-BOOK.md`. The stadium and both firms are made up.

## The real order
1. Grass off, sheet down, matting locked with a key. KNOWN (rule 60). Already done when this slice starts.
2. The crew take the small front rows out by hand and stack them. KNOWN (rule 59).
3. Two gangs, one at each end: one with a crane, the other taking the stand apart. KNOWN (rules 59 and 61).
4. Forklifts sort it into rows on the matting with clear lanes between, then out to the lorries. KNOWN.
5. Five or six forklifts all the time. KNOWN (rule 58).
6. Floor clear, then the stage crew come in: that is the deadline. KNOWN.
7. What comes off first at this end. **GUESS**: seats, then the deck they stood on, then its frame, from the front row back. One table, `STRIP` in `src/stadium/end-plan.ts`; move the lines to change it.

## What the player does by hand
- On foot: lifts seats, decks and frame off the stand with a mate at the other end, walks them down and sets them on the stillage. Within a hand's width is "bang on".
- In the cab: forks right home in a full one, tail first down the lane when it is too tall to see past, nose in with the mate signalling, down in its own row, then out to the lorry and over the bed.
- Five more forklifts work the same floor. They give way, queue and sound the horn. Park across a lane and they wait.
- Forks travel up a bit, loaded or empty, and go down again to go in or to park (rule 70).
- Nobody stands against a machine the player is turning: they step off and let it round.
- Nobody can hold the job up for good. Stand where a carried piece has to go and the crew ask; after about four seconds without the stick the player steps aside by themselves. Boxed in at the wheel, or knocking to and fro against another forklift, that forklift rolls back and waits till they are out.
- A forklift that stops a hand short of the player's parked machine backs off and goes round it. Two people who meet on the way to their pieces and keep stepping the same way: one stands still and lets the other by, the player's mate first.
- The crew leave the ground beside the player's next piece clear, so there is always room to lift it, and start nothing across the way it has to go. If somebody is still on it when the player lifts, the screen says so.
- Late costs the tip, never the job. A mate stood where the player has to take hold moves first. The three crew buttons work from any point, up to 4x. Our own forklift goes round a player who has stopped in its way, always makes room for one shut in against it (and looks for a fresh way from there, on its own side of the rows), backs off and goes in again when it comes in wide of a load, goes in square again after making room, and nobody pulls over at the lorry end while a load is on its way there.
- When that end is clear, the player's mate rolls up with the wheelie bin and has a word, then the points (rule 62).

## Who is in it
Six of the approved 3D crew, nobody twice (`CREW` in `src/stadium/end-cast.ts`): the player and their mate, and two more pairs. Nobody is there only to stand: the one who stood at the lorry all shift has gone, and the mate goes ahead of the forklift and sees each load into its row and on to the bed. **GUESS**: who does what. All six are in work clothes; the caterer and the DJ who made up a third pair have gone. The people sat in the forklifts are still the plain shared driver.

## Still a GUESS, all in `src/stadium/end-plan.ts`
- The order in `STRIP`, and that each bay keeps to it on its own.
- A scaffold stand of three rows in two bays, with banks of three seats, 2 m by 1 m decks and folding frame. Front row decks lie on the matting.
- The front row is already off when the player starts: its seats strapped and in their row, its decks on a stillage.
- Two people to a piece, three pairs: the player's and two more. With a third pair of crew the stand came down no sooner, they only waited for each other. Each pair takes a piece no other lift is in the way of, and if it is shut in there for two seconds goes to another one. Six banks, nine decks or twelve frames to a stillage, then strapped.
- When the last piece is down the two crew pairs walk off up the floor to the end with the crane (`WAY_OFF`): there is nothing more for them here.
- A lift goes up with both feet still, then they look behind them (`LIFTED`, `LOOK`) and let whoever is passing get by before they back out. Walking while crouched put knees in the floor.
- A pair gives back the ground it has walked off, and one that only creeps against somebody counts as held up and asks them to move. One of ours is out of a load by distance too, whichever way it has turned (`CLEAR_OF`).
- Empty stillages wait in front of the stand, and one spare is brought up by forklift.
- Lane A in front of the stand; behind the rows one lane out and one back, one way. Tape and arrows on the matting.
- One machine at a time at the lorry. Two lorries of three stillages, side on inside the stadium.
- The other firm's block of 28 stillages, their three forklifts and their own way out.
- Ten minutes to the stage crew, and the tip.

## Later slices
The crane end (rule 59), the health and safety man (rule 63), a music change when the end is clear (rule 64), fork extensions on longer pieces (rule 13), and putting it all back.
- Making room for the player never skips one of ours on to a move that starts behind it, and a line that is still at its back is never driven: it stands and looks for a new way every two seconds.
- When the player presses Lift and is told to let the crew by first, the crew really go first: for four seconds nobody keeps the player's way clear.
