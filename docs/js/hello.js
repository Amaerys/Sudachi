// Saying hi: who is a good person to write to now, why, and a first line that fits what the rota knows about both of you
// (they come off a night, you worked the same site today, you are both off on Friday). Pure: no DOM, no network, no AI.
// A keep-in-touch list turns people into chores ("7 friends overdue"); this turns the rota into a reason to write.
import { keyOf, fromKey, addDays, startOfDay, DAY_NAMES } from './util.js';
import * as F from './social.js';
import * as L from './life.js';
import * as R from './roster.js';
import * as SW from './swaps.js';

const H = 60, rec = (m) => Object.values(m || {});
const minsNow = (now) => now.getHours() * 60 + now.getMinutes();
const dayName = (d, now) => { const n = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : DAY_NAMES[d.getDay()]; };
const AR_DAY = (d, now) => { const n = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : F.AR_DAYS[d.getDay()]; };

/** What someone is doing right now, in words, and whether a message is welcome: {kind: asleep | working | off | later | unknown, text, ok}. */
export function nowState(s, f, now = new Date()) {
  const day = startOfDay(now), m = minsNow(now), x = F.dayState(s, f, day);
  if (x.prevTail > m) return { kind: 'working', text: `on a night until ${F.hhmm(x.prevTail)}`, ok: true };
  if (x.afterNight && m < x.prevTail + 8 * H) return { kind: 'asleep', text: `probably asleep after a night, better after ${F.hhmm(Math.min(x.prevTail + 8 * H, 1439))}`, ok: false };
  if (x.status === 'work' && x.start != null) {
    if (m < x.start) return { kind: 'later', text: `${x.type === 'N' || x.start >= 17 * H ? 'on tonight' : 'on shift'} from ${F.hhmm(x.start)}`, ok: true };
    if (m < x.end) return { kind: 'working', text: x.end > 1440 ? 'on a night shift now' : `on shift until ${F.hhmm(x.end)}`, ok: true };
    return { kind: 'off', text: `off since ${F.hhmm(x.end)}`, ok: true };
  }
  if (x.status === 'work') return { kind: 'working', text: 'at work today', ok: true };   // a posting without hours
  if (x.status === 'off') return { kind: 'off', text: 'off today', ok: true };
  if (x.status === 'leave') return { kind: 'off', text: 'on leave', ok: true };
  return { kind: 'unknown', text: '', ok: true };
}
/** The next day in the coming days when you both have a whole day off. null when there is none (or no rota for it). */
export function bothOff(s, f, now = new Date(), days = 7, busyOf = () => []) {
  for (let i = 0; i < days; i++) {
    const d = addDays(startOfDay(now), i); if (i === 0 && minsNow(now) > 16 * H) continue;
    const me = R.meKey() ? F.dayState(s, { rotaKey: R.meKey() }, d) : null; if (!me || me.free !== 'all' || !F.myWindows(s, d, busyOf(d)).some(w => w[1] - w[0] >= 4 * H)) continue;
    if (F.dayState(s, f, d).free === 'all') return d;
  }
  return null;
}
/** "3 weeks ago" for the last time you were in touch. '' when nothing was ever logged: silence, not a debt. */
export function sinceWords(k, now = new Date()) {
  if (!k) return ''; const n = Math.round((startOfDay(now) - fromKey(k)) / 864e5);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : n < 700 ? `${Math.round(n / 30)} months ago` : `${Math.round(n / 365)} years ago`;
}
const siteToday = (key, day) => { const x = key ? R.shiftOf(key, day) : null; return x?.kind === 'work' && x.site ? { site: x.site, end: x.end, start: x.start } : null; };

// the same lines in simple German, for the people of the Germany circle: writing to them is practice too
const DE_DAY = (d, now) => { const n = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return n === 0 ? 'heute' : n === 1 ? 'morgen' : `am ${['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()]}`; };
const DE = { bday: (n) => `Alles Gute zum Geburtstag, ${n}! Ich wünsche dir ein tolles Jahr.`, bdaylate: (n) => `Nachträglich alles Gute zum Geburtstag, ${n}! Ich hoffe, du hattest einen schönen Tag.`, thanks: (n) => `Hallo ${n}, noch einmal vielen Dank, dass du meine Schicht übernommen hast.`, ask: (n, x) => `Hallo ${n}, ich habe eine Frage: ${x}`, askany: (n, x) => `Hallo ${n}, ich habe eine Frage: ${x}`, same: (n) => `Es war schön, heute mit dir zu arbeiten, ${n}. Bist du schon zu Hause?`, night: (n) => `Hallo ${n}, wie war die Nacht? Ich hoffe, du konntest etwas schlafen.`, off: (n, x) => `Hallo ${n}, wir haben beide ${x} frei. Kaffee?`, leave: (n) => `Hallo ${n}, wie ist dein Urlaub?`, tonight: (n) => `Hallo ${n}, viel Erfolg heute Nacht!`, while: (n) => `Hallo ${n}, lange nichts gehört! Wie geht es dir?`, hi: (n) => `Hallo ${n}, wie geht es dir?`, when: (n) => `Hallo ${n}, wann hast du Geburtstag? Ich möchte es in meinen Kalender schreiben.` };
/** First lines that fit today, best first: [{id, chip, text}]. Plain, short, the way you would type it. Never the word every
 *  emergency doctor avoids about a shift. `lang`: en | ar | both | de. `own`: your own saved wording ({name} becomes theirs). */
export function openers(s, f, now = new Date(), { lang = 'en', busyOf = () => [], own = '' } = {}) {
  const n = F.shortName(f), out = [], day = startOfDay(now), st = nowState(s, f, now), x = F.dayState(s, f, day), last = F.lastContact(s, f.id, now), gone = last ? Math.round((day - fromKey(last)) / 864e5) : null;
  let deX = ''; const add = (id, chip, en, ar, why = '') => { if (!out.some(o => o.id === id)) out.push({ id, chip, why, text: lang === 'de' && DE[id] ? DE[id](n, deX) : lang === 'ar' ? ar : lang === 'both' ? `${en}\n${ar}` : en }); };
  const bd = f.birthday ? F.nextBirthday(f.birthday, day) : null, inDays = bd ? Math.round((bd - day) / 864e5) : null, late = f.birthday ? Math.round((day - F.nextBirthday(f.birthday, addDays(day, -5))) / 864e5) : null;
  if (inDays === 0) add('bday', '🎂 Birthday', `Happy birthday ${n}! Wishing you a great year`, `كل عام وأنت بخير ${n}!`, 'It is their birthday today');
  else if (late > 0 && late <= 5) add('bdaylate', '🎂 Belated', `Happy belated birthday ${n}! I hope you had a good one`, `كل عام وأنت بخير ${n}! وآسف على التأخير`, `Their birthday was ${late === 1 ? 'yesterday' : `${late} days ago`}`);
  const th = SW.thanksFor(s, f, now); if (th) { const w = SW.when(th.date, now); add('thanks', 'Say thanks', `Hey ${n}, thank you again for taking my shift ${w}`, `هلا ${n}، شكراً مرة ثانية على أخذ المناوبة عني`, `They took your shift ${w}`); }
  const ask = L.asksNow(s, now).find(a => a.f.id === f.id); if (ask) deX = ask.a.text; if (ask) add('ask', '👂 Your question', `Hey ${n}, ${ask.a.text.charAt(0).toLowerCase()}${ask.a.text.slice(1)}`, `هلا ${n}، ${ask.a.text}`, 'You wanted to ask them something');
  const mine = siteToday(R.meKey(), day), theirs = siteToday(f.rotaKey, day);
  const same = mine && theirs && mine.site === theirs.site && Math.min(mine.end, theirs.end) - Math.max(mine.start, theirs.start) >= 4 * H && minsNow(now) >= Math.min(mine.end, theirs.end);
  if (same) add('same', '🏥 Worked together', `Good working with you today ${n}. Home already?`, `يعطيك العافية ${n}، وصلت البيت؟`, `You both worked at ${mine.site} today`);
  if (x.afterNight && st.kind !== 'working') add('night', '🌙 After a night', `Hey ${n}, how was the night? I hope you got some sleep`, `هلا ${n}، كيف كانت المناوبة؟ إن شاء الله ارتحت شوي`, 'They came off a night this morning');
  const both = bothOff(s, f, now, 7, busyOf), n0 = both ? Math.round((both - day) / 864e5) : 0;
  if (both) deX = DE_DAY(both, now); if (both) add('off', `☕ Both off ${n0 === 0 ? 'today' : n0 === 1 ? 'tomorrow' : DAY_NAMES[both.getDay()].slice(0, 3)}`, `Hey ${n}, we're both off ${dayName(both, now)}. Coffee?`, `هلا ${n}، كلنا إجازة ${AR_DAY(both, now)}. قهوة؟`, `You are both off ${dayName(both, now)}`);
  if (x.status === 'leave') add('leave', '🌴 On leave', `Hey ${n}, how is the leave going?`, `هلا ${n}، كيف الإجازة؟`, 'They are on leave');
  if (st.kind === 'later' && (x.type === 'N' || x.start >= 17 * H)) add('tonight', '💪 On tonight', `Hey ${n}, good luck tonight`, `هلا ${n}، الله يعينك الليلة`, `They are on tonight from ${F.hhmm(x.start)}`);
  if (gone != null && gone >= 30) add('while', '👋 Been a while', `Hey ${n}, it's been a while! How have you been?`, `هلا ${n}، من زمان ما سمعنا أخبارك! كيف الأمور؟`, `Last in touch ${sinceWords(last, now)}`);
  const open = ask ? null : L.askList(s, f.id)[0]; if (open) { deX = open.text; add('askany', '👂 Your question', `Hey ${n}, ${open.text.charAt(0).toLowerCase()}${open.text.slice(1)}`, `هلا ${n}، ${open.text}`, 'You wanted to ask them something'); }
  add('hi', '👋 How are you', `Hey ${n}, how are you doing?`, `هلا ${n}، كيفك؟`, last ? `Last in touch ${sinceWords(last, now)}` : '');
  if (!f.birthday && !/birthday/.test(out[0].id)) add('when', '🎂 Ask their birthday', `Hey ${n}, when is your birthday? I want to put it in my calendar`, `هلا ${n}، متى عيد ميلادك؟ أبغى أحطه في التقويم`);
  if (own) out.splice(1, 0, { id: 'own', chip: '✎ Your words', why: '', text: own.replaceAll('{name}', n) });
  return out.slice(0, 6);
}
/** Your own words, kept as a pattern: their name becomes {name}. '' when it is one of Sudachi's lines unchanged. */
export const ownPattern = (text, f, lines = []) => { const t = String(text || '').trim(); return !t || t.length > 160 || lines.some(o => o.text === t) ? '' : t.replaceAll(F.shortName(f), '{name}'); };

const jitter = (id, k) => { let h = 7; for (const c of `${id}${k}`) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 100) / 100; };   // so it is not the same face every evening
/** Good people to write to now, best first: [{f, why, state, line, score}]. One a day is plenty, so Today shows only the first.
 *  Left out: anyone set to "never on Today", anyone you were in touch with in the last week (or half their own gap). */
export function goodPeople(s, now = new Date(), { busyOf = () => [], skip = [], lang = 'en', cc = '966' } = {}) {
  const day = startOfDay(now), k = keyOf(now), out = [];
  for (const f of F.friendList(s)) {
    if (f.onToday === 'never' || skip.includes(f.id)) continue;
    const last = F.lastContact(s, f.id, now), since = last ? Math.round((day - fromKey(last)) / 864e5) : null, gap = F.cadence(f) || 30, bday = f.birthday && F.nextBirthday(f.birthday, day) && +F.nextBirthday(f.birthday, day) === +day;
    if (!bday && since != null && since < Math.min(7, gap)) continue;
    if (bday && since === 0) continue;
    if (rec(s.outings).some(o => o.planned && o.who.includes(f.id) && o.date >= k && o.date <= keyOf(addDays(day, 3)))) continue;   // you see them soon anyway
    const state = nowState(s, f, now), lines = openers(s, f, now, { lang, busyOf }), line = lines[0], l = F.links(f, cc);
    let score = { bday: 100, bdaylate: 30, thanks: 26, ask: 22, same: 14, off: 12, night: 8, leave: 6, tonight: 6, while: 4, askany: 5 }[line.id] || 0;
    if (!state.ok) score -= 40; if (!l.wa) score -= 15; if (f.fav) score += 6; score += { inner: 6, close: 3 }[f.circle] || 0;
    score += since == null ? 3 : Math.min(8, since / gap * 4); score += jitter(f.id, k) * 5;
    out.push({ f, why: line.why, state, line, score });
  }
  return out.sort((a, b) => b.score - a.score);
}
/** The next day (today included) when somebody is free with you, and who: {date, faces, me} or null. Evenings between two long
 *  shifts never count (Settings › Your day can change that). */
export function nextTogether(s, now = new Date(), { busyOf = () => [], cfg = {}, days = 21 } = {}) {
  for (let i = 0; i < days; i++) { const d = addDays(startOfDay(now), i), faces = F.todayFaces(s, d, { busy: busyOf(d), now, cfg }); if (faces.some(x => x.window)) return { date: d, faces, me: F.meState(s, d, busyOf(d)) }; }
  return null;
}
