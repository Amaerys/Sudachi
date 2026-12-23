// Plan my evening (pure): the hours you really have after your shift and before the next one, who is free in them, and one thing to do
// with each, only from what is saved here, in MyLibrary and in Zest. It never says that a place is open: nobody here knows that.
import { keyOf, addDays, startOfDay } from './util.js';
import * as F from './social.js';
import * as T from './together.js';
import * as HI from './hello.js';

const H = 60, DUSK = 17 * H, REST = 9 * H, LEAST = 75, round = (m) => Math.ceil(m / 15) * 15;
const cut = (wins, a, b) => wins.map(([x, y]) => [Math.max(x, a), Math.min(y, b)]).filter(([x, y]) => y - x >= LEAST).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] || null;
/** At home, or going out? */
export const isHome = (x) => x.icon === '🍳' || /^(Watch|Play|Listen to|Talk about|Cook|Start|Carry on with) /.test(x.what);

/** Your evening on `date`: { status: 'free' | 'short' (between two shifts) | 'work' | 'busy' | 'late' | 'unknown', window, homeBy (when the next shift says so), next (its start), after (a shift that day) } */
export function hours(s, date, { now = new Date(), busy = [] } = {}) {
  const me = F.meState(s, date, busy), tm = F.meState(s, addDays(date, 1), []), late = F.timing().late, next = tm.status === 'work' && tm.start != null ? tm.start : null, bed = next != null ? H * 24 + next - REST : Infinity, end = Math.min(late, bed);
  const all = cut(me.windows, DUSK, end), window = all && cut(F.clipToNow(me.windows, date, now, undefined, 30), DUSK, end), base = { homeBy: bed < late ? bed : null, next, after: me.status === 'work' && me.start != null && me.start < DUSK };
  if (window) return { ...base, status: 'free', window: [round(window[0]), window[1]] }; if (me.status === 'unknown') return { ...base, status: 'unknown', window: null };
  if (!all && me.status === 'work' && me.end != null && me.end <= 22 * H && next != null) return { ...base, status: 'short', window: null, until: me.end };   // between two shifts: rest first
  return { ...base, status: all ? 'late' : me.status === 'work' && (me.end > 20 * H || me.start >= DUSK) ? 'work' : 'busy', window: null, until: me.status === 'work' ? me.end : null };
}
/** The next evening with time in it, after `date`. */
export function nextFree(s, date, { now = new Date(), busyOf = () => [] } = {}) { for (let i = 1; i <= 14; i++) { const d = addDays(startOfDay(date), i); if (hours(s, d, { now, busy: busyOf(d) }).status === 'free') return d; } return null; }

/** Up to three evenings with people, and what you could do alone. mood: '' | 'out' | 'home'. skip: keys already shown (Others). */
export function evening(s, date, { now = new Date(), busyOf = () => [], mood = '', skip = [], data = T.load() } = {}) {
  const h = hours(s, date, { now, busy: busyOf(date) }), seen = new Set(skip), out = { ...h, ideas: [], ask: [], solo: [], hello: null, easy: h.after || h.homeBy != null };
  const today = keyOf(date) === keyOf(now), fits = (x) => !mood || (mood === 'home') === isHome(x), lean = (x) => isHome(x) === out.easy ? 4 : 0;
  // alone: what you are on, what is on your list, a dish you like
  const solo = [...data.media.filter(m => m.state === 'now').map(m => ({ icon: '', kind: m.kind, what: `Carry on with ${m.title}`, why: 'You are on it now, says MyLibrary.' })), ...data.media.filter(m => m.state === 'want').map(m => ({ kind: m.kind, what: `Start ${m.title}`, why: 'On your list in MyLibrary.' })), ...data.dishes.filter(d => d.stars >= 4).map(d => ({ icon: '🍳', what: `Cook ${d.title}`, why: `You gave it ${d.stars}★ in Zest.` }))].map(x => ({ ...x, icon: x.icon || T.mediaIcon(x.kind), key: `solo ${x.what}` }));
  if (mood !== 'out') { const l = solo.filter(x => !seen.has(x.key)), one = l[0], two = l.find(x => x !== one && x.icon !== one.icon) || l[1]; out.solo = [one, two].filter(Boolean); }
  if (h.status !== 'free') { if (today && h.status !== 'work') out.hello = HI.goodPeople(s, now, { busyOf })[0]?.f || null; return out; }
  const free = F.freeWith(s, date, { busy: busyOf(date), now }).map(x => ({ ...x, window: cut([x.window], h.window[0], h.window[1]) })).filter(x => x.window), bd = new Map(F.birthdays(s, now, 4).filter(b => b.friend && b.birthday).map(b => [b.friend.id, b.inDays]));
  const seenOn = (id) => F.outingList(s).find(o => !o.planned && o.who.includes(id))?.date || '', since = (id) => { const d = seenOn(id); return d ? Math.min(30, Math.round((startOfDay(now) - new Date(`${d}T00:00`)) / 864e5)) : 20; };
  const like = (f) => (f.fav ? 4 : 0) + ({ inner: 4, close: 3, friends: 1 }[f.circle] || 0) + since(f.id) / 8 + (bd.has(f.id) ? 4 : 0), all = [];
  const add = (ids, window, bonus) => {
    const l = T.suggest(s, ids, { data, now, n: 8 }).filter(fits); if (!l.length && ids.length === 1 && mood !== 'home') l.push({ icon: '☕', title: 'Coffee', what: 'Coffee', why: 'Nothing special needed.', food: '', score: 0 });
    l.forEach((x, i) => { const ends = isHome(x) ? 180 : 150, a = round(window[0]); all.push({ ...x, who: ids, window: [a, Math.min(window[1], a + ends)], key: `${ids.join('+')} ${x.what}`, rank: bonus + 8 - i * 1.5 + lean(x) }); });
  };
  for (const x of free.sort((a, b) => like(b.f) - like(a.f)).slice(0, 8)) add([x.f.id], x.window, like(x.f));
  for (const g of F.groupList(s)) { const m = free.filter(x => g.members.includes(x.f.id)); if (m.length < 2 || m.length > 8) continue; const w = cut([[Math.max(...m.map(x => x.window[0])), Math.min(...m.map(x => x.window[1]))]], 0, 48 * H); if (w) add(m.map(x => x.f.id), w, 5 + m.length); }
  const used = new Set(), titles = new Set(); let homes = 0, outs = 0;
  for (const x of all.filter(x => !seen.has(x.key)).sort((a, b) => b.rank - a.rank)) {
    if (out.ideas.length >= 3) break; const t = x.what.toLowerCase(); if (titles.has(t) || (x.who.length === 1 && used.has(x.who[0]))) continue;
    if (!mood && (isHome(x) ? homes : outs) >= 2) continue; isHome(x) ? homes++ : outs++; titles.add(t); x.who.forEach(id => used.add(id)); out.ideas.push(x);
  }
  // still room: people whose hours nobody knows (no rota, no weekly hours). Asked, never called free. Germany is a long way for a coffee.
  const far = new Set(s.groups?.germany && !s.groups.germany.deleted ? s.groups.germany.members || [] : []), k = keyOf(date), planned = (id) => F.outingList(s).some(o => o.planned && o.date === k && o.who.includes(id));
  if (out.ideas.length < 3) for (const f of F.friendList(s).filter(f => f.onToday !== 'never' && !far.has(f.id) && !used.has(f.id) && !planned(f.id) && F.dayState(s, f, date).status === 'unknown').sort((a, b) => like(b) - like(a))) {
    if (out.ask.length >= 3 - out.ideas.length) break; if (seen.has(`ask ${f.id}`)) continue;
    const x = T.suggest(s, [f.id], { data, now, n: 4 }).find(x => fits(x) && !titles.has(x.what.toLowerCase())), what = x?.what || (mood === 'home' ? '' : 'Coffee'); if (!what) continue;
    titles.add(x ? what.toLowerCase() : `coffee ${f.id}`); out.ask.push({ who: [f.id], what, food: x?.food || '', window: [h.window[0], Math.min(h.window[1], h.window[0] + 150)], key: `ask ${f.id}` });
  }
  if (!out.ideas.length && !out.ask.length && today) out.hello = HI.goodPeople(s, now, { busyOf })[0]?.f || null;
  return out;
}
