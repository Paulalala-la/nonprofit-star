import { SITE_ORIGIN, SITE_NAME } from '../config.mjs';
import { esc } from '../src/js/render.js';

// Flat star mark drawn with palette colors (stand-in for media/nonprofit-star.png).
export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M16 2l4.1 8.9 9.7 1.1-7.2 6.6 2 9.6L16 23.3 7.4 28.2l2-9.6-7.2-6.6 9.7-1.1z" fill="#7BC8C8" stroke="#000000" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

const NAV = [
  ['/', 'Find places'],
  ['/places.html', 'By city'],
  ['/arizona-issue-01.html', 'Phoenix Weekly'],
  ['/pricing.html', 'For nonprofits'],
];

export function crumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([href, name], i) =>
    i === items.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${href}">${esc(name)}</a></li>`).join('')}</ol></nav>`;
}

export function layout({ path, title, description, body, jsonld = [], scripts = [], wide = false }) {
  const canonical = SITE_ORIGIN + path;
  const ld = jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${SITE_NAME}">
<link rel="icon" href="/media/star.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/atlas.css">
${ld}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
<a class="brand" href="/">${LOGO}<span>${SITE_NAME}</span></a>
<nav class="site-nav" aria-label="Main">${NAV.map(([h, t]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
<button type="button" class="btn" data-open-account>Create account / Log in</button></nav>
</div></header>
<main id="main"${wide ? '' : ' class="wrap page"'}>
${body}
</main>
<footer class="site-foot"><div class="wrap cols">
<div><p><strong>${SITE_NAME}</strong></p><p>Find places to volunteer or give near you. We link to each nonprofit's own website and never handle donations or sign-ups.</p></div>
<div><p><strong>Causes</strong></p><ul><li><a href="/food.html">Food</a></li><li><a href="/animals.html">Animals</a></li><li><a href="/environment.html">Environment</a></li><li><a href="/children.html">Children</a></li></ul></div>
<div><p><strong>For nonprofits</strong></p><ul><li><a href="/pricing.html">Pricing</a></li><li><a href="/dashboard.html">Sample dashboard</a></li><li><a href="/arizona-issue-01.html">Phoenix Weekly sample issue</a></li></ul></div>
<div><p><strong>About</strong></p><ul><li><a href="/privacy.html">Privacy</a></li><li><a href="/llms.txt">llms.txt</a></li><li><a href="/sitemap.xml">Sitemap</a></li></ul></div>
</div></footer>
<dialog id="account" aria-labelledby="account-title">
<form method="dialog" id="account-form">
<h2 id="account-title">Create account or log in</h2>
<p class="meta">Accounts are a preview in this demo. Nothing you type here is saved or sent.</p>
<div class="field"><label for="acc-name">Name</label><input type="text" id="acc-name" name="name" autocomplete="name"></div>
<div class="field"><label for="acc-email">Email</label><input type="email" id="acc-email" name="email" autocomplete="email" required></div>
<p class="meta" id="account-msg" role="status"></p>
<div class="row"><button class="btn btn-primary" value="create" type="submit">Create account</button><button class="btn" value="login" type="submit">Log in</button><button class="btn-link" value="cancel" type="button" data-close>Close</button></div>
</form>
</dialog>
<script type="module" src="/js/account.js"></script>
${scripts.map((s) => `<script type="module" src="${s}"></script>`).join('\n')}
</body>
</html>
`;
}
