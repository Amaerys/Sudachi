// How a shift looks and reads everywhere in Sudachi: the place's picture and colour (the same as in Opus), a moon or low sun for the part
// of the day, and the place in words. Never the rota's code: "D1" says nothing to a person looking for an evening with a friend.
import { h, addDays, startOfDay, DAY_SHORT, MONTHS } from './util.js';
import { onSwipe } from './hold.js';
import { hhmm } from './social.js';
import * as R from './roster.js';
import { shiftIcon, placeCls } from './places.js';

const PART = { D: 'day', E: 'evening', N: 'night' };
/** "08–20", "18:30–02", '' without hours. */
export const hoursOf = (sh) => { if (sh?.start == null) return ''; const f = (m) => { const t = hhmm(m > 1440 ? m - 1440 : m); return t.endsWith(':00') ? t.slice(0, 2) : t; }; return `${f(sh.start)}–${f(sh.end)}`; };
/** "Upper Village, 08:00–20:00" · "Overtime at Old Fort, 08:00–20:00" · "off" · "on leave" · "no rota yet". */
export function shiftWords(sh, unit = '') {
  if (!sh) return 'no rota yet'; if (sh.kind === 'off') return 'off'; if (sh.kind === 'leave') return 'on leave'; if (sh.kind !== 'work') return /pull/i.test(sh.code) ? 'pulled out' : !sh.label || ['other', 'work'].includes(sh.label) ? 'away from the rota' : String(sh.label).toLowerCase();
  const tm = (m) => hhmm(m > 1440 ? m - 1440 : m), hrs = sh.start != null ? `${tm(sh.start)}–${tm(sh.end)}` : '';
  return [R.whereOf(sh, unit) || (sh.part === 'N' ? 'night shift' : 'on shift'), hrs].filter(Boolean).join(', ');
}
/** The little moon (night) or low sun (evening) beside a place. */
export const partMark = (sh) => sh?.kind === 'work' && !sh.overtime && /^[EN]$/.test(sh.part) ? h('i', { class: `mk mk-${sh.part}`, 'aria-hidden': 'true' }) : null;
/** The picture of a shift in its colour: a square that fits a list, a tile or the corner of a face. A letter when the place has no picture. */
export function shiftPic(sh, size = 26, unit = '') {
  if (sh?.kind !== 'work') return null;
  const pic = shiftIcon(sh, Math.round(size * .66)), short = R.shortOf(sh, unit);
  return h('span', { class: `sh-pic ${placeCls(sh) || `pl-none pp-${sh.part || 'D'}`}`, style: { '--z': `${size}px` }, title: shiftWords(sh, unit) }, pic || h('b', {}, (short || PART[sh.part] || '·')[0].toUpperCase()), size >= 22 ? partMark(sh) : null);
}
/** Seven days of someone's rota as tiles, with ‹ › and a swipe for the next week. `open(d)`: what a press on a day does. */
export function weekOf(key, open = null, from = startOfDay(new Date())) {
  const unit = R.unitOf(key), box = h('div', { class: 'wk7' }); let at = 0;
  const paint = () => {
    const start = addDays(from, at * 7), days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), step = (l, n, off, name) => h('button', { type: 'button', class: 'step-b', disabled: off || null, 'aria-label': name, onClick: () => { at += n; paint(); } }, l);
    box.replaceChildren(h('div', { class: 'gl-h' }, h('span', {}, at ? `${start.getDate()} ${MONTHS[start.getMonth()].slice(0, 3)} to ${days[6].getDate()} ${MONTHS[days[6].getMonth()].slice(0, 3)}` : 'Next 7 days'), h('span', { class: 'step-sm' }, step('‹', -1, !at, 'Previous week'), step('›', 1, at > 7, 'Next week'))),
      h('div', { class: 'pc-week' }, days.map(d => { const sh = R.shiftOf(key, d), words = shiftWords(sh, unit); return h(open ? 'button' : 'div', { class: `pc-d ${sh?.kind || 'unknown'}`, title: words, 'aria-label': `${DAY_SHORT[d.getDay()]} ${d.getDate()}: ${words}`, ...(open ? { type: 'button', onClick: () => open(d) } : {}) }, h('small', {}, DAY_SHORT[d.getDay()]), h('b', {}, d.getDate()), h('span', { class: 'cw-p' }, shiftPic(sh, 24, unit)), h('small', { class: 'pc-w' }, sh ? sh.kind === 'work' ? R.shortOf(sh, unit) || hoursOf(sh) || 'work' : sh.kind === 'off' ? 'off' : sh.kind === 'leave' ? 'leave' : 'away' : '?')); })));
  };
  onSwipe(box, { left: () => { at++; paint(); }, right: () => { if (at) { at--; paint(); } } }); paint(); return box;
}
