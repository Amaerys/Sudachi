// Sudachi service worker: precached app shell, network-first with a short timeout, Google Fonts cached for offline.
const CACHE = 'clementine-af8cb3bbb2';
const FONTS = 'clementine-fonts-v1';   // kept across releases: font files are immutable, no need to fetch them again
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Manrope:wght@500;600;700;800&family=Pixelify+Sans:wght@500;700&family=Source+Sans+3:wght@400;600;700&family=JetBrains+Mono:wght@500&display=swap';   // the same address as in index.html, or the headings have no font offline
// Without these the app cannot start offline: install fails (and the old worker stays) if one is missing.
// The page is cached as ./ only, never as index.html: Cloudflare answers /index.html with a redirect (308) to /, and a cached redirect
// cannot open the app offline ("Response served by service worker has redirections").
const CORE = ['./', './css/app.css', './js/app.js', './js/util.js', './manifest.webmanifest'];
// Everything else in docs/js (scripts-bump.sh writes it from the folder). Fetched one by one so a
// file that was renamed or merged away does not block the install; it just is not cached.
const JS = ['avatar','backup-check','board','card','claudeloop','cloudparts','custom','devstore','extras','facts-ui','facts','fold','gamepad','google','grid-ui','hello','hint','hold','hub','icons','intake-ui','intake','keep','life-ui','life','loop-ui','menu','migrate','people-ui','person-ui','places','plans-ui','quiet','recall','roster','shift-ui','social-ui','social','store-alerts','store','today-ui','together-ui','together'];
const ASSETS = [...JS.map(f => `./js/${f}.js`), './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png'];
const NET_TIMEOUT = 1500;   // on weak signal ("lie-fi") serve the cached copy after 1.5 s instead of hanging on the fetch
let weakUntil = 0;          // one file had to wait that long: the rest of this start comes from the cache at once (the page, its script and its modules used to wait one after the other)

const isApp = (u) => /^(index\.html)?$/.test(u.pathname.slice(new URL('./', self.location.href).pathname.length));
const isFont = (u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

// Fonts: fetch the stylesheet (Google returns the right formats for this browser), cache it, and precache the latin
// font files it names; other subsets (cyrillic, greek…) are cached the first time a page needs them. Best effort: never fails the install.
async function cacheFonts() {
  try {
    const c = await caches.open(FONTS), res = await fetch(FONT_CSS, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return; await c.put(FONT_CSS, res.clone());
    const css = await res.text(), urls = [];
    for (const m of css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{[^}]*?url\(([^)]+)\)/g)) if (m[1] === 'latin') urls.push(m[2].replace(/['"]/g, ''));
    if (!urls.length) for (const m of css.matchAll(/url\(([^)]+)\)/g)) urls.push(m[1].replace(/['"]/g, ''));   // no subset comments: take all
    await Promise.all([...new Set(urls)].map(async u => { if (!(await c.match(u))) { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await c.put(u, r); } }));
  } catch { /* offline at install time: fonts get cached on first online use instead */ }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    await Promise.all(ASSETS.map(u => c.add(u).catch(() => {})));
    await cacheFonts();
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

// Fonts: cache first (they never change at a given URL); the stylesheet is refreshed in the background so a new font version arrives next time.
async function fontResponse(req) {
  const c = await caches.open(FONTS), hit = await c.match(req, { ignoreVary: true });
  const get = () => fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; });
  if (hit) { if (new URL(req.url).hostname === 'fonts.googleapis.com') get().catch(() => {}); return hit; }
  return get().catch(() => Response.error());
}

// Network first so a new release shows up at once; the cache is the offline (or slow-network) fallback.
// Only successful same-origin GETs are cached; only page navigations fall back to the app shell.
async function shellResponse(e) {
  // Opening the app, whatever the address says (/index.html from an older install, ?do=…, or a contact shared to Sudachi): always the
  // one page ./, asked for without the query. So what you share to Sudachi (a name, a number) never reaches a server or the cache.
  const page = e.request.mode === 'navigate' && isApp(new URL(e.request.url)), req = page ? new Request('./') : e.request;
  const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : undefined));
  let saved, answered = false; const net = fetch(req).then(r => {
    answered = true;
    if (r.ok && r.type === 'basic' && !r.redirected) { const copy = r.clone(); saved = caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  });
  // keep the worker alive until a late network answer has refreshed the cache, even after the cached copy was served
  e.waitUntil(net.then(() => saved, () => { answered = true; }).catch(() => {}));
  // race the network against a timer; on timeout use the cache if it has the file, otherwise keep waiting for the network
  if (Date.now() < weakUntil) { const r = await cached(); if (r) return r; }
  const slow = new Promise(res => setTimeout(res, NET_TIMEOUT)).then(cached).then(r => { if (r && !answered) weakUntil = Date.now() + 15000; return r; });
  try {
    return await Promise.race([net, slow.then(r => r || net)]);
  } catch {
    return (await cached()) || Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (isFont(url)) return e.respondWith(fontResponse(req));
  if (url.origin !== location.origin) return;   // Google APIs, sign-in: straight to the network
  e.respondWith(shellResponse(e));
});
