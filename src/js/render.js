// Shared HTML renderers for listing cards and events.
// Used by build.mjs (static pages) and app.js (live results in the browser).
import { milesLabel, haversineMiles } from './rank.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const CAUSES = { food: 'Food', animals: 'Animals', education: 'Education', environment: 'Environment', children: 'Children' };
export const WAYS = { Time: 'Volunteer time', Money: 'Give money', Food: 'Donate food' };
export const SITE_NOTE = "Confirm hours and sign-up on the organization's website.";

export const address = (s) => `${s.street}, ${s.city}, ${s.state} ${s.zip}`;
const host = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
// Local actions go to the Arizona chapter site when there is one.
export const actionUrl = (org) => org.localWebsite || org.website;

function siteBlock(x, org) {
  const s = x.site;
  const more = x.siteCount > 1 ? ` <span class="meta">(${x.siteCount} sites; this is the nearest)</span>` : '';
  return `<p class="site"><strong>${esc(s.name)}</strong>${more}<br>${esc(address(s))}<br>` +
    `<span class="dist">${esc(milesLabel(x.miles))}</span>` +
    (org.siteNote ? `<br><span class="meta">${esc(org.siteNote)}</span>` : '') +
    `<br><span class="meta">${esc(SITE_NOTE)}</span></p>`;
}

function waysBlock(org) {
  return `<p class="lead">Ways to help: ${org.ways.map((w) => esc(WAYS[w] || w)).join(', ')}</p>`;
}

export function card(x, { intents = [], featured = false } = {}) {
  const org = x.org;
  const tags = [
    featured ? '<span class="tag tag-fill">Featured · sample placement</span>' : '',
    `<span class="tag">${esc(CAUSES[org.cause] || org.cause)}</span>`,
    x.site ? '' : `<span class="tag">${esc(org.reach.startsWith('Nationwide') ? 'Nationwide' : 'Online')}</span>`,
  ].join('');
  const donateFirst = intents.includes('donate') && !intents.includes('volunteer');
  const site = x.site ? siteBlock(x, org) : `<p class="site meta">No Arizona site listed. ${esc(org.reach)}.</p>`;
  const body = donateFirst ? waysBlock(org) + site : site + waysBlock(org);
  const url = actionUrl(org);
  const chapter = org.chapter ? `<p class="meta">Local chapter: ${esc(org.chapter)}</p>` : '';
  return `<li class="card" data-org="${esc(org.id)}">
<div>${tags}</div>
<h3><a href="/org-${esc(org.id)}.html">${esc(org.name)}</a></h3>
${body}${chapter}
<p class="actions"><a href="${esc(url)}" rel="noopener" data-log="outbound" data-org="${esc(org.id)}">${donateFirst ? 'Give' : 'Volunteer or give'} on ${esc(host(url))}</a><a href="/org-${esc(org.id)}.html">Profile and FAQ</a></p>
</li>`;
}

const DAY = { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' };
export const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', DAY);

export function eventLabel(e) {
  return e.sponsored ? 'Sponsored · sample event' : 'Sample event';
}

export function eventMiles(e, cities, origin) {
  const c = cities.find((c) => c.name === e.city);
  return origin && c ? haversineMiles(origin, c) : null;
}

export function eventCard(e, miles) {
  return `<article class="event"><span class="sample-label">${esc(eventLabel(e))}</span>
<h3>${esc(e.title)}</h3>
<p><time datetime="${esc(e.date)}">${esc(fmtDate(e.date))}</time>, ${esc(e.time)} · ${esc(e.city)}, AZ${miles != null ? ` · ${esc(milesLabel(miles))} (city center)` : ''}</p>
<p>${esc(e.blurb)}</p></article>`;
}

export function eventRow(e, miles) {
  return `<li><time datetime="${esc(e.date)}">${esc(fmtDate(e.date))}</time><div><strong>${esc(e.title)}</strong> <span class="sample-label">${esc(eventLabel(e))}</span><br>
<span class="meta">${esc(e.time)} · ${esc(e.city)}, AZ${miles != null ? ` · ${esc(milesLabel(miles))} (city center)` : ''}</span></div></li>`;
}

// Volunteer events sorted by date, then distance.
export function sortEvents(events, cities, origin) {
  return events
    .map((e) => ({ e, miles: eventMiles(e, cities, origin) }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || (a.miles ?? 0) - (b.miles ?? 0));
}
