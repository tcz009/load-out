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
- The crew leave the ground beside the player's next piece clear, so there is always room to lift it.
- Late costs the tip, never the job. The three crew buttons work from any point, up to 4x.
- When that end is clear, the player's mate rolls up with the wheelie bin and has a word, then the points (rule 62).

## Who is in it
All ten approved 3D crew, nobody twice (`CREW` on foot and `WHEEL` in the cabs, both in `src/stadium/end-cast.ts`).
- On foot: Terry (the player), their mate Jake, one more pair (Lee and Rosa), and Colin at the lorry.
- In the cabs: Terry in the player's own, the rigger and Maya in our other two, and Sam, the DJ and the medic in the other firm's three.
- **GUESS**: who does what. A DJ and a medic in the other firm's forklifts only make up the numbers. Swap them as soon as there are more background crew.
- Two pairs came off foot so that every cab has a real person in it. To keep the job the same length, more is already down when it starts.

## Still a GUESS, all in `src/stadium/end-plan.ts`
- The order in `STRIP`, and that each bay keeps to it on its own.
- A scaffold stand of three rows in two bays, with banks of three seats, 2 m by 1 m decks and folding frame. Front row decks lie on the matting.
- The seats and decks of the two front rows are already off when the player starts: one stillage strapped and in its row, two more strapped and waiting for a forklift.
- Two people to a piece, two pairs. Six banks, nine decks or twelve frames to a stillage, then strapped.
- Empty stillages wait in front of the stand, and one spare is brought up by forklift.
- Lane A in front of the stand; behind the rows one lane out and one back, one way. Tape and arrows on the matting.
- One machine at a time at the lorry. Two lorries of three stillages, side on inside the stadium.
- The other firm's block of 28 stillages, their three forklifts and their own way out.
- Ten minutes to the stage crew, and the tip.

## Later slices
The crane end (rule 59), the health and safety man (rule 63), a music change when the end is clear (rule 64), fork extensions on longer pieces (rule 13), and putting it all back.
