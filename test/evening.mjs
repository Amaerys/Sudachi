// Plan my evening (evening.js): the hours between two shifts, who is free, what fits. Invented people, seen from the lab's busy seed.
process.env.TZ = 'Asia/Riyadh';
const m = new Map(); globalThis.localStorage = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
const L = await import('./lab/seed.js'), E = await import('../docs/js/evening.js'), F = await import('../docs/js/social.js'), R = await import('../docs/js/roster.js'), T = await import('../docs/js/together.js');
let bad = 0, n = 0; const ok = (name, c, x = '') => { n++; if (!c) { bad++; console.log(`✗ ${name}`, JSON.stringify(x)?.slice(0, 500)); } };
const now = new Date('2026-12-24T09:30:00+03:00'), s = L.seed('busy', now), day = (i) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; };
R.set(L.shifts(now)); R.setOvertime(L.overtime(now)); const data = { ...T.load(), ...L.together(now)['clementine.together'] };
const all = Array.from({ length: 14 }, (_, i) => ({ i, d: day(i), h: E.hours(s, day(i), { now }) }));
for (const { i, d, h } of all) {
  const me = F.meState(s, d), tm = F.meState(s, day(i + 1));
  if (h.window) { ok(`day ${i}: starts after 17:00 and after work`, h.window[0] >= 1020 && (me.status !== 'work' || h.window[0] >= me.end), [h, me.status, me.end]); if (tm.status === 'work') ok(`day ${i}: nine hours before the next shift`, h.window[1] <= 1440 + tm.start - 540, [h, tm.start]); }
  else ok(`day ${i}: says why there is none`, ['short', 'work', 'busy', 'late', 'unknown'].includes(h.status), h);
  const e = E.evening(s, d, { now, data }); ok(`day ${i}: at most three, one person never twice`, e.ideas.length <= 3 && new Set(e.ideas.filter(x => x.who.length === 1).map(x => x.who[0])).size === e.ideas.filter(x => x.who.length === 1).length, e.ideas);
  for (const x of e.ideas) { ok(`day ${i}: everyone asked is free then`, x.who.every(id => F.dayState(s, s.friends[id], d).windows.some(w => w[0] <= x.window[0] && w[1] >= x.window[1])), [x.who, x.window]); ok(`day ${i}: inside your own hours`, x.window[0] >= h.window[0] && x.window[1] <= h.window[1] && x.window[1] > x.window[0], [x.window, h.window]); ok('no opening hours claimed', !/open/i.test(x.why)); ok('never emoji words', typeof x.icon === 'string'); }
}
const free = all.find(x => x.h.status === 'free'); ok('some evening is free', !!free);
{ const a = E.evening(s, free.d, { now, data }), b = E.evening(s, free.d, { now, data, skip: a.ideas.map(x => x.key) }); ok('others are other ones', !b.ideas.some(x => a.ideas.some(y => y.key === x.key)), [a.ideas.map(x => x.key), b.ideas.map(x => x.key)]);
  ok('at home means at home', E.evening(s, free.d, { now, data, mood: 'home' }).ideas.every(E.isHome)); const o = E.evening(s, free.d, { now, data, mood: 'out' }); ok('out means out, and nothing alone', o.ideas.every(x => !E.isHome(x)) && !o.solo.length); ok('alone: what you are on comes first', /Carry on with Paper Lanterns/.test(a.solo[0]?.what), a.solo); }
{ const late = new Date('2026-12-24T23:40:00+03:00'); ok('late at night nothing is planned any more', !E.evening(s, day(0), { now: late, data }).ideas.length); }
{ const full = E.hours(s, free.d, { now, busy: [[960, 1440]] }); ok('a full calendar is a full evening', full.status !== 'free', full); const nx = E.nextFree(s, day(-1), { now }); ok('the next free evening is found', nx && E.hours(s, nx, { now }).status === 'free'); }
{ // people without known hours are asked, never called free
  const fr = (id, name) => ({ id, name, nick: '', kind: 'other', every: 0, sched: {}, weeklyOff: [], hours: {}, createdAt: +now, at: +now }), only = { ...s, friends: { zz1: fr('zz1', 'Zelda Quill'), zz2: fr('zz2', 'Ingo Fern') }, groups: { germany: { id: 'germany', name: 'Germany', icon: '', members: ['zz2'], at: +now } } };
  const e = E.evening(only, free.d, { now, data }); ok('someone without hours is offered to ask', !e.ideas.length && e.ask.length === 1 && e.ask[0].who[0] === 'zz1' && e.ask[0].what && !e.hello, e); ok('and somebody in Germany is not asked for tonight', !e.ask.some(x => x.who.includes('zz2')));
  ok('inside your own hours', e.ask[0].window[0] >= e.window[0] && e.ask[0].window[1] <= e.window[1]); ok('others moves on', !E.evening(only, free.d, { now, data, skip: ['ask zz1'] }).ask.length);
  const plan = { ...only, outings: { zo1: { id: 'zo1', date: `${free.d.getFullYear()}-${String(free.d.getMonth() + 1).padStart(2, '0')}-${String(free.d.getDate()).padStart(2, '0')}`, who: ['zz1'], what: 'Dinner', planned: true, at: +now } } }; ok('not somebody you already see that day', !E.evening(plan, free.d, { now, data }).ask.length, E.evening(plan, free.d, { now, data }).ask); }
R.set({ ...L.shifts(now), days: {}, roster: {}, me: { name: '', key: '' } }); { const e = E.evening(s, day(0), { now, data }); ok('without a rota it still opens', Array.isArray(e.ideas), e); }
console.log(bad ? `FAILED ${bad} of ${n}` : `✓ evening: ${n} checks`); process.exit(bad ? 1 : 0);
