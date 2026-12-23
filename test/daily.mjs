// The daily loop in a real browser, on a site served the way Cloudflare serves it (308 on /index.html, service worker on):
// the hello card, one tap to WhatsApp that logs itself (with Undo), "did it happen?", a month away, the year turning without a
// rota, opening offline from any address, sharing a contact without it leaving the phone, and erasing the device.
// Made-up people only. Run: node test/daily.mjs
import { chromium, sleep, checker, root } from './helpers.mjs';
import { shifts, state } from './fixture.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';

const { check, bad } = checker(); let offline = false, hang = false; const asked = [];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((q, r) => { if (offline) return q.socket.destroy(); if (hang) return; asked.push(q.url); const u = new URL(q.url, 'http://x'); if (u.pathname === '/index.html') { r.writeHead(308, { Location: '/' + u.search }); return r.end(); }
  const p = path.join(root, u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); }).listen(0);
await new Promise(r => server.on('listening', r)); const url = `http://localhost:${server.address().port}/`, browser = await chromium.launch();
const calm = { ...state, outings: { o1: state.outings.o1 }, polls: {}, wishlist: {}, treats: {}, asks: {}, life: {}, touches: {} };
async function phone({ time, seed = calm, sw = false, sh = shifts, ls = {} }) {
  const ctx = await browser.newContext({ viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true, serviceWorkers: sw ? 'allow' : 'block', timezoneId: 'Asia/Riyadh' }), errors = [], opened = [];
  await ctx.route(/wa\.me|whatsapp/, r => { opened.push(r.request().url()); return r.fulfill({ status: 200, body: 'chat' }); }); await ctx.route(/(googleapis|gstatic|accounts\.google)\.com/, r => r.abort());
  const p = await ctx.newPage(); if (time) await p.clock.install({ time: new Date(time) }); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(([s, r, l]) => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1'); if (s) localStorage.setItem('clementine.state.v1', JSON.stringify(s)); if (r) localStorage.setItem('clementine.shifts', JSON.stringify(r)); for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); }, [seed, sh, ls]);
  await p.goto(url); await p.waitForSelector('#view-today.active'); await sleep(400); return { p, ctx, errors, opened, txt: () => p.locator('#view-today').innerText(), st: () => p.evaluate(() => window.__clementine.store.get()) };
}

console.log('home after a shift');
{ const { p, ctx, errors, opened, txt, st } = await phone({ time: '2026-11-19T21:15:00+03:00' });
  let t = await txt(); check(/SAY HI/i.test(t) && !/overdue/i.test(t), 'one hello, and the word overdue is gone'); check(!/WEEKS? IN A ROW/i.test(t), 'no rings full of zeros');
  check(/your shift is done/.test(t), 'it knows the shift is over'); check(!(await p.locator('nav.tabs button[data-view=plans]').isVisible()), 'no empty Plans tab');
  const line = (await p.locator('.hi-bubble').evaluate(el => el.firstChild.textContent));
  const pop = p.waitForEvent('popup'); await p.click('.nx .btn.primary'); await (await pop).waitForLoadState(); await sleep(1000);
  check(opened.length === 1 && decodeURIComponent(opened[0]).includes(line) && /wa\.me\/9(66|71)5/.test(opened[0]), `WhatsApp opens on the right number with the line (“${line}”)`);
  let s = await st(); check(Object.keys(s.touches).length === 1 && Object.values(s.touches)[0].kind === 'message' && Object.values(s.touches)[0].date === '2026-11-19', 'the tap logged it');
  await p.clock.fastForward(1500); await sleep(200); check(/In touch today/i.test(await txt()), 'Today says so and stops asking');
  check(await p.locator('.toast button:has-text("Undo")').count() === 1, 'Undo is there'); await p.click('.toast button:has-text("Undo")'); await sleep(200); s = await st(); check(!Object.keys(s.touches).length && /SAY HI/i.test(await txt()), 'Undo takes it back');
  const who = await p.locator('.nx-title').first().innerText(); await p.click('.nx button:has-text("Someone else")'); await sleep(150); check(await p.locator('.nx-title').first().innerText() !== who, '“Someone else” changes the person');
  await p.click('.hi-bubble'); await sleep(300); await p.fill('.sheet .hi-text', 'Salam, are you around?'); const pop2 = p.waitForEvent('popup'); await p.click('.sheet .btn.primary'); await pop2; await sleep(300);
  check(decodeURIComponent(opened[1] || '').includes('Salam, are you around?') && (await st()).settings.custom.social.own === 'Salam, are you around?', 'your own wording is sent and remembered');
  check(!errors.length, `no page errors ${errors.slice(0, 2)}`); await ctx.close(); }

console.log('after a month away');
{ const plan = (id, date, what) => ({ id, date, who: ['fa'], what, where: '', rating: 0, notes: '', planned: true, start: 1200, at: 1 });
  const { p, ctx, txt, st } = await phone({ time: '2026-11-19T21:15:00+03:00', seed: { ...calm, outings: { a: plan('a', '2026-10-15', 'Dinner'), b: plan('b', '2026-10-20', 'Padel') } }, ls: { 'clementine.lastOpen': String(+new Date('2026-10-14T10:00:00Z')) } });
  const t = await txt(); check(/Welcome back/.test(t) && (t.match(/happen\?/g) || []).length === 1 && /1 of 2/.test(t), 'welcome back, and one question instead of a pile');
  await p.click('.nd-row button:has-text("No")'); await sleep(200); await p.click('.nd-row button:has-text("Yes")'); await sleep(200); const o = Object.values((await st()).outings); check(o.length === 1 && o[0].what === 'Dinner' && !o[0].planned, 'No takes a plan off, Yes logs it'); await ctx.close(); }

console.log('the year turned and the rota did not');
{ const { p, ctx, txt } = await phone({ time: '2027-01-01T10:00:00+03:00' }); const t = await txt(); check(/rota not in Opus yet/.test(t) && /rota in Opus ends/i.test(t) && !/your day off/.test(t), 'says the rota is missing, never “day off”');
  await p.click('nav.tabs button[data-view=free]'); await sleep(200); check(!(await p.locator('.sg-row.me .sg-cell.all, .sg-row.me .sg-cell.part').count()), 'my own row is not green'); await ctx.close(); }

console.log('offline, sharing, erasing');
{ const { p, ctx, errors } = await phone({ sw: true }); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await sleep(800); asked.length = 0;
  await p.goto(`${url}?title=Someone&text=${encodeURIComponent('BEGIN:VCARD\nFN:Test Person\nTEL:0555987654\nEND:VCARD')}`); await sleep(900); check(/Test Person/.test(await p.locator('.sheet').innerText()), 'a shared contact opens in Sudachi');
  check(!asked.some(u => /555987654|Test|\?/.test(u)), 'and never reaches the server'); check(await p.evaluate(async () => { for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\?|index\.html/.test(r.url.replace(/^https:\/\/fonts.*/, ''))) return false; return true; }), 'or the cache');
  offline = true; for (const u of ['', 'index.html', '?do=birthdays', 'index.html#free']) { await p.goto(url + u).catch(() => {}); await sleep(500); check(await p.locator('section.view.active h1').count() >= 1, `opens offline at /${u}`); } offline = false;
  hang = true; const t0 = Date.now(); await p.goto(url).catch(() => {}); await p.waitForSelector('#view-today .card', { timeout: 15000 }).catch(() => {}); const took = Date.now() - t0; hang = false; check(took < 3500, `weak signal, a server that never answers: Today is there after ${took} ms`);
  await p.goto(url); await sleep(500); await p.click('#btnMore'); await p.click('button:has-text("Erase this device")'); await sleep(200); await p.click('.sheet button.danger'); await sleep(1500);
  check(await p.evaluate(() => Object.keys(window.__clementine.store.get().friends || {}).length) === 0, 'erasing really erases (both copies on the device)'); check(!errors.length, `no page errors ${errors.slice(0, 2)}`); await ctx.close(); }
await browser.close(); server.close(); if (bad()) { console.log(`${bad()} check(s) FAILED`); process.exit(1); } console.log('all good'); process.exit(0);
