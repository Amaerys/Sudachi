// Today, calm (owner's note 25/11/2026: "crowded and messy"): what is next, who is free with you, what needs you, and the week. Since 1.8
// each of them is a card of its own that you can fold at its corner, move or put away, and the screen stays the way you left it.
// Every way to add something lives behind the +.
import * as KU from './facts-ui.js';
import * as K from './facts.js';
import { h, toast, keyOf, fromKey, addDays, startOfDay, relDay, DAY_SHORT, DAY_NAMES, MONTHS } from './util.js';
import * as F from './social.js';
import * as X from './extras.js';
import * as R from './roster.js';
import * as CZ from './custom.js';
import * as HUB from './hub.js';
import * as PU from './person-ui.js';
import * as SU from './social-ui.js';
import * as L from './life.js';
import * as LU from './life-ui.js';
import * as HI from './hello.js';
import { gridCard } from './grid-ui.js';
import { personMenu, held, heldDay, menuSheet } from './menu.js';
import { shiftPic, shiftWords } from './shift-ui.js';
import { foldable, foldedCount, openAll, setFolded, isFolded } from './fold.js';
import { onHold, onSwipe } from './hold.js';
import { hint } from './hint.js';
import { togetherCard } from './together-ui.js';
import { waiting, itemSheet } from './line-ui.js';
import { eveningSheet } from './evening-ui.js';
import * as SW from './swaps.js';
import { inboxCard } from './inbox.js';

let ctx = null;
export function initToday(c) { ctx = c; try { matchMedia('(min-width: 900px)').addEventListener('change', () => { if (document.documentElement.dataset.view === 'today') ctx.render(); }); } catch {} }
const S = () => ctx.S();
const { busyOf, dayLabel, win, nameOf, av, some, days, cc, langNow, waLink, helloSheet, friendSheet, inviteSheet, outingSheet, findSheet, facesSheet, cancelOuting, daySheet, safe, stepper } = SU;
let faceDay = null, weekAt = 0;   // the day the faces show and the week on screen: back to now with every new day
const cap = (t) => t ? t[0].toUpperCase() + t.slice(1) : '';
let showAllNeeds = false;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const relLow = (k) => { const t = relDay(fromKey(k)); return /^(Today|Tomorrow|Yesterday)$/.test(t) ? t.toLowerCase() : t; };
const weekStartKey = (now) => { const d = startOfDay(now); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return keyOf(d); };   // weeks start on Saturday
/** Who Today already offered and you passed on ("Someone else"), for this day only, on this device only. */
const HI_KEY = 'clementine.hi';
const passed = () => { try { const j = JSON.parse(localStorage.getItem(HI_KEY) || '{}'); return j.d === keyOf(new Date()) && Array.isArray(j.ids) ? j.ids : []; } catch { return []; } };
const pass = (id) => { const l = passed(); try { localStorage.setItem(HI_KEY, JSON.stringify({ d: keyOf(new Date()), ids: [...new Set([...l, id])] })); } catch {} };
/** The hello: one person, why now, and the line itself. One tap sends you to WhatsApp with it. */
function hello(s, now, again = false) {
  const k = keyOf(now), skip = passed(), fr = F.friendList(s), done = fr.filter(f => F.lastContact(s, f.id, now) === k);
  let list = HI.goodPeople(s, now, { busyOf, skip, lang: langNow(), cc: cc() });
  const born = list.find(x => x.line.id === 'bday');
  if (done.length && !born && !again && !passed().includes('more')) return [h('div', { class: 'nx-kicker' }, 'In touch today'),
    h('div', { class: 'nx-main' }, h('div', { class: 'nx-who' }, done.slice(0, 3).map(f => av(f, { size: 46 }))), h('div', { class: 'grow' }, h('div', { class: 'nx-title' }, some(done.map(f => F.shortName(f)), 3)), h('div', { class: 'small muted' }, 'One hello a day is plenty.'))),
    list.length ? h('div', { class: 'row wrap nx-acts' }, h('button', { class: 'btn', onClick: () => { pass('more'); ctx.render(); } }, 'Someone else too')) : null];
  if (!list.length) { if (skip.filter(x => x !== 'more').length) return [h('div', { class: 'nx-kicker' }, 'Say hi'), h('div', { class: 'nx-title' }, 'That is everyone for today'), h('div', { class: 'row wrap nx-acts' }, h('button', { class: 'btn', onClick: () => { try { localStorage.removeItem(HI_KEY); } catch {} ctx.render(); } }, 'Start again'))]; return null; }
  const { f, why, state, line } = list[0], l = F.links(f, cc());
  return [h('div', { class: 'nx-kicker' }, line.id === 'bday' ? 'Birthday today' : 'Say hi'),
    h('div', { class: 'nx-main' }, held(h('button', { class: 'hi-face', 'aria-label': `${f.name}: open`, onClick: () => personMenu(f) }, av(f, { size: 56 })), f), h('div', { class: 'grow' }, h('div', { class: 'nx-title' }, F.shortName(f)), h('div', { class: 'small muted' }, [why, state.text && !/night|tonight|leave/.test(line.id) && !(/off today$/.test(why) && state.kind === 'off') ? state.text : ''].filter(Boolean).join(' · ') || F.FRIEND_KINDS.find(x => x.id === f.kind)?.label))),
    h('button', { class: 'hi-bubble', dir: 'auto', 'aria-label': `Message: ${line.text}. Tap to change it`, onClick: () => helloSheet(f) }, line.text, h('small', { 'aria-hidden': 'true' }, 'Tap to change')),
    h('div', { class: 'row wrap nx-acts' }, l.wa ? waLink(f, () => line.text, 'btn primary grow', '💬 Open WhatsApp') : h('button', { class: 'btn primary grow', onClick: () => friendSheet(f) }, 'Add their number'),
      list.length > 1 ? h('button', { class: 'btn', onClick: () => { pass(f.id); ctx.render(); } }, 'Someone else') : null)];
}
/** Home-screen shortcut and Citrus link (?do=hi): the hello for the best person right now. */
export function helloNow() { const x = HI.goodPeople(S(), new Date(), { busyOf, skip: passed(), cc: cc() })[0]; x ? helloSheet(x.f) : ctx.go('people'); }
function nextUp(s, now, today, cz) {
  const up = HUB.upcoming(s, now), soon = up.find(o => o.date <= keyOf(addDays(today, 1)));
  const when = (o) => `${relDay(fromKey(o.date))}${o.start != null ? ` at ${F.hhmm(o.start)}` : ''}`;
  let body = null;
  if (soon) {
    body = [h('div', { class: 'nx-kicker' }, `Next · ${when(soon)}`),
      h('div', { class: 'nx-main' }, h('div', { class: 'nx-who' }, soon.who.slice(0, 3).map(id => S().friends?.[id] ? av(S().friends[id], { size: 46 }) : null)), h('div', { class: 'grow' }, h('div', { class: 'nx-title' }, `${soon.what || 'Meet-up'}${soon.who.length ? ` with ${soon.who.map(w => nameOf(w, soon)).join(', ')}` : ''}`),
        h('div', { class: 'small muted' }, [soon.where, L.rsvpLine(soon), soon.bring?.length ? `${soon.bring.filter(b => !b.done).length} to bring` : ''].filter(Boolean).join(' · ') || 'Planned'))),
      h('div', { class: 'row wrap nx-acts' }, h('button', { class: 'btn primary', onClick: () => outingSheet(soon) }, 'Open the plan'), soon.who.length > 1 ? h('button', { class: 'btn', onClick: () => LU.rsvpSheet(soon) }, '🙋 Who’s coming') : null,
        up.length > 1 ? h('button', { class: 'btn ghost', onClick: () => ctx.go('outings') }, `${plural(up.length - 1, 'more plan')}`) : null)];
  } else if (!cz.today.sections.hidden.includes('overdue')) body = hello(s, now);
  const next = up.find(o => o !== soon);
  if (!body) body = [h('div', { class: 'nx-kicker' }, 'Today'), h('div', { class: 'nx-title' }, next ? `Next plan: ${next.what || 'meet-up'}, ${when(next).toLowerCase()}` : 'Nothing planned'), h('div', { class: 'row wrap nx-acts' }, next ? h('button', { class: 'btn primary', onClick: () => outingSheet(next) }, 'Open the plan') : h('button', { class: 'btn primary', onClick: () => findSheet() }, '🔎 Find a day'))];
  return h('section', { class: 'card hero nx' }, ...body.filter(Boolean));
}
/** Who is free when you are: today while that is still possible, else the next day you share. ‹ › or a swipe looks at another day. */
function facesCard(s, now, today, cz) {
  if (faceDay && faceDay < today) faceDay = null; if (!F.friendList(s).length) return null;
  const nt = faceDay ? null : HI.nextTogether(s, now, { busyOf, cfg: cz.today }), date = faceDay || nt?.date || today, faces = nt ? nt.faces : F.todayFaces(s, date, { busy: busyOf(date), now, cfg: cz.today }), me = F.meState(s, date, busyOf(date)), n = Math.round((date - today) / 864e5), end = F.scheduleEnd();
  const day = n === 0 ? 'today' : n === 1 ? 'tomorrow' : dayLabel(date), mine = me.status === 'work' && me.end != null && me.end <= 1440 ? 'after your shift' : me.status === 'work' ? 'you are on shift' : me.afterNight ? 'after your sleep' : me.status === 'off' ? 'your day off' : me.status === 'leave' ? 'your leave' : '', free = faces.filter(x => x.window), gap = end && date > end;
  // who works that day and where: a friend on overtime must never look free
  const at = F.friendList(s).filter(f => f.rotaKey && f.onToday !== 'never').map(f => ({ f, sh: R.shiftOf(f.rotaKey, date) })).filter(x => x.sh?.kind === 'work' && !free.some(y => y.f.id === x.f.id));
  const face = (x) => { const sh = x.f.rotaKey ? R.shiftOf(x.f.rotaKey, date) : null, o = { at: { date, window: x.window, frac: x.frac }, onToday: true };
    return held(h('button', { class: `td-face ${x.window ? '' : 'busy'}`, onClick: () => personMenu(x.f, o), 'aria-label': `${x.f.name}${x.window ? `, free with you ${win(x.window)}` : ', not free'}${sh?.kind === 'work' ? `, ${shiftWords(sh, R.unitOf(x.f.rotaKey))}` : ''}` }, h('span', { class: 'td-pic' }, av(x.f, { size: 52, frac: x.frac, dim: !x.window }), shiftPic(sh, 22, R.unitOf(x.f.rotaKey))), h('b', {}, F.shortName(x.f)), h('small', {}, x.window ? (x.window[1] - x.window[0] >= 480 ? 'all day' : `from ${F.hhmm(x.window[0])}`) : 'busy')), x.f, o); };
  const go = (k) => { const to = addDays(date, k); if (to < today) return; faceDay = to; ctx.render(); };
  const card = h('section', { class: 'card fc' }, h('div', { class: 'gl-h' }, h('span', {}, free.length ? 'Free with you' : 'Your people'), h('button', { class: 'gl-more', 'aria-label': 'Choose who shows here', onClick: () => facesSheet() }, 'Choose')),
    stepper([h('b', {}, cap(day)), mine ? h('small', {}, mine) : null], n > 0 ? () => go(-1) : null, () => go(1)),
    faces.length ? h('div', { class: 'td-faces' }, faces.map(face)) : h('div', { class: 'small muted fc-none' }, gap ? `The rota in Opus ends ${dayLabel(end)}. Load the next one there and this fills by itself.` : cz.today.show === 'pinned' ? 'Pin people with Choose to see them here.' : 'Nobody is free at the same time as you.'),
    at.length ? h('div', { class: 'fc-at' }, at.slice(0, 6).map(({ f, sh }) => held(h('button', { class: 'fc-w', title: shiftWords(sh, R.unitOf(f.rotaKey)), 'aria-label': `${F.shortName(f)}: ${shiftWords(sh, R.unitOf(f.rotaKey))}`, onClick: () => personMenu(f, { at: { date } }) }, shiftPic(sh, 24, R.unitOf(f.rotaKey)), h('span', {}, F.shortName(f))), f, { at: { date } })), at.length > 6 ? h('button', { class: 'fc-w', onClick: () => daySheet(date) }, `+${at.length - 6}`) : null) : null,
    h('div', { class: 'row wrap nx-plan' }, h('button', { class: 'btn sm', onClick: () => eveningSheet(date) }, n === 0 ? 'Plan my evening' : 'Plan that evening'), free.length > 1 ? h('button', { class: 'btn sm ghost', onClick: () => findSheet(free.slice(0, 3).map(x => x.f.id)) }, 'Find a day') : null));
  onSwipe(card, { left: () => go(1), right: () => go(-1) }); card.dataset.note = `${free.length ? plural(free.length, 'person').replace('persons', 'people') : 'nobody'} ${day}`; return card;
}
/** What went well, as rings: people this week, people this month (or your circles), weeks in a row. Shown only when there is
 *  something to show: three zeros after a busy month help nobody. */
function glance(s, now) {
  const fr = F.friendList(s), wk = weekStartKey(now), mk = keyOf(now).slice(0, 8) + '01', cs = L.circles(s, now).filter(c => c.id), placed = cs.reduce((n, c) => n + c.people.length, 0), ok = cs.reduce((n, c) => n + c.ok, 0);
  const since = (k) => fr.filter(f => { const l = F.lastContact(s, f.id, now); return l && l >= k; }).length, week = since(wk), month = since(mk), streak = L.weekStreak(s, now); if (!week && !streak) return null;
  const next = streak < 4 ? 4 : streak < 12 ? 12 : Math.ceil((streak + 1) / 10) * 10;
  const ring = (cls, frac, big, label) => h('div', { class: `gl-ring ${cls}` }, h('svg', { viewBox: '0 0 36 36', 'aria-hidden': 'true' }, h('circle', { cx: 18, cy: 18, r: 15.5, class: 'bg' }), h('circle', { cx: 18, cy: 18, r: 15.5, class: 'fg', style: { strokeDasharray: `${Math.max(0, Math.min(1, frac)) * 97.4} 100` } })),
    h('div', { class: 'gl-txt' }, h('b', {}, big), h('span', {}, label)));
  const open = () => ctx.go('people', placed ? 'circles' : 'friends');
  return h('section', { class: 'card gl', role: 'button', tabindex: '0', 'aria-label': 'You and your people. Open the list', onClick: (e) => { if (!e.target.closest('.fold-btn, .fold-bar')) open(); }, onKeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); } },
    h('div', { class: 'gl-h' }, h('span', {}, 'You and your people')),
    h('div', { class: 'gl-rings' }, ring('r-week', week / 3, `${week}`, 'this week'),
      placed ? ring('r-circ', ok / placed, `${ok}`, 'close by lately') : ring('r-circ', month / Math.max(3, Math.min(8, fr.length)), `${month}`, 'this month'),
      ring('r-streak', streak / next, `${streak}`, `week${streak === 1 ? '' : 's'} in a row`)));
}
/** Only what needs you, worst first: three at most, the rest behind "more". Each says one thing and offers one action. */
function needsYou(s, now, due, cz) {
  const hidden = cz.today.sections.hidden, items = [];
  const add = (id, sev, ic, title, sub, label, run, face = null, alt = null) => { if (!hidden.includes(id)) items.push({ id, sev, ic, title, sub, label, run, face, alt }); };
  // one question at a time, newest first, however many plans went by while you were away
  for (const o of due.slice(0, 1)) add('due', 3, '📅', `Did ${o.what ? o.what.toLowerCase() : 'the meet-up'} happen?`, `${relDay(fromKey(o.date))}${o.who.length ? `, with ${o.who.map(w => nameOf(w, o)).join(', ')}` : ''}${due.length > 1 ? ` · 1 of ${due.length}` : ''}`, 'Yes', (e) => { ctx.cheer(e.currentTarget); ctx.update(x => F.logOuting(x, { ...o, planned: false })); toast('Logged: last-seen dates updated', 'ok', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'outings', 'outing', o.id, o)) } }); }, null, ['No', () => cancelOuting(o, 'Taken off')]);
  const k0 = keyOf(now), planSoon = HUB.upcoming(s, now).some(o => o.date <= keyOf(addDays(startOfDay(now), 1))), helloOn = !planSoon && !hidden.includes('overdue');
  for (const b of F.birthdays(s, now, 7).filter(b => !(b.friend && b.birthday && b.inDays === 0 && (helloOn || F.lastContact(s, b.friend.id, now) === k0))).slice(0, 4)) add('birthdays', b.inDays === 0 ? 3.2 : b.inDays === 1 ? 2.6 : 1.9 - b.inDays * 0.05, '🎂', `${b.birthday ? `${b.name}’s birthday` : `${b.name}: ${b.label}`} ${b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${days(b.inDays)}`}`, b.age ? (b.birthday ? `turns ${b.age}` : `${b.age} years`) : b.friend?.gifts?.length ? `gift idea: ${b.friend.gifts[0].text || b.friend.gifts[0]}` : '', b.friend ? (b.inDays === 0 ? 'Say it' : 'Open') : 'Card', () => b.friend ? (b.inDays === 0 ? helloSheet(b.friend) : PU.profileSheet(b.friend)) : ctx.personSheet(b.key), b.friend);
  { const l = waiting(), x = l[0]; if (x) add('citrus', 2.8, '📓', x.r.raw || x.r.what || 'In touch', `From Citrus: ${x.why}${l.length > 1 ? ` · 1 of ${l.length}` : ''}`, 'Choose', () => itemSheet(x.it)); }
  { const t = SW.toThank(s, now); if (t) add('thanks', 2.2, '💐', SW.words(t.x, F.shortName(t.f), now), 'A short thank you goes a long way', 'Write', () => helloSheet(t.f), t.f); }
  { const q = K.toAsk(s); if (q) add('asks', 2.7, '📓', `Who is ${q.name}?`, `From your journal: “${q.facts[0].text}”`, 'Choose', () => KU.whoSheet(q)); }
  for (const x of L.asksNow(s, now).slice(0, 3)) add('asks', x.why === 'seeing' ? 2.4 : 2.1, '👂', x.a.text, `${F.shortName(x.f)}, ${x.why === 'seeing' ? `you see them ${relLow(x.date)}` : 'to ask'}`, 'Asked', (e) => { ctx.cheer(e.currentTarget); ctx.update(y => L.doneAsk(y, x.a.id, true)); toast('Asked', 'ok', { action: { label: 'Undo', run: () => ctx.update(y => L.doneAsk(y, x.a.id, false)) } }); }, x.f);
  const bal = Object.entries(F.balances(s)).filter(([id, v]) => s.friends?.[id] && Math.abs(v) > 0.009).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (bal.length) { const [id, v] = bal[0], f = s.friends[id]; add('money', 1.3, '💸', v > 0 ? `${F.shortName(f)} owes you ${Math.round(v * 100) / 100} SAR` : `You owe ${F.shortName(f)} ${Math.round(-v * 100) / 100} SAR`, bal.length > 1 ? `and ${plural(bal.length - 1, 'other share')} open` : 'from a shared bill', 'Settle up', () => PU.settleSheet(f), f); }
  for (const p of X.pollList(s).filter(p => p.status === 'open').slice(0, 2)) { const r = X.pollResult(p); add('polls', 1.1, '🗳', `Poll: ${p.title}`, r.best >= 0 ? `best so far: ${r.counts[r.best].length} of ${p.who.length} can make it` : r.answered.length ? `${r.answered.length} of ${p.who.length} answered` : 'no answers ticked yet', 'Pick a time', () => ctx.go('plans')); }
  for (const x of L.lifeAnniversaries(s, now, 2)) add('memories', 1.0, '📸', `${F.shortName(x.friend)}: ${x.years} year${x.years === 1 ? '' : 's'} since ${L.lifeLabel(x.l).toLowerCase()}`, x.inDays === 0 ? 'today' : `in ${days(x.inDays)}`, 'Say something', () => PU.touchSheet([x.friend.id]), x.friend);
  const mem = L.memories(s, now, 0)[0]; if (mem) add('memories', 0.7, '📸', `${mem.years} year${mem.years === 1 ? '' : 's'} ago today: ${mem.kind === 'outing' ? mem.rec.what || 'a meet-up' : L.lifeLabel(mem.rec)}`, mem.kind === 'outing' ? mem.rec.who.map(w => nameOf(w, mem.rec)).join(', ') : nameOf(mem.rec.who, mem.rec), 'Open', () => mem.kind === 'outing' ? outingSheet(mem.rec) : LU.lifeSheet(mem.rec.who, mem.rec));
  const rv = Object.values(s.reviews || {}).filter(r => !r.read).sort((a, b) => b.week.start.localeCompare(a.week.start))[0]; if (rv) add('review', 1.6, '🍊', 'Your weekly review is in', rv.headline || `${rv.answers.length} suggestions from Claude`, 'Read', () => ctx.reviewSheet(rv.id));
  // a plan without a day, and only when there is a day to offer: one at a time
  if (!hidden.includes('wishes')) for (const w of X.wishList(s).filter(w => w.with.some(id => s.friends?.[id])).slice(0, 4)) {
    const ids = w.with.filter(id => s.friends?.[id]), all = F.meetups(s, { ids, busyOf, days: 14, now }).filter(m => m.all).sort((a, b) => a.date - b.date)[0]; if (!all) continue;
    add('wishes', 0.8, X.wishIcon(w.kind), `Pick a day: ${w.name}`, `${ids.length === 1 ? `${nameOf(ids[0])} is` : ids.length === 2 ? `${nameOf(ids[0])} and ${nameOf(ids[1])} are` : 'All of you are'} free with you ${relLow(all.key)}${all.dayLong ? '' : `, ${win(all.window)}`}`, 'Plan', () => inviteSheet(ids, all, w.name), s.friends[ids[0]]); break;
  }
  const tn = X.treatNudge(s); if (tn?.due) add('treat', 0.9, '🍰', 'A treat for the team?', `${days(tn.since)} since the last one (usually every ${tn.usual})`, 'Plans', () => ctx.go('plans'));
  items.sort((a, b) => b.sev - a.sev);
  if (!items.length) return null;   // nothing waiting: say nothing
  const shown = showAllNeeds ? items : items.slice(0, 3);
  const card = h('section', { class: 'card nd' }, h('div', { class: 'nd-h' }, 'Needs you', h('span', { class: 'nd-n' }, String(items.length))),
    shown.map(x => h('div', { class: `nd-row sev${Math.floor(x.sev)}` }, x.face ? held(h('button', { class: 'nd-face', 'aria-label': `${x.face.name}: open`, onClick: () => personMenu(x.face) }, av(x.face, { size: 34 })), x.face) : h('span', { class: 'nd-ic', 'aria-hidden': 'true' }, x.ic), h('div', { class: 'grow' }, h('div', { class: 'nd-t' }, x.title), x.sub ? h('div', { class: 'nd-s' }, x.sub) : null), x.alt ? h('button', { class: 'btn sm ghost', onClick: x.alt[1] }, x.alt[0]) : null, h('button', { class: 'btn sm', onClick: x.run }, x.label))),
    items.length > 3 ? h('button', { class: 'nd-more', onClick: () => { showAllNeeds = !showAllNeeds; ctx.render(); } }, showAllNeeds ? 'Show less' : `${items.length - 3} more`) : null);
  card.dataset.note = plural(items.length, 'thing'); card.must = items.filter(x => x.id === 'birthdays' && x.sev >= 3).map(x => x.title); return card;
}
/** A week at a glance: a column per day with your shift, its place, and how many are free with you. ‹ › or a swipe turns the week. */
function weekCard(s, now) {
  const start = addDays(startOfDay(now), weekAt * 7), fr = F.friendList(s), minMeet = F.timing().minMeet, today = startOfDay(now);
  const cols = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map(d => {
    const me = F.meState(s, d, busyOf(d)), wins = F.clipToNow(me.windows, d, now), sh = me.status === 'work' ? me.sh : null;
    const n = wins.length ? fr.filter(f => F.dayState(s, f, d).windows.some(w => wins.some(m => Math.min(m[1], w[1]) - Math.max(m[0], w[0]) >= minMeet))).length : 0;
    const lab = me.status === 'work' ? (R.shortOf(sh, 'gp') || (me.type === 'N' || me.end > 1440 ? 'Night' : 'Day')) : me.status === 'leave' ? 'Leave' : me.status === 'off' ? (me.afterNight ? 'Sleep' : 'Off') : R.has() ? '?' : '—', words = sh ? shiftWords(sh, 'gp') : lab === '?' ? 'rota not loaded' : lab;
    return heldDay(h('button', { class: `cw-d ${me.status} ${me.afterNight ? 'post' : ''} ${+d === +today ? 'today' : ''} ${[5, 6].includes(d.getDay()) ? 'we' : ''}`, 'aria-label': `${dayLabel(d)}: ${words}, ${n} free with you`, title: words, onClick: () => daySheet(d) },
      h('small', {}, DAY_SHORT[d.getDay()]), h('b', {}, d.getDate()), h('span', { class: 'cw-p' }, shiftPic(sh, 26, 'gp')), h('span', { class: 'cw-s' }, lab), h('span', { class: 'cw-n' }, n ? `${n} free` : '')), d);
  });
  const go = (k) => { if (weekAt + k < 0) return; weekAt += k; ctx.render(); }, last = addDays(start, 6);
  const card = h('section', { class: 'card td-week' }, h('div', { class: 'gl-h' }, h('span', {}, weekAt ? `${start.getDate()} ${MONTHS[start.getMonth()].slice(0, 3)} to ${last.getDate()} ${MONTHS[last.getMonth()].slice(0, 3)}` : 'The week'), h('span', { class: 'step-sm' }, h('button', { class: 'step-b', 'aria-label': 'Previous week', disabled: !weekAt || null, onClick: () => go(-1) }, '‹'), h('button', { class: 'step-b', 'aria-label': 'Next week', onClick: () => go(1) }, '›'))), h('div', { class: 'cw', role: 'group', 'aria-label': 'This week' }, cols));
  onSwipe(card, { left: () => go(1), right: () => go(-1) }); return card;
}
/** The next birthdays and dates, for whoever wants them on Today. */
function datesCard(s, now) {
  const list = F.birthdays(s, now, 45).slice(0, 5); if (!list.length) return null;
  return h('section', { class: 'card bdc' }, h('div', { class: 'gl-h' }, h('span', {}, 'Birthdays'), h('button', { class: 'gl-more', onClick: () => ctx.go('people', 'birthdays') }, 'All')), list.map(b => { const row = h('button', { class: 'bdc-row', onClick: () => b.friend ? personMenu(b.friend) : ctx.personSheet(b.key) }, b.friend ? av(b.friend, { size: 32 }) : h('span', { class: 'ch-ic sm' }, '🎂'), h('b', { class: 'grow' }, b.birthday ? b.name : `${b.name}: ${b.label}`), h('span', { class: 'small muted' }, b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : dayLabel(b.date))); return b.friend ? held(row, b.friend) : row; }));
}

const BUILD = { next: (s, x) => nextUp(s, x.now, x.today, x.cz), faces: (s, x) => facesCard(s, x.now, x.today, x.cz), needs: (s, x) => needsYou(s, x.now, x.due, x.cz), rings: (s, x) => glance(s, x.now), week: (s, x) => weekCard(s, x.now), birthdays: (s, x) => datesCard(s, x.now), grid: (s) => F.friendList(s).length ? gridCard() : null,
  together: (s, x) => { const nt = HI.nextTogether(s, x.now, { busyOf, cfg: x.cz.today }); return nt ? togetherCard(nt.faces, { date: nt.date, key: keyOf(nt.date) }) : null; } };
const nameOfCard = (id) => CZ.CARDS.find(c => c[0] === id)?.[1] || id, TITLE = { next: 'Say hi', faces: 'Free with you', needs: 'Needs you', rings: 'You and your people', week: 'The week', birthdays: 'Birthdays', together: 'Do together', grid: 'Who is free' }, FULL = new Set(['week', 'grid']), WEIGHT = { next: 3, faces: 2.6, needs: 2.4, rings: 1.6, birthdays: 2 };
/** Put a card away, or bring it back: one tap, with Undo. */
function putAway(id) { const was = CZ.custom(S()).today.cards; ctx.update(x => CZ.setCards(x, { hidden: [...new Set([...was.hidden, id])] })); toast(`${TITLE[id]} is off Today`, '', { action: { label: 'Undo', run: () => ctx.update(x => CZ.setCards(x, was)) } }); }
const moveCard = (id, dir) => { const c = CZ.custom(S()).today.cards, on = c.order.filter(x => !c.hidden.includes(x)), next = CZ.move(on, id, dir); let i = 0; ctx.update(x => CZ.setCards(x, { order: c.order.map(y => c.hidden.includes(y) ? y : next[i++]) })); };
/** Hold a card's title: fold it, move it, put it away. The same is on the Arrange sheet. */
function cardMenu(id) {
  const c = CZ.custom(S()).today.cards, on = c.order.filter(x => !c.hidden.includes(x)), i = on.indexOf(id), shut = isFolded(`today.${id}`);
  menuSheet(h('h2', {}, TITLE[id]), [], [{ icon: shut ? 'open' : 'hide', label: shut ? 'Open it' : 'Fold it', meta: shut ? '' : 'or press the orange corner', run: () => { setFolded(`today.${id}`, !shut); ctx.render(); } }, i > 0 ? { icon: 'up', label: 'Move up', run: () => moveCard(id, -1) } : null, i < on.length - 1 ? { icon: 'down', label: 'Move down', run: () => moveCard(id, 1) } : null, { icon: 'hide', label: 'Take it off Today', run: () => putAway(id) }, { icon: 'gear', label: 'Arrange this screen', run: () => arrangeSheet() }]);
}
/** Everything about how Today looks, in one sheet: which cards, in what order, who shows, and what may come up under "Needs you". */
export function arrangeSheet() {
  const wrap = h('div'); ctx.sheet([wrap]);
  const paint = () => {
    const t = CZ.custom(S()).today, c = t.cards, on = c.order.filter(x => !c.hidden.includes(x)), off = c.order.filter(x => c.hidden.includes(x)), n = foldedCount(), redo = (fn) => { fn(); paint(); };
    const row = (id, i) => h('div', { class: 'cz-row ar-row' }, h('span', { class: 'grow' }, nameOfCard(id)), i == null ? null : [h('button', { class: 'btn sm ghost', 'aria-label': `Move ${nameOfCard(id)} up`, disabled: i === 0 || null, onClick: () => redo(() => moveCard(id, -1)) }, '↑'), h('button', { class: 'btn sm ghost', 'aria-label': `Move ${nameOfCard(id)} down`, disabled: i === on.length - 1 || null, onClick: () => redo(() => moveCard(id, 1)) }, '↓')], h('button', { class: `chip ${i == null ? '' : 'sel'}`, 'aria-pressed': String(i != null), 'aria-label': `${nameOfCard(id)}: ${i == null ? 'hidden' : 'shown'}`, onClick: () => redo(() => ctx.update(x => CZ.setCards(x, { hidden: CZ.toggleIn(c.hidden, id) }))) }, i == null ? 'Hidden' : 'Shown'));
    const hid = t.sections.hidden;
    wrap.replaceChildren(h('h2', { class: 'hinted' }, 'Arrange Today', hint('About arranging Today', 'The order and what shows go to all your devices. Which cards are folded stays on this one. Holding a card’s title opens the same choices.')),
      h('div', { class: 'ar-list' }, on.map(row)), off.length ? h('div', { class: 'ar-list ar-off' }, off.map(id => row(id, null))) : '',
      h('div', { class: 'row wrap', style: { margin: '12px 0' } }, h('button', { class: 'btn grow', onClick: () => facesSheet() }, 'Choose who shows'), n ? h('button', { class: 'btn grow', onClick: () => { openAll(); ctx.render(); paint(); } }, `Open ${n} folded`) : ''),
      h('details', { class: 'pf-more' }, h('summary', {}, 'What “Needs you” may bring up'), h('div', { class: 'chips' }, CZ.NEEDS.map(([id, l]) => h('button', { class: `chip ${hid.includes(id) ? '' : 'sel'}`, 'aria-pressed': String(!hid.includes(id)), onClick: (e) => { const box = e.currentTarget.closest('details'); ctx.update(x => CZ.setCustom(x, 'today', { sections: { ...t.sections, hidden: CZ.toggleIn(hid, id) } })); const open = box.open; paint(); wrap.querySelector('details').open = open; } }, l)))));
  };
  paint();
}

export function renderToday() {
  SU.freshBusy();
  const s = S(), now = new Date(), fr = F.friendList(s), due = F.outingList(s).filter(o => F.outingDue(o, now)), cz = CZ.custom(s);
  const today = startOfDay(now), me = F.meState(s, today, busyOf(today)), mineLeft = F.clipToNow(me.windows, today, now), mins = now.getHours() * 60 + now.getMinutes(), place = me.status === 'work' ? R.whereOf(me.sh, 'gp') : '';
  const myDay = me.status === 'work' && me.start == null ? place || 'at work' : me.status === 'work' && mins >= me.end ? 'your shift is done' : me.prevTail > mins ? `your night ends at ${F.hhmm(me.prevTail)}` : me.status === 'work' ? `${place ? `${place}, ` : 'you work '}${F.hhmm(me.start % 1440)}–${F.hhmm(me.end % 1440)}${me.type === 'N' || me.end > 1440 ? ' tonight' : ''}` : me.status === 'off' ? (me.afterNight ? 'off, after your night' : 'your day off') : me.status === 'leave' ? 'on leave' : R.has() ? 'rota not in Opus yet' : '';
  const out = [h('header', { class: 'td-head' }, h('div', { class: 'grow' }, h('h1', {}, 'Today'), h('p', { class: 'td-sub' }, me.status === 'work' && mins < (me.end ?? 1440) ? shiftPic(me.sh, 24, 'gp') : null, h('span', {}, `${DAY_NAMES[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}${myDay ? `, ${myDay}` : ''}`))),
    h('button', { class: 'td-me', 'aria-label': 'Your face and Customise', title: 'Your face (Settings › Customise)', onClick: () => ctx.editMe() }, PU.meFace(s, 54, mineLeft.length ? Math.min(1, mineLeft.reduce((t, w) => t + w[1] - w[0], 0) / Math.max(1, F.timing().late - F.timing().wake)) : 0)))];
  out.push(inboxCard());
  if (!fr.length && !Object.keys(s.contacts || {}).length) {
    out.push(h('div', { class: 'card hero nx' }, h('div', { class: 'nx-kicker' }, 'Start here'), h('div', { class: 'nx-title' }, 'Your people, and when you can see them'),
      h('p', { class: 'small muted' }, 'Add the people you keep up with. Colleagues linked to their rota row show their shifts by themselves (from Opus).'),
      h('div', { class: 'row wrap nx-acts' }, ctx.signedIn() ? null : h('button', { class: 'btn primary grow', onClick: () => ctx.go('more') }, 'Sign in with Google'), h('button', { class: `btn grow ${ctx.signedIn() ? 'primary' : ''}`, onClick: () => friendSheet(null) }, 'Add a friend'), SU.contactsButton()),
      ctx.signedIn() ? null : h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Used Sudachi before? Sign in first: your people come back from your Drive.')));
    return out;
  }
  const back = ctx.awayDays?.() || 0; if (back >= 14) out[0].querySelector('.td-sub').append(h('span', { class: 'td-back' }, 'Welcome back. Nothing is late here.'));
  const x = { now, today, cz, due }, c = cz.today.cards, cards = c.order.filter(id => !c.hidden.includes(id)).map(id => {
    const el = safe(TITLE[id], () => BUILD[id](s, x)); if (!el || el.classList.contains('sc-broken')) return el ? { id, el } : null;
    const kick = id === 'next' ? el.querySelector('.nx-kicker')?.textContent || 'Today' : TITLE[id], who = id === 'next' ? el.querySelector('.nx-title')?.textContent || '' : '';
    foldable(el, `today.${id}`, kick, { note: el.dataset.note || who, must: el.must || [] }); for (const t of el.querySelectorAll(':scope > .gl-h, :scope > .nd-h, :scope > .nx-kicker, :scope > .fold-bar, :scope > .sg-top > .title')) onHold(t, () => cardMenu(id)); return { id, el };
  }).filter(Boolean);
  // a wide screen fills two columns, the next card into the shorter one, so a folded or hidden card leaves no hole
  let wide = false; try { wide = matchMedia('(min-width: 900px)').matches; } catch {}
  const calm = h('div', { class: 'td-calm' });
  if (!wide) calm.append(...cards.map(k => k.el));
  else { let cols = null; const flush = () => { cols = null; }; for (const { id, el } of cards) { if (FULL.has(id)) { flush(); calm.append(h('div', { class: 'td-full' }, el)); continue; } if (!cols) { cols = [0, 0].map(n => ({ n, el: h('div', { class: 'td-col' }) })); calm.append(h('div', { class: 'td-cols' }, cols.map(k => k.el))); } const t = cols[0].n <= cols[1].n ? cols[0] : cols[1]; t.el.append(el); t.n += el.classList.contains('folded') ? .6 : id === 'needs' ? .8 + .7 * Math.min(3, el.querySelectorAll('.nd-row').length) : WEIGHT[id] || 2; } for (const k of calm.querySelectorAll('.td-cols')) if (!k.children[1].childElementCount) k.classList.add('one'); }
  out.push(calm, h('button', { class: 'btn ghost sm td-arrange', onClick: () => arrangeSheet() }, 'Arrange this screen'));
  return out;
}
void LU;
