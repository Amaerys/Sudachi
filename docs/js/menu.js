// What a hold (or a right click) opens: a person in six big buttons, a day in a few. A hold is the short way, never the only way: a
// person's page and the day sheet have the same buttons on an ordinary press. Nothing here sends anything by itself: WhatsApp opens
// with the words in it and you press send.
import { storySheet } from './story-ui.js';
import { h, toast, keyOf, startOfDay } from './util.js';
import { ico } from './icons.js';
import { onHold } from './hold.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as HI from './hello.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import * as CZ from './custom.js';
import { shiftPic, shiftWords } from './shift-ui.js';

import { about } from './feedback.js';

let ctx = null;
export function initMenu(c) { ctx = c; }
const S = () => ctx.S(), cc = () => S().settings?.cc || '966';

/** A short menu: [{ icon, label, meta, run | href, after }]. A row closes the menu first. `tiles`: big square buttons above the rows. */
export function menuSheet(head, tiles = [], rows = []) {
  let ref = null; const act = (cls, it, ...kids) => it.href ? h('a', { class: cls, href: it.href, target: /^tel:/.test(it.href) ? undefined : '_blank', rel: 'noopener', onClick: () => { it.after?.(); setTimeout(() => ref.close(), 60); } }, ...kids) : h('button', { class: cls, type: 'button', disabled: it.off || null, onClick: () => { ref.close(); it.run(); } }, ...kids);
  const T = tiles.filter(Boolean), L = rows.filter(Boolean);
  ref = ctx.sheet([head, T.length ? h('div', { class: 'mn-tiles' }, T.map(it => act('mn-tile', it, ico(it.icon, 24), h('b', {}, it.label)))) : null,
    L.length ? h('div', { class: 'mn-rows' }, L.map(it => act('mn-row', it, h('span', { class: 'mn-ic' }, ico(it.icon || 'open', 20)), h('span', { class: 'grow' }, h('b', {}, it.label), it.meta ? h('small', {}, it.meta) : null)))) : null]);
  ref.box.classList.add('menu-sheet'); return ref;
}
const headOf = (face, name, sub, pic = null) => h('div', { class: 'pf-head mn-head' }, face, h('div', { class: 'grow' }, h('h2', {}, name), sub ? h('div', { class: 'small muted' }, sub) : null), pic);

/** Everything about one friend in one press. `at`: { date, window } when it was opened from a day they are free with you. `onToday`: opened from
 *  the faces on Today, so it can also change who shows there. */
export function personMenu(f, { at = null, onToday = false, more = [] } = {}) {
  f = S().friends?.[f.id] || f; const now = new Date(), today = startOfDay(now), day = at?.date || today, k = keyOf(day), isToday = k === keyOf(now), l = F.links(f, cc()), sh = f.rotaKey ? R.shiftOf(f.rotaKey, day) : null, unit = R.unitOf(f.rotaKey);
  const st = HI.nowState(S(), f, now), where = sh?.kind === 'work' ? shiftWords(sh, unit) : '', free = at?.window ? `free with you ${isToday || where ? '' : `${SU.dayLabel(day)}, `}${SU.win(at.window)}` : '';
  const words = [isToday ? (where && st.kind !== 'off' ? where : st.text) : where ? `${SU.dayLabel(day)}: ${where}` : '', free].filter(Boolean).join(' · ');
  const cfg = CZ.custom(S()).today, set = (patch) => ctx.update(x => CZ.setCustom(x, 'today', patch)), n = F.shortName(f), pin = f.onToday === 'always';
  return menuSheet(headOf(PU.ring(f, { size: 60, frac: at?.frac ?? null }), n, words ? words[0].toUpperCase() + words.slice(1) : '', shiftPic(sh, 34, unit)), [
    l.tel ? { icon: 'phone', label: 'Call', href: l.tel, after: () => SU.inTouch(f.id, 'call') } : { icon: 'plus', label: 'Add a number', run: () => SU.friendSheet(f) },
    { icon: 'chat', label: 'WhatsApp', run: () => SU.helloSheet(f) },
    { icon: 'tick', label: 'Talked today', run: () => SU.inTouch(f.id, 'call') },
    { icon: 'calendar', label: at?.window ? `Plan ${isToday ? 'today' : SU.dayLabel(day).split(' ')[0]}` : 'Plan something', run: () => SU.inviteSheet([f.id], at?.window ? { date: day, key: k, window: at.window, who: [f.id] } : null) },
    { icon: 'note', label: 'Log an outing', run: () => SU.outingSheet(null, { who: [f.id] }) },
    { icon: 'people', label: 'Their page', run: () => PU.profileSheet(f) },
  ], [...more, { icon: 'camera', label: 'Your story', meta: 'photos and what you did together', run: () => storySheet(f) }, ...(onToday ? [
    { icon: 'star', label: pin ? 'Stop always showing here' : 'Always show here', meta: pin ? '' : 'also when they are busy', run: () => { ctx.update(x => F.updateFriend(x, f.id, { onToday: pin ? 'auto' : 'always' })); toast(pin ? `${n} back to auto` : `${n} always shows on Today`); } },
    { icon: 'hide', label: 'Hide for today', run: () => { set({ hidden: { date: keyOf(now), ids: [...new Set([...(cfg.hidden.date === keyOf(now) ? cfg.hidden.ids : []), f.id])] } }); toast(`${n} hidden for today`, '', { action: { label: 'Undo', run: () => set({ hidden: { date: keyOf(now), ids: (CZ.custom(S()).today.hidden.ids || []).filter(i => i !== f.id) } }) } }); } },
    { icon: 'gear', label: 'Choose who shows here', run: () => SU.facesSheet() }] : []), about({ kind: 'friend', title: n, hush: true })]);
}
/** Someone in the roster who is not a friend: call, WhatsApp, a day together, their card. */
export function colleagueMenu(key) {
  const fr = F.friendList(S()).find(f => f.rotaKey === key); if (fr) return personMenu(fr);
  const p = R.person(key), name = R.bare(p?.name || S().contacts?.[key]?.name || key.replace(/^(id|name):/, '')), l = F.reachLinks(S(), key, cc()), sh = R.shiftOf(key, new Date()), unit = R.unitOf(key), w = p ? shiftWords(sh, unit) : '';
  return menuSheet(headOf(PU.ring({ name }, { size: 60 }), name, w ? `Today: ${w}` : '', shiftPic(sh, 34, unit)), [
    l.tel ? { icon: 'phone', label: 'Call', href: l.tel } : { icon: 'plus', label: 'Add a number', run: () => ctx.contactSheet(p || { key, name }) }, l.wa ? { icon: 'chat', label: 'WhatsApp', href: l.wa } : null,
    p ? { icon: 'search', label: 'Find a day', run: () => SU.findSheet([key]) } : null, { icon: 'people', label: 'Their card', run: () => ctx.personSheet(key) }], [about({ kind: 'colleague', title: name, hush: true })]);
}
/** Hold a day: plan on it, see everyone, copy your free time. */
export function dayMenu(d, people = null) {
  const s = S(), me = F.meState(s, d, SU.busyOf(d)), sh = R.meKey() ? R.shiftOf(R.meKey(), d) : null, common = F.freeWith(s, d, { busy: SU.busyOf(d) }), w = sh ? shiftWords(sh, 'gp') : '';
  return menuSheet(headOf(shiftPic(sh, 44) || h('span', { class: 'mn-day' }, d.getDate()), SU.dayLabel(d), [sh?.kind === 'work' ? `You: ${w}` : w ? `You are ${w}` : '', common.length ? `${common.length} free with you` : ''].filter(Boolean).join(' · ')), [], [
    { icon: 'people', label: 'Everyone that day', meta: 'who works where, who is free when', run: () => SU.daySheet(d, people) },
    common.length ? { icon: 'calendar', label: 'Plan something', meta: common.slice(0, 5).map(x => F.shortName(x.f)).join(', '), run: () => SU.inviteSheet([common[0].f.id], { date: d, key: keyOf(d), window: common[0].window, who: [common[0].f.id] }) } : null,
    { icon: 'note', label: keyOf(d) > keyOf(new Date()) ? 'Add a plan' : 'Log an outing', run: () => SU.outingSheet(null, { date: keyOf(d) }) }, about({ kind: 'day', id: keyOf(d), title: SU.dayLabel(d) })]); void me;
}
/** Hold for a friend's menu on any element that stands for them; gives the element back. */
export const held = (el, f, opts) => { onHold(el, () => personMenu(f, typeof opts === 'function' ? opts() : opts)); return el; };
export const heldKey = (el, key) => { onHold(el, () => colleagueMenu(key)); return el; };
export const heldDay = (el, d, people = null) => { onHold(el, () => dayMenu(d, people)); return el; };
