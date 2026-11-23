// Newsletter page: city picker redraws the flat Arizona map and the Google Maps link.
import { mapSVG } from './render.js';
const pick = document.getElementById('city-pick');
let cities = [];
fetch('/data/directory.json').then((r) => r.json()).then((d) => { cities = d.cities.filter((c) => c.state === 'AZ'); }).catch(() => {});
pick?.addEventListener('change', () => {
  const name = pick.value;
  if (cities.length) document.getElementById('az-map').innerHTML = mapSVG({ origin: cities.find((c) => c.name === name), radius: 25, cities, you: false, ring: false, aspect: 2, highlight: name, title: `Map of Arizona cities around ${name}` });
  const a = document.getElementById('gmaps');
  a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + ', AZ')}`;
  a.textContent = `Open ${name} in Google Maps`;
});
