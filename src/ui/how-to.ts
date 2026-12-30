import './how-to.css';
import {HOW_TO_LORRY,HOW_TO_BLOCKS} from '../game/how-to';
import {HOW_TO_DISPATCH} from '../dispatch/how-to';
import {HOW_TO_FRENZY} from '../forklift/how-to';
import {HOW_TO_TELEHANDLER} from '../telehandler/how-to';
import {HOW_TO_EMPTIES} from '../empties/how-to';
import {HOW_TO_TICKETS} from '../plant/how-to';
import {HOW_TO_FIZZY,HOW_TO_PLANTDROP,HOW_TO_CARPARK,HOW_TO_REDCAN,HOW_TO_WATER,HOW_TO_SORT,HOW_TO_SIGNAL,HOW_TO_FOLDING} from '../site-service/how-to';
import {HOW_TO_BARRIERS,HOW_TO_PEDS,HOW_TO_PIT,HOW_TO_CHAPTER,HOW_TO_MET,HOW_TO_HERAS,HOW_TO_ENTRY,HOW_TO_PITTEAM,HOW_TO_STEELSHIELD,HOW_TO_DRAWINGS,HOW_TO_ARTIC,HOW_TO_MAINSTAGE,HOW_TO_BIGJOB} from '../barrier/how-to';
import {HOW_TO_TOILETS} from '../toilets/how-to';
import {HOW_TO_CHAIRS} from '../chairs/how-to';
import {HOW_TO_FLOORING} from '../flooring/how-to';
import {HOW_TO_RUBBISH} from '../refuse/how-to';
import {HOW_TO_SEATING} from '../seating/how-to';
import {HOW_TO_POWER} from '../power/how-to';
import {HOW_TO_ACCESS,HOW_TO_RECOVERY,HOW_TO_CHIPPY} from '../site-access/how-to';
import {HOW_TO_SITE,HOW_TO_RIGGING,HOW_TO_PRODUCTION} from '../crew-contracts/how-to';
import {HOW_TO_TRUSS} from '../hoists/how-to';
import {HOW_TO_ROOF} from '../boom/how-to';
import {HOW_TO_PREP} from '../rig-prep/how-to';
import {HOW_TO_BLUEPRINT} from '../truss/how-to';
import {HOW_TO_WALL,HOW_TO_STACK,HOW_TO_FLOWN} from '../led/how-to';
import {HOW_TO_CABLE} from '../cable/how-to';
import {HOW_TO_PATCH} from '../patch-crew/how-to';
import {HOW_TO_SOUND} from '../soundcheck/how-to';
import {HOW_TO_CONTROL} from '../show-control/how-to';
import {HOW_TO_SPOT} from '../followspot/how-to';
import {HOW_TO_FOCUS} from '../scissor/how-to';
import {HOW_TO_FIELD} from '../festival/how-to';
import {HOW_TO_RIVERSIDE,HOW_TO_STADIUMPYRO,HOW_TO_WHEEL} from '../nye/how-to';
import {HOW_TO_DRONE} from '../drone/how-to';
import {HOW_TO_PONTOON} from '../pontoon/how-to';
import {HOW_TO_CHANGEOVER} from '../stadium/how-to';
import {HOW_TO_BAND} from '../changeover/how-to';
import {HOW_TO_TOUR} from '../touring/how-to';
import {HOW_TO_STATION} from '../stadium-exterior/how-to';
import {HOW_TO_VENUE,HOW_TO_EXPO,HOW_TO_OWN} from '../venues/how-to';
import {HOW_TO_LIVING} from '../living-festival/how-to';

/** One job on one small card. The words live in `how-to.ts` beside each job and nowhere else.
 * Plain short words, as the job plays today. A label in [square brackets] is a real button or sign. */
export type HowTo={/** What it is and why it matters. */why:string;/** Where the kit comes from. */from:string;/** Four or five, in the order you do them. */steps:readonly string[];
 /** One line. */controls:string;/** What a good job looks like. One line. */good:string;/** Not confirmed by the owner. Never shown to a player: questions to ask. */guesses?:readonly string[]};
export const HOW_TO_MAX_WORDS=110;
/** Words that sound like a computer talking, not a crew boss. */
export const HOW_TO_BANNED=/\b(virtual\w*|games?|simulated|simulation|fictional|mock\w*|tokens?|manifests?)\b/i;

/** Every job a player can start from a menu, by its action name. The two showrooms are not jobs. */
export const HOW_TOS:Readonly<Record<string,HowTo>>={
 'open-next':HOW_TO_LORRY,
 'mode:tetris':HOW_TO_BLOCKS,
 'open-dispatch-picker':HOW_TO_DISPATCH,
 'open-lighting-rig':HOW_TO_LORRY,
 'open-scenic-shift':HOW_TO_LORRY,
 'open-forklift-frenzy':HOW_TO_FRENZY,
 'open-telehandler':HOW_TO_TELEHANDLER,
 'open-empties':HOW_TO_EMPTIES,
 'open-plant-yard':HOW_TO_TICKETS,
 'open-plant-drop':HOW_TO_PLANTDROP,
 'open-fizzy-pop-run':HOW_TO_FIZZY,
 'open-car-park':HOW_TO_CARPARK,
 'open-red-can-round':HOW_TO_REDCAN,
 'open-water-round':HOW_TO_WATER,
 'open-sort-cage-round':HOW_TO_SORT,
 'open-signal-round':HOW_TO_SIGNAL,
 'open-yellow-folding':HOW_TO_FOLDING,
 'open-barrier-shift':HOW_TO_BARRIERS,
 'open-toilet-compound':HOW_TO_TOILETS,
 'open-chair-clear-up':HOW_TO_CHAIRS,
 'open-flooring-crew':HOW_TO_FLOORING,
 'open-rubbish-round':HOW_TO_RUBBISH,
 'open-seating-crew':HOW_TO_SEATING,
 'open-power-crew':HOW_TO_POWER,
 'open-site-access':HOW_TO_ACCESS,
 'open-chippy-crew':HOW_TO_CHIPPY,
 'open-advanced-site':HOW_TO_SITE,
 'open-advanced-rigging':HOW_TO_RIGGING,
 'open-advanced-production':HOW_TO_PRODUCTION,
 'open-truss-hoists':HOW_TO_TRUSS,
 'open-roof-lamps':HOW_TO_ROOF,
 'open-rig-prep':HOW_TO_PREP,
 'open-truss-master':HOW_TO_BLUEPRINT,
 'open-led-technician':HOW_TO_WALL,
 'open-led-ground-stack':HOW_TO_STACK,
 'open-led-flown':HOW_TO_FLOWN,
 'open-cable-crew':HOW_TO_CABLE,
 'open-patch-crew':HOW_TO_PATCH,
 'open-soundcheck':HOW_TO_SOUND,
 'open-show-control':HOW_TO_CONTROL,
 'open-followspot':HOW_TO_SPOT,
 'open-lamp-focus':HOW_TO_FOCUS,
 'open-field-to-festival':HOW_TO_FIELD,
 'open-nye-riverside':HOW_TO_RIVERSIDE,
 'open-stadium-pyro':HOW_TO_STADIUMPYRO,
 'open-nye-crew':HOW_TO_WHEEL,
 'open-drone-crew':HOW_TO_DRONE,
 'open-pontoon-crew':HOW_TO_PONTOON,
 'open-stadium-changeover':HOW_TO_CHANGEOVER,
 'open-changeover':HOW_TO_BAND,
 'open-tour-day':HOW_TO_TOUR,
 'open-stadium-exterior':HOW_TO_STATION,
 'open-venue-takeover':HOW_TO_VENUE,
 'open-exhibition-crew':HOW_TO_EXPO,
 'open-exhibition-contracts':HOW_TO_EXPO,
 'open-own-event':HOW_TO_OWN,
 'open-living-festival':HOW_TO_LIVING,
};
/** The shifts inside Barrier Crew. A drawing job or a lorry job that is not named here uses the shared card below. */
const BARRIER_HOW_TOS:Readonly<Record<string,HowTo>>={
 'ped':HOW_TO_PEDS,
 'mojo':HOW_TO_PIT,
 'chapter':HOW_TO_CHAPTER,
 'met':HOW_TO_MET,
 'heras':HOW_TO_HERAS,
 'ped-entry-specialist':HOW_TO_ENTRY,
 'pit-stillage':HOW_TO_PITTEAM,
 'shield-stillage':HOW_TO_STEELSHIELD,
 'working-site':HOW_TO_MAINSTAGE,
 'full-festival':HOW_TO_BIGJOB,
};
/** The card for one barrier shift, by its saved id: `heras-2`, `pit-stillage`, `artic-field`. */
export const barrierHowTo=(id:string):HowTo=>BARRIER_HOW_TOS[id]??BARRIER_HOW_TOS[id.replace(/-[23]$/,'')]??(id.startsWith('artic-')?HOW_TO_ARTIC:HOW_TO_DRAWINGS);
export const EVERY_HOW_TO:readonly HowTo[]=[...new Set([...Object.values(HOW_TOS),...Object.values(BARRIER_HOW_TOS),HOW_TO_ARTIC,HOW_TO_DRAWINGS,HOW_TO_RECOVERY])];

const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
/** Real button names stand out, so the eye finds the same word on the screen. */
export const howToLine=(s:string):string=>esc(s).replace(/\[([^\]]+)\]/g,'<b class="ht-key">$1</b>');
export const howToWords=(h:HowTo):string=>[h.why,h.from,...h.steps,h.controls,h.good].join(' ');
/** The steps on their own, for a job's own start card, so it never tells a different story from the How to. */
export const howToStepsHtml=(h:HowTo):string=>'<ol class="ht-steps">'+h.steps.map(s=>'<li>'+howToLine(s)+'</li>').join('')+'</ol>';
export const howToCardHtml=(h:HowTo):string=>'<div class="ht-card"><p class="ht-why">'+howToLine(h.why)+'</p><p>'+howToLine(h.from)+'</p>'+howToStepsHtml(h)
 +'<p><b>Controls</b> '+howToLine(h.controls)+'</p><p class="ht-good"><b>Good job</b> '+howToLine(h.good)+'</p></div>';

/** The same words in the shape the How to button reads (src/ui/job-guide.ts, JOB_TEXTS). */
export type HowToText={title?:string;why:string;from:string;steps:readonly string[];controls:readonly string[];good:string};
const text=(h:HowTo):HowToText=>({why:howToLine(h.why),from:howToLine(h.from),steps:h.steps.map(howToLine),controls:[howToLine(h.controls)],good:howToLine(h.good)});
export const HOW_TO_TEXTS:Readonly<Record<string,HowToText>>={...Object.fromEntries(Object.entries(HOW_TOS).map(([id,h])=>[id,text(h)])),
 /** Barrier Crew is many jobs behind one button: show the card of the shift that is open. */
 get 'open-barrier-shift'(){const open=typeof document==='undefined'?undefined:document.querySelector<HTMLElement>('.bc-hub[data-how-to]')?.dataset.howTo;return text(open?barrierHowTo(open):HOW_TO_BARRIERS);}};
