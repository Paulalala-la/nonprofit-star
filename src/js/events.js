// Event dates. Shared by build.mjs (static HTML at build time) and the browser
// (so dates stay current between deploys).
// An event has either a fixed `date` (YYYY-MM-DD) or, for labeled sample events,
// an `offset` in days from today. Past events are always dropped.

export const todayISO = (d = new Date()) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD

export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Resolve sample offsets to dates and hide anything before today.
export function liveEvents(events, today = todayISO()) {
  return events
    .map((e) => (e.date ? e : { ...e, date: addDays(today, e.offset || 0) }))
    .filter((e) => e.date >= today);
}

const f = (iso, opts) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
// "Dec 7–13, 2026" or "Dec 28, 2026 – Jan 3, 2027"
export function weekLabel(today = todayISO()) {
  const end = addDays(today, 6);
  const [y1, y2] = [today.slice(0, 4), end.slice(0, 4)];
  const m1 = f(today, { month: 'short' }), m2 = f(end, { month: 'short' });
  const d1 = f(today, { day: 'numeric' }), d2 = f(end, { day: 'numeric' });
  if (y1 !== y2) return `${m1} ${d1}, ${y1} – ${m2} ${d2}, ${y2}`;
  if (m1 !== m2) return `${m1} ${d1} – ${m2} ${d2}, ${y1}`;
  return `${m1} ${d1}–${d2}, ${y1}`;
}
