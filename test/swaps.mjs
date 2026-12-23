// Shifts you took for each other (swaps.js). Invented people.
process.env.TZ = 'Asia/Riyadh';
const m = new Map(); globalThis.localStorage = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
const SW = await import('../docs/js/swaps.js'), F = await import('../docs/js/social.js'), HI = await import('../docs/js/hello.js'), HUB = await import('../docs/js/hub.js');
let bad = 0, n = 0; const ok = (name, c, x = '') => { n++; if (!c) { bad++; console.log(`✗ ${name}`, JSON.stringify(x)?.slice(0, 400)); } };
const now = new Date('2026-12-24T14:00:00+03:00'), fr = (id, name, rotaKey) => ({ id, name, nick: '', kind: 'gp', rotaKey, sched: {}, weeklyOff: [], phone: '0555000111' });
const s = { friends: { ann: fr('ann', 'Ann Able', 'id:2'), bo: fr('bo', 'Bo Baker', 'id:3'), bo2: fr('bo2', 'Bo Bright', '') }, outings: {}, touches: {}, deleted: {}, settings: {} };
const file = { app: 'mandarin', kind: 'swaps', contract: 1, items: [{ date: '2026-12-23', kind: 'got', who: 'id:2' }, { date: '2026-11-02', kind: 'gave', who: 'id:2' }, { date: '2026-12-28', kind: 'swap', name: 'Dr Bo Baker' }, { date: '2026-12-01', kind: 'swap', name: 'Bo' }, { date: 'x', kind: 'got', who: 'id:2' }, { date: '2026-12-02', kind: 'owes', who: 'id:2' }] };
ok('another file is refused', !SW.set({ app: 'x' }) && !SW.set(null)); ok('read', SW.set(file) && SW.load().length === 4, SW.load());
const a = SW.withFriend(s, s.friends.ann), b = SW.withFriend(s, s.friends.bo), c = SW.withFriend(s, s.friends.bo2);
ok('by rota key', a.length === 2 && a[0].date === '2026-12-23', a); ok('by a whole name, and never by one that fits two', b.length === 1 && !c.length, [b, c]);
ok('words', SW.words(a[0], 'Annie', now) === 'Annie took your shift yesterday' && SW.words(a[1], 'Annie', now) === 'You took Annie’s shift on 2 November' && /You two trade shifts on Monday/.test(SW.words(b[0], 'Bo', now)), [SW.words(a[0], 'Annie', now), SW.words(b[0], 'Bo', now)]);
const t = SW.toThank(s, now); ok('a thank you is offered', t?.f.id === 'ann', t); ok('the first line says it', /thank you again for taking my shift yesterday/.test(HI.openers(s, s.friends.ann, now)[0].text), HI.openers(s, s.friends.ann, now)[0]);
ok('not once you wrote', !SW.toThank(F.logTouch(s, { who: ['ann'], kind: 'message', date: '2026-12-24' }, now), now)); ok('not after some days', !SW.toThank(s, new Date('2026-12-29T14:00:00+03:00')));
ok('no debt, no count anywhere', !/owe|debt|\d+ (swap|shift)s/i.test(a.concat(b).map(x => SW.words(x, 'A', now)).join())); ok('never in what others read', !/swap|took your shift/i.test(JSON.stringify([HUB.buildStatus(s, now), HUB.buildContacts(s, now), HUB.buildFeed(s, now)])));
{ // Opus 2.28 gives the rota row and the name together
  SW.set({ ...file, items: [{ date: '2026-12-22', kind: 'swap', who: 'id:3', name: 'Dr. Bo Baker' }, { date: '2026-12-10', kind: 'gave', who: 'id:9', name: 'Dr. Bo Bright' }, { date: '2026-12-09', kind: 'got', who: 'id:8', name: 'Ann Able' }] });
  ok('linked: by the row', SW.withFriend(s, s.friends.bo).length === 1); ok('not linked yet: the whole name finds them', SW.withFriend(s, s.friends.bo2).map(x => x.date).join() === '2026-12-10', SW.withFriend(s, s.friends.bo2)); ok('same name, another row: somebody else', !SW.withFriend(s, s.friends.ann).length);
  SW.set({ ...file, items: [] }); ok('the last one removed in Opus goes here too', !SW.load().length); }
SW.clear(); ok('cleared', !SW.load().length);
console.log(bad ? `FAILED ${bad} of ${n}` : `✓ swaps: ${n} checks`); process.exit(bad ? 1 : 0);
