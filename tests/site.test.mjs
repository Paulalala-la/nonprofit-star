// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { rank } from '../src/js/rank.js';
import { card, giveUrl } from '../src/js/render.js';
import { ngo } from '../lib/schema.mjs';
import logFn from '../netlify/functions/log.mjs';

const PHOENIX = { lat: 33.448, lng: -112.074 };
const org = (id, extra = {}) => ({ id, name: id, tagline: 't', description: 'd', reach: 'Nationwide', cause: 'food', ways: ['Money', 'Time'], website: `https://${id}.example`, updated: '2026-11-22', ...extra });
const site = (o, city, state, lat, lng) => ({ org: o, name: `${city} site`, street: '1 Main St', city, state, zip: '85001', lat, lng, volunteer: true });
const orgs = [org('near'), org('tucson'), org('brooklyn'), org('nosite')];
const sites = [site('near', 'Phoenix', 'AZ', 33.45, -112.07), site('tucson', 'Tucson', 'AZ', 32.22, -110.97), site('brooklyn', 'Brooklyn', 'NY', 40.68, -73.94)];

test('an organization whose nearest site is beyond the radius is still listed, after the local ones', () => {
  const r = rank({ orgs, sites, origin: PHOENIX, radius: 10 });
  assert.deepEqual(r.local.map((x) => x.org.id), ['near']);
  assert.deepEqual(r.remote.map((x) => x.org.id), ['tucson', 'brooklyn', 'nosite']); // nearest first, then those with no site
  assert.ok(r.remote[0].site && r.remote[0].miles > 10);
  assert.equal(r.remote[2].site, undefined);
});
test('every matching organization appears exactly once at any radius', () => {
  for (const radius of [5, 10, 25, 50, null]) {
    const r = rank({ orgs, sites, origin: PHOENIX, radius });
    assert.deepEqual([...r.featured, ...r.local, ...r.remote].map((x) => x.org.id).sort(), ['brooklyn', 'near', 'nosite', 'tucson']);
  }
});
test('gifts go to the donation page when we have one', () => {
  const o = org('giver', { donateUrl: 'https://giver.example/donate' });
  assert.equal(giveUrl(o), 'https://giver.example/donate');
  assert.equal(giveUrl(org('plain')), 'https://plain.example');
  assert.match(card(o, { intents: ['donate'] }), /href="https:\/\/giver\.example\/donate"[^>]*>Donate on their website/);
  assert.match(card(o, { intents: ['volunteer'] }), /href="https:\/\/giver\.example"[^>]*>Visit website/);
  assert.match(card(o), /href="https:\/\/giver\.example"[^>]*>Visit website/);
  assert.equal(ngo(o, []).potentialAction.find((a) => a['@type'] === 'DonateAction').target, 'https://giver.example/donate');
});
test('structured data names each city with its own state', () => {
  const areas = ngo(orgs[2], [sites[2], sites[1]]).areaServed.map((a) => a.name);
  assert.deepEqual(areas, ['Brooklyn, NY', 'Tucson, AZ']);
});
test('the log endpoint keeps only known kinds and roles, and never coordinates', async () => {
  const lines = [];
  const orig = console.log;
  console.log = (l) => lines.push(JSON.parse(l));
  try {
    const post = (body) => logFn(new Request('https://x.example/api/log', { method: 'POST', body: JSON.stringify(body) }));
    await post({ kind: 'search', area: 'Tempe, AZ', role: 'supporter' });
    await post({ kind: { evil: 1 }, area: '33.4484, -112.0740', role: { big: 'x'.repeat(5000) } });
  } finally { console.log = orig; }
  assert.deepEqual(lines, [{ kind: 'search', area: 'Tempe, AZ', role: 'supporter' }, { kind: 'other', area: null, role: null }]);
});
