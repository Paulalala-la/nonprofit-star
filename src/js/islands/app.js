// /volunteer.html: state, the event panel and the location controls. This part works on its own (a row of cause
// buttons that open the panel). The 3D map in scene.js is loaded afterwards as an enhancement.
// The visitor's location lives in this module's memory for the visit. It is never stored, logged or put in the URL.
import { haversineMiles, milesLabel } from '../rank.js';
import { esc } from '../render.js';

const $ = (id) => document.getElementById(id);
const D = JSON.parse($('vi-data').textContent);
const root = $('vi'), panel = $('vi-panel'), chips = $('vi-causes'), statusEl = $('vi-status');
const nearInput = $('vi-near'), radiusSel = $('vi-radius'), moreBtn = $('vi-more-btn'), more = $('vi-more');
const byId = (id) => D.islands.find((c) => c.id === id);
const state = { cause: null, origin: null, label: '', radius: Number(radiusSel.value) };
const listeners = []; // the 3D scene subscribes here and redraws on every update

// ----- Dates. Arizona has no daylight saving time, so its day is UTC-7 all year. -----
// An event is over at its end time when the record has one ("HH:MM"), otherwise at the end of its day in Arizona.
const AZ_OFFSET = 7 * 3600e3, DAY = 24 * 3600e3;
for (const e of D.events) {
  e.endsAt = /^\d\d:\d\d$/.test(e.end || '') ? Date.parse(`${e.date}T${e.end}:00Z`) + AZ_OFFSET : Date.parse(`${e.date}T00:00:00Z`) + DAY + AZ_OFFSET;
}
const stillOn = () => D.events.filter((e) => e.endsAt > Date.now());
const dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const when = (e) => `${dayFmt.format(new Date(`${e.date}T00:00:00Z`))}${e.time ? `, ${e.time}` : ''}`;

// ----- Lists. `live` and `lists` are rebuilt by update(); everything between two updates reads the same answer. -----
let live = [];
const lists = new Map();
const within = (x) => x.mi <= state.radius;
// A cause's events: by distance when we have a location (near = inside the radius, far = beyond it), else by date.
function eventsFor(id) {
  if (lists.has(id)) return lists.get(id);
  const o = state.origin;
  const all = live.filter((e) => e.causes.includes(id)).map((e) => ({ e, mi: o ? haversineMiles(o, e) : null }));
  all.sort((a, b) => (o ? a.mi - b.mi : a.e.date.localeCompare(b.e.date) || a.e.title.localeCompare(b.e.title)));
  const r = { near: o ? all.filter(within) : all, far: o ? all.filter((x) => !within(x)) : [], located: !!o };
  lists.set(id, r);
  return r;
}
// A cause's nonprofits, each with its closest Arizona site. Featured first (never more than the site's cap), then by distance or name.
function orgsFor(id) {
  const o = state.origin;
  const rows = D.orgs.filter((x) => x.island === id).map((x) => {
    const sites = x.sites.map((s) => ({ s, mi: o ? haversineMiles(o, s) : null }));
    const best = o ? sites.reduce((a, b) => (b.mi < a.mi ? b : a)) : sites[0];
    return { x, site: best.s, mi: best.mi, featured: false };
  }).sort((a, b) => (o ? a.mi - b.mi : a.x.name.localeCompare(b.x.name)));
  rows.filter((r) => r.x.featured).slice(0, D.featuredMax).forEach((r) => { r.featured = true; });
  return [...rows.filter((r) => r.featured), ...rows.filter((r) => !r.featured)];
}
// The count beside a cause name. Only once a location is set; before that the label is the name alone.
const countText = (id) => (state.origin ? `${eventsFor(id).near.length} near you` : '');

// ----- Cards. Links open the nonprofit's own site in a new tab; a record without a URL gets no button. -----
const outLink = (url, text, cls) => `<a class="btn ${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}<span class="visually-hidden"> (opens in a new tab)</span></a>`;
const miles = (mi) => (mi == null ? '' : `<span class="d">${milesLabel(mi)}</span>`);
function eventCard({ e, mi }, cause) {
  const others = e.causes.filter((c) => c !== cause).map((c) => byId(c).name);
  const actions = `${e.url ? outLink(e.url, 'Sign up on their website', 'btn-ink') : ''}${e.sponsored ? '<span class="pill-label">Sponsored</span>' : ''}${e.sample ? '<span class="tag-sample">Sample</span>' : ''}`;
  return `<li class="vi-card" data-event="${esc(e.id)}"><p class="t">${esc(e.title)}</p><p class="o">${esc(e.organizer)}</p>
<p class="m"><span>${esc(when(e))}</span><span>${esc(e.city)}, ${esc(e.state)}</span>${miles(mi)}</p>
${actions ? `<p class="f">${actions}</p>` : ''}
${others.length ? `<p class="also">Also under ${esc(others.join(' and '))}</p>` : ''}</li>`;
}
function orgCard({ x, site, mi, featured }) {
  return `<li class="vi-card" data-org="${esc(x.id)}">${featured ? '<span class="badge-sample">Featured · sample placement</span>' : ''}<p class="t">${esc(x.name)}</p><p class="o">${esc(x.tagline)}</p>
<p class="m"><span>${esc(site.city)}, AZ</span>${miles(mi)}</p>
<p class="f">${x.url ? outLink(x.url, 'Visit website', '') : ''}<a href="/org-${esc(x.id)}.html">Profile</a></p></li>`;
}

// ----- Rendering -----
function renderChips() {
  chips.querySelectorAll('.vi-chip').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.cause === state.cause));
    b.querySelector('.n').textContent = countText(b.dataset.cause);
  });
}
function renderPanel() {
  const id = state.cause;
  root.classList.toggle('open', !!id);
  panel.hidden = !id;
  if (!id) { panel.innerHTML = ''; return; }
  const c = byId(id), r = eventsFor(id), orgs = orgsFor(id);
  const cards = (rows) => `<ul class="vi-cards">${rows.map((x) => eventCard(x, id)).join('')}</ul>`;
  const wider = D.radii.find((n) => n > state.radius);
  panel.innerHTML = `<div class="head"><h2 tabindex="-1" id="vi-ph">${esc(c.name)}</h2><button class="vi-x" type="button" data-do="close" aria-label="Close and see all causes"><span aria-hidden="true">×</span></button></div>
<p class="desc">${esc(c.desc)}</p>
<p class="sort">${r.located ? `Nearest to ${esc(state.label)} first, within ${state.radius} miles.` : 'Soonest first. Use your location, or type a city or ZIP, to sort by distance.'}</p>
${r.near.length ? cards(r.near)
    : !r.far.length ? '<p class="vi-empty">No upcoming events here right now. New ones show up as soon as nonprofits post them.</p>'
    : `<p class="vi-empty">Nothing close by yet.${wider ? ` Try a wider area.<br><button class="btn" type="button" data-do="widen" data-r="${wider}">Look within ${wider} miles</button>` : ' The events below are a longer drive.'}</p>`}
${r.far.length ? `<h3>Farther away</h3>${cards(r.far)}` : ''}
${orgs.length ? `<h3>Nonprofits for this cause</h3><ul class="vi-cards">${orgs.map(orgCard).join('')}</ul>` : ''}`;
}
panel.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-do]');
  if (b?.dataset.do === 'close') select(null, { focus: true });
  if (b?.dataset.do === 'widen') setRadius(Number(b.dataset.r));
});
function update() {
  live = stillOn();
  lists.clear();
  renderChips(); renderPanel();
  listeners.forEach((f) => f(state));
}
// Events drop off while the page is open: when one ends, its card, its flag and its count go with it.
setInterval(() => { if (stillOn().length !== live.length) update(); }, 30000);

// ----- Selection. The cause is kept in the address (?cause=food) so a view can be shared and Back works. -----
const causeInUrl = () => { const c = new URLSearchParams(location.search).get('cause'); return c && byId(c) ? c : null; };
// focus: move keyboard focus into the panel, or back to the cause's button when closing. push: add a history entry.
function select(id, { focus = false, push = true } = {}) {
  const prev = state.cause;
  state.cause = id && byId(id) ? id : null;
  if (push && state.cause !== causeInUrl()) {
    try { history.pushState(null, '', state.cause ? `?cause=${state.cause}` : location.pathname); } catch { /* the page still works */ }
  }
  update();
  if (!focus) return;
  const is3d = root.classList.contains('has3d');
  if (state.cause) $('vi-ph').focus({ preventScroll: is3d });
  else if (prev) (is3d ? VI.labelFor(prev) : chips.querySelector(`[data-cause="${prev}"]`)).focus({ preventScroll: true });
}
chips.addEventListener('click', (ev) => { const b = ev.target.closest('.vi-chip'); if (b) select(state.cause === b.dataset.cause ? null : b.dataset.cause, { focus: true }); });
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (document.body.classList.contains('vi-more-open')) toggleMore(false);
  else if (state.cause) select(null, { focus: true });
});
addEventListener('popstate', () => { if (causeInUrl() !== state.cause) select(causeInUrl(), { push: false }); });
$('vi-back').addEventListener('click', () => select(null, { focus: true }));

// ----- Location: "Use my location", or a typed city or ZIP (the places the rest of the site knows) -----
const PRIVACY = 'Your location stays in this browser and is not saved.';
const say = (text, bad = false) => { statusEl.textContent = text; statusEl.classList.toggle('bad', bad); };
// Says how many events are in range; an event on several islands counts once.
function sayNearby() {
  if (!state.origin) { say(PRIVACY); return; }
  const n = live.filter((e) => haversineMiles(state.origin, e) <= state.radius).length;
  say(`${n} event${n === 1 ? '' : 's'} within ${state.radius} miles of ${state.label}. Your location is not saved.`);
}
function setOrigin(point, label = '') {
  state.origin = point ? { lat: point.lat, lng: point.lng } : null;
  state.label = label;
  update(); sayNearby();
}
function setRadius(n) {
  state.radius = n;
  radiusSel.value = String(n);
  update(); sayNearby();
}
// A 5-digit ZIP of a site we list, or one of our Arizona cities ("Tempe", "Tempe, AZ").
function resolve(text) {
  const raw = text.trim();
  if (/^\d{5}$/.test(raw)) {
    const z = D.zips[raw];
    return z ? { point: z, label: `${raw} (${z.city})` } : { error: `We don't have ZIP ${raw} yet. Try a city name.` };
  }
  const q = raw.toLowerCase().replace(/,?\s*(az|arizona)$/, '');
  const p = D.places.find((c) => c.name.toLowerCase() === q);
  return p ? { point: p, label: `${p.name}, ${p.state}` } : { error: `We don't have "${raw}" yet. Try ${D.places.slice(0, 4).map((c) => c.name).join(', ')} or a ZIP code.` };
}
$('vi-where').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!nearInput.value.trim()) { setOrigin(null); return; }
  const r = resolve(nearInput.value);
  if (r.error) { say(r.error, true); nearInput.focus(); return; }
  setOrigin(r.point, r.label);
});
nearInput.addEventListener('change', () => $('vi-where').requestSubmit());
radiusSel.addEventListener('change', () => setRadius(Number(radiusSel.value)));
$('vi-geo').addEventListener('click', () => {
  if (!('geolocation' in navigator)) { say('Your browser cannot share a location. Type a city or ZIP instead.', true); nearInput.focus(); return; }
  say('Finding your location…');
  navigator.geolocation.getCurrentPosition((pos) => {
    nearInput.value = '';
    setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 'your location');
  }, (err) => {
    say(`${err.code === 1 ? 'Location access is blocked.' : err.code === 3 ? 'Finding your location took too long.' : 'We could not get your location.'} Type a city or ZIP instead.`, true);
    nearInput.focus();
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
});

// ----- Questions and site links: on the full-page map there is no room below, so they open as a sheet -----
const foot = document.querySelector('footer.site-foot'), footHome = foot?.parentNode;
function toggleMore(open) {
  document.body.classList.toggle('vi-more-open', open);
  moreBtn.setAttribute('aria-expanded', String(open));
  moreBtn.textContent = open ? 'Close' : 'Questions and site links';
  if (open) $('vi-more-title').focus();
}
moreBtn.addEventListener('click', () => toggleMore(!document.body.classList.contains('vi-more-open')));

// ----- Full-page map on, or back to the plain page -----
function mode3d(on) {
  root.classList.toggle('no3d', !on); root.classList.toggle('has3d', on);
  document.body.classList.toggle('vi-3d', on);
  moreBtn.hidden = !on;
  if (!on) toggleMore(false);
  if (foot) { if (on) more.append(foot); else footHome.append(foot); }
}

// What the 3D scene gets. It fills in labelFor(id): the island's button, for returning keyboard focus.
const VI = { islands: D.islands, state, select, eventsFor, countText, onUpdate: (f) => listeners.push(f), mode3d, labelFor: null };
select(causeInUrl(), { push: false });

// The 3D scene is an enhancement. It loads after the page above is showing, and only if WebGL is there.
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
if (hasWebGL()) {
  requestAnimationFrame(() => setTimeout(() => {
    import('./scene.js').then((m) => m.start(VI)).catch(() => mode3d(false));
  }, 0));
}
