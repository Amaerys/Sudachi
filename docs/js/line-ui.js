// Type it in one line (line.js): what was understood is shown as you type, names that fit two people are asked, and nothing is saved
// before your tap. The same card shows what Citrus handed over when it can't tell who you meant, and an item that came by link.
import { h, toast, uid, keyOf, fromKey, DAY_NAMES, MONTHS } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as LN from './line.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { hint } from './hint.js';

let ctx = null;
export function initLine(c) { ctx = c; }
const S = () => ctx.S(), cc = () => S().settings?.cc || '966', KEY = 'clementine.fromCitrus.v1';
const money = (n) => `${Math.round(n * 100) / 100} SAR`, dayWords = (k) => { const n = Math.round((fromKey(k) - fromKey(keyOf(new Date()))) / 864e5), d = fromKey(k); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''}`; };
const nameOf = (id, fallback) => { const f = S().friends?.[id]; if (f) return F.shortName(f); const p = R.person(id); return p ? R.bare(p.name) : fallback; };
const VERB = { call: 'Talked to', message: 'Wrote with', visit: 'Saw', other: 'In touch with' };

/** The card under the line. st: { r (what was read), to: {key: choice}, cal, split } → element with .ready */
function understood(st, repaint) {
  const { r, to } = st, all = [...r.who, ...(r.cost?.by && !r.who.some(p => p.key === r.cost.by.key) ? [r.cost.by] : [])], open = all.filter(p => !p.to && !to[p.key]), said = (p) => { const c = to[p.key] || p.to; return c === 'skip' ? '' : c === 'new' || !c ? p.name : nameOf(c, p.name); };
  const who = r.who.map(said).filter(Boolean), list = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0] || '';
  const chip = (on, label, tap) => h('button', { type: 'button', class: `chip ${on ? 'sel' : ''}`, 'aria-pressed': String(!!on), onClick: tap }, label), n = who.length + 1;
  const ask = (p) => h('div', { class: 'ln-ask' }, h('b', {}, p.options.length ? `Which ${p.name}?` : `Who is ${p.name}?`), h('div', { class: 'chips' }, p.options.map(o => chip(to[p.key] === o.who, h('span', {}, o.name, o.sub ? h('small', { class: 'dim' }, ` ${o.sub}`) : null), () => { to[p.key] = o.who; repaint(); })), chip(to[p.key] === 'new', p.options.length ? 'Somebody new' : 'Add as a friend', () => { to[p.key] = 'new'; repaint(); }), chip(to[p.key] === 'skip', 'Leave out', () => { to[p.key] = 'skip'; repaint(); })));
  const el = h('div', { class: 'ln-card' }, h('div', { class: 'ln-what' }, r.type === 'touch' ? `${VERB[r.kind]} ${list || '…'}` : `${r.what}${list ? ` with ${list}` : ''}`),
    h('div', { class: 'ln-when' }, [dayWords(r.date), r.start != null ? F.hhmm(r.start) : '', r.where, r.type === 'outing' ? (r.planned ? 'planned' : 'happened') : ''].filter(Boolean).join(' · ')),
    r.note ? h('div', { class: 'tiny dim', dir: 'auto' }, r.note) : null,
    all.filter(p => !p.to).map(ask),
    r.cost ? h('div', { class: 'chips' }, h('span', { class: 'ln-sum' }, money(r.cost.total), r.cost.by ? `, ${said(r.cost.by)} paid` : ''), r.cost.by || !who.length ? null : [chip(r.cost.split === 'all', `Split, ${money(r.cost.total / n)} each`, () => { r.cost.split = 'all'; repaint(); }), chip(r.cost.split === 'me', 'Only mine', () => { r.cost.split = 'me'; repaint(); })]) : null,
    r.type === 'outing' && r.planned && r.start != null && st.canCal ? h('div', { class: 'chips' }, chip(st.cal, 'On my calendar', () => { st.cal = !st.cal; repaint(); })) : null);
  el.ready = !open.length && (r.type === 'outing' || who.length > 0); return el;
}
/** Save it, say so in one line, with Undo. */
function commit(st, id) {
  const { r, to } = st, before = S(), had = new Set(Object.keys(before.friends || {})); let out = null;
  if (LN.had(before, id)) return toast('This one is here already');
  ctx.update(x => { out = LN.saveLine(x, r, { id, to }); return out.state; }); if (!out?.id) return toast('Pick who it was', 'err');
  const coll = r.type === 'touch' ? ['touches', 'touch'] : ['outings', 'outing'], fresh = Object.keys(S().friends || {}).filter(f => !had.has(f));
  if (st.cal && st.canCal && r.type === 'outing' && r.planned && r.start != null) SU.planCalendar(id);
  toast(r.type === 'touch' ? 'Counted as in touch' : r.planned ? `Planned for ${dayWords(r.date).replace(/^(Today|Tomorrow)$/, m => m.toLowerCase())}` : 'Outing saved', 'ok', { ms: 9000, action: { label: 'Undo', run: () => { const ev = S().outings?.[id]?.eventId; if (ev) ctx.removeEvent(ev); ctx.update(x => { let y = ctx.revert(x, coll[0], coll[1], id, null); for (const f of fresh) y = F.deleteFriend(y, f); return y; }); } } });
}
const details = (st) => { const { r, to } = st, who = r.who.map(p => to[p.key] || p.to).filter(id => S().friends?.[id]); setTimeout(() => r.type === 'touch' ? PU.touchSheet(who) : SU.outingSheet(null, { who, date: r.date, what: r.what, where: r.where, start: r.start, notes: r.note, total: r.cost?.total || 0 }), 0); };

/** The line itself, for the + sheet and on its own. close: what to do before something else opens. */
export function lineBox({ text = '', close = () => {} } = {}) {
  const near = F.byRecent(S())[0], inp = h('input', { type: 'text', class: 'inp ln-in', value: text, dir: 'auto', autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done', maxlength: 200, 'data-nofocus': '', placeholder: near ? `Dinner with ${F.shortName(near)} tomorrow at 8` : 'Dinner with a friend tomorrow at 8', 'aria-label': 'Type an outing or a call in one line' });
  const out = h('div', { class: 'ln-out', 'aria-live': 'polite' }), st = { r: null, to: {}, cal: true, canCal: ctx.canCal() }; let card = null;
  const save = () => { if (!card?.ready) return; const x = { ...st }; close(); commit(x, (x.r.type === 'touch' ? 't' : 'o') + uid()); };
  const paint = () => { card = st.r ? understood(st, paint) : null; out.replaceChildren(...(card ? [card, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary grow', disabled: card.ready ? null : '', onClick: save }, !card.ready ? 'Choose who first' : st.r.type === 'touch' ? 'Save' : st.r.planned ? 'Plan it' : 'Save outing'), h('button', { type: 'button', class: 'btn ghost', onClick: () => { const x = { ...st }; close(); details(x); } }, 'More'))] : inp.value.trim().length > 12 ? [h('div', { class: 'tiny dim' }, 'Say what you did or plan, and with whom.')] : [])); };
  const read = () => { const was = st.r?.cost?.split, r = LN.parseLine(inp.value, S(), { cc: cc() }); st.r = r; if (r?.cost && was && r.cost.total) r.cost.split = r.cost.split === 'all' ? 'all' : was; paint(); };
  inp.addEventListener('input', read); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }); if (text) read();
  return h('section', { class: 'ln' }, h('div', { class: 'ln-h hinted' }, h('b', {}, 'Type it in one line'), hint('Type it in one line', 'For example: coffee with a friend yesterday, 45 SAR. Or: called Mum. A day, a time, a place and what it cost are understood, in English, German and Arabic. You see what was understood before anything is saved.')), inp, out);
}
/** On its own: from the search, a key, or a link. */
export function lineSheet(text = '') { const box = ctx.sheet([lineBox({ text, close: () => box.close() })]); setTimeout(() => box.box?.querySelector('.ln-in')?.focus(), 60); return box; }

// ───────────── from Citrus
let box = null; const load = () => { if (box) return box; try { box = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { box = []; } if (!Array.isArray(box)) box = []; return box; }, keepBox = (l) => { box = l; try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} };
const readItem = (it) => LN.fromCitrus(it, S(), { cc: cc() });
/** What waits for "who is that?", as it stands now: [{ it, r, why }]. */
export const waiting = () => load().map(it => ({ it, r: readItem(it) })).filter(x => x.r && !LN.had(S(), x.r.id)).map(x => ({ ...x, why: LN.whyAsk(x.r) }));
export const takenNow = (now = new Date()) => LN.takenOf(S(), waiting(), now);
/** Citrus's outbox.json at a sync: what is clear is saved, the rest waits on Today. → how many were saved */
export function takeBox(file) {
  const items = Array.isArray(file?.items) ? file.items.slice(0, 200) : [], done = [], ask = [];
  for (const it of items) { const r = readItem(it); if (!r || LN.had(S(), r.id)) continue; if (LN.settled(r)) done.push(r); else ask.push(it); }
  const was = JSON.stringify(load().map(i => i.id)); keepBox(ask); if (!done.length) { if (was !== JSON.stringify(ask.map(i => i.id))) ctx.render(); return 0; }
  const undo = []; ctx.update(s => { let st = s; for (const r of done) { const x = LN.saveLine(st, r, { id: r.id }); if (x.id) { st = x.state; undo.push([r.type === 'touch' ? 'touches' : 'outings', r.type === 'touch' ? 'touch' : 'outing', r.id]); } } return st; });
  const r = done[0], who = r.who.map(p => nameOf(p.to, p.name)).join(', '), one = r.type === 'touch' ? `${VERB[r.kind].toLowerCase()} ${who}` : `${r.what.toLowerCase()}${who ? ` with ${who}` : ''}`;
  toast(`From Citrus: ${one}${done.length > 1 ? ` and ${done.length - 1} more` : ''}`, 'ok', { ms: 9000, action: { label: 'Undo', run: () => ctx.update(s => undo.reduce((y, [c, p, id]) => ctx.revert(y, c, p, id, null), s)) } }); return done.length;
}
/** One item filled in, waiting for a tap: a name to choose, or it came by link. */
export function itemSheet(it) {
  const r = readItem(it); if (!r) return toast('Sudachi can’t read what Citrus sent', 'err'); if (LN.had(S(), r.id)) return toast('This one is here already');
  const st = { r, to: {}, cal: false, canCal: false }, out = h('div', { class: 'ln-out' }); let card = null;
  const paint = () => { card = understood(st, paint); out.replaceChildren(card, h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', disabled: card.ready ? null : '', onClick: () => { ref.close(); commit(st, r.id); } }, card.ready ? 'Save' : 'Choose who first'), h('button', { class: 'btn ghost', onClick: () => { ref.close(); ctx.update(s => LN.decline(s, r)); toast('Not saved', '', { action: { label: 'Undo', run: () => { ctx.update(s => LN.undecline(s, r)); keepBox([...load().filter(x => x.id !== it.id), it]); ctx.render(); } } }); } }, 'Don’t save'))); };
  const ref = ctx.sheet([h('h2', {}, 'From Citrus'), r.raw ? h('p', { class: 'small muted', dir: 'auto' }, `You typed: ${r.raw}`) : null, out]); paint();
}
/** Opened by a link from Citrus: base64url JSON of one item. In Citrus's own file too → saved like any other; only by link → shown, and it waits. */
export async function takeLink(code, readFile) {
  let it = null; try { if (code.length < 6000) it = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch {}
  if (!it || !readItem(it)) return toast('Sudachi can’t read what Citrus sent', 'err');
  const f = await Promise.race([readFile().catch(() => null), new Promise(r => setTimeout(() => r(null), 2500))]), own = Array.isArray(f?.items) ? f.items.find(x => x?.id === it.id) : null;
  if (own && LN.had(S(), `cx-${it.id}`)) return toast('This one is here already'); if (own && takeBox(f) && LN.had(S(), `cx-${it.id}`)) return; itemSheet(own || it);
}
