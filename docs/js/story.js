// Your story with someone (pure): what you did, what happened to them, gifts, visits, shifts you took for each other and photos, by year,
// the newest first, and at the end how it began. Calls and messages stay out, and nothing is counted.
import { keyOf } from './util.js';
import * as F from './social.js';
import * as L from './life.js';
import * as SW from './swaps.js';
import { picsWith, picsOfOuting } from './photos.js';

/** → { years: [{ year, list: [{ date, kind, title, sub, note, rec, pics: [records] }] }], pics, since, met, ahead } */
export function story(s, f, now = new Date()) {
  const today = keyOf(now), name = F.shortName(f), pics = picsWith(s, f.id), used = new Set(), list = [];
  for (const o of F.outingList(s)) {
    if (!o.who.includes(f.id) || o.planned || o.date > today) continue; const p = picsOfOuting(s, o.id); p.forEach(x => used.add(x.id));
    const others = o.who.filter(x => x !== f.id).map(x => s.friends?.[x] ? F.shortName(s.friends[x]) : o.gone?.[x] || '').filter(Boolean);
    list.push({ date: o.date, kind: 'outing', title: o.what || 'Meet-up', sub: [o.where, others.length ? `with ${others.join(', ')}` : '', o.rating ? '★'.repeat(o.rating) : ''].filter(Boolean).join(' · '), note: o.notes || '', rec: o, pics: p });
  }
  for (const t of F.touchList(s)) if (t.who.includes(f.id) && ['visit', 'gift'].includes(t.kind)) list.push({ date: t.date, kind: t.kind, title: t.kind === 'gift' ? 'A gift' : 'A visit', sub: '', note: t.note || '', rec: t, pics: [] });
  for (const l of L.lifeList(s, f.id)) if (l.date && l.date <= today) list.push({ date: l.date, kind: 'life', title: L.lifeLabel(l), sub: '', note: '', rec: l, pics: [] });
  for (const x of SW.withFriend(s, f)) if (x.date <= today) list.push({ date: x.date, kind: 'shift', title: x.kind === 'got' ? `${name} took your shift` : x.kind === 'gave' ? `You took ${name}’s shift` : 'You traded shifts', sub: '', note: '', rec: x, pics: [] });
  // photos of a day with nothing else written down stand on their own, one entry a day
  const loose = new Map(); for (const p of pics) if (!used.has(p.id)) (loose.get(p.date) || loose.set(p.date, []).get(p.date)).push(p);
  for (const [date, l] of loose) { const same = list.find(e => e.date === date && e.kind !== 'shift'); if (same) same.pics.push(...l); else list.push({ date, kind: 'photo', title: '', sub: '', note: '', rec: null, pics: l }); }
  list.sort((a, b) => b.date.localeCompare(a.date)); const years = []; for (const e of list) { const y = e.date.slice(0, 4); if (years.at(-1)?.year !== y) years.push({ year: y, list: [] }); years.at(-1).list.push(e); }
  const ahead = F.outingList(s).filter(o => o.planned && o.who.includes(f.id) && o.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  return { years, pics, since: list.length ? list[list.length - 1].date : '', met: f.met || '', ahead };
}
/** The outing a photo of that day belongs to: with them, that day, and only one. */
export function outingOn(s, who, date) { const l = F.outingList(s).filter(o => !o.planned && o.date === date && who.some(w => o.who.includes(w))); return l.length === 1 ? l[0].id : ''; }
