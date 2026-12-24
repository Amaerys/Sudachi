// Small things you know about people ("likes tea"): yours, or kept from your journal in Citrus (people-facts.json, read only). Pure.
// A fact from the journal lands on the one person its name fits. No one fits: they are added, because you wrote the name yourself. Two fit:
// Sudachi asks once and remembers. An edit or a delete there follows here, but never over something you changed or removed here.
// state.facts: id -> { id, who, name, text, date, src: 'citrus' | '', srcText, srcName, at, until?, temp? }   until: the last day it is true; temp: "for now", no day known
//   who: a friend id, a rota key, or '' (not decided)
import { uid, keyOf } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';

const rec = (o) => Object.values(o || {}), txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), DAY = /^\d{4}-\d\d-\d\d$/;
export const nk = (n) => R.bare(String(n || '').replace(/_/g, ' ')).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const ends = (n) => { const w = nk(n).split(' '); return w.length > 2 ? `${w[0]} ${w[w.length - 1]}` : w.join(' '); };
/** Citrus's file → { facts, deleted } or null when it is not one. */
export function clean(raw) {
  if (!raw || raw.kind !== 'people-facts' || !Array.isArray(raw.facts)) return null; const seen = new Set();
  return { facts: raw.facts.slice(0, 3000).filter(f => f && typeof f === 'object').map(f => ({ id: txt(f.id, 40), name: txt(f.name, 60), key: /^(id|name):/.test(f.key || '') ? txt(f.key, 90) : '', text: txt(f.text, 300), date: DAY.test(f.date || '') ? f.date : '' })).filter(f => f.id && f.name && f.text && !seen.has(f.id) && seen.add(f.id)),
    deleted: (Array.isArray(raw.deleted) ? raw.deleted : []).map(x => txt(x, 40)).filter(Boolean) };
}
const byKey = (s, key) => F.friendList(s).find(f => f.rotaKey === key)?.id || key;
/** Everyone a name fits exactly (whole name, nickname, or first and last name): [{ who, name, sub }]. */
export function candidates(s, name) {
  const k = nk(name), fits = (n) => !!n && (nk(n) === k || (k.includes(' ') && ends(n) === k)), out = [], linked = new Set();
  for (const f of F.friendList(s)) { if (f.rotaKey) linked.add(f.rotaKey); if (fits(f.name) || fits(f.nick) || (f.aka || []).some(fits)) out.push({ who: f.id, name: f.name, sub: F.FRIEND_KINDS.find(x => x.id === f.kind)?.label || '' }); }
  for (const p of R.people()) if (!linked.has(p.key) && p.key !== R.meKey() && fits(p.name)) out.push({ who: p.key, name: R.bare(p.name), sub: R.UNIT_LABEL[p.unit] || '' });
  return out;
}
/** Take the journal's facts in. → { state, added: n, people: [names added], changed } */
export function importFacts(s, file) {
  let st = s, added = 0; const people = [], now = Date.now(), put = (f) => { st = { ...st, facts: { ...(st.facts || {}), [f.id]: { ...f, at: now } } }; };
  const place = (f) => {
    if (f.key) return byKey(st, f.key);
    const known = rec(st.facts).find(x => x.who && nk(x.srcName || x.name) === nk(f.name)); if (known) return known.who;   // the same name, decided before
    const c = candidates(st, f.name); if (c.length === 1) return c[0].who; if (c.length > 1) return '';
    const id = `fj-${f.id}`.slice(0, 40); if (st.deleted?.[`friend:${id}`]) return '';
    st = F.addFriend(st, { id, name: R.bare(f.name), kind: 'other', every: 0 }); people.push(R.bare(f.name)); return id;   // the same id on every device, so nobody is added twice
  };
  for (const f of file.facts) {
    const cur = st.facts?.[f.id];
    if (!cur) { if (st.deleted?.[`fact:${f.id}`]) continue; put({ id: f.id, who: place(f), name: f.name, text: f.text, date: f.date || keyOf(new Date()), src: 'citrus', srcText: f.text, srcName: f.name }); added++; continue; }
    if (cur.src !== 'citrus') continue;
    const mine = cur.text !== cur.srcText, next = { ...cur };
    if (f.text !== cur.srcText) { next.srcText = f.text; if (!mine) next.text = f.text; }
    if (nk(f.name) !== nk(cur.srcName)) { next.srcName = f.name; if (!cur.moved) { next.name = f.name; next.who = place(f); } }
    if (JSON.stringify(next) !== JSON.stringify(cur)) put(next);
  }
  // removed in the journal: gone here too, unless you had made it your own
  for (const id of file.deleted) { const cur = st.facts?.[id]; if (cur?.src !== 'citrus') continue; if (cur.text !== cur.srcText || cur.moved) put({ ...cur, src: '' }); else { const facts = { ...st.facts }; delete facts[id]; st = { ...st, facts, deleted: { ...(st.deleted || {}), [`fact:${id}`]: now } }; } }
  return { state: st, added, people, changed: st !== s };
}
const over = (x) => !!x.until && x.until < keyOf(new Date());
/** The facts of a person that hold today: a friend (also by their rota row) or a colleague's rota key. Newest first. */
export const factsOf = (s, who) => allOf(s, who).filter(x => !over(x));
/** What was true for a while and has passed. It stays until you remove it. */
export const pastFacts = (s, who) => allOf(s, who).filter(over);
function allOf(s, who) { const f = s.friends?.[who], ids = new Set([who, f?.rotaKey].filter(Boolean)); return rec(s.facts).filter(x => ids.has(x.who)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at); }
/** The first name that fits more than one person: { name, facts, options } or null. */
export function toAsk(s) { const open = rec(s.facts).filter(f => !f.who).sort((a, b) => a.at - b.at)[0]; if (!open) return null; const k = nk(open.srcName || open.name); return { name: open.name, facts: rec(s.facts).filter(f => !f.who && nk(f.srcName || f.name) === k), options: candidates(s, open.name) }; }
/** You said who it is (a friend id or rota key), or 'new' for someone new. */
export function decide(s, name, who) {
  let st = s, w = who; const k = nk(name), now = Date.now(); if (who === 'new') { w = uid(); st = F.addFriend(st, { id: w, name: R.bare(name), kind: 'other', every: 0 }); }
  const facts = { ...st.facts }; for (const [id, f] of Object.entries(facts)) if (!f.who && nk(f.srcName || f.name) === k) facts[id] = { ...f, who: w, moved: true, at: now }; return { ...st, facts };
}
// until and temp are only written when they say something; ending a "for now" takes both away
const lasts = (f, cur) => { const until = f.until !== undefined ? (DAY.test(f.until) ? f.until : '') : cur.until || '', temp = f.temp !== undefined ? !!f.temp : !!cur.temp; return cur.until || cur.temp || until || temp ? { until, temp: temp || !!until } : {}; };
export function saveFact(s, f) { const text = txt(f.text, 300); if (!text || !f.who) return s; const id = f.id || uid(), cur = s.facts?.[id] || {}; return { ...s, facts: { ...(s.facts || {}), [id]: { src: '', ...cur, id, who: f.who, name: f.name || cur.name || '', text, date: f.date || cur.date || keyOf(new Date()), ...lasts(f, cur), ...(cur.who && cur.who !== f.who ? { moved: true } : {}), at: Date.now() } } }; }
export function deleteFact(s, id) { const facts = { ...(s.facts || {}) }; delete facts[id]; return { ...s, facts, deleted: { ...(s.deleted || {}), [`fact:${id}`]: Date.now() } }; }
