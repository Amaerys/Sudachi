// Cards about your people: a small thing you saved, and who or when it was. You open them when you feel like it. Nothing is counted,
// nothing is kept about how you did, and nothing ever reminds you to do them. Pure.
import { fromKey, keyOf, startOfDay, MONTHS } from './util.js';
import * as F from './social.js';
import * as K from './facts.js';
import * as L from './life.js';

const day = (k) => { const d = fromKey(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }, low = (t) => t ? t[0].toLowerCase() + t.slice(1) : '';
const since = (k, now) => { const n = Math.round((startOfDay(now) - fromKey(k)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : n < 700 ? `${Math.round(n / 30)} months ago` : `${Math.round(n / 365)} years ago`; };
/** A fact without the name it is about, so the card does not answer itself. */
const masked = (text, f) => { let t = String(text); for (const n of [f.name, f.nick, ...(f.aka || []), F.shortName(f), String(f.name).split(' ')[0]].filter(x => x && x.length > 1)) t = t.replace(new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}])`, 'giu'), '$1…'); return t.trim(); };
/** Every card there is for these people: [{ id, who, kind: 'who' | 'what', ask, answer }]. `who` cards show a fact and ask whose it is. */
export function cards(s, people = F.friendList(s), now = new Date()) {
  const out = [], today = keyOf(now);
  for (const f of people) {
    const n = F.shortName(f), add = (id, ask, answer, kind = 'what') => { if (answer) out.push({ id: `${f.id}:${id}`, who: f.id, kind, ask, answer }); };
    for (const x of K.factsOf(s, f.id)) { const t = masked(x.text, f); if (t.replace(/[^\p{L}\p{N}]/gu, '').length > 3) add(`f${x.id}`, `“${t}”`, n, 'who'); }
    if (f.birthday) { const b = f.birthday.slice(-5); add('bday', `When is ${n}’s birthday?`, day(`2024-${b}`)); }
    for (const [i, d] of (f.dates || []).entries()) if (d.label && d.date) add(`d${i}`, `${n}: ${low(d.label)}, when?`, day(`2024-${d.date.slice(-5)}`));
    if (f.food) add('food', `You cook for ${n}. What should you know?`, f.food);
    if (f.met) add('met', `How did you and ${n} meet?`, f.met);
    if (f.place) add('place', `Where does ${n} live?`, f.place);
    const life = L.lifeList(s, f.id)[0]; if (life) add('life', `What changed for ${n} lately?`, `${L.lifeLabel(life)}, ${since(life.date, now)}`);
    const o = F.outingList(s).find(x => !x.planned && x.date <= today && x.who.includes(f.id) && (x.what || x.where)); if (o) add('last', `What did you last do with ${n}?`, `${[o.what || 'Met up', o.where].filter(Boolean).join(', ')}, ${since(o.date, now)}`);
    const gift = (f.gifts || []).find(g => g.done); if (gift) add('gift', `What did you give ${n} last?`, gift.text);
  }
  return out;
}
/** A round: `n` cards in a mixed order, never the same person twice in a row when it can be helped. */
export function round(all, n = 10, rnd = Math.random) {
  const pool = all.map(c => ({ c, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.c), out = [];
  while (pool.length && out.length < n) { const i = Math.max(0, pool.findIndex(c => c.who !== out[out.length - 1]?.who)); out.push(pool.splice(i, 1)[0]); } return out;
}
