// Your story with someone, and the photos in it (story.js, photos.js): small pictures that stay on your devices and in your own Drive.
import { h, toast, keyOf, fromKey, MONTHS, DAY_SHORT } from './util.js';
import * as F from './social.js';
import * as ST from './story.js';
import * as P from './photos.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { hint } from './hint.js';
import { pic } from './art.js';
import { onSwipe } from './hold.js';

let ctx = null;
export function initStory(c) { ctx = c; }
const S = () => ctx.S(), day = (k) => { const d = fromKey(k); return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; }, undoPic = (id, prev) => ctx.update(x => ctx.revert(x, 'pics', 'pic', id, prev));
/** One photo as a tile. It appears when it is there; until then, and when it is only on another device, a quiet frame stands in. */
function tile(p, list, cls = '', again = null) {
  const img = h('img', { alt: p.note || `Photo, ${day(p.date)}`, loading: 'lazy', decoding: 'async' }), b = h('button', { type: 'button', class: `ph ${cls}`, 'aria-label': `Open photo${p.note ? `: ${p.note}` : ` of ${day(p.date)}`}`, onClick: () => viewer(list, list.indexOf(p), again) }, img);
  ctx.photoUrl(p.id).then(u => { if (u) { img.src = u; b.classList.add('on'); } else { b.classList.add('away'); b.title = 'This photo is on your other device, or on your Drive'; } }); return b;
}
export const strip = (list, again = null) => list.length ? h('div', { class: 'ph-strip', role: 'group', 'aria-label': 'Photos' }, list.map(p => tile(p, list, '', again))) : null;
/** "Add photos": pick from the phone, made small, kept. preset: { who, outing, date } */
export function addButton(preset, again = null, cls = 'btn sm', label = 'Add photos') {
  const inp = h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' }, 'data-nodirty': '', onChange: async () => { const files = [...inp.files]; inp.value = ''; await take(files, preset, again); } });
  return h('span', { class: 'fb' }, inp, h('button', { type: 'button', class: cls, onClick: () => inp.click() }, label));
}
async function take(files, preset, again) {
  if (!files.length) return; const ids = [], many = files.length > 1; let bad = 0, full = false; if (many) toast(`Getting ${files.length} photos ready…`);
  for (const f of files.slice(0, 40)) {
    let small; try { small = await P.shrink(f); } catch { bad++; continue; } const id = P.newId(); try { await P.putBlob(id, small.blob); } catch { full = true; break; } P.hold(id, small.blob);
    const made = f.lastModified ? keyOf(new Date(f.lastModified)) : '', date = preset.date || (made && made <= keyOf(new Date()) ? made : keyOf(new Date())), who = preset.who || [];
    ctx.update(s => P.addPic(s, { id, who, outing: preset.outing || ST.outingOn(s, who, date), date, w: small.w, h: small.h })); ids.push(id);
  }
  if (full) toast('This device has no room for more photos', 'err'); else if (bad) toast(bad === files.length ? 'This device can’t read that kind of picture' : `${bad} could not be read`, 'err');
  if (ids.length) { toast(ids.length === 1 ? 'Photo added' : `${ids.length} photos added`, 'ok', { action: { label: 'Undo', run: () => { ctx.update(x => ids.reduce((y, id) => ctx.revert(y, 'pics', 'pic', id, null), x)); again?.(); } } }); ctx.photosSoon(); again?.(); }
}
/** One photo large, with its day and a line; ‹ › or a swipe goes on. */
export function viewer(list, i, again = null) {
  const wrap = h('div', { class: 'pv' }), ref = ctx.sheet([wrap]);
  const paint = () => {
    const p = S().pics?.[list[i]?.id]; if (!p) { ref.close(); return; } const img = h('img', { alt: p.note || `Photo, ${day(p.date)}` }), box = h('div', { class: 'pv-img', style: p.w && p.h ? { aspectRatio: `${p.w} / ${p.h}` } : {} }, img), o = S().outings?.[p.outing];
    ctx.photoUrl(p.id).then(u => { if (u) img.src = u; else box.replaceChildren(h('p', { class: 'small muted' }, 'This photo is not on this device yet. It comes from your Drive when you are signed in and online.')); });
    const save = (patch) => ctx.update(s => s.pics?.[p.id] ? { ...s, pics: { ...s.pics, [p.id]: { ...s.pics[p.id], ...patch, at: Date.now() } } } : s);
    const people = p.who.length ? p.who : o?.who || [];
    wrap.replaceChildren(...[SU.stepper(h('h2', {}, day(p.date), h('small', {}, p.date.slice(0, 4))), i > 0 ? () => { i--; paint(); } : null, i < list.length - 1 ? () => { i++; paint(); } : null, 'photo'), box,
      o || people.length ? h('div', { class: 'small muted' }, [o ? o.what || 'Meet-up' : '', people.length ? `with ${people.map(w => SU.nameOf(w, o || {})).join(', ')}` : ''].filter(Boolean).join(' ')) : null,
      h('div', { class: 'grid2' }, SU.field('A line', h('input', { value: p.note, maxlength: 200, dir: 'auto', 'data-nofocus': '', 'data-nodirty': '', placeholder: 'What was it?', onChange: (e) => save({ note: e.target.value.trim().slice(0, 200) }) })), SU.field('Day', h('input', { type: 'date', value: p.date, max: keyOf(new Date()), 'data-nofocus': '', 'data-nodirty': '', onChange: (e) => { if (e.target.value) { save({ date: e.target.value }); paint(); } } }))),
      h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn danger', onClick: () => { const prev = S().pics[p.id]; undoPic(p.id, null); list = list.filter(x => x.id !== p.id); i = Math.min(i, list.length - 1); toast('Photo removed', '', { ms: 9000, action: { label: 'Undo', run: () => { undoPic(p.id, prev); again?.(); } } }); again?.(); if (list.length) paint(); else ref.close(); } }, 'Remove'))].filter(Boolean));
  };
  onSwipe(wrap, { left: () => { if (i < list.length - 1) { i++; paint(); } }, right: () => { if (i > 0) { i--; paint(); } } }); paint(); return ref;
}
const ICON = { outing: 'calendar', visit: 'home', gift: 'gift', life: 'star', shift: 'handshake', photo: 'camera' };
export function storySheet(f0) {
  const wrap = h('div', { class: 'sy' }), ref = ctx.sheet([wrap]);
  const paint = () => {
    const f = S().friends?.[f0.id]; if (!f) { ref.close(); return; } const x = ST.story(S(), f), n = F.shortName(f), since = x.since ? fromKey(x.since) : null, open = (e) => e.kind === 'outing' ? SU.outingSheet(e.rec) : ['visit', 'gift'].includes(e.kind) ? PU.touchSheet([], e.rec) : null;
    const entry = (e) => { const run = ['outing', 'visit', 'gift'].includes(e.kind); return h('li', { class: `sy-e ${e.kind}` }, h('span', { class: 'sy-i', 'aria-hidden': 'true' }, pic(ICON[e.kind], { size: 26 })), h('div', { class: 'grow' }, h('div', { class: 'sy-d' }, day(e.date)), e.title ? h(run ? 'button' : 'div', { class: 'sy-t', ...(run ? { type: 'button', onClick: () => open(e) } : {}) }, e.title) : null, e.sub ? h('div', { class: 'small muted', dir: 'auto' }, e.sub) : null, e.note ? h('div', { class: 'sy-n', dir: 'auto' }, e.note) : null, e.pics.length ? h('div', { class: `ph-grid n${Math.min(3, e.pics.length)}` }, e.pics.map(p => tile(p, e.pics, '', paint))) : null, e.kind === 'outing' && !e.pics.length ? addButton({ who: e.rec.who, outing: e.rec.id, date: e.date }, paint, 'btn sm ghost sy-add', 'Add a photo') : null)); };
    wrap.replaceChildren(...[h('div', { class: 'sy-head' }, PU.ring(f, { size: 64 }), h('div', { class: 'grow' }, h('h2', { class: 'hinted' }, `You and ${n}`, hint('Your story', ['What you did together, their big days, gifts, visits, and your photos. Calls and messages are left out, and nothing is counted.', 'Photos are made small and stay on your devices and in your own Google Drive. Nobody else sees them, and other apps don’t get them.'])), since ? h('div', { class: 'small muted' }, `Since ${MONTHS[since.getMonth()]} ${since.getFullYear()}`) : null)),
      h('div', { class: 'row wrap' }, addButton({ who: [f.id] }, paint, 'btn primary'), h('button', { class: 'btn', onClick: () => SU.outingSheet(null, { who: [f.id] }) }, 'Log an outing')),
      x.ahead ? h('button', { class: 'sy-next', onClick: () => SU.outingSheet(x.ahead) }, h('b', {}, 'Next: '), `${x.ahead.what || 'Meet-up'}, ${day(x.ahead.date)}`) : null,
      x.years.length ? x.years.map(y => h('section', {}, h('h3', { class: 'sy-y' }, y.year), h('ol', { class: 'sy-l' }, y.list.map(entry)))) : h('p', { class: 'muted' }, `Nothing written down yet. Add a photo of you two, or log what you did last.`),
      x.met ? h('section', {}, h('h3', { class: 'sy-y' }, 'How it began'), h('p', { dir: 'auto' }, x.met)) : null].flat().filter(Boolean));
  };
  paint(); ref.repaint = paint; return ref;
}
