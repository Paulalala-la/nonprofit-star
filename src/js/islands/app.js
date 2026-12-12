// /volunteer.html: state, the event panel and the location controls. This part works on its own (a row of cause
// buttons that open the panel). The 3D map in scene.js is loaded afterwards as an enhancement.
// The visitor's location lives in this module's memory for the visit. It is never stored, logged or put in the URL.
import { haversineMiles, milesLabel } from '../rank.js';
import { esc } from '../render.js';

const $ = (id) => document.getElementById(id);
const D = JSON.parse($('vi-data').textContent);
const root = $('vi'), panel = $('vi-panel'), chips = $('vi-causes'), status = $('vi-status');
const nearInput = $('vi-near'), radiusSel = $('vi-radius'), moreBtn = $('vi-more-btn'), more = $('vi-more');
const byId = (id) => D.islands.find((c) => c.id === id);
const state = { cause: null, origin: null, label: '', radius: Number(radiusSel.value) };
const listeners = [];

// ----- Dates. Arizona has no daylight saving time, so its day is UTC-7 all year. -----
const AZ = 7 * 3600e3, DAY = 24 * 3600e3;
const dateOf = (e) => e.date; // set at build time
// An event is over at its end time when the record has one ("HH:MM"), otherwise at the end of its day in Arizona.
function endOf(e) {
  const d = dateOf(e);
  if (e.end && /^\d\d:\d\d$/.test(e.end)) return Date.parse(`${d}T${e.end}:00Z`) + AZ;
  return Date.parse(`${d}T00:00:00Z`) + DAY + AZ;
}
const upcoming = () => D.events.filter((e) => endOf(e) > Date.now());
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const when = (e) => `${fmt.format(new Date(`${dateOf(e)}T00:00:00Z`))}${e.time ? `, ${e.time}` : ''}`;

// ----- Lists -----
function eventsFor(id) {
  const o = state.origin;
  const l = upcoming().filter((e) => e.causes.includes(id)).map((e) => ({ e, mi: o ? haversineMiles(o, e) : null }));
  l.sort((a, b) => (o ? a.mi - b.mi : dateOf(a.e).localeCompare(dateOf(b.e)) || a.e.title.localeCompare(b.e.title)));
  return { near: o ? l.filter((x) => x.mi <= state.radius) : l, far: o ? l.filter((x) => x.mi > state.radius) : [], located: !!o };
}
function orgsFor(id) {
  const o = state.origin;
  const l = D.orgs.filter((x) => x.island === id).map((x) => {
    const sites = x.sites.map((s) => ({ s, mi: o ? haversineMiles(o, s) : null })).sort((a, b) => (o ? a.mi - b.mi : 0));
    return { x, site: sites[0].s, mi: sites[0].mi };
  });
  l.sort((a, b) => (o ? a.mi - b.mi : a.x.name.localeCompare(b.x.name)));
  const feat = l.filter((r) => r.x.featured).slice(0, D.featuredMax); // Featured first, never more than the site's cap
  return [...feat.map((r) => ({ ...r, featured: true })), ...l.filter((r) => !feat.includes(r))];
}
const countText = (id) => { const r = eventsFor(id); return r.located ? `${r.near.length} near you` : ''; };
// Every upcoming event within the radius, counted once even when it sits on several islands.
const nearTotal = () => (state.origin ? upcoming().filter((e) => haversineMiles(state.origin, e) <= state.radius).length : upcoming().length);

// ----- Cards. Links open the nonprofit's own site in a new tab; a record without a URL gets no button. -----
const out = (url, text, cls) => `<a class="btn ${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}<span class="visually-hidden"> (opens in a new tab)</span></a>`;
function eventCard(x, cur) {
  const e = x.e, others = e.causes.filter((c) => c !== cur).map((c) => byId(c).name);
  const flags = `${e.sponsored ? '<span class="pill-label">Sponsored</span>' : ''}${e.sample ? '<span class="tag-sample">Sample</span>' : ''}`;
  return `<li class="vi-card" data-event="${esc(e.id)}"><p class="t">${esc(e.title)}</p><p class="o">${esc(e.organizer)}</p>
<p class="m"><span>${esc(when(e))}</span><span>${esc(e.city)}, ${esc(e.state)}</span>${x.mi != null ? `<span class="d">${milesLabel(x.mi)}</span>` : ''}</p>
${e.url || flags ? `<p class="f">${e.url ? out(e.url, 'Sign up on their website', 'btn-ink') : ''}${flags}</p>` : ''}
${others.length ? `<p class="also">Also under ${esc(others.join(' and '))}</p>` : ''}</li>`;
}
function orgCard(r) {
  const x = r.x;
  return `<li class="vi-card" data-org="${esc(x.id)}">${r.featured ? '<span class="badge-sample">Featured · sample placement</span>' : ''}<p class="t">${esc(x.name)}</p><p class="o">${esc(x.tagline)}</p>
<p class="m"><span>${esc(r.site.city)}, AZ</span>${r.mi != null ? `<span class="d">${milesLabel(r.mi)}</span>` : ''}</p>
<p class="f">${x.url ? out(x.url, 'Visit website', '') : ''}<a href="/org-${esc(x.id)}.html">Profile</a></p></li>`;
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
  if (!id) { panel.hidden = true; panel.innerHTML = ''; return; }
  const c = byId(id), r = eventsFor(id), orgs = orgsFor(id);
  let h = `<div class="head"><h2 tabindex="-1" id="vi-ph">${esc(c.name)}</h2><button class="vi-x" type="button" id="vi-px" aria-label="Close and see all causes"><span aria-hidden="true">×</span></button></div>
<p class="desc">${esc(c.desc)}</p>
<p class="sort">${r.located ? `Nearest to ${esc(state.label)} first, within ${state.radius} miles.` : 'Soonest first. Use your location, or type a city or ZIP, to sort by distance.'}</p>`;
  if (r.near.length) h += `<ul class="vi-cards">${r.near.map((x) => eventCard(x, id)).join('')}</ul>`;
  else if (!r.far.length) h += '<p class="vi-empty">No upcoming events here right now. New ones show up as soon as nonprofits post them.</p>';
  else {
    const next = D.radii.find((n) => n > state.radius);
    h += `<p class="vi-empty">Nothing close by yet.${next ? ` Try a wider area.<br><button class="btn" type="button" id="vi-wide" data-r="${next}">Look within ${next} miles</button>` : ' The events below are a longer drive.'}</p>`;
  }
  if (r.far.length) h += `<h3>Farther away</h3><ul class="vi-cards">${r.far.map((x) => eventCard(x, id)).join('')}</ul>`;
  if (orgs.length) h += `<h3>Nonprofits for this cause</h3><ul class="vi-cards">${orgs.map(orgCard).join('')}</ul>`;
  panel.innerHTML = h;
  panel.hidden = false;
  $('vi-px').addEventListener('click', () => select(null, true));
  $('vi-wide')?.addEventListener('click', (ev) => { state.radius = Number(ev.currentTarget.dataset.r); radiusSel.value = String(state.radius); update(); });
}
let shown = '';
function update() {
  shown = upcoming().map((e) => e.id).join();
  renderChips(); renderPanel();
  listeners.forEach((f) => f(state));
}
// Events drop off while the page is open: when one ends, its card, its flag and its count go with it.
setInterval(() => { if (upcoming().map((e) => e.id).join() !== shown) update(); }, 30000);

// ----- Selection. The cause is kept in the address (?cause=food) so a view can be shared and Back works. -----
const causeInUrl = () => { const c = new URLSearchParams(location.search).get('cause'); return c && byId(c) ? c : null; };
function select(id, focus, push = true) {
  const prev = state.cause;
  state.cause = id && byId(id) ? id : null;
  if (push && state.cause !== causeInUrl()) {
    try { history.pushState(null, '', state.cause ? `?cause=${state.cause}` : location.pathname); } catch { /* the page still works */ }
  }
  update();
  if (!focus) return;
  if (state.cause) $('vi-ph')?.focus({ preventScroll: root.classList.contains('has3d') });
  else if (prev) chips.querySelector(`[data-cause="${prev}"]`)?.focus({ preventScroll: true }); // in 3D the scene returns focus to the island's button
}
chips.addEventListener('click', (ev) => { const b = ev.target.closest('.vi-chip'); if (b) select(state.cause === b.dataset.cause ? null : b.dataset.cause, true); });
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (document.body.classList.contains('vi-more-open')) toggleMore(false);
  else if (state.cause) select(null, true);
});
addEventListener('popstate', () => { if (causeInUrl() !== state.cause) select(causeInUrl(), false, false); });
$('vi-back').addEventListener('click', () => select(null, true));

// ----- Location: "Use my location", or a typed city or ZIP (the places the rest of the site knows) -----
const say = (text, bad = false) => { status.textContent = text; status.classList.toggle('bad', bad); };
function setOrigin(point, label) {
  state.origin = point ? { lat: point.lat, lng: point.lng } : null;
  state.label = label || '';
  update();
  if (!point) { say('Your location stays in this browser and is not saved.'); return; }
  const n = nearTotal();
  say(`${n} event${n === 1 ? '' : 's'} within ${state.radius} miles of ${label}. Your location is not saved.`);
}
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
radiusSel.addEventListener('change', () => { state.radius = Number(radiusSel.value); if (state.origin) setOrigin(state.origin, state.label); else update(); });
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
  if (open) more.querySelector('h2').focus?.();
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

const VI = { islands: D.islands, state, select, eventsFor, countText, on: (f) => listeners.push(f), mode3d };
select(causeInUrl(), false, false);

// The 3D scene is an enhancement. It loads after the page above is showing, and only if WebGL is there.
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
if (hasWebGL()) {
  requestAnimationFrame(() => setTimeout(() => {
    import('./scene.js').then((m) => m.start(VI)).catch(() => mode3d(false));
  }, 0));
}
