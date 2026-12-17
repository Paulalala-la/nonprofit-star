// Checks the built site: JSON-LD parses, one h1, unique titles and descriptions,
// palette unchanged, sitemap covers every page, banned words absent.
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const dist = new URL('./dist/', import.meta.url);
const files = readdirSync(dist).filter((f) => f.endsWith('.html'));
const errors = [];
const POLICY = readFileSync(new URL('./netlify.toml', import.meta.url), 'utf8').match(/Content-Security-Policy = "(.*)"/)?.[1] || '';
const TODAY = new Date().toLocaleDateString('en-CA');
const titles = new Map(), descs = new Map();
let blocks = 0;
for (const f of files) {
  const html = readFileSync(new URL(f, dist), 'utf8');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); blocks++; } catch (e) { errors.push(`${f}: JSON-LD does not parse (${e.message})`); }
    if (/fictional|Sample event/i.test(m[1])) errors.push(`${f}: JSON-LD marks up a sample or fictional item`);
    if (/"@type":"Event"/.test(m[1])) errors.push(`${f}: JSON-LD has an Event node (only sample events exist)`);
  }
  // Events: none in the past, every date block shows a year.
  for (const m of html.matchAll(/<time class="date" datetime="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/time>/g)) {
    if (m[1] < TODAY) errors.push(`${f}: past event dated ${m[1]}`);
    if (!/\b20\d\d\b/.test(m[2])) errors.push(`${f}: event date without a year (${m[1]})`);
  }
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${f}: ${h1} h1 elements`);
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]);
  levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) errors.push(`${f}: heading jumps h${levels[i - 1]} to h${l}`); });
  const t = html.match(/<title>(.*?)<\/title>/)?.[1]; const d = html.match(/<meta name="description" content="(.*?)">/)?.[1];
  if (titles.has(t)) errors.push(`${f}: duplicate title with ${titles.get(t)}`); titles.set(t, f);
  if (descs.has(d)) errors.push(`${f}: duplicate description with ${descs.get(d)}`); descs.set(d, f);
  // The site's Content-Security-Policy (netlify.toml) runs only script files from this site. An inline script would
  // be blocked in production, so it fails here first. Data blocks (JSON, JSON-LD) are not scripts.
  // The one exception is an inline script whose SHA-256 hash is listed in that policy (the import map on /volunteer.html).
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) if (!/\bsrc=/.test(m[1]) && !/type="application\/(ld\+)?json"/.test(m[1])
    && !POLICY.includes(`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`)) errors.push(`${f}: inline script (${m[1].trim() || 'no type'}); move it to a file or add its hash to the policy in netlify.toml`);
  if (/\son[a-z]+="/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) errors.push(`${f}: inline event handler attribute`);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '');
  if (/\b(jobs?|careers?|hiring)\b/i.test(text)) errors.push(`${f}: job-related copy`);
  if (/\p{Extended_Pictographic}/u.test(text)) errors.push(`${f}: emoji`);
  if (/class="badge"[^]*?tax-deductible[^]*?<\/p>/.test(text.match(/<p class="badge">[\s\S]*?<\/p>/)?.[0] || '')) errors.push(`${f}: tax-deductible on badge`);
  if (/seamless|empower|revolutioni|elevate|unlock/i.test(text)) errors.push(`${f}: banned marketing word`);
}
const css = readFileSync(new URL('./css/atlas.css', dist), 'utf8');
for (const [k, v] of Object.entries({ white: '#FFFFFF', black: '#000000', aqua: '#7BC8C8', lagoon: '#75B2B8', ocean: '#498995' }))
  if (!css.includes(`--${k}: ${v};`)) errors.push(`palette token --${k} changed`);
const hexes = [...css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toUpperCase());
const extra = hexes.filter((h) => !['#FFFFFF', '#000000', '#7BC8C8', '#75B2B8', '#498995'].includes(h));
if (extra.length) errors.push(`atlas.css has non-palette hex: ${extra.join(', ')}`);
if (/gradient/i.test(css)) errors.push('atlas.css uses a gradient');
// netlify.toml lets browsers keep /js/vendor/* for a year, so a library's folder name must carry its version.
{
  const { existsSync } = await import('node:fs');
  const vendor = new URL('./js/vendor/', dist);
  if (existsSync(vendor)) for (const d of readdirSync(vendor)) if (!/\d/.test(d)) errors.push(`js/vendor/${d}: put the version in the folder name (for example three-r160)`);
}
const sitemap = readFileSync(new URL('./sitemap.xml', dist), 'utf8');
for (const f of files) if (f !== '404.html' && !sitemap.includes(f === 'index.html' ? '/</loc>' : `/${f}</loc>`)) errors.push(`sitemap missing ${f}`);
// ---------- /volunteer.html: the cause-islands map ----------
{
  const read = (f) => readFileSync(new URL(f, dist), 'utf8');
  const src = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const html = read('volunteer.html'), app = read('js/islands/app.js'), scene = ['scene.js', 'kit.js', 'props.js'].map((f) => read(`js/islands/${f}`)).join('\n'), vcss = read('css/islands.css');
  const three = read('js/vendor/three-r160/three.module.min.js'), orbit = read('js/vendor/three-r160/OrbitControls.js');
  const bad = (m) => errors.push(`volunteer.html: ${m}`);
  const D = JSON.parse(html.match(/<script type="application\/json" id="vi-data">([\s\S]*?)<\/script>/)?.[1] || '{}');
  const orgs = src('./data/orgs.json'), sites = src('./data/sites.json'), events = src('./data/events.json').events || src('./data/events.json');
  const { islands } = src('./data/islands.json');
  // Three.js r160, served from this site through an importmap; nothing on the page comes from another host.
  if (!/const \w+="160"/.test(three.slice(0, 400)) || !/as REVISION/.test(three)) bad('Three.js is not r160');
  if (!html.includes('"three":"/js/vendor/three-r160/three.module.min.js"')) bad('importmap does not point at the self-hosted Three.js');
  for (const [n, t] of [['volunteer.html', html], ['app.js', app], ['scene.js', scene], ['islands.css', vcss]]) {
    const ext = [...t.replace(/<script type="application\/(json|ld\+json)"[\s\S]*?<\/script>/g, '').matchAll(/(?:src|href)="(https?:\/\/[^"]+)"|url\((https?:[^)]+)\)|from\s+['"](https?:[^'"]+)|import\(['"](https?:[^'"]+)/g)]
      .map((m) => m[1] || m[2] || m[3] || m[4]).filter((u) => !/^https?:\/\/(localhost|nonprofit-star\.netlify\.app)/.test(u));
    if (ext.length) bad(`${n} loads from another host: ${ext[0]}`);
  }
  if (/from\s+['"]three['"]/.test(app)) bad('app.js imports Three.js up front; it must load after the page is showing');
  // The usual header, navigation and footer are on the page.
  for (const c of ['class="site-head"', 'class="site-nav"', 'class="site-foot"']) if (!html.includes(c)) bad(`missing ${c}`);
  // Cause names and descriptions are real HTML, and so are the buttons that work without WebGL.
  if (islands.length > 14) bad(`${islands.length} islands; the map holds 14 at most`);
  for (const i of islands) {
    if (!html.includes(`data-cause="${i.id}"`)) bad(`no button for ${i.name}`);
    if (!html.includes(`<span>${i.name}</span>`) || !html.includes(`<p>${i.desc}</p>`)) bad(`name or description of ${i.name} is not in the HTML`);
  }
  if (!/<canvas id="vi-canvas" role="img" aria-label="[^"]{20,}"/.test(html)) bad('canvas needs role="img" and a label');
  // Arizona only, and no leftover prototype data.
  for (const e of D.events || []) if (e.state !== 'AZ') bad(`event outside Arizona: ${e.title}`);
  for (const o of D.orgs || []) {
    if (!sites.some((s) => s.org === o.id && s.state === 'AZ')) bad(`nonprofit without an Arizona address: ${o.name}`);
    if (!o.sites.length) bad(`nonprofit with no site: ${o.name}`);
  }
  if (/\b(CAUSES|CITIES|RAW)\s*=/.test(app + scene)) bad('prototype sample arrays are still in the scripts');
  // Links: only URLs from our data. Sample records never get one. New tab, no opener, no referrer.
  const known = new Set(orgs.flatMap((o) => [o.website, o.localWebsite]).concat(events.map((e) => e.url)).filter(Boolean));
  for (const r of [...(D.orgs || []), ...(D.events || [])]) if (r.url && !known.has(r.url)) bad(`URL not in our data: ${r.url}`);
  for (const e of D.events || []) {
    if (e.sample && e.url) bad(`sample event has a link: ${e.title}`);
    if (!e.sample && !events.some((x) => x.id === e.id && x.sample === false)) bad(`event shown without its Sample label: ${e.title}`);
  }
  for (const m of app.matchAll(/target="_blank"([^>]*)>/g)) if (!m[1].includes('rel="noopener noreferrer"')) bad('a new-tab link lacks rel="noopener noreferrer"');
  if (/https?:\/\//.test(app.replace(/\/\/.*$/gm, '')) || /https?:\/\//.test(scene.replace(/\/\/.*$/gm, ''))) bad('a URL is written into the page scripts');
  // Privacy: the scripts never store, log or send anything, and never ask for a name or an email.
  for (const [n, t] of [['app.js', app], ['scene.js', scene]]) {
    const hit = t.match(/localStorage|sessionStorage|indexedDB|document\.cookie|console\.|sendBeacon|fetch\(|XMLHttpRequest|WebSocket|store\.js/);
    if (hit) bad(`${n} uses ${hit[0]}`);
  }
  if (/type="email"|name="(name|email)"/i.test(html)) bad('asks for a name or an email');
  if (!/history\.pushState\(null, '', state\.cause \? `\?cause=\$\{state\.cause\}` : location\.pathname\)/.test(app)) bad('the address must carry the cause and nothing else');
  // Labels on the map show the cause name; a count appears only once a location is set ("N near you").
  if (/Arizona/.test(app.match(/const countText[^\n]*/)?.[0] || 'Arizona')) bad('island labels must not show "N in Arizona"');
  // Structured data: every Arizona nonprofit, no events (they are all samples; the general check above enforces that).
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('');
  for (const o of D.orgs || []) if (!ld.includes(`/org-${o.id}.html#org`)) bad(`no structured data for ${o.name}`);
  // Scene behavior that is cheap to assert from the source.
  for (const [what, re] of [['pixel ratio capped at 2', /setPixelRatio\(Math\.min\(window\.devicePixelRatio \|\| 1, 2\)\)/], ['pauses when the tab is hidden', /if \(document\.hidden\) return/],
    ['falls back when the WebGL context is lost', /webglcontextlost[^\n]*mode3d\(false\)/], ['zoom is off', /enableZoom: false/], ['camera cuts under reduced motion', /if \(instant \|\| reduce\)/], ['at most 8 flags', /MAX_FLAGS = 8;/]])
    if (!re.test(scene)) bad(`scene: ${what} is missing`);
  // Weight: everything this page adds, as sent (gzip), stays under 700 KB.
  const { gzipSync } = await import('node:zlib');
  const kb = [three, orbit, app, scene, vcss, html].reduce((n, t) => n + gzipSync(t).length, 0) / 1024;
  if (kb > 700) bad(`page weight ${kb.toFixed(0)} KB gzip is over 700 KB`);
  console.log(`volunteer.html: ${islands.length} islands, ${(D.orgs || []).length} Arizona nonprofits, ${(D.events || []).length} events (${(D.events || []).filter((e) => e.sample).length} labeled Sample), ${kb.toFixed(0)} KB gzip with Three.js`);
}
console.log(`${files.length} pages, ${blocks} JSON-LD blocks parsed`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('All checks passed');
