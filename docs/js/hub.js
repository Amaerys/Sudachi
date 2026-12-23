// What Sudachi tells the other apps (pure, no DOM). Two small files in My Apps/hub/clementine:
//  - status.json   (HUB.md contract v2): one-line summary, today, next, metrics, pending, birthday tasks offered to Citrus, deep links.
//  - contacts.json handles by rota key (phone, WhatsApp, Snapchat, Instagram, nickname) for Mandarin and Citrus to read.
//                  Never notes, never birthdays' years, never anything about outings.
import { keyOf, fromKey, addDays, startOfDay, DAY_SHORT } from './util.js';
import * as F from './social.js';
import * as X from './extras.js';
import * as CZ from './custom.js';
import * as R from './roster.js';
import * as L from './life.js';
import * as HI from './hello.js';

export const SITE_URL = 'https://sudachi.citrusgrove.dev/';
export const CONTRACT = 2;
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const part = (m) => m < 12 * 60 ? 'morning' : m < 17 * 60 ? 'afternoon' : 'evening';
const dayWord = (d, now) => { const n = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : DAY_SHORT[d.getDay()]; };
const bdayWords = (b) => `${F.occasionName(b)} ${b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${days(b.inDays)}`}`;

/** The outings still to come (planned, not yet due), soonest first. */
export function upcoming(s, now = new Date()) { return F.outingList(s).filter(o => o.planned && !F.outingDue(o, now)).reverse(); }

// a stable id without the staff number that sits in a rota key: the friend's own id, else a short hash of the key
const hash = (v) => { let x = 2166136261; for (const c of String(v)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0).toString(36); };
const idOf = (b) => { const i = String(b.key).lastIndexOf('#'), n = i > 0 ? `-${String(b.key).slice(i + 1)}` : ''; return `${b.friend ? b.friend.id : hash(b.key)}${n}`; };
/** Dates for your phone's calendar (Citrus puts them there): birthdays and the other dates you saved, up to 400 days ahead.
 *  First names only, with the last initial when two people share one. No ages, no notes. */
export function buildDates(s, now = new Date()) {
  const list = F.birthdays(s, now, 400), first = (b) => R.bare(b.friend ? b.friend.name : b.name).split(/\s+/)[0] || b.name, last = (b) => { const w = R.bare(b.friend ? b.friend.name : b.name).split(/\s+/); return w.length > 1 ? ` ${w[w.length - 1][0]}.` : ''; };
  const who = new Map(); for (const b of list) { const n = first(b); (who.get(n) || who.set(n, new Set()).get(n)).add(b.friend?.id || b.key); }
  const lead = CZ.custom(s).remind.birthdays, name = (b) => `${first(b)}${who.get(first(b)).size > 1 ? last(b) : ''}`;
  return list.slice(0, 40).map(b => ({ id: `${b.birthday ? 'bday' : 'date'}-${idOf(b)}-${b.date.getFullYear()}`, title: (b.birthday ? `${name(b)}'s birthday` : `${name(b)}: ${b.label}`).slice(0, 60), date: keyOf(b.date), kind: b.birthday ? 'birthday' : 'plan', lead, url: `${SITE_URL}?do=birthdays` }));
}
/** journal.json: the notes you wrote on outings, for the journal in Citrus, which only reads them. A file of its own, readable
 *  beside status.json but never part of it. Change or delete a note here and it follows there. */
export const FEED_FILE = 'journal.json';
export function buildFeed(s, now = new Date(), url = 'https://sudachi.citrusgrove.dev/') {
  const entries = Object.values(s.outings || {}).filter(o => o && o.id && !o.planned && /^\d{4}-\d\d-\d\d$/.test(o.date || '') && String(o.notes || '').trim()).sort((a, b) => b.date.localeCompare(a.date)).map(o => {
    const people = [...new Set((o.who || []).map(id => s.friends?.[id]?.name).filter(Boolean))];
    return { id: o.id, date: o.date, at: o.at || 0, title: [o.what || 'Outing', o.where].filter(Boolean).join(', '), text: String(o.notes).trim(), ...(o.rating ? { stars: o.rating } : {}), ...(people.length ? { people } : {}), ...(o.where ? { place: o.where } : {}), url: `${url}?do=open&id=${encodeURIComponent(o.id)}` };
  });
  return { app: 'clementine', kind: 'journal-feed', contract: 1, updatedAt: now.toISOString(), entries };
}
/** Books, films, games and music people recommended, for MyLibrary (its id is `sudachi`): the shape of the Citrus hand-over, contract 1, type `add`,
 *  with `from` = first name of who said it. An item stays 60 days, or until MyLibrary says it has it (`taken`), or until you remove it here. */
export const OUTBOX_FILE = 'outbox.json', REC_TYPES = ['book', 'show', 'movie', 'anime', 'manga', 'game', 'album'];
export function buildOutbox(s, now = new Date(), taken = {}) {
  const items = Object.values(s.recs || {}).filter(r => r?.id && r.title && REC_TYPES.includes(r.kind) && !taken[r.id] && +now - (r.at || 0) < 60 * 864e5).sort((a, b) => a.id < b.id ? -1 : 1).map(r => { const f = s.friends?.[r.who]; return { id: r.id, to: 'sudachi', type: 'add', at: new Date(r.at || +now).toISOString(), date: r.date || keyOf(now), data: { title: r.title, kind: r.kind, ...(r.by ? { by: r.by } : {}), ...(f ? { from: String(f.nick || f.name).split(' ')[0] } : {}) }, raw: r.title }; });
  return { app: 'clementine', kind: 'outbox', contract: 1, updatedAt: now.toISOString(), items };
}
/** Your year in Citrus: a few counts for each month of this year and last, nothing else. { 'YYYY-MM': {…} } */
export function buildMonths(s, now = new Date()) {
  const from = `${now.getFullYear() - 1}-01`, to = keyOf(now), out = {}, who = {};
  const at = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && d <= to && d.slice(0, 7) >= from ? (out[d.slice(0, 7)] ||= { outings: 0, calls: 0, people: 0 }) : null;
  for (const o of Object.values(s.outings || {})) { if (!o || o.planned) continue; const x = at(o.date); if (!x) continue; x.outings++; for (const w of o.who || []) (who[o.date.slice(0, 7)] ||= new Set()).add(w); }
  for (const t of Object.values(s.touches || {})) { const x = at(t?.date); if (!x) continue; x.calls++; for (const w of t.who || []) (who[t.date.slice(0, 7)] ||= new Set()).add(w); }
  for (const [k, w] of Object.entries(who)) out[k].people = w.size;
  return out;
}
/** status.json for Citrus (HUB.md v2). `busyOf(date)` → [[start, end]] minutes you are busy (calendar), optional. */
export function buildStatus(s, now = new Date(), { busyOf = () => [], taken = {} } = {}) {
  const c = CZ.custom(s); F.setTiming(c.social);
  const names = (ids) => ids.map(id => s.friends?.[id]).filter(Boolean).map(F.shortName);
  const bd = F.birthdays(s, now, 14), soonB = bd.filter(b => b.inDays <= c.remind.birthdays);
  const up = upcoming(s, now), due = F.outingList(s).filter(o => F.outingDue(o, now));
  const friends = F.friendList(s), hi = HI.goodPeople(s, now, { busyOf })[0] || null, said = friends.filter(f => F.lastContact(s, f.id, now) === keyOf(now)).length;   // one hello a day: nothing to suggest once you wrote to someone
  const best = friends.length ? F.meetups(s, { busyOf, days: 7, now })[0] || null : null;
  const polls = X.pollList(s).filter(p => p.status === 'open'), waiting = polls.map(p => ({ p, r: X.pollResult(p) })).filter(x => x.r.waiting.length);
  const bits = [];
  if (soonB[0]) bits.push(bdayWords(soonB[0]));
  if (up[0]) { const o = up[0], d = fromKey(o.date); bits.push(`${o.what || 'meet-up'} with ${names(o.who).join(', ') || 'friends'} ${dayWord(d, now)}${o.start != null ? ` ${F.hhmm(o.start)}` : ''}`); }
  else if (best) bits.push(`free with ${names(best.who).slice(0, 3).join(', ')} ${dayWord(best.date, now)} ${part(best.window[0])}`);
  if (!bits.length && hi && !said) bits.push(`Say hi to ${F.shortName(hi.f)}`);
  if (!bits.length) bits.push(friends.length ? `${friends.length} friends · nothing planned` : 'add your friends in Sudachi');
  const pending = [];
  for (const b of soonB) pending.push(bdayWords(b));
  if (due.length) pending.push(`${due.length} outing${due.length > 1 ? 's' : ''} to confirm`);
  for (const { p, r } of waiting.slice(0, 2)) pending.push(`Poll “${p.title}”: waiting on ${r.waiting.length}`);
  const asks = L.asksNow(s, now); for (const x of asks.slice(0, 3)) pending.push(`Ask ${F.shortName(x.f)} something`);
  const tn = X.treatNudge(s, now); if (tn?.due) pending.push(`Team treat: ${days(tn.since)} since the last one`);
  // a birthday a few days ahead becomes a task Citrus can offer (stable id per person and year: never offered twice)
  const inbox = soonB.slice(0, 6).map(b => ({ id: `bday-${idOf(b)}-${b.date.getFullYear()}`, type: 'task', title: b.birthday ? `Wish ${b.name} a happy birthday${b.age ? ` (${b.age})` : ''}` : `${b.name}: ${b.label}${b.age ? ` (${b.age} years)` : ''}`, date: keyOf(b.date), minutes: 5, pri: 2, url: `${SITE_URL}?do=birthdays`, expires: keyOf(addDays(b.date, 1)) }));
  for (const x of asks.filter(x => x.why === 'due').slice(0, 4)) inbox.push({ id: `ask-${x.a.id}`, type: 'task', title: `Ask ${F.shortName(x.f)} something (it is in Sudachi)`, date: x.a.due, minutes: 5, pri: 3, url: SITE_URL });
  const y = String(now.getFullYear()), m = keyOf(now).slice(0, 7), t = keyOf(now), seen = F.outingList(s).filter(o => !o.planned && o.date <= t);
  const touched = F.touchList(s).filter(x => x.date.startsWith(m)).length;
  const metrics = [
    { key: 'touches-month', label: 'Calls and messages logged this month', value: touched, unit: 'touches', date: t },
    { key: 'outings-month', label: 'Meet-ups this month', value: seen.filter(o => o.date.startsWith(m)).length, unit: 'meet-ups', date: t },
    { key: 'outings-year', label: 'Meet-ups this year', value: seen.filter(o => o.date.startsWith(y)).length, unit: 'meet-ups', date: t },
    { key: 'people-month', label: 'People you were in touch with this month', value: friends.filter(f => F.lastContact(s, f.id, now).startsWith(m)).length, unit: 'people', date: t },
    { key: 'friends', label: 'Friends', value: friends.length, unit: 'people', date: t },
  ];
  metrics.push({ key: 'week-streak', label: 'Weeks in a row in touch with someone', value: L.weekStreak(s, now), unit: 'weeks', date: t });
  if (polls.length) metrics.push({ key: 'polls-open', label: 'Open polls', value: polls.length, unit: 'polls', date: t });
  const next = up[0] ? { title: `${up[0].what || 'Meet-up'} with ${names(up[0].who).join(', ') || 'friends'}`, minutes: 120, ...(up[0].start != null ? { at: new Date(+fromKey(up[0].date) + up[0].start * 60000).toISOString() } : {}) }
    : best ? { title: `Invite ${names(best.who).slice(0, 3).join(', ')} (${dayWord(best.date, now)} ${F.hhmm(best.window[0])})`, minutes: 5 } : hi && !said ? { title: `Say hi to ${F.shortName(hi.f)}`, minutes: 2 } : null;
  const base = SITE_URL;
  const actions = [
    { id: 'free', label: 'Who is free', url: `${base}#free`, icon: 'people' },
    { id: 'find', label: 'Find a day', url: `${base}?do=find`, icon: 'search', minutes: 2 },
    { id: 'invite', label: 'Plan a meet-up', url: `${base}?do=invite`, icon: 'message', minutes: 5 },
    { id: 'log', label: 'Log an outing', url: `${base}?do=log`, icon: 'log', minutes: 2 },
    { id: 'birthdays', label: 'Birthdays', url: `${base}?do=birthdays`, icon: 'gift' },
    { id: 'hi', label: 'Say hi to someone', url: `${base}?do=hi`, icon: 'message', minutes: 1 },
    { id: 'evening', label: 'Plan my evening', url: `${base}?do=evening`, icon: 'plan', minutes: 2 },
  ];
  return {
    app: 'clementine', title: 'Sudachi', icon: 'people', color: '#ff4d5e', url: base, contract: CONTRACT,
    drive: { byTag: true },   // claude/drive-layout.md: every folder Sudachi uses is found by its citrusApp tag, so Citrus may move them
    updatedAt: now.toISOString(),
    summary: bits.join(' · ').slice(0, 140),
    today: { date: t, done: !due.length },
    next, metrics, pending: pending.slice(0, 10), inbox, actions, dates: buildDates(s, now),
    extra: {
      outbox: { contract: 1, accepts: ['outing', 'touch'], taken }, opens: ['person', 'outing'],   // Citrus's one-line box and its search (handover/citrus-outbox-contract.md)
      months: buildMonths(s, now),
      birthdays: bd.map(b => ({ name: b.name, label: b.label, birthday: b.birthday, date: keyOf(b.date), inDays: b.inDays, ...(b.age ? { age: b.age } : {}) })).slice(0, 8),
      upcoming: up.slice(0, 5).map(o => ({ date: o.date, ...(o.start != null ? { start: F.hhmm(o.start) } : {}), what: o.what || 'Meet-up', who: names(o.who) })),
      freeTonight: F.freeWith(s, startOfDay(now), { busy: busyOf(startOfDay(now)), now }).slice(0, 6).map(x => ({ name: F.shortName(x.f), from: F.hhmm(x.window[0]), to: F.hhmm(x.window[1]) })),
      overdue: [],   // kept for older readers; nobody is "overdue" any more
      hello: hi && !said ? { name: F.shortName(hi.f), why: hi.line?.id === 'thanks' ? '' : hi.why } : null,
      money: (() => { const b = F.balances(s); let owed = 0, owe = 0; for (const v of Object.values(b)) v > 0 ? owed += v : owe -= v; return { owedToYou: Math.round(owed), youOwe: Math.round(owe) }; })(),
      roster: R.has() ? R.updatedAt() : null,
      supplies: { need: L.bringNeeds(s, now) },   // what you bring to plans this week: Zest can put it on its list (and say when it is bought)
    },
  };
}

/** contacts.json: the handles other apps may show, by rota key. Friends that are colleagues come from their friend record. */
export function buildContacts(s, now = new Date()) {
  const contacts = {}, friends = {};
  const pick = (c) => { const o = {}; for (const k of ['phone', 'whatsapp', 'snap', 'insta']) if (c[k]) o[k] = String(c[k]).slice(0, 40); return o; };
  for (const [k, c] of Object.entries(s.contacts || {})) { const o = pick(c); if (c.nick) o.nick = String(c.nick).slice(0, 30); if (Object.keys(o).length) contacts[k] = o; }
  for (const f of F.friendList(s)) {
    if (!f.rotaKey) continue;
    contacts[f.rotaKey] = { ...pick(f), ...(f.nick ? { nick: f.nick } : {}), friend: true };
    friends[f.id] = { rotaKey: f.rotaKey, ...(f.nick ? { nick: f.nick } : {}), name: f.name, ...pick(f) };
  }
  return { app: 'clementine', contract: CONTRACT, updatedAt: now.toISOString(), contacts, friends };
}
