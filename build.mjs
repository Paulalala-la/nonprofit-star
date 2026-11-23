// Static site generator. Writes every page into dist/ at build time.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { SITE_ORIGIN, SITE_NAME, IRS_TEOS, TAX_NOTE } from './config.mjs';
import { layout, crumbs } from './lib/layout.mjs';
import * as S from './lib/schema.mjs';
import { rank, RANKING, haversineMiles, milesLabel } from './src/js/rank.js';
import { esc, card, CAUSES, WAYS, SITE_NOTE, address, actionUrl, host, eventCard, eventRow, sortEvents, fmtDate, mapSVG } from './src/js/render.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const TODAY = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
const orgs = read('./data/orgs.json').map((o) => ({ ...o, updated: TODAY }));
const sites = read('./data/sites.json');
const { cities } = read('./data/places.json');
const { issue, events } = read('./data/events.json');

const OUT = new URL('./dist/', import.meta.url);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const pages = []; // for sitemap and llms.txt
function emit(path, html, meta) {
  writeFileSync(new URL('.' + path, OUT), html);
  if (meta) pages.push({ path, ...meta });
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sitesOf = (org) => sites.filter((s) => s.org === org.id);
const orgById = Object.fromEntries(orgs.map((o) => [o.id, o]));
const list = (arr) => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + (arr.length > 2 ? ',' : '') + ' and ' + arr.at(-1);
const siteCities = [...new Set(sites.map((s) => s.city))]; // includes Scottsdale
const PHOENIX = cities.find((c) => c.name === 'Phoenix');

function faqBlock(qas) {
  return `<section aria-labelledby="faq"><h2 id="faq">Questions</h2><dl class="faq">${qas.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl></section>`;
}
const verifyBadge = (org) => `<p class="badge"><strong>501(c)(3) status: Verification preview.</strong> <span>We have not checked ${esc(org.name)}'s EIN yet.</span> <a href="${IRS_TEOS}" rel="noopener">Look it up in the IRS Tax Exempt Organization Search</a></p>`;
const taxNote = `<p class="taxnote">${esc(TAX_NOTE)}</p>`;
const siteLi = (s, org, n) => `<li><span class="pin" aria-hidden="true">${n}</span><div><p><strong>${esc(s.name)}</strong></p><p>${esc(address(s))}</p>${org.siteNote ? `<p class="meta">${esc(org.siteNote)}</p>` : ''}<p class="meta">${esc(SITE_NOTE)}</p></div></li>`;
// Map that fits a set of sites (no "you" pin, no radius ring).
function areaMap(points, title) {
  if (!points.length) return '';
  const origin = { lat: points.reduce((a, p) => a + p.lat, 0) / points.length, lng: points.reduce((a, p) => a + p.lng, 0) / points.length };
  const far = Math.max(...points.map((p) => haversineMiles(origin, p)));
  const radius = Math.max(4, Math.ceil(far * 1.35));
  return mapSVG({ origin, radius, points, cities, you: false, ring: false, title });
}

// ---------- Home: the finder ----------
// Pins are numbered in display order: featured first, then the rest.
function pinPoints(r) {
  return [...r.featured, ...r.local].map((x, i) => ({ n: i + 1, id: x.org.id, name: x.org.name, lat: x.site.lat, lng: x.site.lng }));
}
function home() {
  const def = rank({ orgs, sites, origin: PHOENIX, intents: [], causes: [] });
  const count = def.featured.length + def.local.length;
  const pts = pinPoints(def);
  const sponsored = sortEvents(events.filter((e) => e.sponsored), cities, PHOENIX).sort((a, b) => a.miles - b.miles);
  const volunteerEvents = sortEvents(events.filter((e) => e.kind === 'volunteer'), cities, PHOENIX);
  const pill = (name, value, label, type = 'checkbox', checked = false) =>
    `<label class="pill"><input type="${type}" name="${name}" value="${value}"${checked ? ' checked' : ''}><span>${label}</span></label>`;
  const causePills = Object.entries(CAUSES).filter(([k]) => orgs.some((o) => o.cause === k)).map(([k, v]) => pill('cause', k, v)).join('');
  const body = `
<section class="finder" aria-labelledby="find-title"><div class="wrap">
<h1 id="find-title">Find places to volunteer or give near you</h1>
<form id="finder" novalidate>
<p class="sentence"><span>I want to</span>
<span class="group" role="group" aria-label="I want to">${pill('intent', 'volunteer', 'volunteer')}${pill('intent', 'donate', 'donate')}</span>
<span>near</span>
<span class="where"><label for="where" class="visually-hidden">City or ZIP</label><input type="text" id="where" name="where" autocomplete="postal-code" placeholder="City or ZIP" enterkeyhint="search"><button type="submit" class="btn-dark">Search</button></span></p>
<p class="sentence"><span>or</span> <span class="where"><button type="button" id="use-location">Use my location</button><button type="button" id="preset-phoenix">Phoenix, AZ</button></span></p>
<p class="sentence"><span>within</span>
<span class="group" role="radiogroup" aria-label="Distance">${RANKING.radii.map((r) => pill('radius', r, `${r} mi`, 'radio', r === RANKING.defaultRadius)).join('')}</span></p>
<fieldset class="causes"><legend>Causes</legend>${causePills}</fieldset>
</form>
<p class="finder-note">Your exact location stays in this browser. We only use it to measure distances.</p>
</div></section>
<div class="wrap results-layout">
<div class="results-col" id="results" aria-live="polite">
<p class="status" id="status">${count} places to volunteer or give within ${def.radius} miles of Phoenix</p>
<div class="status-note meta" id="status-note">${def.widened ? `Fewer than ${RANKING.minResults} places are within ${RANKING.defaultRadius} miles, so we widened the search to ${def.radius} miles.` : ''}</div>
<section aria-labelledby="sponsored-title">
<h2 id="sponsored-title" class="section-label">Sponsored events near you</h2>
<ul class="ev-strip" id="sponsored">${sponsored.slice(0, 3).map(({ e, miles }) => eventCard(e, miles)).join('')}</ul>
</section>
<div id="featured-wrap"${def.featured.length ? '' : ' hidden'}><section class="featured" aria-labelledby="featured-title"><h2 id="featured-title" class="section-label">Featured</h2><p class="meta">Sample placements that show how paid listings look. These organizations are not paying customers.</p><ul class="listing" id="featured">${def.featured.map((x, i) => card(x, { featured: true, n: i + 1 })).join('')}</ul></section></div>
<h2 id="all-title" class="section-label">All matches</h2>
<ul class="listing" id="list" aria-labelledby="all-title">${def.local.map((x, i) => card(x, { n: def.featured.length + i + 1 })).join('')}</ul>
<div id="remote-wrap"${def.remote.length ? '' : ' hidden'}><h2 class="remote-title">Nationwide or online</h2><ul class="listing" id="remote">${def.remote.map((x) => card(x)).join('')}</ul></div>
</div>
<aside class="map-col">
<figure class="map-panel" style="margin:0 0 var(--s-5)"><div id="map">${mapSVG({ origin: PHOENIX, radius: def.radius, points: pts, cities, title: `Map of ${count} places near Phoenix` })}</div>
<figcaption class="map-cap" id="map-cap">Numbers match the list. Positions are approximate.</figcaption></figure>
<section class="aside-block" aria-labelledby="ve-title"><h2 id="ve-title">Volunteer events near you</h2><p class="meta">Sample events from the Phoenix Weekly sample issue, by date and distance.</p><ul class="ev-list" id="vol-events">${volunteerEvents.map(({ e, miles }) => eventRow(e, miles)).join('')}</ul></section>
<form class="optin" id="optin" novalidate aria-labelledby="optin-title">
<h2 id="optin-title">Phoenix Weekly email</h2>
<label class="check"><input type="checkbox" id="optin-check"> Send me upcoming volunteer events near me.</label>
<div class="email-row" id="optin-fields" hidden>
<div class="field"><label for="optin-email">Email</label><input type="email" id="optin-email" autocomplete="email" required></div>
<button type="submit" class="btn-dark">Subscribe</button>
</div>
<p class="meta" id="optin-msg" role="status"></p>
<p class="meta">Matched by area only. Demo: no email is sent. <a href="/privacy.html">Privacy</a></p>
</form>
</aside>
</div>
<dialog id="intent" class="intent-dlg" aria-labelledby="intent-title">
<form method="dialog" id="intent-form">
<div class="dlg-top"><img src="/media/mark-128.png" width="56" height="56" alt=""><h2 id="intent-title">What brings you here?</h2></div>
<div class="dlg-body">
<p>Pick one or both. You can change this later.</p>
<label class="choice"><input type="checkbox" name="pick" value="volunteer"><span><b>Volunteer</b>Give your time at a place near you</span></label>
<label class="choice"><input type="checkbox" name="pick" value="donate"><span><b>Donate</b>Give money or food to a local nonprofit</span></label>
<div class="row"><button type="submit" class="btn-dark" value="save">Show places</button><button type="button" class="btn-link" id="intent-skip">Skip</button></div>
</div>
</form>
</dialog>`;
  const title = 'Volunteer or donate near you in Phoenix, Tempe and Scottsdale | Nonprofit Star';
  const description = 'Find places to volunteer or give near you. Enter a city or ZIP to see nonprofits by distance, with addresses and links to their own websites.';
  const graph = [
    S.siteOrg(), S.website(),
    S.webPage('CollectionPage', '/', title, description, {
      mainEntity: { '@type': 'ItemList', itemListElement: orgs.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: S.abs(`/org-${o.id}.html`), name: o.name })) },
    }),
    ...orgs.map((o) => S.ngo(o, sitesOf(o))),
    ...events.map((e) => S.sampleEvent(e, cities)),
  ];
  emit('/index.html', layout({ path: '/', title, description, body, jsonld: [S.ctx(graph)], scripts: ['/js/app.js'], wide: true }), { title: 'Find places to volunteer or give near you', priority: '1.0' });
}

// ---------- Organization profiles ----------
function orgPage(org) {
  const ss = sitesOf(org);
  const path = `/org-${org.id}.html`;
  const vol = ss.filter((s) => s.volunteer);
  const answer = vol.length
    ? `${org.name} takes volunteers at ${list(vol.map((s) => `${s.name}, ${address(s)}`))}.`
    : `${org.name} has no Arizona site listed; you can help online through ${actionUrl(org).replace(/^https?:\/\//, '')}.`;
  const giveWays = org.ways.map((w) => WAYS[w]).join(', ').toLowerCase();
  const qas = [
    [`Where can I volunteer with ${org.name} in Arizona?`, vol.length ? `At ${list(vol.map((s) => `${s.name} (${address(s)})`))}. ${org.siteNote ? org.siteNote + ' ' : ''}${SITE_NOTE}` : 'No Arizona site is listed yet.'],
    [`How can I help ${org.name}?`, `Ways to help listed for ${org.name}: ${giveWays}. Use the links to ${actionUrl(org).replace(/^https?:\/\/(www\.)?/, '')} to sign up or give.`],
    [`Are donations to ${org.name} tax-deductible?`, `We have not verified ${org.name}'s 501(c)(3) status yet. You can check it in the IRS Tax Exempt Organization Search. ${TAX_NOTE}`],
    [`Does ${SITE_NAME} handle donations or volunteer sign-ups?`, `No. ${SITE_NAME} links to ${org.name}'s own website. We do not process money or applications.`],
    [`Do I need experience to volunteer with ${org.name}?`, `Requirements vary by site and shift, and we have not confirmed them. Check the sign-up details on ${actionUrl(org).replace(/^https?:\/\/(www\.)?/, '')} before you go.`],
  ];
  const cr = [['/', 'Home'], [`/${org.cause}.html`, CAUSES[org.cause]], [path, org.name]];
  const url = actionUrl(org);
  const pts = ss.map((st, i) => ({ n: i + 1, id: org.id, name: st.name, lat: st.lat, lng: st.lng }));
  const body = `${crumbs(cr)}
<header class="page-head">
<p class="card-tags">${esc(CAUSES[org.cause])} · ${esc(org.reach)}</p>
<h1>${esc(org.name)}</h1>
<p class="answer">${esc(answer)}</p>
</header>
<div class="profile">
<article>
<p>${esc(org.description)} ${org.chapter ? `Arizona sites are run by the local chapter, ${esc(org.chapter)}.` : ''}</p>
<h2>Where to volunteer</h2>
${ss.length ? `<ul class="sites">${ss.map((st, i) => siteLi(st, org, i + 1)).join('')}</ul>` : '<p>No Arizona site listed.</p>'}
<h2>Ways to give</h2>
<p class="ways">${org.ways.map((w) => `<span>${esc(WAYS[w])}</span>`).join('')}</p>
${taxNote}
${faqBlock(qas)}
<p class="meta">Last updated <time datetime="${TODAY}">${fmtDate(TODAY)}, ${TODAY.slice(0, 4)}</time>. Source: the organization's website and our directory listing.</p>
</article>
<aside>
<div class="side-box">
${ss.length ? `<div>${areaMap(pts, `Map of ${org.name} sites`)}</div><p class="map-cap">Numbers match the site list. Positions are approximate.</p>` : ''}
<div class="inner">
<a class="btn btn-dark" href="${esc(url)}" rel="noopener" data-log="outbound" data-org="${esc(org.id)}">Volunteer or give on ${esc(host(url))}</a>
${verifyBadge(org)}
<p class="meta">Official website: <a href="${esc(org.website)}" rel="noopener">${esc(host(org.website))}</a>${org.localWebsite ? `<br>Arizona chapter: <a href="${esc(org.localWebsite)}" rel="noopener">${esc(host(org.localWebsite))}</a>` : ''}</p>
</div>
</div>
</aside>
</div>`;
  const title = `${org.name}: where to volunteer and how to give | Nonprofit Star`;
  const description = answer.length > 155 ? answer.slice(0, 152) + '...' : answer;
  emit(path, layout({ path, title, description, body, jsonld: [S.ctx([
    S.webPage('ProfilePage', path, title, description, { mainEntity: { '@id': S.orgId(org) }, dateModified: TODAY }),
    S.ngo(org, ss), S.breadcrumbs(cr), S.faqPage(qas),
  ])] }), { title: `${org.name}: where to volunteer and how to give`, priority: '0.8' });
}

// ---------- Listing pages (cause, city × cause, city × intent) ----------
const CAUSE_PHRASE = {
  food: (c) => `Volunteer with food banks and meal programs in ${c}`,
  animals: (c) => `Volunteer with animals in ${c}`,
  environment: (c) => `Volunteer for cleanups in ${c}`,
  children: (c) => `Volunteer with children's charities in ${c}`,
};

function listingPage({ path, h1, title, rows, intent, cr, extraQ = [] }) {
  // rows: [{org, site}]
  const first = rows.slice(0, 3);
  const lead = intent === 'donate'
    ? `You can give to ${list(first.map(({ org, site }) => `${org.name} (${site.name}, ${address(site)})`))}${rows.length > 3 ? ` and ${rows.length - 3} more listed below` : ''}.`
    : `You can volunteer at ${list(first.map(({ org, site }) => `${org.name}'s ${site.name}, ${address(site)}`))}${rows.length > 3 ? `, plus ${rows.length - 3} more listed below` : ''}.`;
  const answer = lead;
  const qas = [
    ...extraQ,
    ['How do I sign up?', `Sign up on each organization's own website. ${SITE_NAME} links to it and does not handle sign-ups or donations.`],
    ['Are the hours listed?', `No. ${SITE_NOTE}`],
    ['Are donations to these organizations tax-deductible?', `We have not verified 501(c)(3) status for these listings yet. You can check each organization in the IRS Tax Exempt Organization Search. ${TAX_NOTE}`],
  ];
  const items = rows.map(({ org, site }, i) => card({ org, site, miles: null, siteCount: 1 }, { intents: intent ? [intent] : [], n: i + 1 })).join('');
  const pts = rows.map(({ org, site }, i) => ({ n: i + 1, id: org.id, name: `${org.name}, ${site.name}`, lat: site.lat, lng: site.lng }));
  const body = `${crumbs(cr)}
<header class="page-head">
<h1>${esc(h1)}</h1>
<p class="answer">${esc(answer)}</p>
<p><a href="/">Sort these by distance from your location</a></p>
</header>
<div class="profile">
<div>
<h2 class="section-label">${rows.length} ${rows.length === 1 ? 'site' : 'sites'}</h2>
<ul class="listing">${items}</ul>
${taxNote}
${faqBlock(qas)}
<p class="meta">Last updated <time datetime="${TODAY}">${fmtDate(TODAY)}, ${TODAY.slice(0, 4)}</time>.</p>
</div>
<aside><div class="side-box">${areaMap(pts, `Map of ${h1}`)}<p class="map-cap">Numbers match the list. Positions are approximate.</p></div></aside>
</div>`;
  const full = `${h1}: ${answer}`;
  const description = full.length > 155 ? full.slice(0, 152) + '...' : full;
  const placeGraph = rows.map(({ org }) => org).filter((o, i, a) => a.indexOf(o) === i).map((o) => S.ngo(o, sitesOf(o)));
  emit(path, layout({ path, title: `${title} | Nonprofit Star`, description, body, jsonld: [S.ctx([
    S.webPage('CollectionPage', path, title, description, { dateModified: TODAY,
      mainEntity: { '@type': 'ItemList', itemListElement: rows.map(({ org }, i) => ({ '@type': 'ListItem', position: i + 1, url: S.abs(`/org-${org.id}.html`), name: org.name })) } }),
    ...placeGraph, S.breadcrumbs(cr), S.faqPage(qas),
  ])] }), { title, priority: '0.7' });
}

function causePages() {
  for (const [cause, label] of Object.entries(CAUSES)) {
    const rows = sites.filter((s) => orgById[s.org].cause === cause).map((s) => ({ org: orgById[s.org], site: s }));
    if (!rows.length) continue; // no empty pages
    listingPage({ path: `/${cause}.html`, h1: `${label}: places to volunteer and give in the Phoenix area`,
      title: `${label} nonprofits to volunteer with in the Phoenix area`, rows, cr: [['/', 'Home'], [`/${cause}.html`, label]] });
  }
}

const cityPages = []; // for places.html
function cityPagesAll() {
  for (const city of siteCities) {
    const cs = sites.filter((s) => s.city === city);
    const citySlug = slug(city);
    for (const cause of Object.keys(CAUSES)) {
      const rows = cs.filter((s) => orgById[s.org].cause === cause && s.volunteer).map((s) => ({ org: orgById[s.org], site: s }));
      if (!rows.length) continue;
      const h1 = CAUSE_PHRASE[cause](city);
      const path = `/${cause}-${citySlug}.html`;
      listingPage({ path, h1, title: h1, rows, intent: 'volunteer', cr: [['/', 'Home'], [`/volunteer-${citySlug}.html`, city], [path, CAUSES[cause]]],
        extraQ: [[`Where can I ${h1.toLowerCase().replace(` in ${city.toLowerCase()}`, '')} in ${city}?`, `At ${list(rows.map(({ org, site }) => `${org.name}'s ${site.name}, ${address(site)}`))}.`]] });
      cityPages.push({ city, path, h1 });
    }
    const vol = cs.filter((s) => s.volunteer).map((s) => ({ org: orgById[s.org], site: s }));
    if (vol.length) {
      const path = `/volunteer-${citySlug}.html`;
      const h1 = `Where to volunteer in ${city}`;
      listingPage({ path, h1, title: `${h1}, AZ`, rows: vol, intent: 'volunteer', cr: [['/', 'Home'], ['/places.html', 'By city'], [path, city]],
        extraQ: [[`Where can I volunteer in ${city}?`, `${list(vol.map(({ org, site }) => `${org.name} at ${address(site)}`))}.`]] });
      cityPages.push({ city, path, h1 });
    }
    const don = cs.filter((s) => orgById[s.org].ways.some((w) => RANKING.intentWays.donate.includes(w))).map((s) => ({ org: orgById[s.org], site: s }));
    if (don.length) {
      const path = `/donate-${citySlug}.html`;
      const h1 = `Where to donate in ${city}`;
      listingPage({ path, h1, title: `${h1}, AZ`, rows: don, intent: 'donate', cr: [['/', 'Home'], ['/places.html', 'By city'], [path, `Donate in ${city}`]],
        extraQ: [[`Which nonprofits with a site in ${city} accept donations?`, `${list([...new Set(don.map(({ org }) => org.name))])}.`]] });
      cityPages.push({ city, path, h1 });
    }
  }
  const body = `${crumbs([['/', 'Home'], ['/places.html', 'By city']])}
<header class="page-head">
<h1>Places to volunteer and give, by city</h1>
<p class="answer">We list ${sites.length} volunteer sites from ${orgs.length} nonprofits in ${list(siteCities)}, Arizona.</p>
</header>
${siteCities.map((c) => `<h2>${esc(c)}</h2><ul class="link-cols">${cityPages.filter((p) => p.city === c).map((p) => `<li><a href="${p.path}">${esc(p.h1)}</a></li>`).join('')}</ul>`).join('')}`;
  const d = `Volunteer and donation pages for ${list(siteCities)}, Arizona.`;
  emit('/places.html', layout({ path: '/places.html', title: 'Places to volunteer and give by city | Nonprofit Star', description: d, body,
    jsonld: [S.ctx([S.webPage('CollectionPage', '/places.html', 'Places by city', d), S.breadcrumbs([['/', 'Home'], ['/places.html', 'By city']])])] }), { title: 'Places to volunteer and give, by city', priority: '0.6' });
}

// ---------- Pricing, dashboard, newsletter, privacy ----------
function pricing() {
  const body = `<header class="page-head">
<h1>Pricing for nonprofits</h1>
<p class="answer">Listing on ${SITE_NAME} is free. Featured placement costs $29 a month, Premium with analytics costs $79 a month, and event promotion in the weekly newsletter costs $50 per issue.</p>
</header>
<div class="plans">
<section class="plan"><h2>Basic</h2><p class="price">Free</p><p>Verified profile, appears in search and filters, links to your own donate and volunteer pages.</p></section>
<section class="plan is-mid"><h2>Featured</h2><p class="price">$29<small>/month</small></p><p>Everything in Basic, plus a top "Featured" spot on the first page for your area and causes, and highlighting on matching recommendations.</p></section>
<section class="plan"><h2>Premium</h2><p class="price">$79<small>/month</small></p><p>Everything in Featured, plus a dashboard (profile views, donate and volunteer clicks, frequency over time, what visitors chose in the pop-up, visitor ZIP codes) and a monthly AEO/GEO report with concrete fixes for your own website. <a href="/dashboard.html">See the sample dashboard</a>.</p></section>
</div>
<h2>Event promotion: $50 per issue</h2>
<p class="prose">On top of any plan, promote an upcoming event for one week in one region, for example Phoenix Weekly. The $50 covers two placements: a spot in that week's regional newsletter, sent only to opted-in subscribers in that area, and a labeled "Sponsored" spot on the first page of the website for visitors in that area that week. Each issue has 3 to 5 sponsored spots. <a href="/arizona-issue-01.html">See the sample issue</a>.</p>
<h2>Launch offer</h2>
<p class="prose">Nonprofits that sign up during launch get one month of Premium free.</p>
<h2>Fair ranking</h2>
<p class="prose">Featured spots are capped at 3 per page and always labeled. Unpaid listings that match well rank right below. We don't take a cut of donations.</p>
<p class="meta">Payments are not live in this demo.</p>`;
  const qas = [['How much does it cost to list a nonprofit?', 'Basic listing is free. Featured is $29/month and Premium is $79/month.'], ['How much is event promotion?', '$50 per issue, for one week in one region, covering the newsletter and the website.']];
  const d = 'Free Basic listing, $29/month Featured, $79/month Premium with analytics, and $50 per issue event promotion.';
  emit('/pricing.html', layout({ path: '/pricing.html', title: 'Pricing for nonprofits | Nonprofit Star', description: d, body: body + faqBlock(qas),
    jsonld: [S.ctx([S.webPage('WebPage', '/pricing.html', 'Pricing for nonprofits', d), S.breadcrumbs([['/', 'Home'], ['/pricing.html', 'Pricing']]), S.faqPage(qas)])] }), { title: 'Pricing for nonprofits', priority: '0.5' });
}

function dashboard() {
  const zips = [['85281', 'Tempe', 38], ['85008', 'Phoenix', 26], ['85004', 'Phoenix', 19], ['85251', 'Scottsdale', 14], ['85283', 'Tempe', 11]];
  const maxZ = zips[0][2];
  const body = `${crumbs([['/', 'Home'], ['/pricing.html', 'For nonprofits'], ['/dashboard.html', 'Sample dashboard']])}
<h1>Premium dashboard (sample)</h1>
<p><span class="sample-label">Illustrative numbers</span> Not real data for any organization.</p>
<div class="stats">
<div class="stat"><b>412</b>Profile views, last 30 days</div>
<div class="stat"><b>57</b>Volunteer clicks</div>
<div class="stat"><b>31</b>Donate clicks</div>
<div class="stat"><b>9</b>Newsletter sign-ups in your area</div>
</div>
<h2>What visitors chose in the pop-up</h2>
<table><thead><tr><th scope="col">Choice</th><th scope="col">Share of visitors</th><th scope="col" style="width:45%"><span class="visually-hidden">Bar</span></th></tr></thead><tbody>
<tr><td>Volunteer</td><td>64%</td><td><div class="bar" style="width:64%"></div></td></tr>
<tr><td>Donate</td><td>48%</td><td><div class="bar" style="width:48%"></div></td></tr>
<tr><td>Skipped</td><td>17%</td><td><div class="bar" style="width:17%"></div></td></tr>
</tbody></table>
<p class="meta">Visitors can pick both, so shares add up to more than 100%.</p>
<h2>Visitor ZIP codes</h2>
<table><thead><tr><th scope="col">ZIP</th><th scope="col">City</th><th scope="col">Visitors</th><th scope="col" style="width:45%"><span class="visually-hidden">Bar</span></th></tr></thead><tbody>
${zips.map(([z, c, n]) => `<tr><td>${z}</td><td>${c}</td><td>${n}</td><td><div class="bar" style="width:${Math.round((n / maxZ) * 100)}%"></div></td></tr>`).join('')}
</tbody></table>
<p class="meta">We store a city or ZIP for each search, never exact coordinates, names or emails.</p>
<h2>Clicks by week</h2>
<table><thead><tr><th scope="col">Week</th><th scope="col">Views</th><th scope="col">Volunteer clicks</th><th scope="col">Donate clicks</th></tr></thead><tbody>
<tr><td>Week 1</td><td>88</td><td>11</td><td>6</td></tr><tr><td>Week 2</td><td>97</td><td>13</td><td>7</td></tr><tr><td>Week 3</td><td>109</td><td>15</td><td>8</td></tr><tr><td>Week 4</td><td>118</td><td>18</td><td>10</td></tr>
</tbody></table>
<h2>Monthly AEO/GEO report</h2>
<p class="prose">Premium members also get a monthly report on how AI search tools see their website, with a short list of fixes.</p>`;
  const d = 'Sample Premium dashboard with illustrative numbers: profile views, volunteer and donate clicks, pop-up choices and visitor ZIP codes.';
  emit('/dashboard.html', layout({ path: '/dashboard.html', title: 'Sample Premium dashboard | Nonprofit Star', description: d, body,
    jsonld: [S.ctx([S.webPage('WebPage', '/dashboard.html', 'Sample Premium dashboard', d), S.breadcrumbs([['/', 'Home'], ['/pricing.html', 'For nonprofits'], ['/dashboard.html', 'Sample dashboard']])])] }), { title: 'Sample Premium dashboard', priority: '0.4' });
}

function newsletter() {
  const sorted = sortEvents(events, cities, null);
  const sp = sorted.filter(({ e }) => e.sponsored);
  const rest = sorted.filter(({ e }) => !e.sponsored);
  const body = `${crumbs([['/', 'Home'], ['/arizona-issue-01.html', `${issue.title} sample issue`]])}
<header class="page-head">
<h1>${esc(issue.title)}, issue ${issue.number} (sample)</h1>
<p class="answer">${esc(issue.title)} is a free weekly email listing volunteer days, drives and cleanups in the ${esc(issue.region)}. This sample issue covers the week of ${fmtDate(issue.weekOf)}.</p>
</header>
<p><span class="sample-label">Sample issue</span> Every event below is an illustrative sample, not a real listing.</p>
<h2>Sponsored</h2>
<ul class="ev-strip">${sp.map(({ e }) => eventCard(e, null)).join('')}</ul>
<h2>More events this week</h2>
<ul class="ev-list">${rest.map(({ e }) => eventRow(e, null)).join('')}</ul>
<p class="meta">Subscribers are matched by area only. Every issue has an unsubscribe link. Demo: no email is sent.</p>`;
  const d = `Sample issue of ${issue.title}, a weekly email of volunteer days, drives and cleanups in the ${issue.region}.`;
  emit('/arizona-issue-01.html', layout({ path: '/arizona-issue-01.html', title: `${issue.title}, issue ${issue.number} (sample) | Nonprofit Star`, description: d, body,
    jsonld: [S.ctx([S.webPage('WebPage', '/arizona-issue-01.html', `${issue.title} sample issue`, d), S.breadcrumbs([['/', 'Home'], ['/arizona-issue-01.html', `${issue.title} sample issue`]]), ...events.map((e) => S.sampleEvent(e, cities))])] }),
    { title: `${issue.title} sample newsletter issue`, priority: '0.5' });
}

function privacy() {
  const body = `<h1>Privacy</h1>
<div class="prose">
<p class="answer">${SITE_NAME} keeps your exact location in your browser and never sends it to our server. Searches are logged by city or ZIP only.</p>
<h2>What stays in your browser</h2><p>Your pop-up choice (volunteer, donate or skipped) and your coordinates if you press "Use my location". Coordinates are used to measure distances and are not stored.</p>
<h2>What we record</h2><p>The city or ZIP you searched, the causes and intents you picked, and which organization links you clicked. Nonprofits only see aggregated counts.</p>
<h2>Newsletter</h2><p>Opt-in only, with an unchecked box. We store your email and area. Every issue has an unsubscribe link. In this demo, no email is sent.</p>
</div>`;
  const d = 'How Nonprofit Star handles location, search logs and newsletter sign-ups.';
  emit('/privacy.html', layout({ path: '/privacy.html', title: 'Privacy | Nonprofit Star', description: d, body, jsonld: [S.ctx([S.webPage('WebPage', '/privacy.html', 'Privacy', d)])] }), { title: 'Privacy', priority: '0.2' });
}

function notFound() {
  emit('/404.html', layout({ path: '/404.html', title: 'Page not found | Nonprofit Star', description: 'This page does not exist.', body: `<h1>Page not found</h1><p>This address does not match a page. <a href="/">Find places to volunteer or give near you</a> or <a href="/places.html">browse by city</a>.</p>` }));
}

// ---------- Crawl files ----------
function crawlFiles() {
  const byPrefix = (f) => pages.filter((p) => f(p.path));
  const line = (p) => `- [${p.title}](${SITE_ORIGIN}${p.path === '/index.html' ? '/' : p.path})`;
  const llms = `# ${SITE_NAME}

> Free directory of places to volunteer and donate near you, starting with the Phoenix metro area (Phoenix, Tempe, Scottsdale and Surprise, Arizona). Each page opens with a direct answer naming the organization, the site and its street address. We link to each nonprofit's own website and never handle donations or sign-ups.

Facts on this site come from each organization's public website. Coordinates are approximate (about a mile). 501(c)(3) status has not been verified yet; pages say "Verification preview". Events and Featured placements are labeled as samples.

## Organizations
${byPrefix((p) => p.startsWith('/org-')).map(line).join('\n')}

## Volunteer and donate by city
${byPrefix((p) => /^\/(volunteer|donate)-/.test(p)).map(line).join('\n')}

## By city and cause
${byPrefix((p) => /^\/(food|animals|environment|children|education)-/.test(p)).map(line).join('\n')}

## By cause
${byPrefix((p) => /^\/(food|animals|environment|children|education)\.html$/.test(p)).map(line).join('\n')}

## Optional
${byPrefix((p) => ['/pricing.html', '/dashboard.html', '/arizona-issue-01.html', '/places.html', '/privacy.html'].includes(p)).map(line).join('\n')}
`;
  writeFileSync(new URL('./llms.txt', OUT), llms);
  writeFileSync(new URL('./robots.txt', OUT), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
  writeFileSync(new URL('./sitemap.xml', OUT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `<url><loc>${SITE_ORIGIN}${p.path === '/index.html' ? '/' : p.path}</loc><lastmod>${TODAY}</lastmod><priority>${p.priority}</priority></url>`).join('\n')}
</urlset>
`);
}

// ---------- Assets ----------
function assets() {
  cpSync(new URL('./src/css/', import.meta.url), new URL('./css/', OUT), { recursive: true });
  cpSync(new URL('./src/js/', import.meta.url), new URL('./js/', OUT), { recursive: true });
  cpSync(new URL('./src/media/', import.meta.url), new URL('./media/', OUT), { recursive: true });
  mkdirSync(new URL('./data/', OUT), { recursive: true });
  writeFileSync(new URL('./data/directory.json', OUT), JSON.stringify({ orgs, sites, cities, events }));
}

home();
orgs.forEach(orgPage);
causePages();
cityPagesAll();
pricing();
dashboard();
newsletter();
privacy();
notFound();
crawlFiles();
assets();
console.log(`Built ${pages.length} pages into dist/ (origin ${SITE_ORIGIN})`);
