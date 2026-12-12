// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems } from '../lib/data.mjs';

const org = { id: 'good-org', name: 'Good Org', tagline: 't', description: 'd', reach: 'Arizona', cause: 'food', ways: ['Money'], website: 'https://example.org', updated: '2026-11-22' };
const site = { org: 'good-org', name: 'Main', street: '1 Main St', city: 'Phoenix', state: 'AZ', zip: '85001', lat: 33.4, lng: -112.1, volunteer: true };
const city = { name: 'Phoenix', state: 'AZ', lat: 33.4, lng: -112.1 };
const event = { id: 'e1', title: 'T', organizer: 'O', time: '9 AM', kind: 'volunteer', cause: 'food', city: 'Phoenix', offset: 1 };
const check = (over = {}) => problems({ orgs: [{ ...org, ...over.org }], sites: [{ ...site, ...over.site }], cities: [city], events: [{ ...event, ...over.event }] }, '2026-12-12');

test('sound data has no problems', () => assert.deepEqual(check(), []));
test('a link that is not https is refused', () => {
  assert.match(check({ org: { website: 'javascript:alert(1)' } })[0], /website must be an https/);
  assert.match(check({ org: { donateUrl: 'http://example.org/give' } })[0], /donateUrl must be an https/);
});
test('an id that could leave the output folder is refused', () => assert.match(check({ org: { id: '../x' } })[0], /id must be/));
test('a record needs the day it was last edited, and it cannot be in the future', () => {
  assert.match(check({ org: { updated: undefined } })[0], /updated must be a date/);
  assert.match(check({ org: { updated: '2027-01-01' } })[0], /not in the future/);
});
test('a site must belong to a listed organization and sit in a real state', () => {
  assert.match(check({ site: { org: 'nobody' } })[0], /is not in orgs.json/);
  assert.match(check({ site: { state: 'Arizona' } })[0], /state must be two capital letters/);
});
test('an event is either real (date) or a sample (offset), never both', () => assert.match(check({ event: { date: '2026-12-20' } })[0], /exactly one of date/));
