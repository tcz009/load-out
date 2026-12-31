import { TIDY_TARGET } from '../game/session';

/** The written guide to the lorry game. Help shows it, and so does the How to on every load. */
export const loadingGuideHtml = (): string => `<ol class="help-steps">
        <li><b>1</b><span><strong>Pick a kit box.</strong> Tap a card in the manifest. The ghost preview shows where the auto-assist thinks it fits.</span></li>
        <li><b>2</b><span><strong>Drop it in place.</strong> Drag on the truck to move the preview. Green is good. Tap DROP HERE (or the truck) to drop it. Tap the selected kit card again to cancel.</span></li>
        <li><b>3</b><span><strong>Rotate, tip, flip.</strong> Use Rotate and Tip for awkward shapes. Wheeled cases and decks get Flip: cases cycle side, wheels-down locked and wheels-up; decks cycle flat, upside down and on edge. The Layer ↑ and ↓ buttons move the preview up or down one level. Tap a placed item to pick it back up.</span></li>
        <li><b>4</b><span><strong>Strap &amp; Send.</strong> When all the kit is in, hit the big button. Doors shut, horn goes, stars appear.</span></li>
      </ol>
      <p class="help-hint-rule"><b>Hints:</b> your first press gives a free nudge about which kit is next. Press again to show a placement — that marks the run <b>Assisted</b> and caps it at two stars. Three stars needs no placement hints.</p>
      <section class="crew-notes" aria-label="Crew know-how">
        <h3>Crew know-how</h3>
        <ul>
          <li><b>Heavy low, light high.</b> Heavy flippers make the base; lighter stackers and handbags (the small cases) go on top.</li>
          <li><b>Pose wheeled cases.</b> On top: wheels up. As a base: flat, wheels down and locked. Loose on the floor: on its side, long edge up, castors facing the rear doors. Use Flip (T).</li>
          <li><b>Crew tags.</b> Handbags are the small cases, stackers are lighter top cases, flippers are heavy wheeled bases, and padded speakers travel in their bags.</li>
          <li><b>Decks travel bare.</b> Steeldeck and Alideck have no legs attached — the legs are packed separately. Flip decks flat, upside down or on edge. Steel is a lot heavier than aluminium: use steel low, Ali high.</li>
          <li><b>Truss goes by length.</b> Turn or stand each section to make the gap.</li>
          <li><b>Tidy load.</b> Start at the cab and pack the kit tight together, with no gaps. The TIDY % above the manifest shows how much of it sits snug. ${TIDY_TARGET}% or more earns the second star.</li>
          <li><b>Weight.</b> Even weight left and right earns a few extra points. It never stops the truck leaving.</li>
          <li><b>Chapter bosses.</b> Every tenth job has a twist. Tight-balance bosses ask for a balance of 70 or more for the second star; surprise bosses hold one item back until halfway through the load.</li>
        </ul>
      </section>
      <p class="card-note">Camera: drag the empty truck floor to orbit, pinch to zoom, or use the VIEW buttons on the right. Keyboard: R rotate, T tip or flip, U undo, H hint, Enter drop, [ and ] change layer.</p>`;
