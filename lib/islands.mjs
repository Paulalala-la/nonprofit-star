// /volunteer.html: the "cause islands" map. This module prepares the data the page ships to the browser and the
// HTML that is there before any script runs (cause names, descriptions, Arizona nonprofits, questions).
// Arizona only: a nonprofit is included when it has an address in Arizona (data/sites.json); an event when its
// state is AZ. Nothing here invents a link: every URL comes from data/orgs.json or the event record.
import { readFileSync } from 'node:fs';
import { esc } from '../src/js/render.js';
import { RANKING } from '../src/js/rank.js';
import { addDays } from '../src/js/events.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const STATE = 'AZ';
const DEFAULT_RADIUS = 25; // miles; one of RANKING.radii

export function islandsData({ orgs, sites, cities, rawEvents, TODAY }) {
  // An event given as "offset" (days from today) gets its real date here, at build time. The browser then hides it
  // once that date has passed, so a stale build never shows an event that is over.
  const dated = (e) => e.date || addDays(TODAY, e.offset || 0);
  const { islands } = read('../data/islands.json');
  const samples = read('../data/volunteer-samples.json');
  const islandOf = (cause) => islands.find((i) => i.siteCauses.includes(cause))?.id || null;
  // Records that are not on the map, by reason. The build prints the counts; the names are here for the report.
  const left = { orgsNoState: [], orgsOtherState: [], orgsNoIsland: [], orgsNoUrl: [], eventsNoState: [], eventsNoIsland: [], eventsNotVolunteer: [], eventsNoUrl: [] };

  // Nonprofits: only those with an Arizona address.
  const outOrgs = [];
  for (const o of orgs) {
    const all = sites.filter((s) => s.org === o.id);
    const az = all.filter((s) => s.state === STATE);
    if (!all.length) { left.orgsNoState.push(o.name); continue; }
    if (!az.length) { left.orgsOtherState.push(o.name); continue; }
    const island = islandOf(o.cause);
    if (!island) { left.orgsNoIsland.push(`${o.name} (${o.cause})`); continue; }
    const url = o.localWebsite || o.website || null; // the Arizona chapter's site when we have one
    if (!url) left.orgsNoUrl.push(o.name);
    outOrgs.push({ id: o.id, name: o.chapter || o.name, tagline: o.tagline, island, url, featured: RANKING.sampleFeatured.includes(o.id),
      sites: az.map((s) => ({ city: s.city, lat: s.lat, lng: s.lng })) });
  }

  // Events from data/events.json (the same file the home page and the newsletter use). They carry a city, not a
  // state or coordinates, so both are looked up in data/places.json; a city we cannot place is left out.
  const outEvents = [];
  for (const e of rawEvents) {
    if (e.kind !== 'volunteer') { left.eventsNotVolunteer.push(e.title); continue; }
    const place = e.state ? e : cities.find((c) => c.name === e.city);
    if (!place || !place.state) { left.eventsNoState.push(e.title); continue; }
    if (place.state !== STATE) continue;
    const causes = [...new Set((e.causes || [e.cause]).map(islandOf).filter(Boolean))];
    if (!causes.length) { left.eventsNoIsland.push(`${e.title} (${e.cause})`); continue; }
    if (!e.url) left.eventsNoUrl.push(e.title);
    // data/events.json says every event in it is a sample with a fictional organizer, so each one is labeled.
    outEvents.push({ id: e.id, sample: e.sample !== false, sponsored: !!e.sponsored, title: e.title, organizer: e.organizer, city: e.city, state: STATE,
      lat: e.lat ?? place.lat, lng: e.lng ?? place.lng, causes, date: dated(e), time: e.time, ...(e.end ? { end: e.end } : {}), ...(e.url ? { url: e.url } : {}) });
  }
  if (samples.use) for (const e of samples.events) {
    if (e.state !== STATE) continue;
    const causes = e.causes.filter((c) => islands.some((i) => i.id === c));
    if (causes.length) { const { offset, ...rest } = e; outEvents.push({ ...rest, date: dated(e), causes, sample: true, sponsored: false }); }
  }

  const zips = Object.fromEntries(sites.filter((s) => s.state === STATE && s.zip).map((s) => [s.zip, { lat: s.lat, lng: s.lng, city: s.city }]));
  return {
    left,
    data: { islands, orgs: outOrgs, events: outEvents, places: cities.filter((c) => c.state === STATE), zips, radii: RANKING.radii, featuredMax: RANKING.featuredMax },
  };
}

export function islandsPage({ orgs, sites, cities, rawEvents, S, TODAY, lastUpdated, crumbs, SITE_NAME }) {
  const { data, left } = islandsData({ orgs, sites, cities, rawEvents, TODAY });
  const orgById = Object.fromEntries(orgs.map((o) => [o.id, o]));
  const azOrgs = data.orgs.map((x) => ({ ...x, org: orgById[x.id] }));
  const list = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  const title = 'Volunteer in Arizona: pick a cause, see who needs a hand nearby';
  const description = `A map of causes for volunteering in Arizona. Pick a cause to see nonprofits near you: ${list(azOrgs.map((x) => x.name))}.`.slice(0, 300);
  const qas = [
    ['Where can I volunteer in Arizona?', `${SITE_NAME} lists ${azOrgs.length} nonprofits with volunteer sites in Arizona: ${list(azOrgs.map((x) => `${x.name} (${[...new Set(x.sites.map((s) => s.city))].join(', ')})`))}.`],
    ['How do I sign up?', `Sign up on each organization's own website. ${SITE_NAME} links to it and does not handle sign-ups.`],
    ['Does this page keep my location?', 'No. Your location is used in your browser to measure distances for this visit. It is not stored or sent to us.'],
  ];
  const cr = [['/', 'Home'], ['/volunteer.html', 'Volunteer']];
  const causeLi = (i) => {
    const os = azOrgs.filter((x) => x.island === i.id);
    return `<li><button type="button" class="vi-chip" data-cause="${i.id}" aria-pressed="false"><span class="dot" style="background:${i.color}"></span><span>${esc(i.name)}</span><span class="n"></span></button>
<p>${esc(i.desc)}</p>${os.length ? `<ul class="vi-orgs">${os.map((x) => `<li><a href="/org-${x.id}.html">${esc(x.name)}</a> <span class="meta">${esc([...new Set(x.sites.map((s) => `${s.city}, AZ`))].join(' · '))}</span></li>`).join('')}</ul>` : ''}</li>`;
  };
  const body = `<link rel="stylesheet" href="/css/islands.css">
<script type="importmap">{"imports":{"three":"/js/vendor/three-r160/three.module.min.js","three/addons/controls/OrbitControls.js":"/js/vendor/three-r160/OrbitControls.js"}}</script>
<div class="vi no3d" id="vi">
<div class="vi-scene" id="vi-scene">
<canvas id="vi-canvas" role="img" aria-label="A small 3D map of islands, one for each cause. Each island has a button that opens its list of events and nonprofits."></canvas>
<div class="vi-labels" id="vi-labels"></div>
<button type="button" class="btn vi-back" id="vi-back" hidden>See all causes</button>
<p class="vi-hint" id="vi-hint"><span>Drag to look around. Tap an island to see events.</span></p>
</div>
<header class="vi-top" id="vi-top">
${crumbs(cr)}
<p class="eyebrow">Volunteer in Arizona</p>
<h1>Pick a cause. See who could use a hand nearby.</h1>
<p class="vi-lead">Each island is a cause. Tap one to see volunteering events and nonprofits in Arizona, nearest first.</p>
<form class="vi-bar" id="vi-where" novalidate>
<button type="button" class="btn btn-ink" id="vi-geo">Use my location</button>
<label for="vi-near">Near<input type="text" id="vi-near" list="vi-near-list" placeholder="City or ZIP" autocomplete="postal-code" enterkeyhint="go"></label>
<datalist id="vi-near-list">${data.places.map((c) => `<option value="${esc(c.name)}, ${c.state}">`).join('')}</datalist>
<label for="vi-radius">Within<select id="vi-radius">${data.radii.map((r) => `<option value="${r}"${r === DEFAULT_RADIUS ? ' selected' : ''}>${r} miles</option>`).join('')}</select></label>
</form>
<p class="vi-status" id="vi-status" role="status">Your location stays in this browser and is not saved.</p>
<p class="vi-switch"><a class="btn" href="/volunteer-list.html">Switch to list view</a></p>
</header>
<ul class="vi-causes" id="vi-causes" aria-label="Causes">
${data.islands.map(causeLi).join('\n')}
</ul>
<aside class="vi-panel" id="vi-panel" aria-live="polite" hidden></aside>
<button type="button" class="btn vi-more-btn" id="vi-more-btn" aria-expanded="false" aria-controls="vi-more" hidden>Questions and site links</button>
<section class="vi-more" id="vi-more" aria-labelledby="vi-more-title">
<h2 id="vi-more-title" tabindex="-1">Questions</h2>
<dl class="faq">${qas.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
${lastUpdated}
</section>
</div>
<script type="application/json" id="vi-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  const azSitesOf = (id) => sites.filter((s) => s.org === id && s.state === STATE);
  const jsonld = [S.ctx([S.webPage('CollectionPage', '/volunteer.html', title, description, { dateModified: TODAY,
    mainEntity: { '@type': 'ItemList', itemListElement: azOrgs.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: S.abs(`/org-${x.id}.html`), name: x.name })) } }),
  ...azOrgs.map((x) => S.ngo(x.org, azSitesOf(x.id))), S.breadcrumbs(cr), S.faqPage(qas)])];
  return { body, title, description, jsonld, left };
}
