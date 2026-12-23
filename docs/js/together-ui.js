// "Do together": what fits this person or this group, from MyLibrary, Zest and your own lists (together.js), and the cards about your
// people (recall.js). Both only show what you saved.
import { h } from './util.js';
import * as F from './social.js';
import * as T from './together.js';
import * as RC from './recall.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { about, hint } from './hint.js';

let ctx = null;
export function initTogether(c) { ctx = c; }
const S = () => ctx.S();
/** The list for one person or several: a row says what, why, and has a Plan button. null when there is nothing worth saying. */
export function ideaRows(ids, { n = 3, plan = null } = {}) {
  const all = T.suggest(S(), ids, { n: 8 }); if (!all.length) return null; const box = h('div', { class: 'tg' }); let open = false;
  const row = (x) => h('div', { class: 'tg-row' }, h('span', { class: 'tg-ic', 'aria-hidden': 'true' }, x.icon), h('div', { class: 'grow' }, h('b', { dir: 'auto' }, x.title), h('small', {}, x.why), x.food ? h('small', { class: 'tg-food' }, `Food: ${x.food}`) : null), h('button', { class: 'btn sm', 'aria-label': `Plan: ${x.what}`, onClick: () => plan ? plan(x) : SU.inviteSheet(ids, null, x.what) }, 'Plan'));
  const paint = () => box.replaceChildren(...all.slice(0, open ? 8 : n).map(row), ...(all.length > n ? [h('button', { class: 'nd-more', onClick: () => { open = !open; paint(); } }, open ? 'Show less' : `${all.length - n} more`)] : [])); paint(); return box;
}
export const ideasHint = () => hint('Where these ideas come from', ['From what you saved about them, matched to your films, books and games in MyLibrary, your dishes and rated places in Zest, and your own wishlist and places.', 'Food they avoid is left out when you have written it down. Check with them anyway.']);
/** The optional card on Today: ideas for whoever is free with you next. */
export function togetherCard(faces, day) {
  const ids = faces.filter(x => x.window).slice(0, 3).map(x => x.f.id), used = new Set(), one = ids.map(id => { const x = T.suggest(S(), [id], { n: 8 }).find(y => !used.has(y.title)); if (x) used.add(x.title); return [id, x]; }).filter(x => x[1]); if (!one.length) return null;
  return h('section', { class: 'card tgc' }, h('div', { class: 'gl-h' }, h('span', { class: 'hinted' }, 'Do together', ideasHint())), one.map(([id, x]) => { const f = S().friends[id]; return h('div', { class: 'tg-row' }, h('button', { class: 'nd-face', 'aria-label': `${f.name}: open`, onClick: () => PU.profileSheet(f) }, PU.ring(f, { size: 36 })), h('div', { class: 'grow' }, h('b', { dir: 'auto' }, x.title), h('small', {}, x.why), x.food ? h('small', { class: 'tg-food' }, `Food: ${x.food}`) : null), h('button', { class: 'btn sm', onClick: () => { const m = faces.find(y => y.f.id === id); SU.inviteSheet([id], { date: day.date, key: day.key, window: m.window, who: [id] }, x.what); } }, 'Plan')); }));
}

// ───────────── cards about your people
const PICKS = [['all', 'Everyone', () => true], ['close', 'Close', (f) => ['inner', 'close'].includes(f.circle) || f.fav], ['family', 'Family', (f) => f.kind === 'family'], ['work', 'Colleagues', (f) => ['gp', 'nurse', 'colleague'].includes(f.kind)]];
/** Ten cards, then it is over: no score, nothing kept. `ids`: only these people. */
export function recallSheet(ids = null) {
  const wrap = h('div', { class: 'rc' }), ref = ctx.sheet([wrap]); let pick = 'all', list = [], again = [], shown = false;
  const people = (p = pick) => F.friendList(S()).filter(f => ids ? ids.includes(f.id) : PICKS.find(x => x[0] === p)[2](f)), start = () => { list = RC.round(RC.cards(S(), people())); again = []; shown = false; paint(); };
  const next = (ok) => { const c = list.shift(); if (!ok) again.push(c); if (!list.length && again.length) { list = again; again = []; } shown = false; paint(); };
  const paint = () => {
    const c = list[0], f = c && S().friends?.[c.who], sizes = ids ? [] : PICKS.map(([id, l]) => [id, l, RC.cards(S(), people(id)).length]).filter(x => x[2]);
    const head = [about('Know your people', ['Small things you saved, as cards. Nothing is counted or kept, and nothing reminds you.', 'The cards come from Good to know, birthdays, food, how you met and what you last did together.'], 'About these cards'), sizes.length > 1 ? h('div', { class: 'chips rc-who' }, sizes.map(([id, l]) => h('button', { class: `chip ${pick === id ? 'sel' : ''}`, 'aria-pressed': String(pick === id), onClick: () => { pick = id; start(); } }, l))) : null];
    const body = c ? [h('button', { class: `rc-card ${shown ? 'on' : ''}`, 'aria-live': 'polite', onClick: () => { if (!shown) { shown = true; paint(); } } }, c.kind === 'who' && !shown ? h('span', { class: 'rc-q' }, '?') : PU.ring(f, { size: 76 }), h('span', { class: 'rc-ask', dir: 'auto' }, c.ask), shown ? h('b', { class: 'rc-a', dir: 'auto' }, c.answer) : h('small', {}, c.kind === 'who' ? 'Who is it? Press to see' : 'Press to see')),
        shown ? h('div', { class: 'row rc-acts' }, h('button', { class: 'btn grow', onClick: () => next(false) }, 'Show it again'), h('button', { class: 'btn primary grow', 'data-go': '', onClick: () => next(true) }, 'Knew it')) : h('div', { class: 'row rc-acts' }, h('button', { class: 'btn primary grow', 'data-go': '', onClick: () => { shown = true; paint(); } }, 'Show'))]
      : [h('div', { class: 'rc-end' }, RC.cards(S(), people()).length ? [h('b', {}, 'That is all of them.'), h('div', { class: 'row rc-acts' }, h('button', { class: 'btn grow', onClick: start }, 'Another round'), h('button', { class: 'btn primary grow', onClick: () => ref.close() }, 'Done'))] : [h('b', {}, 'No cards yet'), h('p', { class: 'small muted' }, 'Write a small thing on someone’s page, like “likes tea”, and it becomes a card.')])];
    wrap.replaceChildren(...[...head, ...body].filter(Boolean)); wrap.querySelector('[data-go]')?.focus({ preventScroll: true });
  };
  start();
}
