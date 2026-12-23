// Small facts about people, some from the journal in Citrus. Made-up names only.
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const K = await import('../docs/js/facts.js'), F = await import('../docs/js/social.js'), R = await import('../docs/js/roster.js'), ST = await import('../docs/js/store.js');
let fails = 0; const t = (n, f) => { try { f(); console.log('  ✓', n); } catch (e) { fails++; console.log('  ✗', n, '\n    ', e.message); } };
R.set({ app: 'mandarin', me: { key: 'id:1', name: 'Dr Test Me' }, days: [], legend: {}, roster: { 'id:1': { name: 'Dr Test Me', unit: 'gp', days: {} }, 'id:2': { name: 'Dr. Lina Mid Alpha', unit: 'gp', days: {} }, 'id:3': { name: 'Dr. Omar Beta', unit: 'gp', days: {} }, 'id:4': { name: 'Omar Beta', unit: 'nurse', days: {} } } }, { keep: false });
const base = () => F.addFriend({ friends: {}, facts: {}, deleted: {} }, { id: 'f1', name: 'Sara Demo', nick: 'Susu', kind: 'other' });
const file = (facts, deleted = []) => K.clean({ kind: 'people-facts', facts, deleted });
t('each fact lands on the one person it fits; a new name is added; two that fit are asked', () => {
  const r = K.importFacts(base(), file([{ id: 'a', name: 'susu', text: 'likes tea', date: '2026-12-20' }, { id: 'b', name: 'Lina Alpha', text: 'has a cat' }, { id: 'c', name: 'Omar Beta', text: 'new baby' }, { id: 'd', name: 'Zed New', text: 'met at the gym' }, { id: 'e', name: 'Whoever', key: 'id:3', text: 'by key' }])), f = r.state.facts;
  assert.deepEqual([f.a.who, f.b.who, f.c.who, f.d.who, f.e.who], ['f1', 'id:2', '', 'fj-d', 'id:3']); assert.deepEqual(r.people, ['Zed New']); assert.equal(r.added, 5);
  const q = K.toAsk(r.state); assert.equal(q.options.length, 2); const s2 = K.decide(r.state, q.name, 'id:4'); assert.equal(K.toAsk(s2), null); assert.equal(K.importFacts(s2, file([{ id: 'g', name: 'Omar Beta', text: 'left handed' }])).state.facts.g.who, 'id:4');
});
t('the same file again changes nothing', () => { const x = file([{ id: 'a', name: 'Susu', text: 'likes tea' }, { id: 'd', name: 'Zed New', text: 'gym' }]), r = K.importFacts(base(), x), r2 = K.importFacts(r.state, x); assert.equal(r2.changed, false); assert.equal(Object.keys(r2.state.friends).length, 2); });
t('an edit there follows; an edit here stays; a delete there follows unless you made it yours; a delete here stays', () => {
  let s = K.importFacts(base(), file([{ id: 'a', name: 'Susu', text: 'tea' }, { id: 'b', name: 'Susu', text: 'cats' }, { id: 'c', name: 'Susu', text: 'dogs' }])).state;
  s = K.importFacts(s, file([{ id: 'a', name: 'Susu', text: 'green tea' }])).state; assert.equal(s.facts.a.text, 'green tea'); assert.ok(s.facts.b);   // missing from the file is not a delete
  s = K.saveFact(s, { ...s.facts.b, text: 'two cats' }); s = K.importFacts(s, file([{ id: 'b', name: 'Susu', text: 'three cats' }])).state; assert.equal(s.facts.b.text, 'two cats');
  s = K.importFacts(s, file([], ['a', 'b'])).state; assert.ok(!s.facts.a && s.facts.b.text === 'two cats' && s.facts.b.src === ''); s = K.deleteFact(s, 'c'); s = K.importFacts(s, file([{ id: 'c', name: 'Susu', text: 'dogs' }])).state; assert.ok(!s.facts.c);
});
t('a corrected name moves the fact, a removed person does not come back', () => {
  let s = K.importFacts(base(), file([{ id: 'd', name: 'Zed New', text: 'gym' }])).state; s = K.importFacts(s, file([{ id: 'd', name: 'Sara Demo', text: 'gym' }])).state; assert.equal(s.facts.d.who, 'f1');
  s = K.importFacts(s, file([{ id: 'z', name: 'Zed New', text: 'x' }])).state; s = F.deleteFriend(s, s.facts.z.who); assert.ok(!s.facts.z); s = K.importFacts(s, file([{ id: 'z', name: 'Zed New', text: 'x' }])).state; assert.ok(!s.facts.z);
});
t('two devices merge; anything that is not the file is refused', () => { const a = { ...base(), updatedAt: 1 }, x = file([{ id: 'd', name: 'Zed New', text: 'gym' }]), m = ST.mergeStates(K.importFacts(a, x).state, K.importFacts(a, x).state); assert.equal(Object.keys(m.facts).length, 1); assert.equal(Object.values(m.friends).filter(f => f.name === 'Zed New').length, 1); assert.equal(K.clean({ facts: [] }), null); });
console.log(fails ? `${fails} FAILED` : 'facts: all passed'); process.exit(fails ? 1 : 0);
