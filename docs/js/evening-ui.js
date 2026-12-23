// The sheet of "Plan my evening" (evening.js): your hours, three evenings with somebody, something for yourself. A press opens the invite,
// filled in; nothing is sent and nothing is planned by itself.
import { h, addDays, startOfDay, keyOf } from './util.js';
import * as F from './social.js';
import * as E from './evening.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { recall, keep } from './keep.js';
import { hint } from './hint.js';
import { onSwipe } from './hold.js';

let ctx = null;
export function initEvening(c) { ctx = c; }
const S = () => ctx.S(), MOODS = [['', 'Anything'], ['out', 'Go out'], ['home', 'At home']], t = (m) => F.hhmm(m % 1440), list = (n) => n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0];
const words = { short: (e) => `You finish at ${t(e.until)} and start again at ${t(e.next)}. Rest comes first.`, work: (e) => e.until ? `You work until ${t(e.until)}.` : 'You work that evening.', busy: () => 'This evening is already full.', late: () => 'It is late, and that is fine.', unknown: () => 'Your rota for that day is not here yet.' };

export function eveningSheet(d0 = new Date()) {
  let day = startOfDay(d0), mood = recall('evening.mood', ''), skip = []; if (!MOODS.some(m => m[0] === mood)) mood = '';
  const wrap = h('div', { class: 'ev' }), today = startOfDay(new Date()), ref = ctx.sheet([wrap]), move = (n) => { const d = addDays(day, n); if (d < today) return; day = d; skip = []; paint(); };
  const paint = () => {
    const s = S(), e = E.evening(s, day, { busyOf: ctx.busyOf, mood, skip }), isToday = +day === +today, name = (id) => F.shortName(s.friends[id]);
    const title = h('h2', {}, isToday ? 'This evening' : SU.dayLabel(day), h('small', {}, isToday ? SU.dayLabel(day) : 'the evening'));
    const facts = e.window ? `Free from ${t(e.window[0])} to ${t(e.window[1])}${e.next != null && e.homeBy != null ? `, you work at ${t(e.next)} the next day` : ''}` : words[e.status](e);
    const row = (x) => h('div', { class: 'ev-row' }, h('div', { class: 'ev-who' }, x.who.slice(0, 3).map(id => h('button', { class: 'nd-face', 'aria-label': `${s.friends[id].name}: open`, onClick: () => PU.profileSheet(s.friends[id]) }, PU.ring(s.friends[id], { size: 40 })))),
      h('div', { class: 'grow' }, h('b', { dir: 'auto' }, x.what), h('div', { class: 'small' }, `With ${list(x.who.map(name))}, ${t(x.window[0])} to ${t(x.window[1])}`), x.why ? h('small', { class: 'dim' }, x.why) : null, x.food ? h('small', { class: 'tg-food' }, `Food: ${x.food}`) : null),
      h('button', { class: 'btn sm', 'aria-label': `Ask ${list(x.who.map(name))}: ${x.what}`, onClick: () => SU.inviteSheet(x.who, { date: day, key: keyOf(day), window: x.window, who: x.who }, x.what) }, 'Ask'));
    const shown = [...e.ideas, ...e.ask, ...e.solo].map(x => x.key), next = e.status !== 'free' ? E.nextFree(s, day, { busyOf: ctx.busyOf }) : null, more = shown.length && (() => { const y = E.evening(s, day, { busyOf: ctx.busyOf, mood, skip: [...skip, ...shown] }); return y.ideas.length || y.ask.length || y.solo.length; })();
    wrap.replaceChildren(...[SU.stepper(title, +day > +today ? () => move(-1) : null, () => move(1), 'evening'),
      h('div', { class: 'ev-when hinted' }, h('span', {}, facts), hint('How this is put together', ['Your free hours come from your rota and your calendar, and it stops nine hours before your next shift.', 'The ideas come from your places, your wishlist, MyLibrary and Zest, for people who are free then. Food they avoid is left out.', 'Sudachi does not know opening hours: check before you go.'])),
      e.status === 'free' ? h('div', { class: 'chips', role: 'group', 'aria-label': 'What you feel like' }, MOODS.map(([id, l]) => h('button', { class: `chip ${mood === id ? 'sel' : ''}`, 'aria-pressed': String(mood === id), onClick: () => { mood = id; keep('evening.mood', id); skip = []; paint(); } }, l))) : null,
      e.ideas.length ? h('div', { class: 'ev-list' }, e.ideas.map(row)) : e.status === 'free' && !e.ask.length ? h('p', { class: 'small muted' }, skip.length ? 'That was everything for this evening.' : mood ? 'Nothing saved fits that. Try Anything.' : 'Nobody you know the hours of is free then.') : null,
      e.ask.length ? h('section', { class: 'ev-solo' }, h('h3', {}, 'Their hours are not here, so just ask'), e.ask.map(row)) : null,
      e.hello ? h('div', { class: 'ev-row' }, h('div', { class: 'ev-who' }, PU.ring(e.hello, { size: 40 })), h('div', { class: 'grow' }, h('b', {}, `Say hi to ${F.shortName(e.hello)}`), h('small', { class: 'dim' }, 'A message is enough for tonight.')), h('button', { class: 'btn sm', onClick: () => SU.helloSheet(e.hello) }, 'Write')) : null,
      e.solo.length ? h('section', { class: 'ev-solo' }, h('h3', {}, 'On your own'), e.solo.map(x => h('div', { class: 'tg-row' }, h('span', { class: 'tg-ic', 'aria-hidden': 'true' }, x.icon), h('div', { class: 'grow' }, h('b', { dir: 'auto' }, x.what), h('small', {}, x.why))))) : null,
      h('div', { class: 'row wrap sh-foot' }, more ? h('button', { class: 'btn grow', onClick: () => { skip = [...skip, ...shown]; paint(); } }, 'Other ideas') : skip.length ? h('button', { class: 'btn grow', onClick: () => { skip = []; paint(); } }, 'From the start') : null,
        next ? h('button', { class: 'btn primary grow', onClick: () => { day = next; skip = []; paint(); } }, `Next free evening: ${SU.dayLabel(next)}`) : null)].flat().filter(Boolean));
  };
  onSwipe(wrap, { left: () => move(1), right: () => move(-1) }); paint(); return ref;
}
