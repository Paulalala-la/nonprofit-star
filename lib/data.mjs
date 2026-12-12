// Loads data/*.json for the build and refuses to build on a bad record. Everything on the site comes from these
// files, typed in by hand (later: imported from a spreadsheet), so this is the one gate between a typo and a
// published page. Dates are facts we record, never the build day:
//   updated       the day we last edited the record
//   linksChecked  the day scripts/check-links.mjs last got an answer from every link on the record (optional)
//   source        the page the facts were taken from (optional)
//   verified      the day a person last compared the record with that page (optional)
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { CAUSES, WAYS } from '../src/js/render.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isUrl = (v) => { try { return new URL(v).protocol === 'https:'; } catch { return false; } };
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const EVENT_CAUSES = [...Object.keys(CAUSES), 'housing']; // sample events also use "housing"

// Returns the list of problems in the data, each naming its record. Empty when the data is sound.
export function problems({ orgs, sites, cities, events }, today) {
  const out = [];
  const bad = (where, what) => out.push(`${where}: ${what}`);
  const optional = (where, rec, field, test, what) => { if (rec[field] != null && !test(rec[field])) bad(where, `${field} ${what}`); };
  const ids = new Set();
  for (const o of orgs) {
    const at = `orgs.json "${o.id}"`;
    if (!/^[a-z0-9-]+$/.test(o.id || '')) bad(at, 'id must be lowercase letters, digits and hyphens (it becomes a file name)');
    if (ids.has(o.id)) bad(at, 'id is used twice');
    ids.add(o.id);
    for (const f of ['name', 'tagline', 'description', 'reach']) if (!isText(o[f])) bad(at, `${f} is missing`);
    if (!CAUSES[o.cause]) bad(at, `cause "${o.cause}" is not one of ${Object.keys(CAUSES).join(', ')}`);
    if (!Array.isArray(o.ways) || !o.ways.length || o.ways.some((w) => !WAYS[w])) bad(at, `ways must be a list from ${Object.keys(WAYS).join(', ')}`);
    if (!isUrl(o.website)) bad(at, 'website must be an https:// address');
    for (const f of ['donateUrl', 'localWebsite', 'source']) optional(at, o, f, isUrl, 'must be an https:// address');
    if (!isDate(o.updated)) bad(at, 'updated must be a date, YYYY-MM-DD');
    for (const f of ['updated', 'linksChecked', 'verified']) optional(at, o, f, (v) => isDate(v) && v <= today, 'must be a date, YYYY-MM-DD, not in the future');
  }
  sites.forEach((s, i) => {
    const at = `sites.json #${i + 1} "${s.name}"`;
    if (!ids.has(s.org)) bad(at, `org "${s.org}" is not in orgs.json`);
    for (const f of ['name', 'city']) if (!isText(s[f])) bad(at, `${f} is missing`);
    if (!/^[A-Z]{2}$/.test(s.state || '')) bad(at, 'state must be two capital letters');
    if (!s.cityOnly && (!isText(s.street) || !/^\d{5}$/.test(s.zip || ''))) bad(at, 'needs a street and a 5-digit zip, or cityOnly: true');
    if (!(s.lat >= 18 && s.lat <= 72 && s.lng >= -180 && s.lng <= -66)) bad(at, 'lat and lng must be numbers inside the United States');
    if (typeof s.volunteer !== 'boolean') bad(at, 'volunteer must be true or false');
  });
  for (const c of cities) {
    if (!isText(c.name) || !/^[A-Z]{2}$/.test(c.state || '') || typeof c.lat !== 'number' || typeof c.lng !== 'number') bad(`places.json "${c.name}"`, 'needs name, two-letter state, lat and lng');
  }
  const evIds = new Set();
  for (const e of events) {
    const at = `events.json "${e.id}"`;
    if (!isText(e.id) || evIds.has(e.id)) bad(at, 'id is missing or used twice');
    evIds.add(e.id);
    for (const f of ['title', 'organizer', 'time']) if (!isText(e[f])) bad(at, `${f} is missing`);
    if (!['volunteer', 'donate'].includes(e.kind)) bad(at, 'kind must be volunteer or donate');
    if (!EVENT_CAUSES.includes(e.cause)) bad(at, `cause "${e.cause}" is not known`);
    if (!cities.some((c) => c.name === e.city)) bad(at, `city "${e.city}" is not in places.json`);
    if ((e.date == null) === (e.offset == null)) bad(at, 'needs exactly one of date (a real event) or offset (a sample)');
    optional(at, e, 'date', isDate, 'must be a date, YYYY-MM-DD');
    optional(at, e, 'offset', Number.isInteger, 'must be a whole number of days');
    optional(at, e, 'url', isUrl, 'must be an https:// address');
  }
  return out;
}

// The day the site last changed: the date of the latest commit. A rebuild with no change keeps the same date.
// Outside a git checkout it falls back to the newest record date.
function lastChange(orgs) {
  try { return execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* not a checkout */ }
  return orgs.map((o) => o.updated).sort().at(-1);
}

export function loadData(today) {
  const EV = read('events.json');
  const data = { orgs: read('orgs.json'), sites: read('sites.json'), cities: read('places.json').cities, events: EV.events };
  const found = problems(data, today);
  if (found.length) throw new Error(`The data has ${found.length} problem${found.length === 1 ? '' : 's'}; nothing was built.\n  ${found.join('\n  ')}`);
  data.orgs.sort((a, b) => a.name.localeCompare(b.name));
  return { ...data, issue: EV.issue, comingUp: EV.comingUp, siteUpdated: lastChange(data.orgs) };
}
