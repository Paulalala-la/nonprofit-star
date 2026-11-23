// Shared HTML renderers for listing cards, events and the map.
// Used by build.mjs (static pages) and app.js (live results in the browser).
import { milesLabel, haversineMiles } from './rank.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const CAUSES = { food: 'Food', animals: 'Animals', education: 'Education', environment: 'Environment', children: 'Children' };
export const WAYS = { Time: 'Volunteer time', Money: 'Give money', Food: 'Donate food' };
export const SITE_NOTE = "Confirm hours and sign-up on the organization's website.";

export const address = (s) => `${s.street}, ${s.city}, ${s.state} ${s.zip}`;
export const host = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
// Local actions go to the Arizona chapter site when there is one.
export const actionUrl = (org) => org.localWebsite || org.website;

function siteBlock(x, org) {
  const s = x.site;
  const more = x.siteCount > 1 ? ` <span class="meta">· nearest of ${x.siteCount} sites</span>` : '';
  return `<p class="site"><strong>${esc(s.name)}</strong>${more}<br>${esc(address(s))}` +
    (x.miles != null ? `<br><span class="dist">${esc(milesLabel(x.miles))}</span>` : '') + `</p>` +
    (org.siteNote ? `<p class="meta note">${esc(org.siteNote)}</p>` : '') +
    `<p class="meta">${esc(SITE_NOTE)}</p>`;
}

const waysBlock = (org) => `<p class="ways">${org.ways.map((w) => `<span>${esc(WAYS[w] || w)}</span>`).join('')}</p>`;

// x: { org, site?, miles?, siteCount? }; n: number shared with the map pin.
export function card(x, { intents = [], featured = false, n = null } = {}) {
  const org = x.org;
  const donateOnly = intents.includes('donate') && !intents.includes('volunteer');
  const volunteerOnly = intents.includes('volunteer') && !intents.includes('donate');
  const tags = [
    featured ? 'Featured · sample placement' : '',
    CAUSES[org.cause] || org.cause,
    x.site ? '' : (org.reach.startsWith('Nationwide') ? 'Nationwide' : 'Online'),
  ].filter(Boolean).map(esc).join(' · ');
  const site = x.site ? siteBlock(x, org) : `<p class="site meta">No Arizona site listed. ${esc(org.reach)}.</p>`;
  const url = actionUrl(org);
  const verb = donateOnly ? 'Give' : volunteerOnly ? 'Volunteer' : 'Volunteer or give';
  const miles = x.miles != null ? Math.max(1, Math.round(x.miles)) : null;
  const side = miles != null
    ? `<div class="card-dist" aria-hidden="true"><b>${miles}</b><span>mi</span></div>`
    : `<div class="card-dist card-dist-none" aria-hidden="true"><span>${esc(x.site ? x.site.city : 'US')}</span></div>`;
  return `<li class="card${featured ? ' is-featured' : ''}" id="${n ? `c-${n}` : `c-${esc(org.id)}`}" data-org="${esc(org.id)}"${n ? ` data-n="${n}"` : ''}>
${side}
<div class="card-body">
<p class="card-tags">${tags}</p>
<h3>${n ? `<span class="pin" aria-hidden="true">${n}</span>` : ''}<a href="/org-${esc(org.id)}.html">${esc(org.name)}</a></h3>
${donateOnly ? waysBlock(org) + site : site + waysBlock(org)}
${org.chapter ? `<p class="meta">Local chapter: ${esc(org.chapter)}</p>` : ''}
<p class="actions"><a class="btn btn-dark" href="${esc(url)}" rel="noopener" data-log="outbound" data-org="${esc(org.id)}">${verb} on ${esc(host(url))}</a><a href="/org-${esc(org.id)}.html">Profile and FAQ</a></p>
</div>
</li>`;
}

const fmt = (iso, opts) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
export const fmtDate = (iso) => fmt(iso, { weekday: 'short', month: 'short', day: 'numeric' });
const dateBlock = (iso) => `<time class="date" datetime="${esc(iso)}"><span>${fmt(iso, { weekday: 'short' })}</span><b>${fmt(iso, { day: 'numeric' })}</b><span>${fmt(iso, { month: 'short' })}</span></time>`;

export const eventLabel = (e) => (e.sponsored ? 'Sponsored sample event' : 'Sample event');

export function eventMiles(e, cities, origin) {
  const c = cities.find((c) => c.name === e.city);
  return origin && c ? haversineMiles(origin, c) : null;
}

function eventItem(e, miles, cls) {
  return `<li class="${cls}">${dateBlock(e.date)}<div><strong>${esc(e.title)}</strong>
<span class="meta">${esc(e.time)} · ${esc(e.city)}, AZ${miles != null ? ` · ${esc(milesLabel(miles))} (city center)` : ''}</span>
<span class="meta">${esc(e.blurb)}</span>
<span class="sample">${esc(eventLabel(e))}</span></div></li>`;
}
// Strip item (sponsored, above results) and list row (volunteer events).
export const eventCard = (e, miles) => eventItem(e, miles, 'ev ev-strip-item');
export const eventRow = (e, miles) => eventItem(e, miles, 'ev');

// Volunteer events sorted by date, then distance.
export function sortEvents(events, cities, origin) {
  return events
    .map((e) => ({ e, miles: eventMiles(e, cities, origin) }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || (a.miles ?? 0) - (b.miles ?? 0));
}

// ---------- Map ----------
// Flat diagram from real coordinates: no tiles, no library.
// points: [{ n, id, name, lat, lng }] numbered pins; others: [{lat,lng}] small dots.
const VB = 400, C = VB / 2, RING = 160;
function project(origin, scale) {
  const kx = 69.17 * Math.cos((origin.lat * Math.PI) / 180);
  return (p) => [C + (p.lng - origin.lng) * kx * scale, C - (p.lat - origin.lat) * 69 * scale];
}

export function mapSVG({ origin, radius, points = [], others = [], cities = [], you = true, ring = true, title = 'Map' }) {
  // Zoom to fit the pins (never wider than the radius); the ring shows the radius.
  const far = points.length ? Math.max(...points.map((p) => haversineMiles(origin, p))) : radius;
  const view = Math.min(radius, Math.max(3, far * 1.2));
  const scale = RING / view;
  const ringPx = RING * (radius / view);
  const xy = project(origin, scale);
  const inView = ([x, y]) => x > 8 && x < VB - 8 && y > 8 && y < VB - 8;
  const cityText = cities.map((c) => ({ c, p: xy(c) })).filter(({ p }) => inView(p))
    .map(({ c, p }) => `<text class="m-city" x="${p[0].toFixed(1)}" y="${(p[1] - 16).toFixed(1)}" text-anchor="middle">${esc(c.name)}</text>`).join('');
  const dots = others.map(xy).filter(inView).map(([x, y]) => `<circle class="m-other" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`).join('');
  // Nudge pins that would overlap.
  const placed = [];
  const pins = points.map((pt) => {
    let [x, y] = xy(pt);
    for (const q of placed) if (Math.hypot(q[0] - x, q[1] - y) < 22) { x += 20; }
    placed.push([x, y]);
    if (!inView([x, y])) return '';
    return `<a href="#c-${pt.n}" class="m-pin" data-n="${pt.n}" aria-label="${pt.n}. ${esc(pt.name)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle">${pt.n}</text></a>`;
  }).join('');
  const ringEl = !ring ? '' : ringPx <= C - 4
    ? `<circle class="m-ring" cx="${C}" cy="${C}" r="${ringPx.toFixed(1)}"/><text class="m-ring-label" x="${C}" y="${(C - ringPx - 6).toFixed(1)}" text-anchor="middle">${radius} miles</text>`
    : `<rect class="m-ring" x="0" y="0" width="${VB}" height="${VB}" style="stroke:none"/><text class="m-ring-label" x="12" y="${VB - 12}">All inside ${radius} miles</text>`;
  const bar = Math.max(1, Math.round(view / 3));
  const barPx = bar * scale;
  const scaleEl = `<g class="m-scale"><line x1="${VB - 16 - barPx}" y1="${VB - 18}" x2="${VB - 16}" y2="${VB - 18}"/><text x="${VB - 16}" y="${VB - 24}" text-anchor="end">${bar} mi</text></g>`;
  const youEl = you ? `<image href="/media/mark-64.png" x="${C - 17}" y="${C - 17}" width="34" height="34"/><text class="m-you" x="${C}" y="${C + 30}" text-anchor="middle">You</text>` : '';
  return `<svg class="map" viewBox="0 0 ${VB} ${VB}" role="img" aria-label="${esc(title)}" preserveAspectRatio="xMidYMid slice">
<rect class="m-bg" width="${VB}" height="${VB}"/>${ringEl}${cityText}${dots}${youEl}${pins}${scaleEl}</svg>`;
}
