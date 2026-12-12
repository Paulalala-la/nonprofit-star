// Opens every link in data/orgs.json (website, localWebsite, donateUrl) and records the result.
//   npm run links
// An organization whose links all answer gets linksChecked: today. One with a link that fails or refuses
// automated visits keeps its old value, and is listed so a person can open it by hand.
// Run it by hand, not on every build: it visits other people's websites.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/orgs.json', import.meta.url);
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Phoenix' }).format(new Date());
const FIELDS = ['website', 'localWebsite', 'donateUrl'];
const orgs = JSON.parse(readFileSync(FILE, 'utf8'));

// 'ok' (the page answered), 'refused' (the site turns away automated visits; unknown), or the failure.
async function visit(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'text/html,*/*' } });
    await res.body?.cancel();
    if (res.ok) return 'ok';
    return [401, 403, 405, 429].includes(res.status) ? 'refused' : `HTTP ${res.status}`;
  } catch (e) { return e.name === 'TimeoutError' ? 'no answer in 20 seconds' : (e.cause?.code || e.message); }
}

const urls = [...new Set(orgs.flatMap((o) => FIELDS.map((f) => o[f]).filter(Boolean)))];
const result = new Map();
for (let i = 0; i < urls.length; i += 6) { // six at a time
  await Promise.all(urls.slice(i, i + 6).map(async (u) => result.set(u, await visit(u))));
}

let checked = 0;
const open = [];
for (const o of orgs) {
  const links = FIELDS.filter((f) => o[f]).map((f) => ({ field: f, url: o[f], state: result.get(o[f]) }));
  if (links.every((l) => l.state === 'ok')) { o.linksChecked = TODAY; checked++; }
  else open.push(...links.filter((l) => l.state !== 'ok').map((l) => `  ${o.id}  ${l.field}  ${l.url}  (${l.state})`));
}
writeFileSync(FILE, `${JSON.stringify(orgs, null, 1)}\n`);
console.log(`${urls.length} links visited. ${checked} of ${orgs.length} organizations have every link answering; linksChecked set to ${TODAY}.`);
if (open.length) console.log(`Open these by hand:\n${open.join('\n')}`);
