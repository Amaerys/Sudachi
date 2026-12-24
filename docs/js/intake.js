// Things found somewhere else (a file of people facts, a WhatsApp chat): matched to your people, shown as a list to tick, and only then
// saved. Pure: no screen, no network. The shape of an item is described in people-import.md (kind "sudachi-people", version 1).
// Three rules: nobody is guessed (two fit → you say which), nothing is saved twice, and what you took out doesn't come back by itself.
import { keyOf, fromKey, addDays, startOfDay } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as K from './facts.js';
import * as L from './life.js';
import * as X from './extras.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), DAY = /^\d{4}-\d\d-\d\d$/;
const okDay = (v) => DAY.test(v || '') && !Number.isNaN(+fromKey(v)) && keyOf(fromKey(v)) === v ? v : '';
export const TYPES = { person: ['people', 'New person'], birthday: ['cake', 'Birthday'], fact: ['note', 'Good to know'], food: ['food', 'Food'], gift: ['gift', 'Gift you gave'], contact: ['chat', 'Last in touch'], plan: ['calendar', 'Plan'], ask: ['help', 'Ask next time'], rec: ['star', 'They recommended'] };   // the first is a drawing in icons.js
const HOW = { message: 'message', call: 'call', visit: 'visit', met: 'visit' }, AS = ['other', 'family', 'gp', 'nurse', 'colleague'];
export const nk = K.nk;
/** A short, steady id from words (the same on every device). */
export function idOf(...parts) { let a = 0x811c9dc5, b = 0x1000193; for (const c of parts.join('\u0001')) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 0x01000193) >>> 0; b = Math.imul(b + x, 0x5bd1e995) >>> 0; b ^= b >>> 13; } return `im-${a.toString(36)}${b.toString(36)}`; }

/** One item, cleaned, or null. */
export function cleanItem(raw) {
  if (!isObj(raw) || !TYPES[raw.type]) return null; const type = raw.type, who = (Array.isArray(raw.who) ? raw.who : [raw.who]).map(w => txt(w, 60)).filter(Boolean).slice(0, 20); if (!who.length && !['plan', 'rec'].includes(type)) return null;
  const o = { type, who, phone: F.asciiDigits(txt(raw.phone, 24)) }, time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(raw.time || '');
  if (type === 'person') { o.as = AS.includes(raw.as) ? raw.as : 'other'; o.nick = txt(raw.nick, 30); o.circle = L.CIRCLES.some(c => c[0] === raw.circle) ? raw.circle : ''; o.met = txt(raw.met, 160); o.apart = raw.apart === true; o.was = nk(raw.was) === nk(raw.who) ? '' : txt(raw.was, 60); o.aka = F.cleanAka(Array.isArray(raw.aka) ? raw.aka : []); }   // apart: the file knows this is somebody else than the people with the same first name · was: the name they had until now, so nobody is made twice; it is kept in aka, their other names
  else if (type === 'gift') { o.text = txt(raw.text, 80); if (!o.text) return null; o.date = okDay(raw.date); }
  else if (type === 'birthday') { o.date = F.parseBirthday(raw.date); if (!o.date) return null; }
  else if (type === 'contact') { o.date = okDay(raw.date); if (!o.date) return null; o.how = HOW[raw.how] || 'message'; }
  else if (type === 'plan') { o.what = txt(raw.what, 80); if (!o.what) return null; o.where = txt(raw.where, 80); o.date = okDay(raw.date); o.start = time ? +time[1] * 60 + +time[2] : null; o.kind = X.WISH_KINDS.some(k => k[0] === raw.kind) ? raw.kind : ''; }
  else if (type === 'rec') { o.title = txt(raw.title, 90); if (!o.title) return null; o.kind = txt(raw.kind, 14).toLowerCase(); o.by = txt(raw.by, 60); o.date = okDay(raw.date); o.url = /^https?:\/\//i.test(raw.url || '') ? String(raw.url).slice(0, 300) : ''; }
  else { o.text = txt(raw.text, type === 'fact' ? 300 : 160); if (!o.text) return null; if (type === 'fact') { o.until = okDay(raw.until); o.temp = !!raw.temp || !!o.until; o.date = okDay(raw.date); } if (type === 'ask') o.due = okDay(raw.due); }
  o.src = txt(raw.src, 160); o.sure = raw.sure !== false;   // src: the words it came from, shown but never saved · sure: false starts without a tick
  o.id = raw.id !== undefined && txt(raw.id) ? idOf('id', type, txt(raw.id, 120)) : idOf(type, who.map(nk).join('+'), nk(o.text || o.what || o.title || ''), o.date || ''); return o;
}
/** A file → { title, items, left } or null when it isn't one. */
export function readFile(raw) {
  if (!isObj(raw) || raw.kind !== 'sudachi-people' || !Array.isArray(raw.items)) return null;
  const all = raw.items.slice(0, 1000).map(cleanItem), seen = new Set(), items = all.filter(x => x && !seen.has(x.id) && seen.add(x.id));
  return { title: txt(raw.title, 60) || 'From a file', items, left: raw.items.length - items.length };
}

const phoneOf = (x, cc) => [x?.phone, x?.whatsapp].map(p => F.normPhone(p || '', cc)).filter(Boolean);
/** Who a name (or number) is. → { to: friend id | rota key | 'new' | '' , options: [{ who, name, sub }], by } — '' means: ask. */
export function whoIs(s, name, phone = '', { cc = '966', known = {}, isNew = false, apart = false } = {}) {
  const k = nk(name), ph = F.normPhone(phone, cc);
  if (ph) { const f = F.friendList(s).find(x => phoneOf(x, cc).includes(ph)); if (f) return { to: f.id, options: [], by: 'number' }; const c = Object.values(s.contacts || {}).find(x => phoneOf(x, cc).includes(ph)); if (c) return { to: c.key, options: [], by: 'number' }; }
  const kn = known[k]; if (kn && (kn === 'skip' || s.friends?.[kn] || R.person(kn))) return { to: kn, options: [], by: 'before' };
  const c = k ? K.candidates(s, name) : []; if (c.length === 1) return { to: c[0].who, options: [], by: 'name' }; if (c.length > 1) return { to: '', options: c, by: '' };
  if (isNew && apart) return { to: 'new', options: [], by: 'new' };
  // no exact fit: people with the same first name are offered, never taken
  const first = k.split(' ')[0], near = first.length > 1 ? F.friendList(s).filter(f => nk(f.name).split(' ')[0] === first || nk(f.nick) === first || (f.aka || []).some(a => nk(a).split(' ')[0] === first)).slice(0, 5).map(f => ({ who: f.id, name: f.name, sub: F.FRIEND_KINDS.find(x => x.id === f.kind)?.label || '' })) : [];
  return near.length || !isNew ? { to: '', options: near, by: '' } : { to: 'new', options: [], by: 'new' };
}
/** Everyone named in the items, in order: [{ key, name, phone, person (the item that adds them), to, options, by }]. */
export function peopleIn(s, items, opts = {}) {
  const m = new Map();
  for (const it of items) for (const [i, w] of it.who.entries()) { const k = nk(w) || w; if (!m.has(k)) m.set(k, { key: k, name: w, phone: '', person: null }); const p = m.get(k); if (i === 0 && it.phone && !p.phone) p.phone = it.phone; if (it.type === 'person') p.person = it; }
  return [...m.values()].map(p => { let r = whoIs(s, p.name, p.phone, { ...opts, isNew: !!p.person, apart: !!p.person?.apart });
    if (p.person?.was && !s.friends?.[r.to]) { const c = K.candidates(s, p.person.was).filter(x => s.friends?.[x.who] || !r.to || r.to === 'new'); if (c.length === 1) r = { to: c[0].who, options: [], by: 'name' }; }   // here already, under the old name: also before a rota row with the new one
    return { ...p, ...r }; });
}

/** Saved under the old name still? A name you typed yourself since is left alone. */
const renames = (f, it) => !!it.was && nk(f.name) === nk(it.was);
const newAka = (f, it) => { const have = [f.name, f.nick, ...(f.aka || [])].map(nk), l = it.was ? [...it.aka, it.was] : it.aka; return l.filter(a => !have.includes(nk(a))); };
/** The one rota row with this name that is nobody's yet. */
const rowOf = (s, name) => { const l = R.people().filter(p => p.key !== R.meKey() && nk(p.name) === nk(name)); return l.length === 1 && !F.friendList(s).some(f => f.rotaKey === l[0].key) ? l[0].key : ''; };
const first = (n) => R.bare(n).split(' ')[0];
const COLL = { fact: ['facts', 'fact'], contact: ['touches', 'touch'], ask: ['asks', 'ask'], rec: ['recs', 'rec'] };
const day = (k) => { const d = fromKey(k); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const nameOf = (s, to) => s.friends?.[to] ? F.shortName(s.friends[to]) : R.bare(R.person(to)?.name || s.contacts?.[to]?.name || '');
const recOf = (s, to) => s.friends?.[to] || s.contacts?.[to] || null;
/** What an item would change. to: the resolved person of who[0]; all: every resolved person of a plan.
 *  → { state: 'new' | 'same' | 'gone' | 'differs' | 'fill', was } */
export function stateOf(s, it, to, all = [to], now = new Date()) {
  const has = to && to !== 'new' && to !== 'skip', r = has ? recOf(s, to) : null, c = COLL[it.type];
  if (c) { if (s[c[0]]?.[it.id]) return { state: 'same' }; if (s.deleted?.[`${c[1]}:${it.id}`]) return { state: 'gone' }; }
  if (it.type === 'plan') { if (s.outings?.[it.id] || s.wishlist?.[it.id]) return { state: 'same' }; if (s.deleted?.[`outing:${it.id}`] || s.deleted?.[`wish:${it.id}`]) return { state: 'gone' };
    const w = nk(it.what); if (it.date ? Object.values(s.outings || {}).some(o => o.date === it.date && (nk(o.what) === w || o.who.some(x => all.includes(x)))) : X.wishList(s).some(x => nk(x.name) === w && (!x.with.length || !has || x.with.includes(to)))) return { state: 'same' }; return { state: 'new' }; }
  if (it.type === 'person') { if (!has) return { state: s.deleted?.[`friend:${idOf('person', nk(it.who[0]) || it.who[0])}`] ? 'gone' : 'new' }; const f = s.friends?.[to]; if (!f) return { state: 'fill' }; const cc = '966'; return { state: renames(f, it) || newAka(f, it).length || (it.phone && !f.phone && !f.whatsapp && F.normPhone(it.phone, cc)) || (it.nick && !f.nick) || (it.circle && !f.circle) || (it.met && !f.met) ? 'fill' : 'same' }; }
  if (it.type === 'birthday') { const cur = r?.birthday || ''; return !cur ? { state: 'new' } : cur.slice(-5) === it.date.slice(-5) ? { state: it.date.length === 10 && cur.length === 5 ? 'new' : 'same' } : { state: 'differs', was: F.fmtBirthday(cur) }; }
  if (it.type === 'food') return { state: nk(r?.food).includes(nk(it.text)) ? 'same' : 'new' };
  if (it.type === 'gift') return { state: (r?.gifts || []).some(g => nk(g.text) === nk(it.text) && g.done) ? 'same' : 'new' };
  if (it.type === 'fact') return { state: has && Object.values(s.facts || {}).some(x => (x.who === to || (r?.rotaKey && x.who === r.rotaKey)) && nk(x.text) === nk(it.text)) ? 'same' : 'new' };
  if (it.type === 'ask') return { state: has && Object.values(s.asks || {}).some(x => x.who === to && nk(x.text) === nk(it.text)) ? 'same' : 'new' };
  if (it.type === 'contact') return { state: it.date > keyOf(now) || (has && F.lastContact(s, to, now) >= it.date) ? 'same' : 'new' };
  if (it.type === 'rec') return { state: Object.values(s.recs || {}).some(x => nk(x.title) === nk(it.title) && x.who === to) ? 'same' : 'new' };
  return { state: 'new' };
}
/** Starts with a tick? Only what is new and was plainly said. */
export const startsOn = (it, st, now = new Date()) => it.sure && ['new', 'fill'].includes(st.state) && !(it.type === 'plan' && it.date && it.date < keyOf(addDays(startOfDay(now), -14)));
/** The words of a row: [title, small line]. */
export function wordsOf(it, st = {}) {
  const w = TYPES[it.type][1], cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  if (it.type === 'person') return [st.state === 'fill' ? 'Fill in what is missing' : 'Add to your people', [F.FRIEND_KINDS.find(k => k.id === it.as)?.label, it.was && `Until now ${it.was}`, it.nick && `“${it.nick}”`, it.aka.length && `Also ${it.aka.join(', ')}`, it.phone, it.met].filter(Boolean).join(' · ')];
  if (it.type === 'birthday') return [`Birthday ${F.fmtBirthday(it.date)}`, st.state === 'differs' ? `You have ${st.was}` : ''];
  if (it.type === 'contact') return [`In touch on ${day(it.date)}`, cap(it.how)];
  if (it.type === 'plan') return [it.what, it.date ? `${day(it.date)}${it.start != null ? `, ${F.hhmm(it.start)}` : ''}${it.where ? `, ${it.where}` : ''}` : `No day yet${it.where ? `, ${it.where}` : ''}`];
  if (it.type === 'rec') return [it.title, [`Recommended to you`, it.kind, it.by].filter(Boolean).join(' · ')];
  return [it.text, it.type === 'fact' ? it.until ? `Until ${day(it.until)}` : it.temp ? 'For now' : '' : it.type === 'ask' ? `${w}${it.due ? `, from ${day(it.due)}` : ''}` : w];
}
/** The friend a choice stands for, made when needed: a friend's id, a rota key, 'new' (then `name`) or 'skip'. → { state, id } */
export function ensure(s, cur, name) {
  if (!cur || cur === 'skip') return { state: s, id: '' }; if (s.friends?.[cur]) return { state: s, id: cur }; const key = nk(name) || name;
  if (cur === 'new') { const id = idOf('person', key); return { state: s.friends?.[id] ? s : F.addFriend(s, { id, name: R.bare(name) || name, kind: 'other', every: 0 }), id }; }
  const by = F.friendList(s).find(f => f.rotaKey === cur); if (by) return { state: s, id: by.id };
  const pr = R.person(cur); if (!pr) return { state: s, id: '' }; const was = new Set(Object.keys(s.friends || {})), st = F.friendFromPerson(s, { ...pr, key: cur }); return { state: st, id: Object.keys(st.friends).find(x => !was.has(x)) || '' };
}
/** Save the ticked items. `to`: name key → friend id | rota key | 'new' | 'skip'. → { state, saved, people: Map(name key → id) } */
export function apply(s, items, to, now = new Date()) {
  let st = s, saved = 0; const ids = new Map(Object.entries(to)), persons = new Map(items.filter(i => i.type === 'person').map(i => [nk(i.who[0]) || i.who[0], i])), phones = new Map(items.filter(i => i.phone).map(i => [nk(i.who[0]) || i.who[0], i.phone]));
  // a friend's record: made when the person is new, or when a colleague on the rota gets something only a friend can hold
  const friend = (key, name) => {
    const cur = ids.get(key); if (!cur || cur === 'skip') return ''; if (st.friends?.[cur]) return cur;
    if (cur === 'new') { const p = persons.get(key), id = idOf('person', key); st = F.addFriend(st, { ...(st.friends?.[id] || {}), id, name: R.bare(p?.rename || name) || name, aka: [...(p?.aka || []), p?.was || ''], kind: p?.as || 'other', nick: p?.nick || '', phone: p?.phone || phones.get(key) || '', circle: p?.circle || '', met: p?.met || '', every: 0 }); ids.set(key, id); return id; }
    const by = F.friendList(st).find(f => f.rotaKey === cur); if (by) { ids.set(key, by.id); return by.id; }
    const pr = R.person(cur); if (!pr) return ''; const had = new Set(Object.keys(st.friends || {})); st = F.friendFromPerson(st, { ...pr, key: cur }); const id = Object.keys(st.friends).find(x => !had.has(x)); if (id) ids.set(key, id); return id || '';
  };
  const loose = (key, name) => { const cur = ids.get(key); return cur === 'new' ? friend(key, name) : cur === 'skip' ? '' : cur || ''; };   // a fact, a birthday: a colleague's card is enough
  for (const it of items) {
    const name = it.who[0] || '', key = nk(name) || name, before = st;
    if (it.type === 'person') { const id = friend(key, name), f = st.friends?.[id]; if (f) { const re = renames(f, it), old = re && f.nick && nk(f.nick) === nk(first(it.was)) && nk(first(it.who[0])) !== nk(f.nick);   // a nickname that was only the old first name goes along
      st = F.updateFriend(st, id, { ...(re ? { name: it.who[0], rotaKey: f.rotaKey || rowOf(st, it.who[0]) } : {}), aka: [...(f.aka || []), ...newAka(f, it), ...(re ? [f.name] : []), ...(old ? [f.nick] : [])], phone: f.phone || (f.whatsapp ? '' : it.phone), nick: old ? it.nick || first(it.who[0]) : f.nick || it.nick, circle: f.circle || it.circle, met: f.met || it.met }); } if (id) saved++; continue; }
    if (it.type === 'plan') {
      const known = [], other = []; for (const w of it.who) { const id = friend(nk(w) || w, w); id ? known.push(id) : other.push(w); } const note = other.length ? `With ${other.join(', ')}` : '';
      st = it.date ? F.logOuting(st, { id: it.id, date: it.date, start: it.start, who: known, what: it.what, where: it.where, notes: note, planned: true }, now) : X.saveWish(st, { id: it.id, name: it.what, kind: it.kind || 'activity', with: known, note: [it.where, note].filter(Boolean).join('. ') });
    } else if (it.type === 'fact') { const who = loose(key, name); if (who) st = K.saveFact(st, { id: it.id, who, name: nameOf(st, who) || name, text: it.text, date: it.date || keyOf(now), until: it.until, temp: it.temp }); }
    else if (it.type === 'birthday') { const who = loose(key, name), f = st.friends?.[who]; if (f) st = F.updateFriend(st, who, { birthday: it.date }); else if (who) st = F.setContact(st, who, { ...F.contactOf(st, who), birthday: it.date, name }); }
    else { const nobody = it.type === 'rec' && !name, id = nobody ? '' : friend(key, name), f = st.friends?.[id]; if (!f && !nobody) continue;
      if (it.type === 'food') st = F.updateFriend(st, id, { food: [f.food, it.text].filter(Boolean).join('. ') });
      else if (it.type === 'gift') st = F.updateFriend(st, id, { gifts: [...(f.gifts || []).filter(g => nk(g.text) !== nk(it.text)), { id: it.id.slice(0, 20), text: it.text, done: it.date || keyOf(now) }] });
      else if (it.type === 'contact') st = F.logTouch(st, { id: it.id, who: [id], kind: it.how, date: it.date }, now);
      else if (it.type === 'ask') st = L.addAsk(st, { id: it.id, who: id, text: it.text, due: it.due });
      else if (it.type === 'rec') st = { ...st, recs: { ...(st.recs || {}), [it.id]: { id: it.id, title: it.title, kind: it.kind, by: it.by, who: id, date: it.date || keyOf(now), url: it.url, at: Date.now() } } }; }
    if (st !== before) saved++;
  }
  return { state: st, saved, people: ids };
}
/** Everything an apply() changed, taken back record by record (so it also holds after a sync). */
export function undo(cur, before, after, revert, maps) { let st = cur; for (const [coll, prefix] of Object.entries(maps)) for (const id of new Set([...Object.keys(before[coll] || {}), ...Object.keys(after[coll] || {})])) if (before[coll]?.[id] !== after[coll]?.[id]) st = revert(st, coll, prefix, id, before[coll]?.[id]); return st; }
