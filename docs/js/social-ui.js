// Sudachi's main screens: Today, Free (who is free, find a day), Outings; and the sheets they share (friend card editor,
// day sheet, find a day, plan a meet-up, log an outing). Ported from Citrus Maxima's Social tab on 16/11/2026.
import * as KU from './facts-ui.js';
import * as K from './facts.js';
import { h, toast, keyOf, fromKey, addDays, startOfDay, relDay, fmtMin, DAY_SHORT, DAY_NAMES, MONTHS } from './util.js';
import * as F from './social.js';
import * as X from './extras.js';
import * as R from './roster.js';
import * as CZ from './custom.js';
import * as HUB from './hub.js';
import * as PU from './person-ui.js';
import * as AV from './avatar.js';
import * as CARD from './card.js';
import { RECORD_MAPS } from './store.js';
import * as L from './life.js';
import * as LU from './life-ui.js';
import * as HI from './hello.js';

let ctx = null, showAllFriends = false, gridAll = false, histN = 40, freeSeg = 'grid';
export function initSocial(c) { ctx = c; }
const S = () => ctx.S();
// busyOf reads the calendar for a day; one render asks for the same days hundreds of times, so remember them per render
let busyMemo = new Map();
export const busyOf = (d) => { const k = keyOf(d); if (!busyMemo.has(k)) busyMemo.set(k, ctx.busyOf(d)); return busyMemo.get(k); };
export const freshBusy = () => { busyMemo = new Map(); };
export const field = (label, ...inputs) => h('div', { class: 'field' }, label ? h('label', {}, label) : null, ...inputs);
const ini = (n) => String(n).replace(/^Dr\.?\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
export const av = (f, opts) => PU.ring(f, opts);
export const dayLabel = (d) => `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
/** English / عربي / Both for texts you send (Settings keeps the last choice). */
export function langChips(onPick) {
  const cur = CZ.custom(S()).social.lang, box = h('div', { class: 'chips lang-chips', role: 'radiogroup', 'aria-label': 'Language of the message' });
  const paint = (v) => box.replaceChildren(...F.LANGS.map(([id, l]) => h('button', { type: 'button', class: `chip ${v === id ? 'sel' : ''}`, role: 'radio', 'aria-checked': String(v === id), lang: id === 'ar' ? 'ar' : 'en', onClick: () => { ctx.update(x => CZ.setCustom(x, 'social', { lang: id })); paint(id); onPick(id); } }, l)));
  paint(cur); return box;
}
export const win = (w) => `${F.hhmm(w[0])}–${F.hhmm(w[1])}`;
/** Relative day only when it adds something the date does not already say. */
export const rel = (d) => { const n = Math.round((startOfDay(d) - startOfDay(new Date())) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 14 ? `in ${n} days` : ''; };
export const nameOf = (id, rec = null) => F.nameOn(S(), rec, id);
/** Undo for a change that touched several collections: every record that differs from `before` goes back (with tombstones where it did not exist). */
export const undoTo = (x, before) => { let y = x; for (const [coll, pre] of Object.entries(RECORD_MAPS)) { const a = before[coll] || {}, b = y[coll] || {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) y = ctx.revert(y, coll, pre, k, a[k]); } return y; };
const closeSheets = () => document.querySelectorAll('.sheet-bg').forEach(e => e.remove());
const cc = () => S().settings?.cc || '966';
/** One failing card must never blank the whole tab. */
export const safe = (label, fn) => { try { return fn(); } catch (e) { console.error(`Sudachi: ${label}`, e); return h('div', { class: 'card sc-broken' }, h('div', { class: 'small muted' }, `${label} could not be shown (${e.message}).`)); } };
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

// ───────────── buttons for reaching someone. Opening WhatsApp, a call or a chat from here counts as being in touch by itself.
/** Run once you are looking at Sudachi again (after WhatsApp opened over it), or at once when nothing opened. */
const whenBack = (fn) => setTimeout(() => { if (!document.hidden) return fn(); const on = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', on); setTimeout(fn, 350); }; document.addEventListener('visibilitychange', on); }, 700);
/** Note that you were in touch with someone today. The same way twice on one day counts once. An Undo waits for you when you come back. */
export function inTouch(who, kind = 'message') {
  const ids = [].concat(who).filter(id => S().friends?.[id]); if (!ids.length) return;
  setTimeout(() => {   // after the tap itself: the link must open first, then the screen may redraw
    const k = keyOf(new Date()), had = F.touchList(S()).filter(t => t.date === k && t.kind === kind), fresh = ids.filter(id => !had.some(t => t.who.includes(id))); if (!fresh.length) return;
    const id = 't' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
    ctx.update(x => F.logTouch(x, { id, who: fresh, kind }));
    whenBack(() => toast(`Counted as in touch with ${fresh.map(i => nameOf(i)).join(', ')}`, 'ok', { ms: 9000, action: { label: 'Undo', run: () => ctx.update(x => F.deleteTouch(x, id)) } }));
  }, 60);
}
const langNow = () => CZ.custom(S()).social.lang;
const linesFor = (f, now = new Date()) => HI.openers(S(), f, now, { lang: langNow(), busyOf, own: CZ.custom(S()).social.own });
/** WhatsApp with a first line ready to send: one link, and the tap is logged. `text` is a function so an edit is always in it. */
const waLink = (f, text, cls, ...kids) => h('a', { class: cls, href: F.waWith(f, text(), cc()), target: '_blank', rel: 'noopener', 'aria-label': `WhatsApp ${f.name}`, onClick: (e) => { e.currentTarget.href = F.waWith(f, text(), cc()); inTouch(f.id); } }, ...kids);
/** Write to someone: what they are doing now, a few first lines that fit, your own edit, then WhatsApp. */
export function helloSheet(f) {
  f = S().friends?.[f.id] || f; const now = new Date(), st = HI.nowState(S(), f, now), last = F.lastContact(S(), f.id, now), l = F.links(f, cc());
  let lines = linesFor(f, now), cur = lines[0]?.id;
  const why = h('div', { class: 'tiny dim hi-why' }), ta = h('textarea', { class: 'inp hi-text', rows: 3, dir: 'auto', 'data-nofocus': '', 'data-nodirty': '', 'aria-label': 'Message' }), chips = h('div', { class: 'chips hi-chips', role: 'radiogroup', 'aria-label': 'What to say' });
  const paint = (id) => { cur = id; const o = lines.find(x => x.id === id) || lines[0]; ta.value = o.text; why.textContent = o.why || ''; chips.replaceChildren(...lines.map(x => h('button', { type: 'button', class: `chip ${x.id === o.id ? 'sel' : ''}`, role: 'radio', 'aria-checked': String(x.id === o.id), onClick: () => paint(x.id) }, x.chip))); };
  const keepOwn = () => { const own = HI.ownPattern(ta.value, f, lines); if (own && ctx.S().settings?.custom?.social?.own !== own) ctx.update(x => CZ.setCustom(x, 'social', { own })); };
  const box = ctx.sheet([h('div', { class: 'pf-head' }, av(f, { size: 56 }), h('div', { class: 'grow' }, h('h2', {}, F.shortName(f)), h('div', { class: 'small muted' }, [st.text ? st.text[0].toUpperCase() + st.text.slice(1) : '', last ? `in touch ${HI.sinceWords(last, now)}` : ''].filter(Boolean).join(' · ')))),
    chips, ta, why, langChips(() => { lines = linesFor(f, now); paint(cur); }),
    h('div', { class: 'row wrap sh-foot' },
      l.wa ? h('a', { class: 'btn primary grow', href: l.wa, target: '_blank', rel: 'noopener', onClick: (e) => { e.currentTarget.href = F.waWith(f, ta.value, cc()); keepOwn(); inTouch(f.id); setTimeout(() => box.close(), 80); } }, '💬 Open WhatsApp') : h('button', { class: 'btn primary grow', onClick: () => { box.close(); friendSheet(f); } }, 'Add their number'),
      l.tel ? h('a', { class: 'btn', href: l.tel, onClick: () => { inTouch(f.id, 'call'); setTimeout(() => box.close(), 80); } }, '📞 Call') : null,
      l.wa ? null : h('button', { class: 'btn', onClick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied'); } catch { ta.select(); } } }, 'Copy'),
      h('button', { class: 'btn', title: 'Count today as in touch without opening anything', onClick: () => { box.close(); inTouch(f.id, 'call'); } }, 'Already talked')),
    h('div', { class: 'tiny dim' }, 'You see the message in WhatsApp before it goes. Opening it counts as being in touch.')]);
  paint(cur);
}
export function reach(f, size = 'sm') {
  const l = F.links(f, cc()), mk = (href, label, text, what) => href ? h('a', { class: `btn ${size} ghost sc-btn ${label}`, href, target: '_blank', rel: 'noopener', 'aria-label': `${what} ${f.name}`, onClick: () => { if (f.id) inTouch(f.id, what === 'Call' ? 'call' : 'message'); } }, text) : null;
  return !(l.tel || l.wa || l.snap || l.insta) ? h('div') : h('div', { class: 'sc-reach' }, mk(l.tel, 'call', '📞', 'Call'), mk(l.wa, 'wa', '💬', 'WhatsApp'), mk(l.snap, 'snap', '👻', 'Snapchat'), mk(l.insta, 'ig', '📸', 'Instagram'));
}

/** One button for a list row: WhatsApp if there is a number, else nothing (the full row of four lives on the card). */
export function reachMini(f) { return h('button', { class: 'btn sm ghost sc-mini', 'aria-label': `Say hi to ${f.name}`, title: `Say hi to ${f.name}`, onClick: (e) => { e.stopPropagation(); helloSheet(f); } }, '💬'); }

// ───────────── picking someone's rota row: searchable, grouped, spelling-tolerant
export function rotaPicker(cur, onPick, q0 = '') {
  const s = S(), all = R.people();
  const taken = new Map(F.friendList(s).filter(f => f.rotaKey).map(f => [f.rotaKey, f])); let q = q0;
  const list = h('div', { class: 'rp-list' });
  const pick = (key) => { box.close(); onPick(key); };
  const row = (p) => h('button', { class: `item rp-item ${p.key === cur ? 'sel' : ''}`, onClick: () => pick(p.key) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, p.name), h('div', { class: 'meta' }, [R.UNIT_LABEL[p.unit] || p.unit, taken.get(p.key) && taken.get(p.key).rotaKey !== cur ? `already linked to ${F.shortName(taken.get(p.key))}` : ''].filter(Boolean).join(' · '))), p.key === cur ? h('span', { class: 'chip sel' }, 'linked') : null);
  const paint = () => {
    const qq = q.trim().toLowerCase(), fuzzy = qq ? new Set(R.match(q).map(p => p.key)) : null, hits = qq ? all.filter(p => p.name.toLowerCase().includes(qq) || fuzzy.has(p.key)) : all;
    list.replaceChildren(...(!all.length ? [h('div', { class: 'empty small' }, 'No roster yet. Open Opus and load your rotas: Sudachi reads who works when from it.')] : !hits.length ? [h('div', { class: 'empty small' }, `Nobody called “${q}” in the roster.`)]
      : ['GPs', 'Specialists', 'Nurses'].map(g => [g, hits.filter(p => p.group === g)]).filter(([, l]) => l.length).map(([g, l]) => h('div', { class: 'rp-group' }, h('div', { class: 'tiny dim rp-head' }, `${g} (${l.length})`), l.slice(0, 120).map(row)))));
  };
  const search = h('input', { type: 'search', class: 'dir-search', placeholder: 'Search the roster (spelling can be rough)', value: q, onInput: (e) => { q = e.target.value; paint(); } });
  const box = ctx.sheet([h('h2', {}, 'Their rota row'), h('div', { class: 'small muted' }, 'Linking someone to their row makes their shifts and free days work by themselves (from Opus).'), search,
    h('button', { class: `item rp-item ${!cur ? 'sel' : ''}`, onClick: () => pick('') }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Not in a schedule'), h('div', { class: 'meta' }, 'I enter their shifts by hand'))), list]);
  paint(); setTimeout(() => search.focus(), 50);
}
const rotaName = (key) => R.person(key)?.name || '';

// ───────────── adding people from the phone's contacts
export function contactsButton(cls = 'btn grow') {
  const file = h('input', { type: 'file', accept: '.vcf,text/vcard,text/x-vcard', style: { display: 'none' }, onChange: async (e) => { const f = e.target.files?.[0]; if (!f) return; const list = F.parseVCF(await f.text()); e.target.value = ''; chooseContacts(list); } });
  const direct = !!(navigator.contacts && navigator.contacts.select);
  return [file, h('button', { class: cls, onClick: async () => { if (direct) { try { const r = await navigator.contacts.select(['name', 'tel'], { multiple: true }); chooseContacts(r.map(c => ({ name: (c.name || [])[0] || '', phone: (c.tel || [])[0] || '' })).filter(c => c.name)); } catch { file.click(); } } else file.click(); } }, direct ? 'From contacts' : 'From .vcf file')];
}
function chooseContacts(list) {
  if (!list.length) return toast('No contacts found in that file', 'err');
  const have = new Set(F.friendList(S()).map(f => f.name.toLowerCase())), ticks = list.slice(0, 300).map(c => ({ c, on: false, dupe: have.has(c.name.toLowerCase()) }));
  let kind = 'other';
  const box = ctx.sheet([h('h2', {}, 'Pick people'), h('div', { class: 'small muted' }, `${list.length} contacts. Only the ones you tick are added.`),
    h('div', { class: 'chips', style: { margin: '8px 0' } }, [['other', 'Friends'], ['family', 'Family']].map(([k, l]) => h('button', { class: `chip ${kind === k ? 'sel' : ''}`, onClick: (e) => { kind = k; e.currentTarget.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', c === e.currentTarget)); } }, `Add as ${l.toLowerCase()}`))),
    h('div', { class: 'list', style: { maxHeight: '50vh', overflow: 'auto', margin: '10px 0' } }, ticks.map(t => h('label', { class: 'item' }, h('input', { type: 'checkbox', disabled: t.dupe, onChange: (e) => { t.on = e.target.checked; } }), h('div', { class: 'grow' }, h('div', { class: 'name' }, t.c.name), h('div', { class: 'meta' }, t.dupe ? (t.c.birthday && !F.friendList(S()).find(f => f.name.toLowerCase() === t.c.name.toLowerCase())?.birthday ? `already added · birthday ${F.fmtBirthday(t.c.birthday)} will be filled in` : 'already added') : [t.c.phone, t.c.birthday ? `🎂 ${F.fmtBirthday(t.c.birthday)}` : ''].filter(Boolean).join(' · ')))))),
    h('button', { class: 'btn primary', onClick: () => { const add = ticks.filter(t => t.on).map(t => t.c), fill = ticks.filter(t => t.dupe && t.c.birthday).map(t => ({ c: t.c, f: F.friendList(S()).find(f => f.name.toLowerCase() === t.c.name.toLowerCase()) })).filter(x => x.f && !x.f.birthday); if (!add.length && !fill.length) return toast('Tick at least one', 'err'); ctx.update(s => fill.reduce((x, { c, f }) => F.updateFriend(x, f.id, { birthday: c.birthday }), add.reduce((x, c) => F.addFriend(x, { ...c, kind }), s))); box.close(); toast([add.length ? `${add.length} added` : '', fill.length ? `${fill.length} birthday${fill.length === 1 ? '' : 's'} filled in` : ''].filter(Boolean).join(', ')); } }, 'Add ticked')]);
}

// ───────────── the friend card editor
const PAINT_DAYS = 35, CYCLE = ['', 'D', 'E', 'N', 'off', 'leave'];
const tIn = (m) => h('input', { type: 'time', class: 'sc-time', value: F.hhmm(m % 1440), step: 900 });
const tVal = (el) => { const [a, b] = String(el.value || '').split(':').map(Number); return Number.isFinite(a) ? a * 60 + (b || 0) : null; };
/** A small "→ @name" under a handle field, so you see what will be saved (or that nothing usable was found). */
export const handleHint = (input) => { const hint = h('div', { class: 'tiny sc-hint' }); const upd = () => { const v = input.value.trim(), c = F.cleanHandle(v); hint.textContent = !v ? '' : c ? (c === v.replace(/^@/, '') ? '' : `→ saves as @${c}`) : 'No username found in that'; hint.classList.toggle('bad', !!v && !c); }; input.addEventListener('input', upd); upd(); return hint; };
export const phoneHint = (input) => { const hint = h('div', { class: 'tiny sc-hint' }); const upd = () => { const v = input.value.trim(), n = F.normPhone(v, cc()); hint.textContent = !v ? '' : n ? (/[٠-٩۰-۹]/.test(v) || !v.startsWith('+') ? `→ +${n}` : '') : 'Not a phone number — no call or WhatsApp button'; hint.classList.toggle('bad', !!v && !n); }; input.addEventListener('input', upd); upd(); return hint; };
export function friendSheet(f, preset = {}) {
  const s0 = S(), v = f || { kind: 'other', every: 21, sched: {}, weeklyOff: [], ...preset }, sched = { ...(v.sched || {}) }, weekly = new Set(v.weeklyOff || []); let rotaKey = v.rotaKey || '';
  const inp = (k, ph = '', type = 'text') => h('input', { type, value: k === 'birthday' ? F.fmtBirthday(v[k]) : (v[k] || ''), placeholder: ph });
  const name = inp('name', 'Name'), nick = inp('nick', 'What you call them'), phone = inp('phone', '05… or +966…', 'tel'), wa = inp('whatsapp', 'if different from phone', 'tel'), snap = inp('snap', 'username or link'), ig = inp('insta', '@username or link'), place = inp('place', 'Area / where they live (for picking spots)'), bd = inp('birthday', '14/03 or 14/03/1990');
  const kind = h('select', {}, F.FRIEND_KINDS.map(k => h('option', { value: k.id, selected: k.id === v.kind }, k.label))), every = h('input', { type: 'number', min: 0, max: 365, value: v.every ?? 21 }), notes = h('textarea', { rows: 2, placeholder: 'Food they like, allergies, what to avoid…' }, v.notes || '');
  const fav = h('input', { type: 'checkbox', checked: !!v.fav });
  const circle = h('select', { onChange: () => { const c = F.CIRCLES.find(x => x[0] === circle.value); if (c) every.value = c[3]; } }, h('option', { value: '' }, 'No circle'), F.CIRCLES.map(([id, l, ic, d]) => h('option', { value: id, selected: id === v.circle }, `${ic} ${l} (${d} days)`))), met = inp('met', 'Where or how you met, who introduced you'), food = inp('food', 'Loves, avoids, allergies (for planning meals)');
  // other dates worth remembering: label + date rows, added and removed in place
  const dates = (v.dates || []).map(d => ({ ...d })), datesBox = h('div', { class: 'fe-dates' });
  const paintDates = () => datesBox.replaceChildren(...dates.map((d, i) => h('div', { class: 'fe-date' }, h('input', { value: d.label, placeholder: 'Anniversary, son’s birthday…', 'aria-label': 'What the date is', onInput: (e) => { d.label = e.target.value; } }), h('input', { value: F.fmtBirthday(d.date) || d.date || '', placeholder: '14/03', 'aria-label': 'Date', class: 'fe-dd', onInput: (e) => { d.date = e.target.value; } }), h('button', { type: 'button', class: 'btn sm ghost', 'aria-label': 'Remove this date', onClick: () => { dates.splice(i, 1); paintDates(); } }, '✕'))),
    dates.length < 8 ? h('button', { type: 'button', class: 'btn sm ghost', onClick: () => { dates.push({ label: '', date: '' }); paintDates(); datesBox.querySelector('.fe-date:last-of-type input')?.focus(); } }, '＋ Another date') : null);
  paintDates();
  const rotaBtn = h('button', { type: 'button', class: 'btn sc-rota', onClick: () => rotaPicker(rotaKey, (key) => { rotaKey = key; const p = R.person(key); if (p?.name && !name.value) name.value = R.bare(p.name); if (p && !f) kind.value = p.unit === 'nurse' ? 'nurse' : p.unit === 'gp' ? 'gp' : 'colleague'; paintRota(); paintHours(); }, name.value.split(' ')[0] || '') });
  const paintRota = () => { const n = rotaKey ? rotaName(rotaKey) : ''; rotaBtn.replaceChildren(h('span', { class: 'grow' }, rotaKey ? (n || 'Linked (not in the current roster)') : 'Not in a schedule — tap to link'), h('span', { class: 'dim' }, '›')); rotaBtn.classList.toggle('linked', !!rotaKey); };
  // shift hours for hand-entered days: defaults come from their roster (nurses D 08–20); change only if theirs differ
  const hrsRow = h('div', { class: 'sc-hours' }), hrsIn = {};
  const paintHours = () => { const rec = { ...v, rotaKey, kind: kind.value, hours: v.hours || {} }; hrsRow.replaceChildren(...['D', 'E', 'N'].map(c => { const hr = F.shiftHours(S(), rec, c) || [480, 1200]; hrsIn[c] = [tIn(hr[0]), tIn(hr[1])]; return h('label', { class: 'sc-hr' }, h('b', {}, c), hrsIn[c][0], '–', hrsIn[c][1]); })); };
  kind.addEventListener('change', paintHours);
  const start = startOfDay(new Date()), dayList = Array.from({ length: PAINT_DAYS }, (_, i) => addDays(start, i));
  const cellOf = new Map(), setCell = (k, n) => { if (n) sched[k] = n; else delete sched[k]; const b = cellOf.get(k); if (b) { b.className = `sc-paint c-${n || 'none'}`; b.lastChild.textContent = n || '·'; b.setAttribute('aria-label', `${dayLabel(fromKey(k))}: ${n || 'unknown'}`); } };
  const cells = dayList.map(d => { const k = keyOf(d), b = h('button', { type: 'button', class: `sc-paint c-${sched[k] || 'none'}`, 'aria-label': `${dayLabel(d)}: ${sched[k] || 'unknown'}`, onClick: () => setCell(k, CYCLE[(CYCLE.indexOf(sched[k] || '') + 1) % CYCLE.length]) }, h('small', {}, `${DAY_SHORT[d.getDay()][0]}${d.getDate()}`), h('b', {}, sched[k] || '·')); cellOf.set(k, b); return b; });
  const repeat = h('button', { type: 'button', class: 'btn sm', onClick: () => { const wk = dayList.slice(0, 7).map(d => sched[keyOf(d)] || ''); if (!wk.some(Boolean)) return toast('Fill the first week, then repeat it', 'err'); dayList.slice(7).forEach((d, i) => setCell(keyOf(d), wk[i % 7])); toast('First week repeated for 5 weeks'); } }, '↻ Repeat week 1');
  const clear = h('button', { type: 'button', class: 'btn sm ghost', onClick: () => dayList.forEach(d => setCell(keyOf(d), '')) }, 'Clear');
  const wk = DAY_SHORT.map((n, i) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: weekly.has(i), onChange: (e) => e.target.checked ? weekly.add(i) : weekly.delete(i) }), ' ' + n));
  const why = v.rotaKey ? F.dayState(s0, v, new Date()).why : '';
  const paint = h('details', { class: 'sc-paintbox', open: (!v.rotaKey && v.kind !== 'family' && v.kind !== 'other') || Object.keys(sched).length > 0 || !!why }, h('summary', {}, v.rotaKey ? 'Shifts I enter by hand' : 'Their shifts / days off', h('span', { class: 'tiny dim' }, v.rotaKey ? (why ? ` · ${why}: the schedule says nothing` : ' · used when the schedule has nothing') : ` · next ${PAINT_DAYS} days`)),
    h('div', { class: 'small muted', style: { marginTop: '6px' } }, 'Tap a day to cycle: D day · E evening · N night · off · leave. Blank = unknown.'), h('div', { class: 'sc-paints' }, cells), h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '6px' } }, repeat, clear),
    h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'Shift hours'), hrsRow, h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'Always off on (weekends for most people):'), h('div', { class: 'chips' }, wk));
  const save = () => {
    if (!name.value.trim()) return toast('Give them a name', 'err');
    const b = bd.value.trim(), bp = F.parseBirthday(b); if (b && !bp) return toast('Birthday not understood — try 14/03 or 14/03/1990', 'err');
    const hours = {}; for (const c of ['D', 'E', 'N']) { const [a, z] = (hrsIn[c] || []).map(tVal), def = F.shiftHours(S(), { ...v, rotaKey, kind: kind.value, hours: {} }, c) || []; if (a != null && z != null && a !== z && (a !== def[0] || (z || 1440) % 1440 !== (def[1] || 0) % 1440)) hours[c] = [a, z === 0 ? 1440 : z]; }
    const badDate = dates.find(d => d.label.trim() && d.date && !F.parseBirthday(d.date)); if (badDate) return toast(`“${badDate.label}”: date not understood — try 14/03 or 14/03/2015`, 'err');
    const data = { avatar, onToday: v.onToday || 'auto', dates: dates.filter(d => d.label.trim() && d.date).map(d => ({ label: d.label, date: F.parseBirthday(d.date) })), name: name.value, nick: nick.value, kind: kind.value, phone: phone.value, whatsapp: wa.value, snap: snap.value, insta: ig.value, place: place.value, birthday: bp, every: +every.value || 0, circle: circle.value, met: met.value, food: food.value, notes: notes.value, rotaKey, sched, weeklyOff: [...weekly], hours, fav: fav.checked };
    const clash = rotaKey && F.friendList(S()).find(x => x.rotaKey === rotaKey && x.id !== f?.id); if (clash) return toast(`That rota row is already ${F.shortName(clash)}'s`, 'err');
    const dropped = [[snap, 'Snapchat'], [ig, 'Instagram']].filter(([el]) => el.value.trim() && !F.cleanHandle(el.value)).map(([, l]) => l);
    ctx.update(s => f ? F.updateFriend(s, f.id, data) : F.addFriend(s, data)); box.close(); if (dropped.length) toast(`${dropped.join(' and ')}: no username found, left empty`, 'err'); else if (!f) toast(`${data.nick || data.name} added`, 'ok'); };
  const remove = () => { if (!confirm(`Remove ${f.name}?${f.rotaKey ? ' Their numbers stay on their colleague card.' : ''} Past outings keep their name.`)) return; const before = S(); ctx.update(s => F.deleteFriend(s, f.id)); box.close(); toast(`${F.shortName(f)} removed`, '', { action: { label: 'Undo', run: () => ctx.update(x => undoTo(x, before)) } }); };
  let avatar = v.avatar || null;
  const faceBtn = h('button', { type: 'button', class: 'fe-face', 'aria-label': 'Change face', onClick: () => AV.avatarSheet({ cur: avatar, name: name.value || 'New', hue0: PU.hueOf(name.value || 'New'), sheet: ctx.sheet, title: 'Face', onSave: (a) => { avatar = a; paintFace(); } }) });
  const paintFace = () => faceBtn.replaceChildren(PU.ring({ name: name.value || '?', avatar, kind: kind.value }, { size: 64 }), h('span', { class: 'pf-pen', 'aria-hidden': 'true' }, '✎'));
  name.addEventListener('input', () => { if (!avatar || avatar.type === 'initials') paintFace(); });
  const box = ctx.sheet([h('div', { class: 'fe-top' }, faceBtn, h('h2', {}, f ? f.name : (v.kind === 'family' ? 'New family member' : 'New friend'))), h('div', { class: 'grid2' }, field('Name', name), field('Nickname', nick)), h('div', { class: 'grid2' }, field('Type', kind), field('', h('label', { class: 'chip', style: { marginTop: '22px' } }, fav, ' ⭐ Favourite'))),
    h('div', { class: 'grid2' }, field('Phone', phone, phoneHint(phone)), field('WhatsApp', wa, phoneHint(wa))),
    h('div', { class: 'grid2' }, field('Birthday', bd), field('Circle', circle)), field('Their rota row', rotaBtn), paint,
    h('details', { class: 'pf-more', open: !!(v.place || v.met || v.food || v.notes || (v.dates || []).length || v.snap || v.insta) }, h('summary', {}, 'More about them'),
    h('div', { class: 'grid2' }, field('Snapchat', snap, handleHint(snap)), field('Instagram', ig, handleHint(ig))), field('Area', place), field('Comes up after about (days, 0 = never)', every), h('div', { class: 'grid2' }, field('How you met', met), field('Food', food)), field('Other dates', datesBox), field('Notes (only on this card, never shared)', notes)),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary grow', onClick: save }, 'Save'), f ? h('button', { class: 'btn danger', onClick: remove }, 'Remove') : null)]);
  paintRota(); paintHours(); paintFace();
}

// ───────────── free-days grid
const T0 = 8 * 60, T1 = 24 * 60, pct = (m) => Math.max(0, Math.min(100, (m - T0) / (T1 - T0) * 100));
/** Thin timeline at the bottom of a cell: green where they are free (08:00 → 24:00). */
const tl = (wins) => h('span', { class: 'sg-tl' }, wins.map(([a, b]) => h('i', { style: { left: `${pct(a)}%`, width: `${Math.max(4, pct(b) - pct(a))}%` } })));
const isBday = (f, d) => !!f.birthday && f.birthday.slice(-5) === keyOf(d).slice(5);
const outingOn = (s, f, d) => F.outingList(s).some(o => o.date === keyOf(d) && (!f || o.who.includes(f.id)));
const mark = (x) => x.status === 'unknown' && !x.why ? '?' : x.status === 'work' ? String(x.type || 'W')[0].toUpperCase() : x.status === 'leave' ? 'L' : x.afterNight && x.status !== 'unknown' ? 'z' : '';
const stateText = (x, wins) => { const free = wins.map(win).join(', '), tm = (m) => F.hhmm(m > 1440 ? m - 1440 : m); if (x.status === 'work') return `working${x.start != null ? ` ${tm(x.start)}–${tm(x.end)}` : ''}${x.type === 'N' || x.end > 1440 ? ' (night)' : ''}${free ? `, free ${free}` : ', no free time'}`; if (x.status === 'leave') return `on leave${free ? `, free ${free}` : ''}`; if (x.status === 'off') return `${x.afterNight ? 'off after a night (sleeping first)' : 'day off'}${free ? `, free ${free}` : ''}`; return free || (x.status === 'unknown' ? (x.why ? `${x.why}: no shift info` : 'no shift info') : 'busy'); };
const freeOf = (x, wins) => wins.length ? (!x.afterNight && wins.some(w => w[1] - w[0] >= 480) ? 'all' : 'part') : x.status === 'unknown' ? 'unknown' : 'busy';
const gridDays = () => { const d = CZ.custom(S()).social.days; if (d) return d; const w = window.innerWidth, end = F.scheduleEnd(), known = end ? Math.round((end - startOfDay(new Date())) / 864e5) + 3 : 99, fit = (n) => Math.max(7, Math.min(n, known > 2 ? known : 7)); return fit(w < 520 ? 7 : w < 1000 ? 14 : 21); };   // Settings › Customise can fix it
const GRID_MAX = 25;

function gridCard(list = null) {
  const s = S(), all = list || F.friendList(s), fr = gridAll ? all : all.slice(0, GRID_MAX), start = startOfDay(new Date()), N = gridDays(), dl = Array.from({ length: N }, (_, i) => addDays(start, i));
  const me = dl.map(d => F.meState(s, d, busyOf(d))), st = fr.map(f => dl.map(d => F.dayState(s, f, d))), ost = all.slice(fr.length).map(f => dl.map(d => F.dayState(s, f, d)));
  const minMeet = F.timing().minMeet, can = (i, row) => me[i].windows.some(a => row[i].windows.some(b => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) >= minMeet));
  const meets = dl.map((d, i) => [...st, ...ost].filter(row => can(i, row)).length);
  const allFree = dl.map((_, i) => all.length && meets[i] === all.length);
  const cell = (x, wins, label, d, extra = {}) => h('button', { class: `sg-cell ${freeOf(x, wins)} ${x.status === 'work' ? 'wk' : ''} ${+d === +start ? 'today' : ''}`, title: label, 'aria-label': label, onClick: () => daySheet(d, list) }, h('b', {}, mark(x)), extra.bday ? h('em', { class: 'sg-badge' }, '🎂') : extra.outing ? h('em', { class: 'sg-badge dot' }) : null, wins.length ? tl(wins) : null);
  return h('div', { class: 'card sg' }, h('div', { class: 'row' }, h('div', { class: 'title grow' }, 'Who is free', h('span', { class: 'tiny dim sg-span' }, ` · next ${N} days`)), h('button', { class: 'btn sm', onClick: () => findSheet() }, '🔎 Find a day')),
    !R.has() ? h('div', { class: 'tiny dim' }, 'No roster from Opus yet: your own shifts and your colleagues’ come from there. Friends with days off entered by hand still show.') : null,
    h('div', { class: 'sg-wrap', style: { '--n': N } },
      h('div', { class: 'sg-row sg-head' }, h('span', { class: 'sg-name' }), dl.map((d, i) => h('button', { class: `sg-day ${[5, 6].includes(d.getDay()) ? 'we' : ''} ${allFree[i] ? 'best' : ''} ${i === 0 ? 'today' : ''}`, 'aria-label': `${dayLabel(d)}${i === 0 ? ' (today)' : ''}: ${meets[i]} of ${all.length} can meet you`, onClick: () => daySheet(d, list) }, h('small', {}, DAY_SHORT[d.getDay()][0]), h('span', { class: 'sg-dn' }, d.getDate()), h('i', { class: `sg-n ${meets[i] ? '' : 'zero'}` }, meets[i])))),
      h('div', { class: 'sg-row me' }, h('span', { class: 'sg-name' }, 'You'), dl.map((d, i) => cell(me[i], me[i].windows, `You, ${dayLabel(d)}: ${stateText(me[i], me[i].windows)}`, d, { outing: outingOn(s, null, d) }))),
      ...fr.map((f, r) => { const off = st[r].filter(x => x.free === 'all').length; return h('div', { class: 'sg-row' }, h('button', { class: 'sg-name', title: `${f.name}: ${off} whole days off in the next ${N} days`, onClick: () => PU.profileSheet(f) }, F.shortName(f), h('small', {}, off ? `${off} off` : st[r].every(x => x.free === 'unknown') ? (f.rotaKey ? 'no info' : 'not linked') : '')),
        dl.map((d, i) => cell(st[r][i], st[r][i].windows, `${F.shortName(f)}, ${dayLabel(d)}: ${stateText(st[r][i], st[r][i].windows)}${isBday(f, d) ? ' · birthday' : ''}`, d, { bday: isBday(f, d), outing: outingOn(s, f, d) }))); })),
    all.length > GRID_MAX ? h('button', { class: 'btn sm ghost', style: { marginTop: '4px' }, onClick: () => { gridAll = !gridAll; ctx.render(); } }, gridAll ? 'Show fewer' : `Show all ${all.length}`) : null,
    h('details', { class: 'sg-more' }, h('summary', { class: 'small muted' }, 'What the colours mean'), h('div', { class: 'sg-key' }, [['all', '', 'day off'], ['part', '', 'partly free'], ['part wk', 'D', 'free after a shift'], ['busy wk', 'D', 'on shift, no time'], ['unknown', '?', 'no rota yet']].map(([c, t, l]) => h('span', { class: 'sg-k' }, h('i', { class: `sg-cell ${c}` }, h('b', {}, t)), l)),
      h('span', { class: 'sg-k' }, h('i', { class: 'sg-cell part' }, h('b', {}, 'z')), 'sleeping after a night'), h('span', { class: 'sg-k' }, h('i', { class: 'sg-cell part' }, h('span', { class: 'sg-tl' }, h('i', { style: { left: '60%', width: '40%' } }))), 'green line = free hours 08–24'), h('span', { class: 'sg-k' }, h('i', { class: 'sg-n' }, '3'), 'can meet you that day'))));
}

/** One day, everyone on a 08:00–24:00 line: red = working, green = free, orange band = when you are all free (only on the rows of those who are). */
export function daySheet(d, people = null) {
  const s = S(), list = people || F.friendList(s), me = F.meState(s, d, busyOf(d)), st = list.map(f => ({ f, x: F.dayState(s, f, d) }));
  const common = F.commonFree(s, list, { from: d, days: 1, busyOf, minMin: 60 })[0], sn = F.shortNames(list), names = new Map(list.map((f, i) => [f, sn[i]])), nm = (f) => names.get(f) || F.shortName(f);
  const band = common?.window ? () => h('i', { class: 'dl-common', style: { left: `${pct(common.window[0])}%`, width: `${pct(common.window[1]) - pct(common.window[0])}%` } }) : null;
  // today's shift up to midnight, plus last night's shift still running this morning (never tomorrow morning's)
  const work = (x) => { const out = []; if (x.prevTail) out.push([0, x.prevTail]); if (x.status === 'work' && x.start != null) out.push([x.start, Math.min(x.end, 1440)]); return out.filter(([a, b]) => pct(b) > pct(a)); };
  const line = (label, x, sub, inBand) => h('div', { class: `dl-row ${inBand ? 'in' : ''}` }, h('div', { class: 'dl-name' }, h('b', {}, label), h('small', {}, sub)), h('div', { class: 'dl-bar' }, band && inBand ? band() : null, ...work(x).map(([a, b]) => h('i', { class: 'dl-work', style: { left: `${pct(a)}%`, width: `${Math.max(1, pct(b) - pct(a))}%` } })), ...x.windows.map(([a, b]) => h('i', { class: 'dl-free', style: { left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` } }))));
  const r = rel(d), past = common && !common.window && +startOfDay(d) === +startOfDay(new Date());
  const ev = (busyOf(d) || []).length, outs = F.outingList(s).filter(o => o.date === keyOf(d));
  ctx.sheet([h('h2', {}, `${dayLabel(d)}${r ? ` · ${r}` : ''}`),
    common?.window ? h('div', { class: 'cr-key soon' }, h('div', { class: 'grow' }, h('b', {}, common.all ? `Everyone free ${win(common.window)}` : `${common.free.length} of ${list.length} free with you ${win(common.window)}`), common.missing.length || common.unknown.length ? h('div', { class: 'tiny dim' }, [common.missing.length ? `not free: ${common.missing.map(nm).join(', ')}` : '', common.unknown.length ? `no info: ${common.unknown.map(nm).join(', ')}` : ''].filter(Boolean).join(' · ')) : null), list.length && common.free.length ? h('button', { class: 'btn sm', onClick: () => { closeSheets(); inviteSheet(common.free.filter(f => S().friends?.[f.id]).map(f => f.id), { date: d, key: keyOf(d), window: common.window, who: common.free.map(f => f.id) }); } }, 'Invite') : null)
      : h('div', { class: 'small muted' }, past ? 'Nothing left today that suits you all.' : 'No time when you are all free that day.'),
    outs.length ? h('div', { class: 'list', style: { margin: '8px 0' } }, outs.map(o => h('div', { class: 'item clickable', onClick: () => { closeSheets(); outingSheet(o); } }, h('div', { class: 'grow' }, h('div', { class: 'name' }, `${o.planned ? '📅' : '✓'} ${o.what || 'Meet-up'}${o.start != null ? ` · ${F.hhmm(o.start)}` : ''}`), h('div', { class: 'meta' }, o.who.map(w => nameOf(w, o)).join(', ')))))) : null,
    ev ? h('div', { class: 'tiny dim' }, `${ev} event${ev > 1 ? 's' : ''} in your calendar already taken out of your free time.`) : null,
    h('div', { class: 'dl' }, h('div', { class: 'dl-axis' }, h('span', {}), h('div', {}, ['08', '12', '16', '20', '24'].map(t => h('small', {}, t)))), line('You', me, stateText(me, me.windows), !!common?.me && !!common?.window), st.map(({ f, x }) => line(nm(f), x, stateText(x, x.windows), !!common?.free.includes(f))))]);
}

// ───────────── find a day for any group of people in the app
let pick = new Set(), pickMin = 120, pickDays = 21, pickMe = true;
export function findSheet(preset) {
  if (preset) pick = new Set(preset);
  const wrap = h('div', {}); ctx.sheet([wrap]); let q = '';
  const everyone = () => { const s = S(), seen = new Set(), out = []; for (const f of F.friendList(s)) { out.push({ key: f.id, name: F.shortName(f), full: f.name, group: f.kind === 'family' ? 'Family' : 'Friends', rec: f }); if (f.rotaKey) seen.add(f.rotaKey); }
    for (const p of R.people()) { if (seen.has(p.key)) continue; out.push({ key: p.key, name: R.bare(p.name), full: p.name, group: p.group, rec: null }); } return out; };
  const paint = () => {
    const all = everyone(), byKey = new Map(all.map(x => [x.key, x])), chosen = [...pick].map(k => byKey.get(k)).filter(Boolean), s = S();
    const people = chosen.map(c => c.rec || F.personRecord(s, c.key, c.full)), labels = F.shortNames(people), lbl = (p) => labels[people.indexOf(p)] || F.shortName(p);
    const res = people.length ? F.commonFree(s, people, { days: pickDays, withMe: pickMe, minMin: pickMin, busyOf }) : [];
    const good = res.filter(r => r.all), near = res.filter(r => !r.all && r.window && r.missing.length + r.unknown.length === 1 && people.length > 1).slice(0, 5), unknownAll = chosen.filter((c, i) => res.length && res.every(r => r.unknown.includes(people[i])));
    const matches = q ? all.filter(x => !pick.has(x.key) && x.full.toLowerCase().includes(q.toLowerCase())).slice(0, 12) : [];
    const groups = ['Friends', 'Family', 'GPs', 'Specialists', 'Nurses'].map(g => [g, all.filter(x => x.group === g && !pick.has(x.key))]).filter(([, l]) => l.length);
    const saved = F.groupList(s).filter(g => g.members.length);
    const search = h('input', { type: 'search', class: 'dir-search', placeholder: 'Search anyone: friends, family, colleagues', value: q, onInput: (e) => { q = e.target.value; paint(); const i = wrap.querySelector('.dir-search'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
    const chip = (x, on) => h('button', { class: `chip ${on ? 'sel' : ''}`, 'aria-pressed': on ? 'true' : 'false', onClick: () => { on ? pick.delete(x.key) : pick.add(x.key); paint(); } }, on ? `${x.name} ✕` : x.name);
    const dayRow = (r) => h('button', { class: `fd-day ${r.all ? 'all' : ''} ${r.weekend ? 'we' : ''}`, onClick: () => daySheet(r.date, people) }, h('div', { class: 'fd-date' }, h('b', {}, `${DAY_SHORT[r.date.getDay()]} ${r.date.getDate()}`), h('small', {}, rel(r.date) || MONTHS[r.date.getMonth()].slice(0, 3))),
      h('div', { class: 'grow' }, h('div', {}, win(r.window), r.dayLong ? h('span', { class: 'chip sel fd-allday' }, 'all day') : null), !r.all ? h('div', { class: 'tiny dim' }, [r.missing.length ? `not free: ${r.missing.map(lbl).join(', ')}` : '', r.unknown.length ? `no info: ${r.unknown.map(lbl).join(', ')}` : ''].filter(Boolean).join(' · ')) : null), h('span', { class: 'fd-go' }, '›'));
    const end = F.scheduleEnd(), last = addDays(startOfDay(new Date()), pickDays - 1), short = end && end < last;
    const nonFriends = chosen.filter(c => !c.rec);
    wrap.replaceChildren(h('h2', {}, 'Find a day'), h('div', { class: 'small muted' }, 'Pick anyone: friends, family, colleagues, nurses. You get the days you are all free.'),
      saved.length ? h('div', { class: 'chips', style: { margin: '8px 0' } }, h('span', { class: 'tiny dim' }, 'Groups:'), saved.map(g => h('button', { class: 'chip', onClick: () => { for (const m of g.members) pick.add(m); paint(); } }, `${g.icon || '👥'} ${g.name}`))) : null,
      chosen.length ? h('div', { class: 'chips', style: { margin: '8px 0' } }, chosen.map(x => chip(x, true)), h('button', { class: 'chip ghost', onClick: () => { pick.clear(); paint(); } }, 'Clear')) : null,
      search, matches.length ? h('div', { class: 'chips', style: { margin: '6px 0' } }, matches.map(x => chip(x, false))) : null,
      !q ? groups.map(([g, l]) => h('details', { class: 'fd-group', open: g === 'Friends' ? '' : null }, h('summary', { class: 'tiny dim' }, `${g} (${l.length})`), h('div', { class: 'chips' }, l.slice(0, 80).map(x => chip(x, false))))) : null,
      h('div', { class: 'row wrap', style: { margin: '10px 0 4px', gap: '6px' } }, h('div', { class: 'chips' }, [[90, '1½h'], [120, '2h'], [240, '4h'], [480, 'all day']].map(([m, l]) => h('button', { class: `chip ${pickMin === m ? 'sel' : ''}`, onClick: () => { pickMin = m; paint(); } }, l))), h('div', { class: 'chips' }, [[14, '2 wks'], [21, '3 wks'], [42, '6 wks']].map(([n, l]) => h('button', { class: `chip ${pickDays === n ? 'sel' : ''}`, onClick: () => { pickDays = n; paint(); } }, l))),
        h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: pickMe, onChange: (e) => { pickMe = e.target.checked; paint(); } }), ' include me')),
      short ? h('div', { class: 'tiny dim fd-note' }, `The roster only goes to ${dayLabel(end)} — later days are unknown, so they cannot show up here.`) : null,
      !chosen.length ? h('div', { class: 'empty small' }, 'Pick at least one person.') : h('div', { class: 'fd-res' },
        unknownAll.length ? h('div', { class: 'lw-flag warn' }, `No schedule for ${unknownAll.map(x => x.name).join(', ')}: add their shifts or days off on their card, or they can never count as free.`) : null,
        h('div', { class: 'title' }, good.length ? `${good.length} day${good.length > 1 ? 's' : ''} you are all free` : 'No day where everyone is free'),
        (() => { const whole = good.filter(r => r.dayLong), part = good.filter(r => !r.dayLong); return [whole.length && part.length ? h('div', { class: 'tiny dim', style: { margin: '6px 0 2px' } }, `Whole day (${whole.length})`) : null, whole.map(dayRow), whole.length && part.length ? h('div', { class: 'tiny dim', style: { margin: '8px 0 2px' } }, `Part of the day (${part.length})`) : null, part.map(dayRow)]; })(),
        near.length ? [h('div', { class: 'title', style: { marginTop: '10px' } }, 'All but one'), near.map(dayRow)] : null,
        good.length ? (nonFriends.length ? h('div', { class: 'fd-poll-off' }, h('button', { class: 'btn', disabled: true }, 'Make a poll from the best days'), h('div', { class: 'tiny dim' }, `Polls are for friends — add ${nonFriends.map(x => x.name.split(' ')[0]).join(', ')} as a friend first (People › their card › Make a friend).`))
          : h('div', { class: 'row wrap', style: { marginTop: '10px' } }, h('button', { class: 'btn primary grow', onClick: () => { closeSheets(); ctx.update(st => X.savePoll(st, { title: 'Meet up', who: chosen.map(c => c.key), slots: good.slice(0, 4).map(r => ({ date: r.key, start: r.window[0], end: Math.min(r.window[1], r.window[0] + 180) })) })); toast('Poll created in Plans', 'ok'); ctx.go('plans'); } }, 'Make a poll from the best days'),
            chosen.length > 1 ? h('button', { class: 'btn', onClick: () => { const n = prompt('Name this group', 'Work friends'); if (n) { ctx.update(st => F.saveGroup(st, { name: n, members: chosen.map(c => c.key) })); toast(`Group “${n}” saved`, 'ok'); paint(); } } }, 'Save as a group') : null)) : null));
  };
  paint();
}

// ───────────── best times and invitations
const some = (l, n = 4) => l.length > n + 1 ? `${l.slice(0, n).join(', ')} +${l.length - n}` : l.join(', ');
export function meetCard(m) {
  const names = m.who.map(nameOf), busy = m.busy || m.missing, unk = m.unknown || [], r = rel(m.date);
  return h('div', { class: 'meet' }, h('div', { class: 'meet-when' }, h('b', {}, dayLabel(m.date)), r ? h('span', { class: 'dim tiny' }, r) : null), h('div', { class: 'grow' }, h('div', { class: 'name' }, win(m.window), m.dayLong ? ' · all day' : ''),
    h('div', { class: 'tiny dim' }, some(names)), busy.length || unk.length ? h('div', { class: 'tiny dim meet-miss' }, [busy.length ? `not free: ${some(busy.map(nameOf))}` : '', unk.length ? `no info: ${some(unk.map(nameOf))}` : ''].filter(Boolean).join(' · ')) : null), h('button', { class: 'btn sm primary', onClick: () => inviteSheet(m.who, m) }, 'Invite'));
}
function bestCard(n = 5, daysAhead = 21) {
  const s = S(), list = F.meetups(s, { busyOf, days: daysAhead }).slice(0, n).sort((a, b) => a.date - b.date || a.window[0] - b.window[0]), end = F.scheduleEnd(), short = end && end < addDays(new Date(), 10);
  return h('div', { class: 'card' }, h('div', { class: 'title' }, 'Best times to meet'), list.length ? list.map(m => meetCard(m)) : h('div', { class: 'small muted' }, short ? 'No shared free time in the days Opus knows.' : 'No overlap yet. Link friends to their rota row, or enter their days off, and the best slots appear here.'),
    short ? h('div', { class: 'tiny dim', style: { marginTop: '8px' } }, `The rota in Opus ends ${dayLabel(end)}. Later days show up once the next one is loaded there.`) : null);
}
export function inviteSheet(ids, meet = null, what = '') {
  const s = S(), fr = F.friendList(s), sel = new Set(ids || []); let choice = meet ? [meet] : [], idea = what, touched = false;
  const body = h('div'), msgBox = h('textarea', { rows: 5, class: 'inp', dir: 'auto', 'aria-label': 'Message', onInput: () => { touched = true; } }), calc = () => (meet ? [] : F.meetups(S(), { ids: [...sel], busyOf, days: 21 }).filter(m => m.all || sel.size === 1).slice(0, 4));
  const ideasFor = () => { const c = choice[0]; const wish = X.wishList(S()).filter(w => !w.with?.length || w.with.some(id => sel.has(id))).map(w => ({ name: w.name, icon: X.wishIcon(w.kind) })); return F.ideas({ window: c?.window, size: sel.size + 1, date: c?.date, wish, birthday: F.birthdays(S(), new Date(), 14).find(b => b.friend && sel.has(b.friend.id))?.name }); };
  // your own wording is never thrown away: once you have typed, only “Fresh text” rewrites it
  const fmtDay = (d) => `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  const rebuildMsg = (force = false) => { if (touched && !force) return; touched = false; const lang = CZ.custom(S()).social.lang; msgBox.value = choice.length ? F.inviteText({ names: [...sel].map(nameOf), choices: choice, what: idea, fmtDay, fmtT: F.hhmm, lang }) : lang === 'ar' ? `هلا ${[...sel].map(nameOf).join('، ') || 'الجميع'}! ${idea ? idea + '؟ ' : ''}متى تكونون فاضيين؟` : lang === 'both' ? `Hey ${[...sel].map(nameOf).join(', ') || 'everyone'}! ${idea ? idea + '? ' : ''}When are you free?\n\nهلا ${[...sel].map(nameOf).join('، ') || 'الجميع'}! ${idea ? idea + '؟ ' : ''}متى تكونون فاضيين؟` : `Hey ${[...sel].map(nameOf).join(', ') || 'everyone'}! ${idea ? idea + '? ' : ''}When are you free?`; };
  const saveBtn = h('button', { class: 'btn primary grow', onClick: async () => {
    if (!choice.length || !sel.size) return toast(sel.size ? 'Tick a time first' : 'Pick at least one friend', 'err');
    const who = [...sel];
    if (choice.length > 1) {   // several times offered: keep them as a poll and tick who says yes
      ctx.update(x => X.savePoll(x, { title: idea || 'Meet up', who, slots: choice.map(c => ({ date: c.key || keyOf(c.date), start: c.window[0], end: Math.min(c.window[1], c.window[0] + 180) })) }));
      box.close(); toast('Saved as a poll in Plans: tick who says yes', 'ok', { action: { label: 'Open', run: () => ctx.go('plans') } }); return;
    }
    const c = choice[0], k = c.key || keyOf(c.date);
    planOuting({ who, date: k, start: c.window[0], minutes: Math.min(120, c.window[1] - c.window[0]), what: idea }); box.close(); } }, 'Save as planned');
  const syncLabel = () => { saveBtn.textContent = choice.length > 1 ? `Save ${choice.length} times as a poll` : 'Save as planned'; };
  const syncSave = () => { saveBtn.disabled = !choice.length || !sel.size; syncLabel(); };
  const paint = () => {
    const opts = meet ? [meet] : calc(); if (!meet && !choice.length) choice = opts.slice(0, 1);
    const ideas = ideasFor(), groups = F.groupList(S()).filter(g => g.members.length);
    body.replaceChildren(
      groups.length ? h('div', { class: 'chips', style: { marginBottom: '6px' } }, h('span', { class: 'tiny dim' }, 'Groups:'), groups.map(g => h('button', { class: 'chip', onClick: () => { for (const m of g.members) sel.add(m); if (!meet) choice = []; paint(); } }, `${g.icon || '👥'} ${g.name}`))) : null,
      fr.length ? h('div', { class: 'chips' }, fr.map(f => h('label', { class: `chip ${sel.has(f.id) ? 'sel' : ''}` }, h('input', { type: 'checkbox', checked: sel.has(f.id), style: { display: 'none' }, onChange: (e) => { e.target.checked ? sel.add(f.id) : sel.delete(f.id); if (!meet) choice = []; paint(); } }), F.shortName(f)))) : h('div', { class: 'small muted' }, 'Add some friends first (People tab).'),
      meet ? h('div', { class: 'small', style: { margin: '10px 0' } }, `${dayLabel(meet.date)} · ${win(meet.window)}`) : [h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'Times that suit everyone selected (tick the ones to offer)'),
        opts.length ? opts.map(o => h('label', { class: 'item' }, h('input', { type: 'checkbox', checked: choice.some(c => c.key === o.key && c.window[0] === o.window[0]), onChange: (e) => { choice = e.target.checked ? [...choice, o] : choice.filter(c => c !== o && !(c.key === o.key && c.window[0] === o.window[0])); rebuildMsg(); syncSave(); } }), h('div', { class: 'grow' }, h('div', { class: 'name' }, dayLabel(o.date), ' · ', win(o.window)), h('div', { class: 'tiny dim' }, o.who.map(w => nameOf(w, o)).join(', '))))) : h('div', { class: 'small muted' }, sel.size ? 'No time when you are all free in the next 3 weeks. Try Find a day, or a poll.' : 'Pick at least one friend.')],
      h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'What to do'), h('div', { class: 'chips' }, ideas.map(i => h('button', { class: `chip ${idea === i.title ? 'sel' : ''}`, title: i.why, onClick: () => { idea = idea === i.title ? '' : i.title; paint(); if (touched) toast('Your own text is kept — tap “Fresh text” to rewrite it'); } }, `${i.icon} ${i.title}`))), idea ? h('div', { class: 'tiny dim' }, ideas.find(i => i.title === idea)?.why || '') : null,
      h('div', { style: { height: '10px' } }), langChips(() => rebuildMsg(true)), msgBox,
      h('div', { class: 'row wrap', style: { marginTop: '6px', gap: '6px' } }, h('button', { class: 'btn sm ghost', onClick: () => rebuildMsg(true) }, '↺ Fresh text'), h('span', { class: 'grow' }), h('button', { class: 'btn sm', onClick: async () => { try { await navigator.clipboard.writeText(msgBox.value); toast('Message copied'); } catch { msgBox.select(); toast('Select and copy the message', 'err'); } } }, 'Copy')),
      sel.size ? h('div', { class: 'sc-walist' }, [...sel].map(id => { const f = S().friends[id]; if (!f) return null; const u = F.waWith(f, msgBox.value, cc()); return u ? h('a', { class: 'btn sc-wa', href: u, target: '_blank', rel: 'noopener', title: `WhatsApp ${f.name}`, onClick: (e) => { e.currentTarget.href = F.waWith(f, msgBox.value, cc()); inTouch(f.id); } }, h('span', {}, '💬'), h('span', { class: 'sc-wa-n' }, F.shortName(f))) : h('span', { class: 'btn sc-wa off', title: 'No usable number saved' }, h('span', { class: 'sc-wa-n' }, F.shortName(f)), h('small', {}, 'no number')); })) : null,
      h('div', { class: 'row wrap', style: { marginTop: '8px' } }, saveBtn));
    rebuildMsg(); syncSave();
  };
  const box = ctx.sheet([h('h2', {}, 'Plan a meet-up'), body]); paint();
}

// ───────────── planning and logging
/** Save a planned meet-up and put it on your calendar; the event id is kept so cancelling it removes the event too. */
export async function planOuting({ who, date, start, minutes = 120, what = '', where = '', fromPoll = '' }) {
  const id = 'o' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  ctx.update(x => F.logOuting(x, { id, date, who, what, where, planned: true, start, fromPoll }));
  try {
    const r = await ctx.addEvent({ title: `${what || 'Meet up'} with ${who.map(w => nameOf(w)).join(', ')}`, date, start, minutes, key: id });
    if (r.id) ctx.update(x => x.outings?.[id] ? { ...x, outings: { ...x.outings, [id]: { ...x.outings[id], eventId: r.id, at: Date.now() } } } : x, { silent: true });
    toast(r.status === 'queued' ? 'Planned: it goes into your calendar when you are back online' : r.status === 'cal' ? 'Planned and added to your calendar' : 'Planned (sign in to Google to put it on your calendar)', 'ok', { action: { label: 'Share card', run: () => CARD.shareOuting(S().outings[id], S()) } });
  } catch { toast('Planned in Sudachi (it could not be added to your calendar)', 'err'); }
  return id;
}
/** A planned outing that will not happen: the record goes, and its calendar event with it. */
function cancelOuting(o, label = 'Plan cancelled') {
  const prev = S().outings[o.id]; ctx.update(x => F.deleteOuting(x, o.id)); if (o.eventId) ctx.removeEvent(o.eventId);
  toast(`${label}${o.eventId ? ' and removed from your calendar' : ''}`, '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'outings', 'outing', o.id, prev)) } });
}
const people = (s) => [['me', 'You'], ...F.friendList(s).map(f => [f.id, F.shortName(f)])];
export function outingSheet(o, preset = {}) {
  const s = S(), fr = F.byRecent(s), who = new Set(o?.who || preset.who || []), date = h('input', { type: 'date', value: o?.date || preset.date || keyOf(new Date()) }), what = h('input', { value: o?.what || preset.what || '', placeholder: 'Dinner, padel, coffee…' }), where = h('input', { value: o?.where || preset.where || '', placeholder: 'Where' }), rating = h('select', {}, [0, 1, 2, 3, 4, 5].map(n => h('option', { value: n, selected: n === (o?.rating || 0) }, n ? '★'.repeat(n) : 'No rating'))), notes = h('textarea', { rows: 2 }, o?.notes || '');
  const time = h('input', { type: 'time', value: o?.start != null ? F.hhmm(o.start) : '' });
  // a new one: what you usually do and where, one tap instead of typing
  const quick = o ? null : (() => { const u = F.usualOutings(s), box = h('div', { class: 'chips ob-quick', role: 'group', 'aria-label': 'What you usually do' }), chip = (inp, l, ic = '') => h('button', { type: 'button', class: `chip ${inp.value.trim().toLowerCase() === l.toLowerCase() ? 'sel' : ''}`, 'aria-pressed': String(inp.value.trim().toLowerCase() === l.toLowerCase()), onClick: () => { inp.value = inp.value.trim().toLowerCase() === l.toLowerCase() ? '' : l; paint(); } }, `${ic}${l}`);
    const paint = () => box.replaceChildren(...u.what.map(l => chip(what, l)), ...u.where.map(l => chip(where, l, '📍 '))); for (const i of [what, where]) i.addEventListener('input', paint); paint(); return box; })();
  // who brings what
  const bring = (o?.bring || []).map(b => ({ ...b })), bringBox = h('div', { class: 'ob-list' });
  const whoSel = (b) => h('select', { 'aria-label': `Who brings ${b.item || 'this'}`, onChange: (e) => { b.who = e.target.value; } }, h('option', { value: '' }, 'Anyone'), people(S()).map(([id, l]) => h('option', { value: id, selected: b.who === id }, l)));
  const paintBring = () => bringBox.replaceChildren(...bring.map((b, i) => h('div', { class: 'ob-row' }, h('input', { type: 'checkbox', checked: b.done, 'aria-label': 'Sorted', onChange: (e) => { b.done = e.target.checked; } }), h('input', { value: b.item, placeholder: 'Drinks, dessert, charcoal…', 'aria-label': 'Item', onInput: (e) => { b.item = e.target.value; } }), whoSel(b), h('button', { type: 'button', class: 'btn sm ghost', 'aria-label': 'Remove item', onClick: () => { bring.splice(i, 1); paintBring(); } }, '✕'))),
    h('button', { type: 'button', class: 'btn sm ghost', onClick: () => { bring.push({ item: '', who: '', done: false }); paintBring(); bringBox.querySelector('.ob-row:last-of-type input:not([type=checkbox])')?.focus(); } }, '＋ Add an item'));
  paintBring();
  // the bill
  const c0 = o?.cost || null, total = h('input', { type: 'number', min: 0, step: '0.5', inputmode: 'decimal', value: c0?.total || '', placeholder: '0', 'aria-label': 'Total' });
  const paidBy = h('select', { 'aria-label': 'Paid by' }, people(s).map(([id, l]) => h('option', { value: id, selected: (c0?.paidBy || 'me') === id }, l)));
  const split = new Set(c0?.split || ['me', ...who]), splitBox = h('div', { class: 'chips' }), shareTxt = h('div', { class: 'tiny dim' });
  const paintSplit = () => { splitBox.replaceChildren(...people(S()).filter(([id]) => id === 'me' || who.has(id) || split.has(id)).map(([id, l]) => h('button', { type: 'button', class: `chip ${split.has(id) ? 'sel' : ''}`, 'aria-pressed': String(split.has(id)), onClick: () => { split.has(id) ? split.delete(id) : split.add(id); paintSplit(); } }, l))); const t = +total.value || 0; shareTxt.textContent = t > 0 && split.size ? `${Math.round(t / split.size * 100) / 100} SAR each, ${split.size} people` : ''; };
  total.addEventListener('input', paintSplit); paintSplit();
  const whoChips = fr.length ? h('div', { class: 'chips ob-who' }, fr.map(f => h('label', { class: `chip ${who.has(f.id) ? 'sel' : ''}` }, h('input', { type: 'checkbox', checked: who.has(f.id), style: { display: 'none' }, onChange: (e) => { if (e.target.checked) { who.add(f.id); split.add(f.id); } else { who.delete(f.id); split.delete(f.id); } e.target.parentElement.classList.toggle('sel', e.target.checked); paintSplit(); } }), F.shortName(f)))) : h('div', { class: 'small muted' }, 'No friends yet — you can still log what you did.');
  const save = (asHappened = false) => {
    if (!who.size && !what.value.trim()) return toast('Pick who was there or say what you did', 'err');
    const t = new Date(), future = date.value > keyOf(t), [hh, mm] = time.value.split(':').map(Number), start = time.value ? hh * 60 + mm : null;
    const stillAhead = !asHappened && !!o?.planned && date.value === o.date && !F.outingDue({ ...o, start }, t);   // editing a plan for later today keeps it a plan
    const cost = +total.value > 0 ? { total: +total.value, paidBy: paidBy.value, split: [...split], settled: (c0?.settled || []).filter(x => split.has(x)) } : null;
    const moved = o?.eventId && (date.value !== o.date || start !== o.start);
    ctx.update(x => F.logOuting(x, { ...(o || {}), id: o?.id, date: date.value, who: [...who], what: what.value, where: where.value, rating: future ? 0 : +rating.value, notes: notes.value, planned: future || stillAhead, start, eventId: moved ? '' : o?.eventId, bring, cost }, t)); box.close();
    if (moved) { ctx.removeEvent(o.eventId); if (future || stillAhead) planCalendar(o.id); }
    if (future && !o) toast('That date is ahead, so it is saved as planned'); else if (o?.planned && !stillAhead && !future) toast('Logged — last-seen dates updated', 'ok');
  };
  const del = () => { box.close(); if (o.planned) cancelOuting(o, F.outingDue(o) ? 'Marked as not happened' : 'Plan cancelled'); else { const prev = S().outings[o.id]; ctx.update(x => F.deleteOuting(x, o.id)); toast('Outing deleted', '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'outings', 'outing', o.id, prev)) } }); } };
  const box = ctx.sheet([h('h2', {}, o ? (o.planned ? 'Planned meet-up' : 'Outing') : 'Log an outing'), whoChips,
    o?.planned && o.who.length ? h('button', { type: 'button', class: 'btn sm ob-rsvp', onClick: () => { box.close(); LU.rsvpSheet(o); } }, `🙋 Who’s coming${L.rsvpLine(o) ? `: ${L.rsvpLine(o)}` : ''}`) : null,
    quick, h('div', { class: 'grid2' }, field('Date', date), field('Time (optional)', time)), h('div', { class: 'grid2' }, field('What', what), field('Where', where)),
    h('details', { class: 'ob-sec', open: bring.length ? '' : null }, h('summary', {}, 'Who brings what', bring.length ? h('span', { class: 'tiny dim' }, ` · ${bring.filter(b => b.done).length}/${bring.length} sorted`) : null), bringBox),
    h('details', { class: 'ob-sec', open: c0 ? '' : null }, h('summary', {}, 'The bill', c0 ? h('span', { class: 'tiny dim' }, ` · ${c0.total} SAR`) : null), h('div', { class: 'grid2' }, field('Total (SAR)', total), field('Paid by', paidBy)), field('Split between', splitBox, shareTxt)),
    field('How was it', rating), field('Notes', notes),
    h('div', { class: 'row wrap sh-foot' }, o?.planned && F.outingDue(o) ? h('button', { class: 'btn primary grow', onClick: (e) => { ctx.cheer(e.currentTarget); save(true); } }, 'Yes, it happened') : h('button', { class: 'btn primary grow', onClick: () => save() }, 'Save'),
      o ? h('button', { class: 'btn', onClick: () => CARD.shareOuting(S().outings[o.id] || o, S()) }, 'Share card') : null,
      o ? h('button', { class: 'btn danger', onClick: del }, o.planned ? (F.outingDue(o) ? 'It didn’t happen' : 'Cancel plan') : 'Delete') : null)]);
}
/** Put an existing planned outing (back) on the calendar after its time moved. */
async function planCalendar(id) {
  const o = S().outings?.[id]; if (!o || o.start == null) return;
  try { const r = await ctx.addEvent({ title: `${o.what || 'Meet up'} with ${o.who.map(w => nameOf(w, o)).join(', ')}`, date: o.date, start: o.start, minutes: 120, key: id }); if (r.id) ctx.update(x => x.outings?.[id] ? { ...x, outings: { ...x.outings, [id]: { ...x.outings[id], eventId: r.id, at: Date.now() } } } : x, { silent: true }); } catch {}
}

// ───────────── screens
/** One friend as a row: ring, name, the one line that matters (birthday soon, next free time), WhatsApp. Tap = profile. */
export function friendCard(f, { next = true } = {}) {
  const s = S(), now = new Date(), st = HI.nowState(s, f, now), kindLabel = F.FRIEND_KINDS.find(k => k.id === f.kind)?.label, lc = F.lastContact(s, f.id, now);
  const b = F.birthdays({ friends: { [f.id]: f } }, now, 30)[0], nx = next ? F.meetups(s, { ids: [f.id], busyOf, days: 14 })[0] : null, bal = F.balances(s)[f.id] || 0;
  const manual = Object.keys(f.sched || {}).length > 0 || (f.weeklyOff || []).length > 0, unlinked = !f.rotaKey && R.has() && ['gp', 'nurse', 'colleague'].includes(f.kind) && !manual;
  const line = b ? h('span', { class: 'fr-hl' }, `${b.birthday ? '🎂 birthday' : b.label} ${b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${days(b.inDays)}`}`)
    : bal ? h('span', { class: bal > 0 ? 'ok' : 'late' }, bal > 0 ? `owes you ${Math.round(bal)} SAR` : `you owe ${Math.round(-bal)} SAR`)
    : nx ? h('span', {}, `free together ${dayLabel(nx.date)}, ${nx.dayLong ? 'all day' : `from ${F.hhmm(nx.window[0])}`}`) : null;
  return h('div', { class: 'fr-row', role: 'button', tabindex: '0', 'aria-label': `${f.name}: open`, onClick: (e) => { if (e.target.closest('a, .btn')) return; PU.profileSheet(f); }, onKeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) PU.profileSheet(f); } },
    av(f, { size: 44 }), h('div', { class: 'grow fr-body' }, h('div', { class: 'name' }, f.nick || F.shortName(f), f.fav ? h('span', { class: 'fr-star', 'aria-label': 'favourite' }, ' ★') : null, f.nick && f.nick !== f.name ? h('span', { class: 'dim small' }, ` ${f.name}`) : null),
      h('div', { class: 'tiny dim fr-meta' }, [st.text, lc ? `in touch ${HI.sinceWords(lc, now)}` : '', !st.text && !lc ? kindLabel : ''].filter(Boolean).join(' · ')), line ? h('div', { class: 'tiny fr-line' }, line) : null,
      unlinked ? h('button', { class: 'chip warn sc-link', onClick: () => rotaPicker(f.rotaKey, (key) => { const clash = key && F.friendList(S()).find(x => x.rotaKey === key && x.id !== f.id); if (clash) return toast(`That rota row is already ${F.shortName(clash)}'s`, 'err'); ctx.update(x => F.updateFriend(x, f.id, { rotaKey: key })); toast(key ? `${F.shortName(f)} linked to ${rotaName(key)}` : `${F.shortName(f)} unlinked`); }, f.name.split(' ')[0]) }, 'Link to their rota row') : null),
    reachMini(f), h('span', { class: 'fr-go', 'aria-hidden': 'true' }, '›'));
}
const FRIENDS_PAGE = 60;
export function friendsList(list) {
  const shown = showAllFriends ? list : list.slice(0, FRIENDS_PAGE);
  return [h('div', { class: 'card fr-list' }, shown.map(f => safe(f.name, () => friendCard(f, { next: list.length <= 25 })))), list.length > shown.length ? h('button', { class: 'btn ghost', onClick: () => { showAllFriends = true; ctx.render(); } }, `Show all ${list.length}`) : null];
}

/** This week at a glance: a column per day with your shift and the faces free with you. */
function weekStrip(s, now) {
  const start = startOfDay(now), fr = F.friendList(s), minMeet = F.timing().minMeet;
  const cols = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map(d => {
    const me = F.meState(s, d, busyOf(d)), wins = F.clipToNow(me.windows, d, now);
    const with_ = wins.length ? fr.filter(f => F.dayState(s, f, d).windows.some(w => wins.some(m => Math.min(m[1], w[1]) - Math.max(m[0], w[0]) >= minMeet))) : [];
    const lab = me.status === 'work' ? (me.type === 'N' || me.end > 1440 ? 'Night' : 'Day') : me.status === 'leave' ? 'Leave' : me.status === 'off' ? (me.afterNight ? 'Sleep' : 'Off') : R.has() ? '?' : '—';
    return h('button', { class: `cw-d ${me.status} ${me.afterNight ? 'post' : ''} ${+d === +start ? 'today' : ''} ${[5, 6].includes(d.getDay()) ? 'we' : ''}`, 'aria-label': `${dayLabel(d)}: ${lab === '?' ? 'rota not loaded' : lab}, ${with_.length} free with you`, title: lab === '?' ? 'Rota not loaded in Opus yet' : '', onClick: () => daySheet(d) },
      h('small', {}, DAY_SHORT[d.getDay()]), h('b', {}, d.getDate()), h('span', { class: 'cw-s' }, lab),
      h('span', { class: 'cw-n' }, with_.length ? `${with_.length} free` : ''),
      h('span', { class: 'cw-faces' }, with_.slice(0, 3).map(f => h('i', { style: { '--h': PU.hueFor(f) }, title: F.shortName(f) }, f.avatar?.type === 'emoji' ? f.avatar.emoji : F.shortName(f)[0])), with_.length > 3 ? h('em', {}, `+${with_.length - 3}`) : null));
  });
  return h('div', { class: 'cw', role: 'group', 'aria-label': 'This week' }, cols);
}

/** Tap a face on Today: what you can do with that person right now. */
function faceMenu(x, today) {
  const f = x.f, k = keyOf(today), cfg = CZ.custom(S()).today, set = (patch) => ctx.update(st => CZ.setCustom(st, 'today', patch));
  const box = ctx.sheet([h('div', { class: 'pf-head' }, av(f, { size: 64, frac: x.frac }), h('div', { class: 'grow' }, h('h2', {}, F.shortName(f)), h('div', { class: 'small muted' }, x.window ? `Free with you ${k === keyOf(new Date()) ? 'today' : dayLabel(today)}, ${win(x.window)}` : 'Not free with you then'))),
    h('div', { class: 'fm-acts' },
      x.window ? h('button', { class: 'btn primary', onClick: () => { box.close(); inviteSheet([f.id], { date: today, key: k, window: x.window, who: [f.id] }); } }, k === keyOf(new Date()) ? 'Invite for today' : `Invite for ${dayLabel(today)}`) : h('button', { class: 'btn primary', onClick: () => { box.close(); inviteSheet([f.id]); } }, 'Find another day'),
      h('button', { class: 'btn', onClick: () => { box.close(); helloSheet(f); } }, '💬 Say hi'),
      h('button', { class: 'btn', onClick: () => { box.close(); PU.profileSheet(f); } }, 'Profile')),
    h('div', { class: 'tiny dim', style: { margin: '14px 0 6px' } }, 'On Today'),
    h('div', { class: 'fm-acts' },
      h('button', { class: 'btn', onClick: () => { set({ hidden: { date: k, ids: [...new Set([...(cfg.hidden.date === k ? cfg.hidden.ids : []), f.id])] } }); box.close(); toast(`${F.shortName(f)} hidden for today`, '', { action: { label: 'Undo', run: () => set({ hidden: { date: k, ids: (CZ.custom(S()).today.hidden.ids || []).filter(i => i !== f.id) } }) } }); } }, 'Hide for today'),
      h('button', { class: `btn ${f.onToday === 'always' ? 'sel' : ''}`, onClick: () => { ctx.update(st => F.updateFriend(st, f.id, { onToday: f.onToday === 'always' ? 'auto' : 'always' })); box.close(); toast(f.onToday === 'always' ? `${F.shortName(f)} back to auto` : `${F.shortName(f)} always shows on Today`); } }, f.onToday === 'always' ? '📌 Unpin' : '📌 Always show'),
      h('button', { class: 'btn', onClick: () => { ctx.update(st => F.updateFriend(st, f.id, { onToday: 'never' })); box.close(); toast(`${F.shortName(f)} won’t show on Today`, '', { action: { label: 'Undo', run: () => ctx.update(st => F.updateFriend(st, f.id, { onToday: 'auto' })) } }); } }, 'Never show')),
    h('button', { class: 'btn ghost', style: { marginTop: '10px' }, onClick: () => { box.close(); facesSheet(); } }, 'Edit who shows and in what order')]);
}
/** Who shows on Today and in what order: what to show, how to sort, how many, and each person's Always / Auto / Never. */
export function facesSheet() {
  const wrap = h('div'); const box = ctx.sheet([wrap]);
  const paint = () => {
    const s = S(), c = CZ.custom(s).today, fr = F.friendList(s), set = (patch) => { ctx.update(st => CZ.setCustom(st, 'today', patch)); paint(); };
    const order = [...c.order.filter(id => s.friends?.[id]), ...fr.map(f => f.id).filter(id => !c.order.includes(id))];
    const list = c.sort === 'manual' ? order.map(id => s.friends[id]) : fr;
    const k = keyOf(new Date()), hiddenToday = c.hidden.date === k ? c.hidden.ids.filter(id => s.friends?.[id]) : [];
    wrap.replaceChildren(h('h2', {}, 'Faces on Today'),
      h('div', { class: 'field' }, h('label', {}, 'Show'), h('div', { class: 'chips' }, CZ.FACE_SHOW.map(([id, l]) => h('button', { class: `chip ${c.show === id ? 'sel' : ''}`, 'aria-pressed': String(c.show === id), onClick: () => set({ show: id }) }, l)))),
      h('div', { class: 'field' }, h('label', {}, 'Order'), h('div', { class: 'chips' }, CZ.FACE_SORT.map(([id, l]) => h('button', { class: `chip ${c.sort === id ? 'sel' : ''}`, 'aria-pressed': String(c.sort === id), onClick: () => set({ sort: id, ...(id === 'manual' && !c.order.length ? { order } : {}) }) }, l)))),
      h('div', { class: 'field' }, h('label', {}, `At most ${c.max} faces`), h('input', { type: 'range', min: 3, max: 30, value: c.max, 'aria-label': 'How many faces', onChange: (e) => set({ max: +e.target.value }) })),
      hiddenToday.length ? h('div', { class: 'row wrap small', style: { gap: '6px', margin: '6px 0' } }, `Hidden for today: ${hiddenToday.map(id => F.shortName(s.friends[id])).join(', ')}`, h('button', { class: 'btn sm ghost', onClick: () => set({ hidden: { date: '', ids: [] } }) }, 'Show them again')) : null,
      h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, c.sort === 'manual' ? 'Each person, in your order. Always = shows even when busy; Never = never on Today.' : 'Each person. Always = shows even when busy; Never = never on Today. Pick “My own order” to arrange them.'),
      h('div', { class: 'fs-list' }, list.map((f, i) => h('div', { class: 'fs-row' }, av(f, { size: 36 }), h('span', { class: 'grow' }, F.shortName(f)),
        c.sort === 'manual' ? [h('button', { class: 'btn sm ghost', 'aria-label': `Move ${F.shortName(f)} up`, disabled: i === 0, onClick: () => set({ order: CZ.move(order, f.id, -1) }) }, '↑'), h('button', { class: 'btn sm ghost', 'aria-label': `Move ${F.shortName(f)} down`, disabled: i === list.length - 1, onClick: () => set({ order: CZ.move(order, f.id, 1) }) }, '↓')] : null,
        h('div', { class: 'seg fs-seg' }, [['always', '📌'], ['auto', 'Auto'], ['never', 'Never']].map(([kk, l]) => h('button', { class: (f.onToday || 'auto') === kk ? 'active' : '', 'aria-label': `${F.shortName(f)}: ${kk}`, 'aria-pressed': String((f.onToday || 'auto') === kk), onClick: () => { ctx.update(st => F.updateFriend(st, f.id, { onToday: kk })); paint(); } }, l)))))));
  };
  paint();
}

/** Today: who you could see, what is coming, what is waiting on you — in the order you set (Settings › Customise › Today). */
// ───────────────────────── 1.4: a calm Today (owner's note 25/11/2026: "crowded and messy"; Zest 1.2.0)
// Three things only: what's next (one item, one main action, your faces under it), how it stands (rings, not sentences), and
// what needs you (at most three, worst first, one action each, the rest behind "more"). Every way to add lives behind the +.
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
    h('div', { class: 'nx-main' }, h('button', { class: 'hi-face', 'aria-label': `${f.name}: open`, onClick: () => PU.profileSheet(f) }, av(f, { size: 56 })), h('div', { class: 'grow' }, h('div', { class: 'nx-title' }, F.shortName(f)), h('div', { class: 'small muted' }, [why, state.text && !/night|tonight|leave/.test(line.id) && !(/off today$/.test(why) && state.kind === 'off') ? state.text : ''].filter(Boolean).join(' · ') || F.FRIEND_KINDS.find(x => x.id === f.kind)?.label))),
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
  // who is free when you are: today when that is still possible, else the next day you share some free time
  const nt = HI.nextTogether(s, now, { busyOf, cfg: cz.today }), pins = nt ? [] : F.todayFaces(s, today, { busy: busyOf(today), now, cfg: cz.today }), end = F.scheduleEnd(), n = nt ? Math.round((nt.date - today) / 864e5) : 0;
  const day = nt ? `${n === 0 ? 'today' : n === 1 ? 'tomorrow' : dayLabel(nt.date)}${nt.me.status === 'work' && nt.me.end <= 1440 ? ', after your shift' : nt.me.afterNight ? ', after your sleep' : n && nt.me.status === 'off' ? ', your day off' : ''}` : '';
  const face = (x, d) => h('button', { class: `td-face ${x.window ? '' : 'busy'}`, onClick: () => faceMenu(x, d), 'aria-label': `${x.f.name}${x.window ? `, free with you ${win(x.window)}` : ', not free'}` }, av(x.f, { size: 52, frac: x.frac, dim: !x.window }), h('b', {}, F.shortName(x.f)), h('small', {}, x.window ? (x.window[1] - x.window[0] >= 480 ? 'all day' : `from ${F.hhmm(x.window[0])}`) : 'busy'));
  const gap = end && end < addDays(today, 7) && !nt;
  return h('section', { class: 'card hero nx lead' }, ...body.filter(Boolean),
    h('div', { class: 'nx-faces' }, h('div', { class: 'nx-fh' }, h('span', { class: 'grow' }, nt ? `Free with you ${day}` : gap ? 'Who is free' : 'Your people'), h('button', { class: 'gl-more', 'aria-label': 'Choose who shows here', onClick: () => facesSheet() }, 'Edit')),
      nt || pins.length ? h('div', { class: 'td-faces' }, (nt ? nt.faces : pins).map(x => face(x, nt ? nt.date : today))) : null,
      nt ? (nt.faces.filter(x => x.window).length > 1 ? h('button', { class: 'btn sm nx-plan', onClick: () => { const w = nt.faces.filter(x => x.window); findSheet(w.slice(0, 3).map(x => x.f.id)); } }, 'Plan something') : null)
        : h('div', { class: 'small muted' }, gap ? `The rota in Opus ends ${dayLabel(end)}. Load the next one there and this fills by itself.` : cz.today.show === 'pinned' && !pins.length ? 'Pin people with Edit to see them here.' : 'No shared free time in the next 3 weeks.')));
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
  return h('section', { class: 'card gl', role: 'button', tabindex: '0', 'aria-label': 'You and your people. Open the list', onClick: open, onKeydown: (e) => { if (e.key === 'Enter') open(); } },
    h('div', { class: 'gl-h' }, h('span', {}, 'You and your people'), h('span', { class: 'gl-more' }, placed ? 'Circles ›' : 'People ›')),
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
  { const q = K.toAsk(s); if (q) add('asks', 2.7, '📓', `Who is ${q.name}?`, `From your journal: “${q.facts[0].text}”`, 'Choose', () => KU.whoSheet(q)); }
  for (const x of L.asksNow(s, now).slice(0, 3)) add('asks', x.why === 'seeing' ? 2.4 : 2.1, '👂', x.a.text, `${F.shortName(x.f)}, ${x.why === 'seeing' ? `you see them ${relLow(x.date)}` : 'to ask'}`, 'Asked', (e) => { ctx.cheer(e.currentTarget); ctx.update(y => L.doneAsk(y, x.a.id, true)); toast('Asked', 'ok', { action: { label: 'Undo', run: () => ctx.update(y => L.doneAsk(y, x.a.id, false)) } }); }, x.f);
  const bal = Object.entries(F.balances(s)).filter(([id, v]) => s.friends?.[id] && Math.abs(v) > 0.009).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (bal.length) { const [id, v] = bal[0], f = s.friends[id]; add('money', 1.3, '💸', v > 0 ? `${F.shortName(f)} owes you ${Math.round(v * 100) / 100} SAR` : `You owe ${F.shortName(f)} ${Math.round(-v * 100) / 100} SAR`, bal.length > 1 ? `and ${plural(bal.length - 1, 'other share')} open` : 'from a shared bill', 'Settle up', () => PU.settleSheet(f), f); }
  for (const p of X.pollList(s).filter(p => p.status === 'open').slice(0, 2)) { const r = X.pollResult(p); add('polls', 1.1, '🗳', `Poll: ${p.title}`, r.best >= 0 ? `best so far: ${r.counts[r.best].length} of ${p.who.length} can make it` : r.answered.length ? `${r.answered.length} of ${p.who.length} answered` : 'no answers ticked yet', 'Pick a time', () => ctx.go('plans')); }
  for (const x of L.lifeAnniversaries(s, now, 2)) add('memories', 1.0, '📸', `${F.shortName(x.friend)}: ${x.years} year${x.years === 1 ? '' : 's'} since ${L.lifeLabel(x.l).toLowerCase()}`, x.inDays === 0 ? 'today' : `in ${days(x.inDays)}`, 'Say something', () => PU.touchSheet([x.friend.id]), x.friend);
  const mem = L.memories(s, now, 0)[0]; if (mem) add('memories', 0.7, '📸', `${mem.years} year${mem.years === 1 ? '' : 's'} ago today: ${mem.kind === 'outing' ? mem.rec.what || 'a meet-up' : L.lifeLabel(mem.rec)}`, mem.kind === 'outing' ? mem.rec.who.map(w => nameOf(w, mem.rec)).join(', ') : nameOf(mem.rec.who, mem.rec), 'Open', () => mem.kind === 'outing' ? outingSheet(mem.rec) : LU.lifeSheet(mem.rec.who, mem.rec));
  const rv = Object.values(s.reviews || {}).filter(r => !r.read).sort((a, b) => b.week.start.localeCompare(a.week.start))[0]; if (rv) add('review', 1.6, '🍊', 'Your weekly review is in', rv.headline || `${rv.answers.length} suggestions from Claude`, 'Read', () => ctx.reviewSheet(rv.id));
  const tn = X.treatNudge(s); if (tn?.due) add('treat', 0.9, '🍰', 'A treat for the team?', `${days(tn.since)} since the last one (usually every ${tn.usual})`, 'Plans', () => ctx.go('plans'));
  items.sort((a, b) => b.sev - a.sev);
  if (!items.length) return null;   // nothing waiting: say nothing
  const shown = showAllNeeds ? items : items.slice(0, 3);
  return h('section', { class: 'card nd' }, h('div', { class: 'nd-h' }, 'Needs you', h('span', { class: 'nd-n' }, String(items.length))),
    shown.map(x => h('div', { class: `nd-row sev${Math.floor(x.sev)}` }, x.face ? av(x.face, { size: 34 }) : h('span', { class: 'nd-ic', 'aria-hidden': 'true' }, x.ic), h('div', { class: 'grow' }, h('div', { class: 'nd-t' }, x.title), x.sub ? h('div', { class: 'nd-s' }, x.sub) : null), x.alt ? h('button', { class: 'btn sm ghost', onClick: x.alt[1] }, x.alt[0]) : null, h('button', { class: 'btn sm', onClick: x.run }, x.label))),
    items.length > 3 ? h('button', { class: 'nd-more', onClick: () => { showAllNeeds = !showAllNeeds; ctx.render(); } }, showAllNeeds ? 'Show less' : `${items.length - 3} more`) : null);
}
/** Every way to add something, behind one + button (Zest 1.2.0). */
export function addSheet() {
  const go = (fn) => () => { box.close(); setTimeout(fn, 0); };
  const pick = (then) => go(() => { const fr = F.friendList(S()); if (!fr.length) return friendSheet(null); const b2 = ctx.sheet([h('h2', {}, 'Who is it about?'), h('div', { class: 'ci-row' }, fr.map(f => h('button', { class: 'ci-person', onClick: () => { b2.close(); then(f); } }, av(f, { size: 40 }), h('b', {}, F.shortName(f)))))]); });
  const item = (ic, t, sub, run, key) => h('button', { class: 'ad-item', onClick: run }, h('span', { class: 'ad-ic', 'aria-hidden': 'true' }, ic), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, sub)), key ? h('kbd', {}, key) : null);
  // the most common one first: you just spoke to someone. Their face logs it, for today, with Undo
  const k = keyOf(new Date()), near = F.byRecent(S()), today = (f) => F.lastContact(S(), f.id) === k, faces = [...near.filter(f => !today(f)), ...near.filter(today)].slice(0, 12);
  const talked = (f) => { box.close(); F.touchList(S()).some(t => t.date === k && t.kind === 'call' && t.who.includes(f.id)) ? toast(`${F.shortName(f)} is already counted today`) : inTouch(f.id, 'call'); };
  const box = ctx.sheet([h('h2', {}, 'Add'), faces.length ? h('section', { class: 'ad-talk' }, h('b', {}, 'Just talked to…'), h('div', { class: 'ci-row' }, faces.map(f => h('button', { class: 'ci-person', 'aria-label': `Talked to ${f.name} today`, onClick: () => talked(f) }, av(f, { size: 44 }), h('b', {}, F.shortName(f)))))) : null, h('div', { class: 'ad-grid' },
    item('👋', 'Say hi', 'a first line for someone, on WhatsApp', pick((f) => helloSheet(f)), 'h'),
    item('💬', 'Plan a meet-up', 'pick people and a time', go(() => inviteSheet([])), 'i'),
    item('📞', 'Log a call or message', 'another day, a visit, with a note', go(() => PU.touchSheet()), 'c'),
    item('🔎', 'Find a day', 'for any mix of people', go(() => findSheet()), 'f'),
    item('🗓', 'Share my free time', 'as text for a chat', go(() => PU.availabilitySheet()), 'a'),
    item('📝', 'Log an outing', 'who, where, how it was, the bill', go(() => outingSheet(null)), 'l'),
    item('🙂', 'Add a person', 'friend, family or colleague', go(() => friendSheet(null))),
    h('details', { class: 'ad-more' }, h('summary', {}, 'More'),
    item('✨', 'Life event', 'new job, a move, a baby, an exam…', pick((f) => LU.lifeSheet(f.id))),
    item('👂', 'Something to ask', 'comes up before you see them', pick((f) => PU.profileSheet(f))),
    item('🌳', 'Family or friend link', 'for your trees', go(() => LU.tieSheet({}))),
    item('🗳', 'Polls, places to try, treats', 'a time poll, a wishlist, food for the team', go(() => ctx.go('plans')))))]);
}
export function renderToday() {
  freshBusy();
  const s = S(), now = new Date(), fr = F.friendList(s), due = F.outingList(s).filter(o => F.outingDue(o, now)), cz = CZ.custom(s);
  const today = startOfDay(now), me = F.meState(s, today, busyOf(today)), mineLeft = F.clipToNow(me.windows, today, now);
  const mins = now.getHours() * 60 + now.getMinutes(), myDay = me.status === 'work' && mins >= me.end ? 'your shift is done' : me.prevTail > mins ? `your night ends at ${F.hhmm(me.prevTail)}` : me.status === 'work' ? `you work ${F.hhmm(me.start % 1440)}–${F.hhmm(me.end % 1440)}${me.type === 'N' || me.end > 1440 ? ' tonight' : ''}` : me.status === 'off' ? (me.afterNight ? 'off, after your night' : 'your day off') : me.status === 'leave' ? 'on leave' : R.has() ? 'rota not in Opus yet' : '';
  const out = [h('header', { class: 'td-head' }, h('div', { class: 'grow' }, h('h1', {}, 'Today'), h('p', { class: 'td-sub' }, `${DAY_NAMES[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}${myDay ? `, ${myDay}` : ''}`)),
    h('button', { class: 'td-me', 'aria-label': 'Your face and Customise', title: 'Your face (Settings › Customise)', onClick: () => ctx.editMe() }, PU.meFace(s, 54, mineLeft.length ? Math.min(1, mineLeft.reduce((t, w) => t + w[1] - w[0], 0) / Math.max(1, F.timing().late - F.timing().wake)) : 0)))];
  if (!fr.length && !Object.keys(s.contacts || {}).length) {
    out.push(h('div', { class: 'card hero nx lead' }, h('div', { class: 'nx-kicker' }, 'Start here'), h('div', { class: 'nx-title' }, 'Your people, and when you can see them'),
      h('p', { class: 'small muted' }, 'Add the people you keep up with. Colleagues linked to their rota row show their shifts by themselves (from Opus).'),
      h('div', { class: 'row wrap nx-acts' }, ctx.signedIn() ? null : h('button', { class: 'btn primary grow', onClick: () => ctx.go('more') }, 'Sign in with Google'), h('button', { class: `btn grow ${ctx.signedIn() ? 'primary' : ''}`, onClick: () => friendSheet(null) }, 'Add a friend'), contactsButton()),
      ctx.signedIn() ? null : h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Used Sudachi before? Sign in first: your people come back from your Drive.')));
    return out;
  }
  const back = ctx.awayDays?.() || 0; if (back >= 14) out[0].querySelector('.td-sub').append(h('span', { class: 'td-back' }, 'Welcome back. Nothing is late here.'));
  const hide = cz.today.sections.hidden;
  out.push(h('div', { class: 'td-calm' }, safe('Next up', () => nextUp(s, now, today, cz)), hide.includes('rings') ? null : safe('How it stands', () => glance(s, now)), safe('Needs you', () => needsYou(s, now, due, cz)),
    hide.includes('week') ? null : safe('The week', () => h('section', { class: 'card td-week' }, h('div', { class: 'gl-h' }, h('span', {}, 'The week'), h('button', { class: 'gl-more', onClick: () => ctx.go('free') }, 'Who is free ›')), weekStrip(s, now)))));
  return out;
}

/** Free: the grid of who is free when, and the best times. */
export function renderFree() {
  freshBusy();
  // Family and Colleagues only when they are different lists from everyone
  const s = S(), fr = F.friendList(s), fam = fr.filter(f => f.kind === 'family').length, work = fr.filter(f => ['gp', 'nurse', 'colleague'].includes(f.kind)).length;
  const segs = [['grid', 'Everyone'], ...(fam && fam < fr.length ? [['family', 'Family']] : []), ...(work && work < fr.length ? [['work', 'Colleagues']] : [])]; if (!segs.some(x => x[0] === freeSeg)) freeSeg = 'grid';
  const list = freeSeg === 'family' ? fr.filter(f => f.kind === 'family') : freeSeg === 'work' ? fr.filter(f => ['gp', 'nurse', 'colleague'].includes(f.kind)) : fr;
  return [h('h1', {}, 'Who is free'), segs.length < 2 ? null : h('div', { class: 'seg', role: 'tablist' }, segs.map(([id, l]) => h('button', { class: freeSeg === id ? 'active' : '', role: 'tab', 'aria-selected': freeSeg === id ? 'true' : 'false', onClick: () => { freeSeg = id; ctx.render(); } }, l))),
    !fr.length ? h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Add friends in People first: colleagues linked to their rota row show their shifts by themselves.'), h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { class: 'btn primary grow', onClick: () => ctx.go('people') }, 'Open People'), h('button', { class: 'btn grow', onClick: () => findSheet() }, '🔎 Find a day with colleagues')))
      : [list.length ? safe('Who is free', () => gridCard(freeSeg === 'grid' ? null : list)) : h('div', { class: 'card small muted' }, freeSeg === 'family' ? 'No family members yet. Add them in People (type “Family”).' : 'No colleagues among your friends yet.'), safe('Best times', () => bestCard())]];
}
export const freePart = (p) => { if (p === 'family' || p === 'work' || p === 'grid') freeSeg = p; };

/** Outings: coming up, money, your year, and the history (the last-seen log, with calls and messages). */
export function renderOutings() {
  const s = S(), list = F.outingList(s), now = new Date(), y = String(now.getFullYear()), today = keyOf(now);
  const up = list.filter(o => o.planned && !F.outingDue(o, now)).reverse(), past = list.filter(o => !(o.planned && !F.outingDue(o, now)));
  const row = (o) => h('div', { class: 'item clickable', onClick: () => outingSheet(o) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, o.what || 'Meet-up', o.where ? h('span', { class: 'dim' }, `, ${o.where}`) : null), h('div', { class: 'meta' }, [`${relDay(fromKey(o.date))}${o.start != null ? ` ${F.hhmm(o.start)}` : ''}`, o.who.map(w => nameOf(w, o)).join(', ') || 'solo', o.rating ? '★'.repeat(o.rating) : '', o.cost ? `${o.cost.total} SAR` : ''].filter(Boolean).join(', '))), o.planned ? h('span', { class: `chip ${F.outingDue(o, now) ? 'warn' : 'sel'}` }, F.outingDue(o, now) ? 'did it happen?' : 'planned') : null);
  const touchRow = (t) => h('div', { class: 'item clickable', onClick: () => PU.touchSheet([], t) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, `${F.TOUCH_KINDS.find(k => k[0] === t.kind)?.[1] || '✨'} ${t.who.map(w => nameOf(w, t)).join(', ')}`), h('div', { class: 'meta' }, [relDay(fromKey(t.date)), t.note].filter(Boolean).join(', '))));
  const yr = past.filter(o => !o.planned && o.date.startsWith(y) && o.date <= today);
  const tops = (() => { const c = {}; for (const o of yr) for (const id of o.who) c[id] = (c[id] || 0) + 1; return Object.entries(c).filter(([id]) => s.friends?.[id]).sort((a, b) => b[1] - a[1]).slice(0, 5); })();
  const places = (() => { const c = {}; for (const o of yr) if (o.where) c[o.where] = (c[o.where] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3); })();
  const perMonth = Array.from({ length: 12 }, (_, m) => yr.filter(o => +o.date.slice(5, 7) === m + 1).length), maxM = Math.max(1, ...perMonth);
  const bal = Object.entries(F.balances(s)).filter(([id]) => s.friends?.[id]).sort((a, b) => b[1] - a[1]);
  const touches = F.touchList(s);
  return [h('h1', {}, 'Outings'), h('div', { class: 'row wrap ou-acts' }, h('button', { class: 'btn primary grow', onClick: () => inviteSheet([]) }, 'Plan a meet-up'), h('button', { class: 'btn grow', onClick: () => outingSheet(null) }, 'Log one')),
    h('div', { class: 'deck' },
      up.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'Coming up'), h('div', { class: 'list' }, up.map(row))) : null,
      safe('Places', LU.placesCard),
      bal.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'Money'), bal.map(([id, v]) => { const f = s.friends[id]; return h('div', { class: 'row nudge' }, av(f, { size: 34 }), h('div', { class: 'grow' }, h('div', { class: 'name' }, F.shortName(f)), h('div', { class: `tiny ${v > 0 ? 'ok' : 'late'}` }, v > 0 ? `owes you ${Math.round(v * 100) / 100} SAR` : `you owe ${Math.round(-v * 100) / 100} SAR`)), h('button', { class: 'btn sm', onClick: () => PU.settleSheet(f) }, 'Settle up')); })) : null,
      yr.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, `${y} so far`), h('div', { class: 'yr' }, perMonth.map((n, m) => h('div', { class: `yr-m ${m === now.getMonth() ? 'now' : ''}`, title: `${MONTHS[m]}: ${n}` }, h('i', { style: { height: `${Math.round(n / maxM * 100)}%` } }), h('small', {}, MONTHS[m][0])))),
        h('div', { class: 'small' }, `${yr.length} meet-up${yr.length === 1 ? '' : 's'}, ${touches.filter(t => t.date.startsWith(y)).length} calls and messages`), tops.length ? h('div', { class: 'small muted' }, `Most with ${tops.map(([id, n]) => `${nameOf(id)} (${n})`).join(', ')}`) : null, places.length ? h('div', { class: 'small muted' }, `Favourite spots: ${places.map(([p, n]) => `${p} (${n})`).join(', ')}`) : null) : null),
    h('div', { class: 'card' }, h('div', { class: 'title' }, 'History'), past.length ? [h('div', { class: 'list' }, past.slice(0, histN).map(row)), past.length > histN ? h('button', { class: 'btn sm ghost', onClick: () => { histN += 80; ctx.render(); } }, `Show more (${past.length - histN} older)`) : null] : h('div', { class: 'small muted' }, 'No meet-ups yet. After a planned one Today asks if it happened, and it lands here with one tap.')),
    L.stickers(s, now).some(x => x.got) ? safe('Stickers', LU.stickersCard) : null,
    touches.length ? h('details', { class: 'card' }, h('summary', { class: 'title' }, `Calls and messages (${touches.length})`), h('div', { class: 'list' }, touches.slice(0, 60).map(touchRow))) : null];
}
