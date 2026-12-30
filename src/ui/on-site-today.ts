/**
 * Three jobs for the front page, a different three each day. Only jobs that are finished and played with your own
 * hands belong here, and the three of a day are always three different trades.
 */
const DAYS = [
  ['open-barrier-shift', 'open-roof-lamps', 'open-cable-crew'],
  ['open-toilet-compound', 'open-changeover', 'open-lamp-focus'],
  ['open-flooring-crew', 'open-stadium-pyro', 'open-truss-hoists'],
  ['open-chair-clear-up', 'open-telehandler', 'open-followspot'],
] as const;

export function onSiteToday(now: Date): readonly string[] {
  // The player's own calendar day, so it turns over at their midnight.
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return DAYS[day % DAYS.length];
}
