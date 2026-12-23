// Shifts you and a colleague took for each other, as Opus writes them (swaps.json: a day, who, which way round). Shown as plain lines
// with a date, on their page and as a reason to say thanks. Never a count, never a balance, never published or shared. Pure but for
// the copy on this device.
import { keyOf, fromKey, addDays, startOfDay, DAY_NAMES, MONTHS } from './util.js';
import * as F from './social.js';
import * as K from './facts.js';

const KEY = 'clementine.swaps', KINDS = ['swap', 'gave', 'got']; let mem = null;
/** swaps.json → [{ date, kind, who (rota key), name }], newest first; null when it is not that file. */
export function clean(j) {
  if (!j || j.app !== 'mandarin' || j.kind !== 'swaps' || !Array.isArray(j.items)) return null;
  return j.items.slice(0, 1000).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.date) && KINDS.includes(x.kind)).map(x => ({ date: x.date, kind: x.kind, who: /^(id|name):/.test(x.who || '') ? String(x.who).slice(0, 80) : '', name: String(x.name || '').slice(0, 80) })).filter(x => x.who || x.name).sort((a, b) => b.date.localeCompare(a.date));
}
export function set(j) { const l = clean(j); if (!l) return false; mem = l; try { localStorage.setItem(KEY, JSON.stringify(j)); } catch {} return true; }
export function load() { if (mem) return mem; try { mem = clean(JSON.parse(localStorage.getItem(KEY) || 'null')) || []; } catch { mem = []; } return mem; }
export function clear() { mem = null; try { localStorage.removeItem(KEY); } catch {} }

/** The ones with this friend: by their rota row, or, when nobody here is linked to that row, by a name that fits this person and nobody else. */
export function withFriend(s, f, list = load()) {
  const linked = new Set(F.friendList(s).map(y => y.rotaKey).filter(Boolean));
  return list.filter(x => x.who && linked.has(x.who) ? x.who === f.rotaKey : x.who && f.rotaKey ? false : (() => { const c = K.candidates(s, x.name); return c.length === 1 && (c[0].who === f.id || (!!f.rotaKey && c[0].who === f.rotaKey)); })());
}
const when = (k, now) => { const d = fromKey(k), n = Math.round((d - startOfDay(now)) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : Math.abs(n) < 7 ? `${n < 0 ? 'last ' : 'on '}${DAY_NAMES[d.getDay()]}` : `on ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`; };
/** "Annie took your shift on 12 December" */
export function words(x, name, now = new Date()) {
  const ahead = x.date > keyOf(now), w = when(x.date, now);
  return x.kind === 'got' ? `${name} ${ahead ? 'takes' : 'took'} your shift ${w}` : x.kind === 'gave' ? `You ${ahead ? 'take' : 'took'} ${name}’s shift ${w}` : `You two ${ahead ? 'trade' : 'traded'} shifts ${w}`;
}
/** Somebody worked for you in the last days and you have not been in touch since: a reason to write, once. → { f, x } or null */
export function toThank(s, now = new Date(), list = load()) {
  const today = keyOf(now), from = keyOf(addDays(startOfDay(now), -4));
  for (const x of list) { if (x.kind !== 'got' || x.date >= today || x.date < from) continue; const f = F.friendList(s).find(y => withFriend(s, y, [x]).length); if (f && f.onToday !== 'never' && F.lastContact(s, f.id, now) < x.date) return { f, x }; }
  return null;
}
export const thanksFor = (s, f, now = new Date()) => { const t = toThank(s, now, load().filter(x => withFriend(s, f, [x]).length)); return t?.x || null; };
export { when };
