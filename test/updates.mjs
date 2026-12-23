// When a new release takes over (updates.js): a start that nobody touched follows at once, also when the page before it let the release in.
import { createRequire } from 'node:module';
const { JSDOM } = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/x.js')('jsdom');
let bad = 0, n = 0; const ok = (name, c, x = '') => { n++; if (!c) { bad++; console.log(`✗ ${name}`, x); } }, tick = () => new Promise(r => setTimeout(r, 20));
async function world({ waiting = null, controller = {}, opened = false, page = '', kept = [] } = {}) {
  const dom = new JSDOM(`<!DOCTYPE html><meta name="release" content="${page}"><body><div id="toasts"></div></body>`, { url: 'https://example.org/' }), w = dom.window, sw = new EventTarget(), reg = new EventTarget(), log = { reloads: 0, updates: 0, asked: [] };
  Object.assign(reg, { waiting: waiting && { postMessage: (m) => log.asked.push(m) }, installing: null, update: async () => { log.updates++; } }); Object.assign(sw, { controller, register: async () => reg });
  const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  set('caches', { keys: async () => kept }); set('sessionStorage', w.sessionStorage); set('window', w); set('document', w.document); set('navigator', { serviceWorker: sw }); set('location', { reload: () => { log.reloads++; } }); set('addEventListener', w.addEventListener.bind(w)); set('localStorage', w.localStorage); set('Node', w.Node); set('HTMLElement', w.HTMLElement); set('SVGElement', w.SVGElement); set('matchMedia', () => ({ matches: false })); set('requestAnimationFrame', (f) => setTimeout(f, 0));
  const U = await import(`../docs/js/updates.js?${n}${Math.random()}`); await U.startUpdates({ opened }); await tick();
  return { log, reg, sw, w, U, touch: () => w.dispatchEvent(new w.Event('pointerdown')) };
}
{ const x = await world(); ok('every start asks for a new release', x.log.updates === 1, x.log); ok('nothing new, nothing happens', !x.log.reloads && !x.log.asked.length); }
{ const x = await world({ waiting: true }); ok('one that waits is let in at a start', x.log.asked.join() === 'go'); x.sw.dispatchEvent(new Event('controllerchange')); ok('and the page starts with it', x.log.reloads === 1); }
{ const x = await world(); x.sw.dispatchEvent(new Event('controllerchange')); ok('let in by the page before this one: this page follows', x.log.reloads === 1); }
{ const x = await world(); x.touch(); x.sw.dispatchEvent(new Event('controllerchange')); await tick(); ok('in use: it only says so', !x.log.reloads && /new version/.test(x.w.document.body.textContent), x.w.document.body.textContent); }
{ const x = await world(); x.w.document.body.append(Object.assign(x.w.document.createElement('div'), { className: 'sheet-bg' })); x.sw.dispatchEvent(new Event('controllerchange')); ok('something is open: no restart', !x.log.reloads); }
{ const x = await world({ controller: null }); x.sw.dispatchEvent(new Event('controllerchange')); ok('the first install needs no restart', !x.log.reloads); }
{ const x = await world({ waiting: true, opened: true }); ok('opened by a link or a shared chat while a release waits: nothing is let in, it says so', !x.log.asked.length && /new version/.test(x.w.document.body.textContent)); x.sw.dispatchEvent(new Event('controllerchange')); ok('…and no restart either', !x.log.reloads); }
{ const hide = (x, v) => { Object.defineProperty(x.w.document, 'visibilityState', { value: v, configurable: true }); x.w.document.dispatchEvent(new x.w.Event('visibilitychange')); }, wait = (ms) => new Promise(r => setTimeout(r, ms));
  const x = await world({ waiting: true, opened: true }); hide(x, 'hidden'); await wait(60); ok('left for a moment: nothing is let in yet', !x.log.asked.length); hide(x, 'visible'); await wait(1300); ok('back within a second: still nothing', !x.log.asked.length);
  hide(x, 'hidden'); await wait(1300); ok('still in the background: the release comes in', x.log.asked.join() === 'go', x.log.asked); }
{ const A = 'aaaaaaaaaa', B = 'bbbbbbbbbb', c = (...r) => ['clementine-fonts-v1', 'clementine-shared', ...r.map(x => `clementine-${x}`)];
  const x = await world({ page: A, kept: c(B) }); ok('a page older than its files starts again', x.log.reloads === 1, x.log); await x.U.startUpdates(); await tick(); ok('once, never round and round', x.log.reloads === 1, x.log);
  ok('the same release: nothing', !(await world({ page: B, kept: c(B) })).log.reloads); ok('a new one only waiting beside it: nothing', !(await world({ page: A, kept: c(A, B) })).log.reloads);
  ok('before the first install: nothing', !(await world({ page: A, kept: c(), controller: null })).log.reloads); const y = await world({ page: A, kept: c(B), opened: true }); ok('opened by a link: it only says so', !y.log.reloads && /new version/.test(y.w.document.body.textContent)); }
console.log(bad ? `FAILED ${bad} of ${n}` : `✓ updates: ${n} checks`); process.exit(bad ? 1 : 0);
