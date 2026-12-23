// Who is free when: people down the side, days across, like the roster grid in Opus. A day someone works is the place's colour and
// picture, a day off is green, and the thin green line shows the hours still free. Press a square and its row and column light up, with
// the words and a Plan button in one fixed line under the grid, so nothing jumps and nothing has to be decoded.
import { h, keyOf, addDays, startOfDay, DAY_SHORT } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as CZ from './custom.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { held, heldDay } from './menu.js';
import { shiftPic, partMark } from './shift-ui.js';
import { placeCls, shiftIcon } from './places.js';
import { hint } from './hint.js';
import { recall, keep } from './keep.js';

const MAX = 25; let all_ = recall('gridAll', false), sel = null;   // sel: the pressed square, kept while the screen redraws
/** How many days across: your own choice, else three weeks, but not far past the last day the rota knows. */
export function gridDays(s) { const d = CZ.custom(s).social.days; if (d) return d; const end = F.scheduleEnd(), known = end ? Math.round((end - startOfDay(new Date())) / 864e5) + 3 : 21; return known > 2 ? Math.max(7, Math.min(21, known)) : 7; }
const letter = (x) => x.status === 'unknown' ? (x.why ? '' : '?') : x.status === 'work' ? x.sh?.overtime ? '+' : String(x.sh?.part || x.type || 'W')[0].toUpperCase() : x.status === 'leave' ? '🌴' : x.afterNight ? 'z' : '';
const overlap = (a, b, min) => { let best = null; for (const [x0, x1] of a) for (const [y0, y1] of b) { const lo = Math.max(x0, y0), hi = Math.min(x1, y1); if (hi - lo >= min && (!best || hi - lo > best[1] - best[0])) best = [lo, hi]; } return best; };
/** The key, behind the "?": the same squares, in words. */
const key = () => { const k = (cls, body, words) => h('span', { class: 'sg-k' }, h('i', { class: `sg-cell ${cls}` }, body), words), b = (t) => h('b', {}, t), line = (l, w) => h('span', { class: 'sg-tl' }, h('i', { style: { left: `${l}%`, width: `${w}%` } }));
  return h('div', { class: 'sg-key' }, k('all', b(''), 'day off'), k('part', b('z'), 'off, sleeping after a night'), k('busy wk pl pl-upv pp-D', shiftIcon({ place: 'upv' }, 14), 'at work, with the place'), k('busy wk pl pl-ot pp-D', shiftIcon({ icon: 'fort' }, 14), 'overtime'), k('busy wk', b('D'), 'at work: Day, Evening or Night'), k('unknown', b('?'), 'no rota yet'), k('busy', line(60, 40), 'green line: free hours, 08 to 24'), h('span', { class: 'sg-k' }, h('i', { class: 'sg-n' }, '3'), 'can meet you that day'), h('span', { class: 'sg-k' }, 'Press a square for the details, a date for the whole day, and hold a name to call or write.')); };

export function gridCard(list = null, { title = 'Who is free' } = {}) {
  const s = ctxS(), people = list || F.friendList(s), start = startOfDay(new Date()), N = gridDays(s), dl = Array.from({ length: N }, (_, i) => addDays(start, i)), min = F.timing().minMeet;
  const me = dl.map(d => F.meState(s, d, SU.busyOf(d))), rows = people.map(f => ({ f, x: dl.map(d => F.dayState(s, f, d)) })), known = rows.filter(r => r.x.some(x => x.status !== 'unknown')), blank = rows.filter(r => !known.includes(r)), shown = all_ ? known : known.slice(0, MAX);
  const meets = dl.map((d, i) => { const mine = F.clipToNow(me[i].windows, d, new Date()); return known.filter(r => overlap(mine, r.x[i].windows, min)); }), top = Math.max(0, ...meets.map(m => m.length)), best = new Set(top > 1 ? meets.map((m, i) => [m.length, i]).filter(([n]) => n === top).slice(0, 3).map(x => x[1]) : []);
  const say = h('div', { class: 'sg-say', 'aria-live': 'polite' }), wrap = h('div', { class: 'sg-wrap', style: { '--n': N } });
  const light = (r, i) => { for (const e of wrap.querySelectorAll('.hx, .hx-on')) e.classList.remove('hx', 'hx-on'); wrap.classList.toggle('lit', r != null); if (r == null) return; [...wrap.children].forEach((row, ri) => { row.children[i + 1]?.classList.add('hx'); if (ri === r + 1) { for (const c of row.children) c.classList.add('hx'); row.children[i + 1]?.classList.add('hx-on'); } }); };
  const quiet = () => { const i = [...best][0]; say.replaceChildren(...(i == null ? [h('span', { class: 'grow small muted' }, known.length ? 'Press a square to see the day.' : 'Nobody here has a rota or days off yet.')] : [h('span', { class: 'grow' }, h('b', {}, `Best: ${SU.dayLabel(dl[i])}`), h('small', {}, `${top} of ${known.length} can meet you`)), h('button', { class: 'btn sm', onClick: () => SU.daySheet(dl[i], list) }, 'See the day')])); };
  const press = (r, i) => {   // r 0 = you, then the people
    const id = r ? shown[r - 1].f.id : 'me', k = keyOf(dl[i]); if (sel?.id === id && sel.k === k && say.dataset.on) return SU.daySheet(dl[i], list);
    sel = { id, k }; tell(r, i);
  };
  const tell = (r, i) => {
    const f = r ? shown[r - 1].f : null, x = r ? shown[r - 1].x[i] : me[i], d = dl[i], unit = f ? R.unitOf(f.rotaKey) : 'gp', w = f ? overlap(F.clipToNow(me[i].windows, d, new Date()), x.windows, min) : null; light(r, i); say.dataset.on = '1';
    say.replaceChildren(shiftPic(x.sh, 30, unit) || (f ? PU.ring(f, { size: 30 }) : PU.meFace(s, 30)), h('span', { class: 'grow' }, h('b', {}, `${f ? F.shortName(f) : 'You'}, ${SU.dayLabel(d)}`), h('small', {}, `${w ? `Together ${SU.win(w)}. ` : ''}${(t => t[0].toUpperCase() + t.slice(1))(SU.stateText(x, x.windows, unit))}${f && SU.isBday(f, d) ? '. Birthday 🎂' : ''}`)),
      w ? h('button', { class: 'btn sm primary', onClick: () => SU.inviteSheet([f.id], { date: d, key: keyOf(d), window: w, who: [f.id] }) }, 'Plan') : null, h('button', { class: 'btn sm', onClick: () => SU.daySheet(d, list) }, 'Day'));
  };
  const cell = (r, i, x, f) => {
    const d = dl[i], unit = f ? R.unitOf(f.rotaKey) : 'gp', work = x.status === 'work', pl = work ? placeCls(x.sh) : '', pic = work ? shiftIcon(x.sh, 16) : null, words = `${f ? F.shortName(f) : 'You'}, ${SU.dayLabel(d)}: ${SU.stateText(x, x.windows, unit)}${f && SU.isBday(f, d) ? ', birthday' : ''}`;
    const free = SU.freeOf(x, x.windows), out = SU.outingOn(s, f, d);
    return h('button', { class: `sg-cell ${work ? `wk ${pl || (free === 'busy' ? 'busy' : 'part')}` : free} ${i === 0 ? 'today' : ''} ${best.has(i) ? 'bestc' : ''}`, title: words, 'aria-label': words, onClick: () => press(r, i) }, pic || h('b', {}, letter(x)), pic ? partMark(x.sh) : null, f && SU.isBday(f, d) ? h('em', { class: 'sg-badge' }, '🎂') : out ? h('em', { class: 'sg-badge dot' }) : null, work && x.windows.length ? SU.tl(x.windows) : null);
  };
  wrap.append(h('div', { class: 'sg-row sg-head' }, h('span', { class: 'sg-name' }), dl.map((d, i) => heldDay(h('button', { class: `sg-day ${[5, 6].includes(d.getDay()) ? 'we' : ''} ${best.has(i) ? 'best' : ''} ${i === 0 ? 'today' : ''}`, 'aria-label': `${SU.dayLabel(d)}${i === 0 ? ' (today)' : ''}: ${meets[i].length} of ${known.length} can meet you`, onClick: () => SU.daySheet(d, list) }, h('small', {}, DAY_SHORT[d.getDay()]), h('span', { class: 'sg-dn' }, d.getDate()), h('i', { class: `sg-n ${meets[i].length ? '' : 'zero'}` }, meets[i].length)), d, list))),
    h('div', { class: 'sg-row me' }, h('span', { class: 'sg-name' }, 'You'), dl.map((d, i) => cell(0, i, me[i], null))),
    ...shown.map(({ f, x }, r) => h('div', { class: 'sg-row' }, held(h('button', { class: 'sg-name', title: f.name, onClick: () => PU.profileSheet(f) }, F.shortName(f)), f), dl.map((d, i) => cell(r + 1, i, x[i], f)))));
  wrap.addEventListener('mouseover', (e) => { const c = e.target.closest('.sg-cell'); if (!c || !matchMedia('(hover: hover)').matches) return; const row = c.parentElement; light([...wrap.children].indexOf(row) - 1, [...row.children].indexOf(c) - 1); });
  wrap.addEventListener('mouseleave', () => { const at = where(); at && say.dataset.on ? light(...at) : light(null); });
  const where = () => { if (!sel) return null; const i = dl.findIndex(d => keyOf(d) === sel.k), r = sel.id === 'me' ? 0 : shown.findIndex(x => x.f.id === sel.id) + 1; return i < 0 || (!r && sel.id !== 'me') ? null : [r, i]; };
  const at = where(); at ? tell(...at) : quiet();
  return h('div', { class: 'card sg' }, h('div', { class: 'row sg-top' }, h('div', { class: 'title grow hinted', 'data-name': title }, title, hint('What the squares mean', key)), h('button', { class: 'btn sm', onClick: () => SU.findSheet() }, '🔎 Find a day')),
    !R.has() ? h('div', { class: 'tiny dim' }, 'No roster from Opus yet. Days off you entered by hand still show.') : null, wrap, say,
    known.length > MAX ? h('button', { class: 'btn sm ghost', style: { marginTop: '4px' }, onClick: () => { all_ = keep('gridAll', !all_); redraw(); } }, all_ ? 'Show fewer' : `Show all ${known.length}`) : null,
    blank.length ? h('details', { class: 'sg-more' }, h('summary', { class: 'small muted' }, `No rota or days off for ${blank.length === 1 ? F.shortName(blank[0].f) : `${blank.length} people`}`), h('div', { class: 'chips' }, blank.map(({ f }) => h('button', { class: 'chip', title: 'Link their rota row or add their days off', onClick: () => SU.friendSheet(f) }, F.shortName(f))))) : null);
}
let ctxS = () => ({}), redraw = () => {};
export function initGrid(c) { ctxS = c.S; redraw = c.render; }
