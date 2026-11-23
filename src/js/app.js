// Home page: directory filters, location, ranking and results.
// Exact coordinates stay in memory in this tab. They are never sent to /api/* or stored.
import { rank, RANKING, haversineMiles, matchesIntent } from './rank.js';
import { card, eventCard, eventRow, sortEvents, esc } from './render.js';
import { initIntent, KEY } from './intent.js';
import { save } from './store.js';

const $ = (id) => document.getElementById(id);
const form = $('finder');
const state = { q: '', cause: '', reach: '', way: '', origin: null, label: '', area: null, radius: RANKING.defaultRadius, radiusTouched: false };
let DATA = null;
let PLACES = [];

const intents = () => (state.way ? [state.way] : []);
const sitesOf = (id) => DATA.sites.filter((s) => s.org === id);
function setStatus(text, note = '') { $('status').textContent = text; $('status-note').innerHTML = note; }
const notice = (html) => `<div class="notice" role="alert">${html}</div>`;
function phrase(n) {
  const noun = n === 1 ? 'place' : 'places';
  if (state.way === 'volunteer') return `${n} ${noun} to volunteer`;
  if (state.way === 'donate') return `${n} ${noun} to give`;
  return `${n} ${noun} to volunteer or give`;
}
function log(kind) {
  if (!state.area) return;
  const body = JSON.stringify({ kind, area: state.area, intents: intents(), causes: state.cause ? [state.cause] : [] }); // city or ZIP only
  fetch('/api/log', { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => {});
}

function pool() {
  const q = state.q.trim().toLowerCase();
  return DATA.orgs.filter((o) =>
    (!q || `${o.name} ${o.tagline} ${o.description} ${o.cause}`.toLowerCase().includes(q)) &&
    (!state.cause || o.cause === state.cause) &&
    (!state.reach || o.reach === state.reach));
}

function render() {
  if (!DATA) return;
  window.__nsArea = state.area;
  const it = intents();
  const orgs = pool();
  const featuredWrap = $('featured-wrap');
  if (!state.origin) {
    const matched = orgs.filter((o) => matchesIntent(o, it));
    const featured = matched.filter((o) => RANKING.sampleFeatured.includes(o.id)).slice(0, RANKING.featuredMax);
    const fIds = new Set(featured.map((o) => o.id));
    $('featured').innerHTML = featured.map((o) => card(o, { sites: sitesOf(o.id), featured: true, intents: it })).join('');
    featuredWrap.hidden = !featured.length;
    $('list').innerHTML = matched.filter((o) => !fIds.has(o.id)).map((o) => card(o, { sites: sitesOf(o.id), intents: it })).join('');
    $('list-title').textContent = 'All organizations';
    $('remote-wrap').hidden = true;
    setStatus(`${matched.length} organization${matched.length === 1 ? '' : 's'}`, matched.length ? '' : notice('<p>No organization matches these filters.</p><button type="reset" form="finder" class="btn">Reset filters</button>'));
  } else {
    const r = rank({ orgs, sites: DATA.sites, origin: state.origin, intents: it, causes: state.cause ? [state.cause] : [], radius: state.radiusTouched ? state.radius : null });
    $('f-radius').value = String(r.radius);
    const near = (x) => ({ site: x.site, miles: x.miles, count: x.siteCount });
    $('featured').innerHTML = r.featured.map((x) => card(x.org, { near: near(x), featured: true, intents: it })).join('');
    featuredWrap.hidden = !r.featured.length;
    $('list').innerHTML = r.local.map((x) => card(x.org, { near: near(x), intents: it })).join('');
    $('list-title').textContent = r.local.length ? 'All matches nearby' : '';
    $('remote').innerHTML = r.remote.map((x) => card(x.org, { sites: [], intents: it })).join('');
    $('remote-wrap').hidden = !r.remote.length;
    const count = r.featured.length + r.local.length;
    if (!count) {
      const wider = RANKING.radii.filter((x) => x > r.radius);
      setStatus(`No places within ${r.radius} miles of ${state.label}`, notice(`<p>${wider.length ? 'Try a wider radius:' : 'Try another city or clear the filters.'}</p>${wider.map((w) => `<button type="button" class="btn" data-radius="${w}">${w} miles</button>`).join('')}`));
    } else {
      setStatus(`${phrase(count)} within ${r.radius} miles of ${state.label}`,
        r.widened ? `Fewer than ${RANKING.minResults} places are within ${RANKING.defaultRadius} miles, so we widened the search to ${r.radius} miles.` : '');
    }
  }
  const origin = state.origin || DATA.cities.find((c) => c.name === 'Phoenix');
  $('sponsored').innerHTML = sortEvents(DATA.events.filter((e) => e.sponsored), DATA.cities, origin)
    .sort((a, b) => a.miles - b.miles).slice(0, 3).map(({ e, miles }) => eventCard(e, miles)).join('');
  $('vol-events').innerHTML = sortEvents(DATA.events.filter((e) => e.kind === 'volunteer'), DATA.cities, origin)
    .map(({ e, miles }) => eventRow(e, miles)).join('');
}

// City name, "City, ST" or ZIP -> point.
function resolve(text) {
  const raw = text.trim();
  if (!raw) return { error: 'Type a city or 5-digit ZIP, or press "Phoenix, AZ".' };
  if (/^\d{5}$/.test(raw)) {
    const s = DATA.sites.find((x) => x.zip === raw);
    return s ? { point: { lat: s.lat, lng: s.lng }, label: `${raw} (${s.city})`, area: raw }
      : { error: `We don't have ZIP ${esc(raw)} yet. Try a city name such as Phoenix, Tempe, Scottsdale or Surprise.` };
  }
  const q = raw.toLowerCase().replace(/\s+/g, ' ');
  const p = PLACES.find((c) => `${c.name}, ${c.state}`.toLowerCase() === q || c.name.toLowerCase() === q.replace(/,?\s*(az|arizona)$/, ''));
  if (p) return { point: { lat: p.lat, lng: p.lng }, label: `${p.name}, ${p.state}`, area: `${p.name}, ${p.state}` };
  return { error: `We don't have "${esc(raw)}" yet. Try Phoenix, Tempe, Scottsdale, Surprise, Mesa or Glendale, or a ZIP code.` };
}
function setPlace(point, label, area) {
  state.origin = point; state.label = label; state.area = area;
  render(); log('search');
}
function nearestPlace(p) {
  let best = null;
  for (const c of PLACES) { const d = haversineMiles(p, c); if (!best || d < best.d) best = { c, d }; }
  return best ? `${best.c.name}, ${best.c.state}` : null;
}
const goToResults = () => $('match').scrollIntoView({ behavior: 'smooth', block: 'start' });

function geolocate(btn) {
  if (!('geolocation' in navigator)) {
    setStatus('Your browser cannot share a location', notice('<p>Type a city or ZIP instead, or use Phoenix, AZ.</p><button type="button" class="btn" data-preset="Phoenix, AZ">Use Phoenix, AZ</button>'));
    goToResults(); return;
  }
  const buttons = document.querySelectorAll('[data-geo]');
  buttons.forEach((b) => { b.disabled = true; b.textContent = 'Finding your location...'; });
  goToResults();
  setStatus('Finding your location...');
  navigator.geolocation.getCurrentPosition((pos) => {
    buttons.forEach((b) => { b.disabled = false; b.textContent = 'Use my location'; });
    const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    $('f-near').value = '';
    setPlace(p, 'your location', nearestPlace(p) ? `near ${nearestPlace(p)}` : null);
  }, (err) => {
    buttons.forEach((b) => { b.disabled = false; b.textContent = 'Use my location'; });
    const msg = err.code === 1 ? 'Location access is blocked.' : err.code === 3 ? 'Finding your location took too long.' : 'We could not get your location.';
    setStatus('Location not available', notice(`<p>${msg} Type a city or ZIP in "Near", or use Phoenix, AZ.</p><button type="button" class="btn" data-preset="Phoenix, AZ">Use Phoenix, AZ</button>`));
    $('f-near').focus();
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
}

// ---- Wiring ----
form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const near = $('f-near').value;
  if (!near.trim()) { state.origin = null; state.area = null; render(); return; }
  const res = resolve(near);
  if (res.error) { setStatus('Check the place you typed', notice(`<p>${res.error}</p><button type="button" class="btn" data-preset="Phoenix, AZ">Use Phoenix, AZ</button>`)); $('f-near').focus(); return; }
  setPlace(res.point, res.label, res.area);
});
form.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'f-cause') state.cause = t.value;
  else if (t.id === 'f-reach') state.reach = t.value;
  else if (t.id === 'f-way') { state.way = t.value; save(KEY, { intents: intents(), skipped: !state.way }); }
  else if (t.id === 'f-radius') { state.radius = Number(t.value); state.radiusTouched = true; }
  else if (t.id === 'f-near') { form.requestSubmit(); return; }
  else return;
  render();
});
let qTimer;
$('f-q').addEventListener('input', (ev) => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = ev.target.value; render(); }, 150); });
form.addEventListener('reset', () => setTimeout(() => {
  Object.assign(state, { q: '', cause: '', reach: '', way: '', origin: null, label: '', area: null, radius: RANKING.defaultRadius, radiusTouched: false });
  render();
}));
$('hero-search').addEventListener('submit', (ev) => {
  ev.preventDefault();
  state.q = $('hero-q').value; $('f-q').value = state.q; render(); goToResults();
});
document.addEventListener('click', (ev) => {
  const geo = ev.target.closest('[data-geo]');
  if (geo) { geolocate(geo); return; }
  const preset = ev.target.closest('[data-preset]');
  if (preset) { $('f-near').value = preset.dataset.preset; form.requestSubmit(); goToResults(); return; }
  const r = ev.target.closest('[data-radius]');
  if (r) { state.radius = Number(r.dataset.radius); state.radiusTouched = true; render(); }
});

function applyIntents(list) {
  state.way = list.length === 1 ? list[0] : '';
  $('f-way').value = state.way;
  render();
}

(async function start() {
  try {
    const res = await fetch('/data/directory.json');
    if (!res.ok) throw new Error(res.status);
    DATA = await res.json();
  } catch {
    setStatus('The directory did not load', notice('<p>The list below is the saved copy. Reload the page to filter or search by location.</p>'));
    return;
  }
  const seen = new Set();
  PLACES = [...DATA.cities, ...DATA.sites.filter((s) => s.cityOnly).map((s) => ({ name: s.city, state: s.state, lat: s.lat, lng: s.lng }))]
    .filter((p) => { const k = `${p.name},${p.state}`; if (seen.has(k)) return false; seen.add(k); return true; });
  applyIntents(initIntent(applyIntents));
})();
