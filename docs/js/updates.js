// A new release takes over quietly: it is fetched and checked in the background (sw.js), and the screen changes to it only when you have
// not touched anything yet, when the app goes to the background, or when you press Refresh. Never while something is open or being typed.
import { toast } from './util.js';

let reg = null, touched = false, going = false, told = false;
const waiting = () => reg?.waiting || null;
/** Is something open that a restart would lose? */
const busy = () => !!document.querySelector('.sheet-bg, .search') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
const go = () => { const w = waiting(); if (w) { going = true; w.postMessage('go'); } };
function ready() {
  if (!waiting() || !navigator.serviceWorker.controller) return;   // the very first install takes over by itself
  if (!touched && !busy()) return go();
  if (!told) { told = true; toast('A new version of Sudachi is ready', '', { ms: 15000, action: { label: 'Refresh', run: go } }); }
}
/** Is this page from an older release than the files beside it? That happens when a release comes in between the page and its first script:
 *  the worker then keeps only its own cache, and this page's name is not among them. Once per release, so that it can never go round. */
async function behind() {
  try {
    const mine = document.querySelector('meta[name="release"]')?.content || '', kept = (await caches.keys()).filter(k => /^clementine-[0-9a-f]{10}$/.test(k));
    if (!mine || !kept.length || kept.includes(`clementine-${mine}`) || sessionStorage.getItem('clementine.behind') === mine) return false;
    sessionStorage.setItem('clementine.behind', mine); return true;
  } catch { return false; }
}
/** opened: this start came with something to show (a link, a shared chat): it is never thrown away by a restart, the new release says so instead. */
export async function startUpdates({ opened = false } = {}) {
  if (opened) touched = true;
  const sw = navigator.serviceWorker; if (!sw?.addEventListener) return; const had = !!sw.controller; let last = Date.now();
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { touched = true; }, { once: true, capture: true, passive: true });
  // the new release may also be let in by the page that was just left (it says so while it goes away): then this one is the old one, and follows
  const follow = () => { if (!had) return; if (going || (!touched && !busy())) return location.reload(); told = true; toast('A new version of Sudachi is ready', '', { ms: 15000, action: { label: 'Refresh', run: () => location.reload() } }); };
  sw.addEventListener('controllerchange', follow); if (had && await behind()) follow();
  try { reg = await sw.register('sw.js'); } catch { return; } if (!reg) return;
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(); }); }); ready();
  reg.update().catch(() => {});   // ask at every start: a browser puts its own look off for minutes when the app is opened often
  document.addEventListener('visibilitychange', () => {
    // "hidden" also comes on the way to the next page, which would then lose its files half way: only when it is still hidden a moment later
    if (document.visibilityState === 'hidden') { setTimeout(() => { if (document.visibilityState === 'hidden' && waiting() && !busy()) go(); }, 1200); return; }
    if (Date.now() - last > 1800000) { last = Date.now(); reg.update().catch(() => {}); }   // left open for hours: look again
  });
}
/** Settings › Check for a new version. → 'new' | 'same' | 'offline' */
export async function checkNow() { if (!reg) return 'offline'; try { await reg.update(); } catch { return 'offline'; } return reg.installing || reg.waiting ? 'new' : 'same'; }
