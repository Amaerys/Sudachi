// Places and overtime from Opus, the cards on Today, and a state from 1.7 that must come through every step unharmed.
import { readFileSync } from 'node:fs';
globalThis.localStorage = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); }, removeItem(k) { this.m.delete(k); }, key(i) { return [...this.m.keys()][i] ?? null; }, get length() { return this.m.size; } };
const R = await import('../docs/js/roster.js'), F = await import('../docs/js/social.js'), CZ = await import('../docs/js/custom.js'), HUB = await import('../docs/js/hub.js'), L = await import('./lab/seed.js'), CL = await import('../docs/js/claudeloop.js');
let bad = 0, n = 0; const ok = (name, c, x = '') => { n++; if (!c) { bad++; console.log(`✗ ${name}${x !== '' ? `: ${JSON.stringify(x).slice(0, 300)}` : ''}`); } };
const now = new Date(2026, 11, 24, 9, 30), day = (i) => L.plus(now, i), s = L.seed('busy', now), f = (id) => s.friends[id];
R.set(L.shifts(now)); F.setTiming(CZ.custom(s).social);
const boFree = [0, 6].map(i => F.dayState(s, f('bo'), day(i)));
ok('without overtime.json nothing breaks', !R.hasOvertime() && boFree.every(Boolean));
ok('it is not one: refused', !R.setOvertime({ kind: 'x' }) && !R.setOvertime(null) && !R.setOvertime({ kind: 'team-overtime', people: 3 }));
R.setOvertime(L.overtime(now)); ok('read', R.hasOvertime());
{ const x = R.shiftOf('id:3', day(0)); ok('overtime on a day off is work', x.kind === 'work' && x.overtime && x.site === 'Old Fort' && x.icon === 'fort' && x.start === 480 && x.end === 1200, x); ok('…in words', R.whereOf(x, 'gp') === 'Overtime at Old Fort'); const st = F.dayState(s, f('bo'), day(0)); ok('…so they are not free then', st.status === 'work' && st.free !== 'all' && st.windows.every(w => w[0] >= 1200), st); }
{ const x = R.shiftOf('id:4', day(2)); ok('a place without hours: at work, no free time guessed', x.kind === 'work' && x.start === null && F.dayState(s, f('cy'), day(2)).windows.length === 0, x); ok('…and no code in the words', !/ZZ/.test(R.whereOf(x)), R.whereOf(x)); }
{ const x = R.shiftOf('id:2', day(3)); ok('hours that pass midnight', x.overtime ? x.end === 1560 : x.ot && x.end >= 1560, x); }
// an overtime shift on top of a rota shift: one long stretch
{ const j = L.overtime(now), k = Object.keys(R.person('id:2') ? L.shifts(now).roster['id:2'].days : {}).find(d => d > L.key(now)); j.people = { 'id:2': { [k]: 'QX' } }; R.setOvertime(j); const x = R.shiftOf('id:2', k); ok('both on one day', x.ot && x.start <= 480 && x.end >= 1200 && /overtime at Old Fort/.test(R.whereOf(x, 'gp')), x); }
R.setOvertime({ ...L.overtime(now), people: {} }); ok('an empty file clears it', !R.hasOvertime() && !R.shiftOf('id:3', day(0))?.overtime);
// nobody else's overtime leaves this device
R.setOvertime(L.overtime(now)); { const out = JSON.stringify([HUB.buildStatus(s, now), HUB.buildContacts(s, now), HUB.buildFeed(s, now), CL.buildPacket(s, { version: 'x' })]); ok('overtime is in nothing Sudachi publishes', !/Old Fort|Bright City|overtime/i.test(out)); ok('hub builders exist', /friend|birthday|contacts/i.test(out), Object.keys(HUB)); }
// a month that gives a code to another place
{ const j = L.shifts(now), m = L.key(now).slice(0, 7); j.months = { [m]: { D1: { label: 'Day · Upper Office', site: 'Upper Office', type: 'D', start: '08:00', end: '17:00' } } }; j.roster['id:2'].days[L.key(now)] = 'D1'; j.roster['id:7'] = { name: 'Dr Vee Village', unit: 'fsed', days: { [L.key(now)]: 'DV' } }; R.set(j); const x = R.shiftOf('id:2', L.key(now)), v = R.shiftOf('id:7', L.key(now)); ok('this month’s own codes win', x.place === 'upo' && x.end === 1020, x); ok('DV is a village day with hours', v.place === 'upv' && v.start === 480, v); }
{ const j = L.shifts(now, { extras: false }); delete j.months; R.set(j); ok('an older Opus still reads', R.has() && R.shiftOf('id:2', day(0))); }
R.clear(); ok('erased', !R.has() && !R.hasOvertime());
// the cards on Today
{ const c0 = CZ.custom({}).today.cards; ok('a new screen starts calm', c0.order[0] === 'next' && c0.hidden.join() === 'birthdays,together,grid', c0); const old = { settings: { custom: { today: { sections: { hidden: ['week', 'money'] } } } } }; ok('1.7’s hidden week stays hidden', CZ.custom(old).today.cards.hidden.includes('week') && CZ.custom(old).today.sections.hidden.includes('money'));
  let x = CZ.setCards(old, { hidden: ['rings', 'grid'] }); ok('1.7 sees the same choice', CZ.custom(x).today.sections.hidden.join() === 'money,rings', CZ.custom(x).today.sections); x = { settings: { custom: { today: { cards: { order: ['week', 'next', 'zzz'], hidden: ['next', 'zzz'] } } } } }; const c = CZ.custom(x).today.cards; ok('a card made later joins by itself, hidden ones hidden', c.order[0] === 'faces' || c.order.length === CZ.CARDS.length, c); ok('unknown ids go', !c.order.includes('zzz') && c.hidden.includes('grid') && c.hidden.includes('next') && !c.hidden.includes('needs'), c); ok('nothing twice', new Set(c.order).size === c.order.length); }
void readFileSync; console.log(bad ? `FAILED ${bad} of ${n}` : `✓ places: ${n} checks`); process.exit(bad ? 1 : 0);
