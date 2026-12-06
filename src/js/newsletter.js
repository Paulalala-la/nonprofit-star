// Newsletter page: the city picker moves the Google map and the "Open in Google Maps" link.
import { liveEvents, weekLabel } from './events.js';
import { eventCard, eventRow, sortEvents } from './render.js';
const pick = document.getElementById('city-pick');
const box = document.getElementById('az-map');
pick?.addEventListener('change', () => {
  const place = `${pick.value}, AZ`;
  const frame = box.querySelector('iframe');
  frame.src = box.dataset.base + encodeURIComponent(place);
  frame.title = `Google map of ${place}`;
  const a = document.getElementById('gmaps');
  a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
  a.textContent = `Open ${pick.value} in Google Maps`;
});

// Keep the sample issue current between deploys: resolve sample dates for today and hide past events.
(async function refreshIssue() {
  const list = document.getElementById('issue-events');
  if (!list) return;
  let data;
  try { data = await (await fetch('/data/directory.json')).json(); } catch { return; }
  const sorted = sortEvents(liveEvents(data.events), data.cities, null);
  const spot = sorted.find(({ e }) => e.sponsored)?.e;
  const rest = sorted.filter(({ e }) => !e.sponsored);
  document.getElementById('issue-week').textContent = weekLabel();
  document.getElementById('issue-spot').innerHTML = spot ? eventCard(spot, null) : '';
  list.innerHTML = rest.map(({ e }) => eventRow(e, null)).join('');
  document.getElementById('issue-empty').hidden = !!(rest.length || spot);
})();
