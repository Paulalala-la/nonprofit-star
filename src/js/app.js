// Finder: location, filters, ranking and results on the home page.
// Exact coordinates stay in memory in this tab. They are never sent to /api/* or stored.
import { rank, RANKING, haversineMiles } from './rank.js';
import { card, eventCard, eventRow, sortEvents, esc, mapSVG } from './render.js';
import { initIntent, KEY } from './intent.js';
import { load, save } from './store.js';

const $ = (id) => document.getElementById(id);
const form = $('finder');
const state = {
  origin: { lat: 33.448, lng: -112.074 }, // Phoenix city center until the visitor picks a place
  label: 'Phoenix',
  area: 'Phoenix', // what may be logged: a city or ZIP, never coordinates
  intents: [],
  causes: [],
  radius: RANKING.defaultRadius,
  radiusTouched: false,
};
let DATA = null;

function setStatus(text, note = '') {
  $('status').textContent = text;
  $('status-note').textContent = note;
}

function notice(html) {
  $('status-note').innerHTML = `<div class="notice" role="alert">${html}</div>`;
}

function intentPhrase(n) {
  const i = state.intents;
  const noun = n === 1 ? 'place' : 'places';
  if (i.length === 1 && i[0] === 'volunteer') return `${n} ${noun} to volunteer`;
  if (i.length === 1 && i[0] === 'donate') return `${n} ${noun} to give`;
  return `${n} ${noun} to volunteer or give`;
}

function log(kind, extra = {}) {
  // City or ZIP only.
  const body = JSON.stringify({ kind, area: state.area, intents: state.intents, causes: state.causes, ...extra });
  fetch('/api/log', { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => {});
}

function render() {
  if (!DATA) return;
  window.__nsArea = state.area;
  const r = rank({
    orgs: DATA.orgs, sites: DATA.sites, origin: state.origin,
    intents: state.intents, causes: state.causes,
    radius: state.radiusTouched ? state.radius : null,
  });
  const radio = form.querySelector(`input[name=radius][value="${r.radius}"]`);
  if (radio) radio.checked = true;
  const count = r.featured.length + r.local.length;
  const where = state.label === 'your location' ? 'your location' : state.label;

  $('featured').innerHTML = r.featured.map((x, i) => card(x, { intents: state.intents, featured: true, n: i + 1 })).join('');
  $('featured-wrap').hidden = r.featured.length === 0;
  $('list').innerHTML = r.local.map((x, i) => card(x, { intents: state.intents, n: r.featured.length + i + 1 })).join('');
  const points = [...r.featured, ...r.local].map((x, i) => ({ n: i + 1, id: x.org.id, name: x.org.name, lat: x.site.lat, lng: x.site.lng }));
  const shown = new Set(points.map((p) => p.id));
  const others = DATA.sites.filter((s) => !shown.has(s.org));
  $('map').innerHTML = mapSVG({ origin: state.origin, radius: r.radius, points, others, cities: DATA.cities, title: `Map of ${count} places within ${r.radius} miles of ${where}` });
  $('map-cap').textContent = others.length ? 'Numbers match the list. Hollow dots are places that don\'t match your filters. Positions are approximate.' : 'Numbers match the list. Positions are approximate.';
  $('remote').innerHTML = r.remote.map((x) => card(x, { intents: state.intents })).join('');
  $('remote-wrap').hidden = r.remote.length === 0;

  if (count === 0) {
    setStatus(`No places within ${r.radius} miles of ${where}`);
    const wider = RANKING.radii.filter((x) => x > r.radius);
    notice(`<p>Nothing matches within ${r.radius} miles. ${wider.length ? 'Try a wider radius:' : 'Try another city, or clear the cause filters.'}</p>` +
      wider.map((w) => `<button type="button" class="btn" data-radius="${w}">${w} miles</button>`).join(''));
  } else {
    const widened = r.widened ? `Fewer than ${RANKING.minResults} places are within ${RANKING.defaultRadius} miles, so we widened the search to ${r.radius} miles.` : '';
    setStatus(`${intentPhrase(count)} within ${r.radius} miles of ${where}`, widened);
  }

  const ev = DATA.events;
  $('sponsored').innerHTML = sortEvents(ev.filter((e) => e.sponsored), DATA.cities, state.origin)
    .sort((a, b) => a.miles - b.miles).slice(0, 3).map(({ e, miles }) => eventCard(e, miles)).join('');
  $('vol-events').innerHTML = sortEvents(ev.filter((e) => e.kind === 'volunteer'), DATA.cities, state.origin)
    .map(({ e, miles }) => eventRow(e, miles)).join('');
}

function nearestCity(p) {
  let best = null;
  for (const c of DATA.cities) {
    const d = haversineMiles(p, c);
    if (!best || d < best.d) best = { c, d };
  }
  return best ? best.c.name : null;
}

// City name or ZIP -> point. ZIPs reuse the listed site in that ZIP.
function resolve(text) {
  const q = text.trim().toLowerCase().replace(/,?\s*(az|arizona)$/, '').trim();
  if (!q) return { error: 'Type a city or 5-digit ZIP, or press "Phoenix, AZ".' };
  if (/^\d{5}$/.test(q)) {
    const s = DATA.sites.find((x) => x.zip === q);
    if (s) return { point: { lat: s.lat, lng: s.lng }, label: `${q} (${s.city})`, area: q };
    return { error: `We don't have ZIP ${esc(q)} yet. This demo covers Phoenix, Tempe, Scottsdale and Surprise, Arizona. Try a city name.` };
  }
  const c = DATA.cities.find((x) => x.name.toLowerCase() === q);
  if (c) return { point: { lat: c.lat, lng: c.lng }, label: c.name, area: c.name };
  return { error: `We don't have "${esc(text.trim())}" yet. This demo covers ${DATA.cities.map((x) => x.name).join(', ')}, Arizona.` };
}

function setPlace(point, label, area) {
  state.origin = point;
  state.label = label;
  state.area = area;
  render();
  log('search');
}

function readFilters() {
  state.intents = [...form.querySelectorAll('input[name=intent]:checked')].map((i) => i.value);
  state.causes = [...form.querySelectorAll('input[name=cause]:checked')].map((i) => i.value);
}

function applyIntents(intents) {
  form.querySelectorAll('input[name=intent]').forEach((i) => { i.checked = intents.includes(i.value); });
  readFilters();
  render();
}

// ---- Events ----
form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!DATA) return;
  const res = resolve($('where').value);
  if (res.error) { setStatus('Check the place you typed'); notice(`<p>${res.error}</p><button type="button" class="btn" data-preset>Use Phoenix, AZ</button>`); $('where').focus(); return; }
  setPlace(res.point, res.label, res.area);
});

$('preset-phoenix').addEventListener('click', () => {
  $('where').value = 'Phoenix, AZ';
  const c = DATA.cities.find((x) => x.name === 'Phoenix');
  setPlace({ lat: c.lat, lng: c.lng }, 'Phoenix', 'Phoenix');
});

$('use-location').addEventListener('click', () => {
  const btn = $('use-location');
  if (!('geolocation' in navigator)) {
    setStatus('Your browser cannot share a location');
    notice('<p>Type a city or ZIP instead, or use Phoenix, AZ.</p><button type="button" class="btn" data-preset>Use Phoenix, AZ</button>');
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Finding your location...';
  setStatus('Finding your location...');
  navigator.geolocation.getCurrentPosition((pos) => {
    btn.disabled = false; btn.textContent = 'Use my location';
    const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const city = nearestCity(p);
    $('where').value = '';
    setPlace(p, 'your location', city ? `near ${city}` : 'unknown');
  }, (err) => {
    btn.disabled = false; btn.textContent = 'Use my location';
    const msg = err.code === 1
      ? 'Location access is blocked. Type a city or ZIP, or use Phoenix, AZ.'
      : err.code === 3 ? 'Finding your location took too long. Type a city or ZIP, or use Phoenix, AZ.'
      : 'We could not get your location. Type a city or ZIP, or use Phoenix, AZ.';
    setStatus('Location not available');
    notice(`<p>${msg}</p><button type="button" class="btn" data-preset>Use Phoenix, AZ</button>`);
    $('where').focus();
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
});

form.addEventListener('change', (ev) => {
  if (ev.target.name === 'intent') {
    readFilters();
    save(KEY, { intents: state.intents, skipped: state.intents.length === 0 });
    render();
  } else if (ev.target.name === 'cause') {
    readFilters(); render();
  } else if (ev.target.name === 'radius') {
    state.radius = Number(ev.target.value); state.radiusTouched = true; render();
  }
});

document.addEventListener('click', (ev) => {
  const r = ev.target.closest('[data-radius]');
  if (r) { state.radius = Number(r.dataset.radius); state.radiusTouched = true; render(); return; }
  if (ev.target.closest('[data-preset]')) $('preset-phoenix').click();
});

// ---- Card and map pin highlight ----
function highlight(n, on) {
  document.querySelectorAll(`[data-n="${n}"]`).forEach((el) => el.classList.toggle('is-hl', on));
}
for (const type of ['mouseover', 'focusin']) {
  document.addEventListener(type, (ev) => {
    const el = ev.target.closest?.('.card[data-n], .m-pin');
    document.querySelectorAll('.is-hl').forEach((x) => x.classList.remove('is-hl'));
    if (el) highlight(el.dataset.n, true);
  });
}

// ---- Newsletter opt-in ----
const optin = $('optin');
$('optin-check').addEventListener('change', (ev) => {
  $('optin-fields').hidden = !ev.target.checked;
  if (ev.target.checked) $('optin-email').focus();
  else $('optin-msg').textContent = '';
});
optin.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const email = $('optin-email');
  const msg = $('optin-msg');
  if (!email.value || !email.checkValidity()) { msg.textContent = 'Enter a valid email address.'; email.focus(); return; }
  msg.textContent = 'Saving...';
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.value, area: state.area }), // city or ZIP only
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Server returned ${res.status}`);
    msg.textContent = `Subscribed ${email.value} for events near ${state.area}. Demo: no email is sent.`;
    optin.querySelector('button[type=submit]').disabled = true;
  } catch (e) {
    msg.textContent = `Could not subscribe: ${e.message}. Check your connection and try again.`;
  }
});

// ---- Start ----
(async function start() {
  try {
    const res = await fetch('/data/directory.json');
    if (!res.ok) throw new Error(res.status);
    DATA = await res.json();
  } catch {
    setStatus('The directory did not load');
    notice('<p>The list below is the saved Phoenix list. Reload the page to search other places.</p>');
    return;
  }
  const stored = load(KEY);
  const intents = initIntent(applyIntents);
  applyIntents(stored ? (stored.intents || []) : intents);
})();
