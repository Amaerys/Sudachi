// Sudachi service worker: the app starts from this device, at once and whole. A release is fetched in the background, checked file by
// file against the list below, and takes over only when all of it is here: a start never mixes two releases (in the minute after a deploy
// Cloudflare may still answer with old files beside new ones; until 1.10.0 that gave an empty screen).
const CACHE = 'clementine-8172ffa858';
const FONTS = 'clementine-fonts-v1';   // kept across releases: font files are immutable, no need to fetch them again
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Manrope:wght@500;600;700;800&family=Pixelify+Sans:wght@500;700&family=Source+Sans+3:wght@400;600;700&family=JetBrains+Mono:wght@500&display=swap';   // the same address as in index.html, or the headings have no font offline
// Every file of the app and the start of its SHA-256 (scripts-bump.sh writes this line). The page is ./ and never index.html: Cloudflare
// answers /index.html with a redirect (308) to /, and a cached redirect cannot open the app offline. It has no sum, because a proxy may add to it; it must carry the release's name instead.
const FILES = { './': 'has:content="8172ffa858"', './css/app.css': '252be4b622f1922c', './js/app.js': 'd39ea1f6f0b36c89', './js/art.js': '5ae93c7f3f1e0fb8', './js/avatar.js': 'e475c78497a528ea', './js/backup-check.js': 'e393160089c2aba7', './js/board.js': 'ffa6cf6c87035567', './js/card.js': '948ed744d13c7f3d', './js/chat-ui.js': 'dd189c1e94a14a9c', './js/chat.js': '3d715689c0126776', './js/claudeloop.js': '79483e8ebf9506e6', './js/cloudparts.js': '9a3e129f2e6ebef1', './js/custom.js': '9f4b9f3b1b64ce2e', './js/devstore.js': '74d983e2c902a0ed', './js/evening-ui.js': 'c01191eac7eabb76', './js/evening.js': '33b37c9f4235bf11', './js/extras.js': '483802b60eff6266', './js/facts-ui.js': '2afc81200f4035ea', './js/facts.js': '6c01b9e4badea4d7', './js/feedback.js': '667c025658a58148', './js/fold.js': '1c6cef0f46ae7f53', './js/gamepad.js': '07766b4bfe97092b', './js/germany-ui.js': '8b7abb31fed4d4ae', './js/google.js': '9581e4f3ca047e3e', './js/grid-ui.js': '3ed029b6d8dc8958', './js/hello.js': '404e75a9f534e07d', './js/hint.js': 'aa12c75c2f924fc2', './js/hold.js': '12343ecc5089ff3a', './js/hub.js': '22ea28dee205ebeb', './js/icons.js': '25959f3027cb6163', './js/inbox.js': '48fb4cfe6fe34e08', './js/intake-ui.js': 'cc842ac55b19a722', './js/intake.js': 'd5ecf8a3f4fc6b5d', './js/keep.js': 'd36b0f6bee952ad7', './js/life-ui.js': '39b88e0a5d9acd73', './js/life.js': 'c2d1c034abd99a91', './js/line-ui.js': '314e8155cb8fb615', './js/line.js': '28cdb00e885c7314', './js/logoplay.js': '75d41ffc162bad70', './js/loop-ui.js': '63d9db8717277341', './js/menu.js': 'e27bdecf81f2f1ff', './js/migrate.js': '876379b95050d3c8', './js/people-ui.js': '1d7d2e05dfe66ce2', './js/person-ui.js': '57454b9c70c9a29e', './js/photos.js': '5281c37675d087e2', './js/places.js': 'd9b1e2e50508b68a', './js/plans-ui.js': '890841af341302ce', './js/quiet.js': '25d0aa0385c4a6a0', './js/recall.js': 'fa6eddb6ca6a7344', './js/roster.js': '9d6fa5e677a13556', './js/seventies.js': 'ac6558a69c756891', './js/shift-ui.js': 'a003d43023836555', './js/social-ui.js': '079b0fa90caf0510', './js/social.js': 'd84bd659b7bd28d5', './js/store-alerts.js': '928fbd5acd85d5b3', './js/store.js': '63305c32b7be096f', './js/story-ui.js': '755fa3bf2316ef99', './js/story.js': 'fb430ba9684dbb41', './js/swaps.js': 'cc6cde5d04a46147', './js/syncsign.js': 'a80be6493abc0e82', './js/today-ui.js': '88f9fafeb1d83474', './js/together-ui.js': 'c710a61cec63bee9', './js/together.js': '3e37b2774d539e9c', './js/typing.js': 'fca2cc5729bd3552', './js/updates.js': '4857c76950a63675', './js/util.js': '9ee231f0c6149baf', './js/zip.js': '3bbb4e0dec3ab72e', './icons/icon-192.png': '8e1aabe5c935c67e', './icons/icon-512-maskable.png': '1db5f4ffec5639eb', './icons/icon-512.png': 'a8b93f68227408e2', './icons/icon.svg': '3fe86e78eb207397', './manifest.webmanifest': '678458bc13260726' };
const TRIES = 6, PAUSE = 1500;
const here = new URL('./', self.location.href), keyOf = (url) => './' + new URL(url, here).pathname.slice(here.pathname.length);
const isApp = (u) => /^\.\/(index\.html)?$/.test(keyOf(u.href));
const isFont = (u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
const sum = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
// a sum, or 'has:…': words that must be in it (the page carries its release in a meta line)
const right = async (res, want) => !want || (want.startsWith('has:') ? (await res.clone().text()).includes(want.slice(4)) : (await sum(await res.clone().arrayBuffer())) === want);

/** One file of this release: from an older cache when it did not change, else from the network, again and again until it is the right one. */
async function get(url, want, old) {
  if (want) for (const c of old) { const r = await c.match(url); if (r && await right(r, want)) return r; }
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok && !r.redirected && await right(r, want)) return r; } catch {}
    if (i + 1 >= TRIES) throw new Error(`This release is not complete yet: ${url}`);
    await new Promise(res => setTimeout(res, PAUSE * (i + 1)));
  }
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const names = (await caches.keys()).filter(k => k.startsWith('clementine-') && k !== FONTS && k !== SHARED && k !== CACHE), old = await Promise.all(names.map(k => caches.open(k)));
    const all = await Promise.all(Object.entries(FILES).map(async ([url, want]) => [url, await get(url, want, old)]));   // one that is missing: the install fails, the old release stays, and the next start tries again
    const c = await caches.open(CACHE); for (const [url, r] of all) await c.put(url, r);
    await cacheFonts();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('clementine-') && k !== CACHE && k !== FONTS && k !== SHARED).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// The open page says when: it has finished starting and nothing is being typed (updates.js).
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

// Fonts: fetch the stylesheet (Google returns the right formats for this browser), cache it, and precache the latin
// font files it names; other subsets are cached the first time a page needs them. Best effort: never fails the install.
async function cacheFonts() {
  try {
    const c = await caches.open(FONTS), res = await fetch(FONT_CSS, { mode: 'cors', credentials: 'omit' }); if (!res.ok) return;
    await c.put(FONT_CSS, res.clone()); const css = await res.text(), urls = [];
    for (const m of css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{[^}]*?url\(([^)]+)\)/g)) if (m[1] === 'latin') urls.push(m[2].replace(/['"]/g, ''));
    if (!urls.length) for (const m of css.matchAll(/url\(([^)]+)\)/g)) urls.push(m[1].replace(/['"]/g, ''));   // no subset comments: take all
    await Promise.all([...new Set(urls)].map(async u => { if (!(await c.match(u))) { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await c.put(u, r); } }));
  } catch { /* offline at install time: fonts get cached on first online use instead */ }
}
// Fonts: cache first (they never change at a given URL); the stylesheet is refreshed in the background so a new font version arrives next time.
async function fontResponse(req) {
  const c = await caches.open(FONTS), hit = await c.match(req, { ignoreVary: true });
  const fromNet = () => fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; });
  if (hit) { if (new URL(req.url).hostname === 'fonts.googleapis.com') fromNet().catch(() => {}); return hit; }
  return fromNet().catch(() => Response.error());
}
// The app itself: this release's files from this device; the network only when one is gone. Whatever the address says (?do=…, a contact
// shared to Sudachi), the page is asked for without its query, so a shared name or number never reaches a server.
async function shellResponse(key) {
  const c = await caches.open(CACHE), hit = await c.match(key); if (hit) return hit;
  try { const r = await fetch(new Request(key)); if (r.ok && !r.redirected && await right(r, FILES[key])) await c.put(key, r.clone()); return r; } catch { return Response.error(); }
}
// Something shared to Sudachi (a chat, a file, a place, a contact): taken here, before anything reaches a server, put aside for the page
// that opens next (app.js, takeShared), which removes it at once.
const SHARED = 'clementine-shared';
async function takeShare(req) {
  try {
    const form = await req.formData(), c = await caches.open(SHARED), files = form.getAll('files').filter(f => f && typeof f === 'object' && f.size), pick = files.find(f => /\.(txt|zip|json|vcf)$/i.test(f.name || '')) || files[0];
    await c.put('./shared-info', new Response(JSON.stringify({ title: String(form.get('title') || ''), text: String(form.get('text') || ''), url: String(form.get('url') || ''), file: pick ? pick.name || 'shared' : '' })));
    if (pick) await c.put('./shared-file', new Response(pick));
  } catch { /* the page then opens as usual */ }
  return Response.redirect(new URL('./?do=shared', here).href, 303);
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url); if (req.method === 'POST' && url.origin === location.origin && keyOf(req.url) === './share') return e.respondWith(takeShare(req)); if (req.method !== 'GET') return;
  if (isFont(url)) return e.respondWith(fontResponse(req));
  if (url.origin !== location.origin) return;   // Google APIs, sign-in: straight to the network
  const key = req.mode === 'navigate' && isApp(url) ? './' : keyOf(req.url); if (key in FILES) e.respondWith(shellResponse(key));
});
