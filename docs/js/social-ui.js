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
import { gridCard, initGrid } from './grid-ui.js';
import { held } from './menu.js';
import { ico } from './icons.js';
import { pic, pw } from './art.js';
import { shiftPic, shiftWords } from './shift-ui.js';
import { recall, keep } from './keep.js';
import { onSwipe } from './hold.js';
import { hint, about } from './hint.js';
import { suggest } from './together.js';
import { recallSheet } from './together-ui.js';
import { lineBox } from './line-ui.js';
import { eveningSheet } from './evening-ui.js';
import { strip, addButton } from './story-ui.js';
import { picsOfOuting } from './photos.js';

let ctx = null, showAllFriends = false, histN = 40, freeSeg = recall('freeSeg', 'grid');
export function initSocial(c) { ctx = c; initGrid(c); }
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
export const cc = () => S().settings?.cc || '966';
/** One failing card must never blank the whole tab. */
export const safe = (label, fn) => { try { return fn(); } catch (e) { console.error(`Sudachi: ${label}`, e); return h('div', { class: 'card sc-broken' }, h('div', { class: 'small muted' }, `${label} could not be shown (${e.message}).`)); } };
export const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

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
export const langNow = () => CZ.custom(S()).social.lang;
const linesFor = (f, now = new Date(), lang = langNow()) => HI.openers(S(), f, now, { lang, busyOf, own: CZ.custom(S()).social.own });
/** WhatsApp with a first line ready to send: one link, and the tap is logged. `text` is a function so an edit is always in it. */
export const waLink = (f, text, cls, ...kids) => h('a', { class: cls, href: F.waWith(f, text(), cc()), target: '_blank', rel: 'noopener', 'aria-label': `WhatsApp ${f.name}`, onClick: (e) => { e.currentTarget.href = F.waWith(f, text(), cc()); inTouch(f.id); } }, ...kids);
/** Write to someone: what they are doing now, a few first lines that fit, your own edit, then WhatsApp. */
export function helloSheet(f) {
  f = S().friends?.[f.id] || f; const now = new Date(), st = HI.nowState(S(), f, now), last = F.lastContact(S(), f.id, now), l = F.links(f, cc());
  let lines = linesFor(f, now), cur = lines[0]?.id;
  const why = h('div', { class: 'tiny dim hi-why' }), ta = h('textarea', { class: 'inp hi-text', rows: 3, dir: 'auto', 'data-nofocus': '', 'data-nodirty': '', 'aria-label': 'Message' }), chips = h('div', { class: 'chips hi-chips', role: 'radiogroup', 'aria-label': 'What to say' });
  const paint = (id) => { cur = id; const o = lines.find(x => x.id === id) || lines[0]; ta.value = o.text; why.textContent = o.why || ''; chips.replaceChildren(...lines.map(x => h('button', { type: 'button', class: `chip ${x.id === o.id ? 'sel' : ''}`, role: 'radio', 'aria-checked': String(x.id === o.id), onClick: () => paint(x.id) }, x.chip))); };
  const keepOwn = () => { const own = HI.ownPattern(ta.value, f, lines); if (own && ctx.S().settings?.custom?.social?.own !== own) ctx.update(x => CZ.setCustom(x, 'social', { own })); };
  const box = ctx.sheet([h('div', { class: 'pf-head' }, av(f, { size: 56 }), h('div', { class: 'grow' }, h('h2', { class: 'hinted' }, F.shortName(f), hint('About this message', 'You see the message in WhatsApp before it goes, and you press send there. Opening it counts as being in touch, with an Undo.')), h('div', { class: 'small muted' }, [st.text ? st.text[0].toUpperCase() + st.text.slice(1) : '', last ? `in touch ${HI.sinceWords(last, now)}` : ''].filter(Boolean).join(' · ')))),
    chips, ta, why, langChips(() => { lines = linesFor(f, now); paint(cur); }), S().groups?.germany?.members?.includes(f.id) ? h('button', { type: 'button', class: 'btn sm ghost', lang: 'de', onClick: () => { lines = linesFor(f, now, 'de'); paint(cur); } }, 'Auf Deutsch') : null,
    h('div', { class: 'row wrap sh-foot' },
      l.wa ? h('a', { class: 'btn primary grow', href: l.wa, target: '_blank', rel: 'noopener', onClick: (e) => { e.currentTarget.href = F.waWith(f, ta.value, cc()); keepOwn(); inTouch(f.id); setTimeout(() => box.close(), 80); } }, '💬 Open WhatsApp') : h('button', { class: 'btn primary grow', onClick: () => { box.close(); friendSheet(f); } }, 'Add their number'),
      l.tel ? h('a', { class: 'btn', href: l.tel, onClick: () => { inTouch(f.id, 'call'); setTimeout(() => box.close(), 80); } }, '📞 Call') : null,
      l.wa ? null : h('button', { class: 'btn', onClick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied'); } catch { ta.select(); } } }, 'Copy'),
      h('button', { class: 'btn', title: 'Count today as in touch without opening anything', onClick: () => { box.close(); inTouch(f.id, 'call'); } }, 'Already talked'))]);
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
  const box = ctx.sheet([about('Their rota row', 'Linking someone to their row makes their shifts and free days work by themselves (from Opus).'), search,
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
export const contactsText = (t) => chooseContacts(F.parseVCF(t));
function chooseContacts(list) {
  if (!list.length) return toast('No contacts found in that file', 'err');
  const have = new Set(F.friendList(S()).map(f => f.name.toLowerCase())), ticks = list.slice(0, 300).map(c => ({ c, on: false, dupe: have.has(c.name.toLowerCase()) }));
  let kind = 'other';
  const box = ctx.sheet([h('h2', {}, 'Pick people'), h('div', { class: 'small muted' }, `${list.length} contacts. Only the ones you tick are added.`),
    h('div', { class: 'chips', style: { margin: '8px 0' } }, [['other', 'Friends'], ['family', 'Family']].map(([k, l]) => h('button', { class: `chip ${kind === k ? 'sel' : ''}`, onClick: (e) => { kind = k; e.currentTarget.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', c === e.currentTarget)); } }, `Add as ${l.toLowerCase()}`))),
    h('div', { class: 'list', style: { maxHeight: '50vh', overflow: 'auto', margin: '10px 0' } }, ticks.map(t => h('label', { class: 'item' }, h('input', { type: 'checkbox', disabled: t.dupe, onChange: (e) => { t.on = e.target.checked; } }), h('div', { class: 'grow' }, h('div', { class: 'name' }, t.c.name), h('div', { class: 'meta' }, t.dupe ? (t.c.birthday && !F.friendList(S()).find(f => f.name.toLowerCase() === t.c.name.toLowerCase())?.birthday ? `already added · birthday ${F.fmtBirthday(t.c.birthday)} will be filled in` : 'already added') : [t.c.phone, t.c.birthday ? `birthday ${F.fmtBirthday(t.c.birthday)}` : ''].filter(Boolean).join(' · ')))))),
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
  const name = inp('name', 'Name'), nick = inp('nick', 'What you call them'), aka = h('input', { value: (v.aka || []).join(', '), placeholder: 'Other spellings, with commas' }), phone = inp('phone', '05… or +966…', 'tel'), wa = inp('whatsapp', 'if different from phone', 'tel'), snap = inp('snap', 'username or link'), ig = inp('insta', '@username or link'), place = inp('place', 'Area / where they live (for picking spots)'), bd = inp('birthday', '14/03 or 14/03/1990');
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
    h('div', { class: 'small muted hinted', style: { marginTop: '6px' } }, 'Tap a day to change it', hint('What the letters mean', 'D is a day shift, E an evening, N a night. Then off, leave, and blank for not known.')), h('div', { class: 'sc-paints' }, cells), h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '6px' } }, repeat, clear),
    h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'Shift hours'), hrsRow, h('div', { class: 'tiny dim', style: { margin: '10px 0 4px' } }, 'Always off on (weekends for most people):'), h('div', { class: 'chips' }, wk));
  const save = () => {
    if (!name.value.trim()) return toast('Give them a name', 'err');
    const b = bd.value.trim(), bp = F.parseBirthday(b); if (b && !bp) return toast('Birthday not understood — try 14/03 or 14/03/1990', 'err');
    const hours = {}; for (const c of ['D', 'E', 'N']) { const [a, z] = (hrsIn[c] || []).map(tVal), def = F.shiftHours(S(), { ...v, rotaKey, kind: kind.value, hours: {} }, c) || []; if (a != null && z != null && a !== z && (a !== def[0] || (z || 1440) % 1440 !== (def[1] || 0) % 1440)) hours[c] = [a, z === 0 ? 1440 : z]; }
    const badDate = dates.find(d => d.label.trim() && d.date && !F.parseBirthday(d.date)); if (badDate) return toast(`“${badDate.label}”: date not understood — try 14/03 or 14/03/2015`, 'err');
    const data = { avatar, onToday: v.onToday || 'auto', dates: dates.filter(d => d.label.trim() && d.date).map(d => ({ label: d.label, date: F.parseBirthday(d.date) })), name: name.value, nick: nick.value, aka: F.cleanAka(aka.value), kind: kind.value, phone: phone.value, whatsapp: wa.value, snap: snap.value, insta: ig.value, place: place.value, birthday: bp, every: +every.value || 0, circle: circle.value, met: met.value, food: food.value, notes: notes.value, rotaKey, sched, weeklyOff: [...weekly], hours, fav: fav.checked };
    const clash = rotaKey && F.friendList(S()).find(x => x.rotaKey === rotaKey && x.id !== f?.id); if (clash) return toast(`That rota row is already ${F.shortName(clash)}'s`, 'err');
    const dropped = [[snap, 'Snapchat'], [ig, 'Instagram']].filter(([el]) => el.value.trim() && !F.cleanHandle(el.value)).map(([, l]) => l);
    ctx.update(s => f ? F.updateFriend(s, f.id, data) : F.addFriend(s, data)); box.close(); if (dropped.length) toast(`${dropped.join(' and ')}: no username found, left empty`, 'err'); else if (!f) toast(`${data.nick || data.name} added`, 'ok'); };
  const remove = () => { if (!confirm(`Remove ${f.name}?${f.rotaKey ? ' Their numbers stay on their colleague card.' : ''} Past outings keep their name.`)) return; const before = S(); ctx.update(s => F.deleteFriend(s, f.id)); box.close(); toast(`${F.shortName(f)} removed`, '', { action: { label: 'Undo', run: () => ctx.update(x => undoTo(x, before)) } }); };
  let avatar = v.avatar || null;
  const faceBtn = h('button', { type: 'button', class: 'fe-face', 'aria-label': 'Change face', onClick: () => AV.avatarSheet({ cur: avatar, name: name.value || 'New', hue0: PU.hueOf(name.value || 'New'), sheet: ctx.sheet, title: 'Face', onSave: (a) => { avatar = a; paintFace(); } }) });
  const paintFace = () => faceBtn.replaceChildren(PU.ring({ name: name.value || '?', avatar, kind: kind.value }, { size: 64 }), h('span', { class: 'pf-pen', 'aria-hidden': 'true' }, '✎'));
  name.addEventListener('input', () => { if (!avatar || avatar.type === 'initials') paintFace(); });
  const box = ctx.sheet([h('div', { class: 'fe-top' }, faceBtn, h('h2', {}, f ? f.name : (v.kind === 'family' ? 'New family member' : 'New friend'))), h('div', { class: 'grid2' }, field('Name', name), field('Nickname', nick)), field('Also called', aka), h('div', { class: 'grid2' }, field('Type', kind), field('', h('label', { class: 'chip', style: { marginTop: '22px' } }, fav, ' ', ico('star', 15), ' Favourite'))),
    h('div', { class: 'grid2' }, field('Phone', phone, phoneHint(phone)), field('WhatsApp', wa, phoneHint(wa))),
    h('div', { class: 'grid2' }, field('Birthday', bd), field('Circle', circle)), field('Their rota row', rotaBtn), paint,
    h('details', { class: 'pf-more', open: !!(v.place || v.met || v.food || v.notes || (v.dates || []).length || v.snap || v.insta) }, h('summary', {}, 'More about them'),
    h('div', { class: 'grid2' }, field('Snapchat', snap, handleHint(snap)), field('Instagram', ig, handleHint(ig))), field('Area', place), field('Comes up after about (days, 0 = never)', every), h('div', { class: 'grid2' }, field('How you met', met), field('Food', food)), field('Other dates', datesBox), field('Notes (only on this card, never shared)', notes)),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary grow', onClick: save }, 'Save'), f ? h('button', { class: 'btn danger', onClick: remove }, 'Remove') : null)]);
  paintRota(); paintHours(); paintFace();
}

// ───────────── free-days grid
export const T0 = 8 * 60, T1 = 24 * 60, pct = (m) => Math.max(0, Math.min(100, (m - T0) / (T1 - T0) * 100));
/** Thin timeline at the bottom of a cell: green where they are free (08:00 → 24:00). */
export const tl = (wins) => h('span', { class: 'sg-tl' }, wins.map(([a, b]) => h('i', { style: { left: `${pct(a)}%`, width: `${Math.max(4, pct(b) - pct(a))}%` } })));
export const isBday = (f, d) => !!f.birthday && f.birthday.slice(-5) === keyOf(d).slice(5);
export const outingOn = (s, f, d) => F.outingList(s).some(o => o.date === keyOf(d) && (!f || o.who.includes(f.id)));
/** What someone does on a day, in words: the place and hours when they work, and when they are free. */
export const stateText = (x, wins, unit = '') => {
  const free = wins.map(win).join(', '), tm = (m) => F.hhmm(m > 1440 ? m - 1440 : m);
  if (x.status === 'work') return `${x.sh ? shiftWords(x.sh, unit) : `working${x.start != null ? ` ${tm(x.start)}–${tm(x.end)}` : ''}`}${x.type === 'N' || x.end > 1440 ? ' (night)' : ''}${free ? `, free ${free}` : x.noHours ? ', hours not known' : ', no free time'}`;
  if (x.status === 'leave') return `on leave${free ? `, free ${free}` : ''}`; if (x.status === 'off') return `${x.afterNight ? 'off after a night (sleeping first)' : 'day off'}${free ? `, free ${free}` : ''}`;
  return free || (x.status === 'unknown' ? (x.why ? `${x.why}: no shift info` : 'no shift info') : 'busy');
};
export const freeOf = (x, wins) => wins.length ? (!x.afterNight && wins.some(w => w[1] - w[0] >= 480) ? 'all' : 'part') : x.status === 'unknown' ? 'unknown' : 'busy';

/** One day, everyone on a 08:00–24:00 line: red = working, green = free, orange band = when you are all free (only on the rows of those who are). */
export function daySheet(d0, people = null) {
  const wrap = h('div', { class: 'ds' }); ctx.sheet([wrap]); const today = startOfDay(new Date());
  const move = (d, n) => { const to = addDays(d, n); if (to >= today) paint(to); };
  const paint = (d) => { wrap.replaceChildren(...[dayBody(d, people, (n) => move(d, n))].flat(Infinity).filter(Boolean)); wrap.dataset.day = keyOf(d); };
  onSwipe(wrap, { left: () => move(fromKey(wrap.dataset.day), 1), right: () => move(fromKey(wrap.dataset.day), -1) }); paint(startOfDay(d0));
}
/** ‹ title › with the same step on a swipe: the buttons are for a mouse, a keyboard and the Deck. */
export const stepper = (title, back, fwd, what = 'day', extra = null) => h('div', { class: 'step' }, h('button', { class: 'step-b', type: 'button', 'aria-label': `Previous ${what}`, disabled: !back || null, onClick: back || (() => {}) }, '‹'), h('div', { class: 'grow step-t' }, title), extra, h('button', { class: 'step-b', type: 'button', 'aria-label': `Next ${what}`, disabled: !fwd || null, onClick: fwd || (() => {}) }, '›'));
function dayBody(d, people, step) {
  const s = S(), list = people || F.friendList(s), me = F.meState(s, d, busyOf(d)), st = list.map(f => ({ f, x: F.dayState(s, f, d) }));
  const common = F.commonFree(s, list, { from: d, days: 1, busyOf, minMin: 60 })[0], sn = F.shortNames(list), names = new Map(list.map((f, i) => [f, sn[i]])), nm = (f) => names.get(f) || F.shortName(f);
  const band = common?.window ? () => h('i', { class: 'dl-common', style: { left: `${pct(common.window[0])}%`, width: `${pct(common.window[1]) - pct(common.window[0])}%` } }) : null;
  // today's shift up to midnight, plus last night's shift still running this morning (never tomorrow morning's)
  const work = (x) => { const out = []; if (x.prevTail) out.push([0, x.prevTail]); if (x.status === 'work' && x.start != null) out.push([x.start, Math.min(x.end, 1440)]); return out.filter(([a, b]) => pct(b) > pct(a)); };
  const line = (label, x, sub, inBand, f = null) => h('div', { class: `dl-row ${inBand ? 'in' : ''}` }, (() => { const n = h(f ? 'button' : 'div', { class: 'dl-name', ...(f ? { type: 'button', 'aria-label': `${label}: ${sub}. Open`, onClick: () => { closeSheets(); f.kind || S().friends?.[f.id] ? PU.profileSheet(f) : ctx.personSheet(f.rotaKey || f.id); } } : {}) }, x.sh ? shiftPic(x.sh, 26, f ? R.unitOf(f.rotaKey) : 'gp') : null, h('span', { class: 'grow' }, h('b', {}, label), h('small', {}, sub))); return f && S().friends?.[f.id] ? held(n, f) : n; })(), h('div', { class: 'dl-bar' }, band && inBand ? band() : null, ...work(x).map(([a, b]) => h('i', { class: 'dl-work', style: { left: `${pct(a)}%`, width: `${Math.max(1, pct(b) - pct(a))}%` } })), ...x.windows.map(([a, b]) => h('i', { class: 'dl-free', style: { left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` } }))));
  const r = rel(d), past = common && !common.window && +startOfDay(d) === +startOfDay(new Date());
  const ev = (busyOf(d) || []).length, outs = F.outingList(s).filter(o => o.date === keyOf(d));
  return [stepper(h('h2', {}, dayLabel(d), r ? h('small', {}, r) : null), +startOfDay(d) > +startOfDay(new Date()) ? () => step(-1) : null, () => step(1)),
    common?.window ? h('div', { class: 'cr-key soon' }, h('div', { class: 'grow' }, h('b', {}, common.all ? `Everyone free ${win(common.window)}` : `${common.free.length} of ${list.length} free with you ${win(common.window)}`), common.missing.length || common.unknown.length ? h('div', { class: 'tiny dim' }, [common.missing.length ? `not free: ${common.missing.map(nm).join(', ')}` : '', common.unknown.length ? `no info: ${common.unknown.map(nm).join(', ')}` : ''].filter(Boolean).join(' · ')) : null), list.length && common.free.length ? h('button', { class: 'btn sm', onClick: () => { closeSheets(); inviteSheet(common.free.filter(f => S().friends?.[f.id]).map(f => f.id), { date: d, key: keyOf(d), window: common.window, who: common.free.map(f => f.id) }); } }, 'Invite') : null)
      : h('div', { class: 'small muted' }, past ? 'Nothing left today that suits you all.' : 'No time when you are all free that day.'),
    outs.length ? h('div', { class: 'list', style: { margin: '8px 0' } }, outs.map(o => h('div', { class: 'item clickable', onClick: () => { closeSheets(); outingSheet(o); } }, h('div', { class: 'grow' }, h('div', { class: 'name' }, o.planned ? pw('📅', '') : '✓ ', `${o.what || 'Meet-up'}${o.start != null ? ` · ${F.hhmm(o.start)}` : ''}`), h('div', { class: 'meta' }, o.who.map(w => nameOf(w, o)).join(', ')))))) : null,
    ev ? h('div', { class: 'tiny dim' }, `${ev} event${ev > 1 ? 's' : ''} in your calendar already taken out of your free time.`) : null,
    h('div', { class: 'dl' }, h('div', { class: 'dl-axis' }, h('span', {}), h('div', {}, ['08', '12', '16', '20', '24'].map(t => h('small', {}, t)))), line('You', me, stateText(me, me.windows, 'gp'), !!common?.me && !!common?.window), [...st].filter(({ x }) => x.status !== 'unknown' || x.windows.length).sort((a, b) => !!common?.free.includes(b.f) - !!common?.free.includes(a.f)).map(({ f, x }) => line(nm(f), x, stateText(x, x.windows, R.unitOf(f.rotaKey)), !!common?.free.includes(f), f)))];
}

// ───────────── find a day for any group of people in the app
let pick = new Set(recall('find.who', [], Array.isArray)), pickMin = recall('find.min', 120), pickDays = recall('find.days', 21), pickMe = recall('find.me', true);
export function findSheet(preset) {
  if (preset) pick = new Set(preset);
  const wrap = h('div', {}); ctx.sheet([wrap]); let q = '';
  const everyone = () => { const s = S(), seen = new Set(), out = []; for (const f of F.friendList(s)) { out.push({ key: f.id, name: F.shortName(f), full: f.name, group: f.kind === 'family' ? 'Family' : 'Friends', rec: f }); if (f.rotaKey) seen.add(f.rotaKey); }
    for (const p of R.people()) { if (seen.has(p.key)) continue; out.push({ key: p.key, name: R.bare(p.name), full: p.name, group: p.group, rec: null }); } return out; };
  const paint = () => {
    keep('find.who', [...pick].slice(0, 40)); keep('find.min', pickMin); keep('find.days', pickDays); keep('find.me', pickMe);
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
    wrap.replaceChildren(about('Find a day', 'Pick anyone: friends, family, colleagues, nurses. You get the days you are all free.'),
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
export const some = (l, n = 4) => l.length > n + 1 ? `${l.slice(0, n).join(', ')} +${l.length - n}` : l.join(', ');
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
  const ideasFor = () => { const c = choice[0]; const wish = X.wishList(S()).filter(w => !w.with?.length || w.with.some(id => sel.has(id))).map(w => ({ name: w.name, icon: X.wishIcon(w.kind) })); const fit = sel.size ? suggest(S(), [...sel], { n: 4 }).map(x => ({ icon: x.icon, title: x.what, why: [x.why, x.food ? `Check the food: ${x.food}` : ''].filter(Boolean).join(' ') })) : []; return [...fit, ...F.ideas({ window: c?.window, size: sel.size + 1, date: c?.date, wish, birthday: F.birthdays(S(), new Date(), 14).find(b => b.friend && sel.has(b.friend.id))?.name }).filter(i => !fit.some(x => x.title === i.title))].slice(0, 8); };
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
export function cancelOuting(o, label = 'Plan cancelled') {
  const prev = S().outings[o.id]; ctx.update(x => F.deleteOuting(x, o.id)); if (o.eventId) ctx.removeEvent(o.eventId);
  toast(`${label}${o.eventId ? ' and removed from your calendar' : ''}`, '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'outings', 'outing', o.id, prev)) } });
}
const people = (s) => [['me', 'You'], ...F.friendList(s).map(f => [f.id, F.shortName(f)])];
export function outingSheet(o, preset = {}) {
  const s = S(), fr = F.byRecent(s), who = new Set(o?.who || preset.who || []), date = h('input', { type: 'date', value: o?.date || preset.date || keyOf(new Date()) }), what = h('input', { value: o?.what || preset.what || '', placeholder: 'Dinner, padel, coffee…' }), where = h('input', { value: o?.where || preset.where || '', placeholder: 'Where' }), rating = h('select', {}, [0, 1, 2, 3, 4, 5].map(n => h('option', { value: n, selected: n === (o?.rating || 0) }, n ? '★'.repeat(n) : 'No rating'))), notes = h('textarea', { rows: 2 }, o?.notes || preset.notes || '');
  const time = h('input', { type: 'time', value: o?.start != null ? F.hhmm(o.start) : preset.start != null ? F.hhmm(preset.start) : '' });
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
  const c0 = o?.cost || (preset.total ? { total: preset.total, paidBy: 'me', split: ['me', ...who], settled: [] } : null), total = h('input', { type: 'number', min: 0, step: '0.5', inputmode: 'decimal', value: c0?.total || '', placeholder: '0', 'aria-label': 'Total' });
  const paidBy = h('select', { 'aria-label': 'Paid by' }, people(s).map(([id, l]) => h('option', { value: id, selected: (c0?.paidBy || 'me') === id }, l)));
  const split = new Set(c0?.split || ['me', ...who]), splitBox = h('div', { class: 'chips' }), shareTxt = h('div', { class: 'tiny dim' });
  const paintSplit = () => { splitBox.replaceChildren(...people(S()).filter(([id]) => id === 'me' || who.has(id) || split.has(id)).map(([id, l]) => h('button', { type: 'button', class: `chip ${split.has(id) ? 'sel' : ''}`, 'aria-pressed': String(split.has(id)), onClick: () => { split.has(id) ? split.delete(id) : split.add(id); paintSplit(); } }, l))); const t = +total.value || 0; shareTxt.textContent = t > 0 && split.size ? split.size === 1 ? (split.has('me') ? 'All yours, nothing to split' : `All for ${(people(S()).find(([id]) => split.has(id)) || ['', 'them'])[1]}`) : `${Math.round(t / split.size * 100) / 100} SAR each, ${split.size} people` : ''; };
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
    o && !(o.planned && !F.outingDue(o)) ? (() => { const box2 = h('div', { class: 'ob-pics' }), draw = () => box2.replaceChildren(...[strip(picsOfOuting(S(), o.id), draw), addButton({ who: o.who, outing: o.id, date: o.date }, draw, 'btn sm ghost')].filter(Boolean)); draw(); return field('Photos', box2); })() : null,
    field('How was it', rating), field('Notes', notes),
    h('div', { class: 'row wrap sh-foot' }, o?.planned && F.outingDue(o) ? h('button', { class: 'btn primary grow', onClick: (e) => { ctx.cheer(e.currentTarget); save(true); } }, 'Yes, it happened') : h('button', { class: 'btn primary grow', onClick: () => save() }, 'Save'),
      o ? h('button', { class: 'btn', onClick: () => CARD.shareOuting(S().outings[o.id] || o, S()) }, 'Share card') : null,
      o ? h('button', { class: 'btn danger', onClick: del }, o.planned ? (F.outingDue(o) ? 'It didn’t happen' : 'Cancel plan') : 'Delete') : null)]);
}
/** Put an existing planned outing (back) on the calendar after its time moved. */
export async function planCalendar(id) {
  const o = S().outings?.[id]; if (!o || o.start == null) return;
  try { const r = await ctx.addEvent({ title: `${o.what || 'Meet up'} with ${o.who.map(w => nameOf(w, o)).join(', ')}`, date: o.date, start: o.start, minutes: 120, key: id }); if (r.id) ctx.update(x => x.outings?.[id] ? { ...x, outings: { ...x.outings, [id]: { ...x.outings[id], eventId: r.id, at: Date.now() } } } : x, { silent: true }); } catch {}
}

// ───────────── screens
/** One friend as a row: ring, name, the one line that matters (birthday soon, next free time), WhatsApp. Tap = profile. */
export function friendCard(f, { next = true } = {}) {
  const s = S(), now = new Date(), st = HI.nowState(s, f, now), kindLabel = F.FRIEND_KINDS.find(k => k.id === f.kind)?.label, lc = F.lastContact(s, f.id, now);
  const b = F.birthdays({ friends: { [f.id]: f } }, now, 30)[0], nx = next ? F.meetups(s, { ids: [f.id], busyOf, days: 14 })[0] : null, bal = F.balances(s)[f.id] || 0;
  const manual = Object.keys(f.sched || {}).length > 0 || (f.weeklyOff || []).length > 0, unlinked = !f.rotaKey && R.has() && ['gp', 'nurse', 'colleague'].includes(f.kind) && !manual;
  const line = b ? h('span', { class: 'fr-hl' }, b.birthday ? pw('🎂', '') : '', `${b.birthday ? 'birthday' : b.label} ${b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${days(b.inDays)}`}`)
    : bal ? h('span', { class: bal > 0 ? 'ok' : 'late' }, bal > 0 ? `owes you ${Math.round(bal)} SAR` : `you owe ${Math.round(-bal)} SAR`)
    : nx ? h('span', {}, `free together ${dayLabel(nx.date)}, ${nx.dayLong ? 'all day' : `from ${F.hhmm(nx.window[0])}`}`) : null;
  const sh = f.rotaKey ? R.shiftOf(f.rotaKey, now) : null, unit = R.unitOf(f.rotaKey), where = sh?.kind === 'work' && ['working', 'later'].includes(st.kind) ? R.whereOf(sh, unit) : '';
  return held(h('div', { class: 'fr-row', role: 'button', tabindex: '0', 'aria-label': `${f.name}: open`, onClick: (e) => { if (e.target.closest('a, .btn')) return; PU.profileSheet(f); }, onKeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) PU.profileSheet(f); } },
    av(f, { size: 44 }), h('div', { class: 'grow fr-body' }, h('div', { class: 'name' }, f.nick || F.shortName(f), f.fav ? h('span', { class: 'fr-star', 'aria-label': 'favourite' }, ' ★') : null, f.nick && f.nick !== f.name ? h('span', { class: 'dim small' }, ` ${f.name}`) : null),
      h('div', { class: 'tiny dim fr-meta' }, [where, st.text, lc ? `in touch ${HI.sinceWords(lc, now)}` : '', !st.text && !lc ? kindLabel : ''].filter(Boolean).join(' · ')), line ? h('div', { class: 'tiny fr-line' }, line) : null,
      unlinked ? h('button', { class: 'chip warn sc-link', onClick: () => rotaPicker(f.rotaKey, (key) => { const clash = key && F.friendList(S()).find(x => x.rotaKey === key && x.id !== f.id); if (clash) return toast(`That rota row is already ${F.shortName(clash)}'s`, 'err'); ctx.update(x => F.updateFriend(x, f.id, { rotaKey: key })); toast(key ? `${F.shortName(f)} linked to ${rotaName(key)}` : `${F.shortName(f)} unlinked`); }, f.name.split(' ')[0]) }, 'Link to their rota row') : null),
    shiftPic(sh, 28, unit), reachMini(f), h('span', { class: 'fr-go', 'aria-hidden': 'true' }, '›')), f);
}
const FRIENDS_PAGE = 60;
export function friendsList(list) {
  const shown = showAllFriends ? list : list.slice(0, FRIENDS_PAGE);
  return [h('div', { class: 'card fr-list' }, shown.map(f => safe(f.name, () => friendCard(f, { next: list.length <= 25 })))), list.length > shown.length ? h('button', { class: 'btn ghost', onClick: () => { showAllFriends = true; ctx.render(); } }, `Show all ${list.length}`) : null];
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

/** Every way to add something, behind one + button (Zest 1.2.0). */
export function addSheet() {
  const go = (fn) => () => { box.close(); setTimeout(fn, 0); };
  const pick = (then) => go(() => { const fr = F.friendList(S()); if (!fr.length) return friendSheet(null); const b2 = ctx.sheet([h('h2', {}, 'Who is it about?'), h('div', { class: 'ci-row' }, fr.map(f => h('button', { class: 'ci-person', onClick: () => { b2.close(); then(f); } }, av(f, { size: 40 }), h('b', {}, F.shortName(f)))))]); });
  const item = (ic, t, sub, run, key) => h('button', { class: 'ad-item', onClick: run }, h('span', { class: 'ad-ic', 'aria-hidden': 'true' }, ic), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, sub)), key ? h('kbd', {}, key) : null);
  // the most common one first: you just spoke to someone. Their face logs it, for today, with Undo
  const k = keyOf(new Date()), near = F.byRecent(S()), today = (f) => F.lastContact(S(), f.id) === k, faces = [...near.filter(f => !today(f)), ...near.filter(today)].slice(0, 12);
  const talked = (f) => { box.close(); F.touchList(S()).some(t => t.date === k && t.kind === 'call' && t.who.includes(f.id)) ? toast(`${F.shortName(f)} is already counted today`) : inTouch(f.id, 'call'); };
  const box = ctx.sheet([h('h2', {}, 'Add'), lineBox({ close: () => box.close() }), faces.length ? h('section', { class: 'ad-talk' }, h('b', {}, 'Just talked to…'), h('div', { class: 'ci-row' }, faces.map(f => h('button', { class: 'ci-person', 'aria-label': `Talked to ${f.name} today`, onClick: () => talked(f) }, av(f, { size: 44 }), h('b', {}, F.shortName(f)))))) : null, h('div', { class: 'ad-grid' },
    item('👋', 'Say hi', 'a first line for someone, on WhatsApp', pick((f) => helloSheet(f)), 'h'),
    item('💬', 'Plan a meet-up', 'pick people and a time', go(() => inviteSheet([])), 'i'),
    item('🌙', 'Plan my evening', 'who is free, and one idea each', go(() => eveningSheet()), 'e'),
    item('📞', 'Log a call or message', 'another day, a visit, with a note', go(() => PU.touchSheet()), 'c'),
    item('🔎', 'Find a day', 'for any mix of people', go(() => findSheet()), 'f'),
    item('🗓', 'Share my free time', 'as text for a chat', go(() => PU.availabilitySheet()), 'a'),
    item('📝', 'Log an outing', 'who, where, how it was, the bill', go(() => outingSheet(null)), 'l'),
    item('🙂', 'Add a person', 'friend, family or colleague', go(() => friendSheet(null))),
    h('details', { class: 'ad-more' }, h('summary', {}, 'More'),
    item(pic('cards'), 'Know your people', 'small things you saved, as cards', go(() => recallSheet())),
    item(pic('mobile'), 'Read a WhatsApp chat', 'plans, birthdays and tips from an exported chat', go(() => ctx.chatHelp())),
    item('✨', 'Life event', 'new job, a move, a baby, an exam…', pick((f) => LU.lifeSheet(f.id))),
    item('👂', 'Something to ask', 'comes up before you see them', pick((f) => PU.profileSheet(f))),
    item('🌳', 'Family or friend link', 'for your trees', go(() => LU.tieSheet({}))),
    item(pic('plane'), 'Germany circle', 'people who can help on the way, and what to ask them', go(() => ctx.go('people', 'germany'))),
    item('🗳', 'Polls, places to try, treats', 'a time poll, a wishlist, food for the team', go(() => ctx.go('plans')))))]);
}
/** Free: the grid of who is free when, and the best times. */
export function renderFree() {
  freshBusy();
  // Family, Colleagues and your groups, only when they are a different list from everyone
  const s = S(), fr = F.friendList(s), isFam = (f) => f.kind === 'family', isWork = (f) => ['gp', 'nurse', 'colleague'].includes(f.kind), some_ = (fn) => { const n = fr.filter(fn).length; return n && n < fr.length; };
  const lists = { grid: ['Everyone', () => true], ...(some_(isFam) ? { family: ['Family', isFam] } : {}), ...(some_(isWork) ? { work: ['Colleagues', isWork] } : {}), ...(some_(f => f.fav) ? { fav: ['★', (f) => f.fav] } : {}), ...Object.fromEntries(F.groupList(s).filter(g => g.members.some(id => s.friends?.[id])).map(g => [`g:${g.id}`, [`${g.icon || '👥'} ${g.name}`, (f) => g.members.includes(f.id)]])) };
  if (!lists[freeSeg]) freeSeg = 'grid'; const list = fr.filter(lists[freeSeg][1]), segs = Object.entries(lists);
  return [h('h1', {}, 'Who is free'), segs.length < 2 ? null : h('div', { class: 'seg scroll', role: 'tablist' }, segs.map(([id, [l]]) => h('button', { class: freeSeg === id ? 'active' : '', role: 'tab', 'aria-label': id === 'fav' ? 'Favourites' : null, 'aria-selected': freeSeg === id ? 'true' : 'false', onClick: () => { freeSeg = keep('freeSeg', id); ctx.render(); } }, l))),
    !fr.length ? h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Add friends in People first: colleagues linked to their rota row show their shifts by themselves.'), h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { class: 'btn primary grow', onClick: () => ctx.go('people') }, 'Open People'), h('button', { class: 'btn grow', onClick: () => findSheet() }, '🔎 Find a day with colleagues')))
      : [safe('Who is free', () => gridCard(freeSeg === 'grid' ? null : list)), safe('Best times', () => bestCard())]];
}
export const freePart = (p) => { if (['family', 'work', 'grid', 'fav'].includes(p) || /^g:/.test(p)) freeSeg = keep('freeSeg', p); };

/** Outings: coming up, money, your year, and the history (the last-seen log, with calls and messages). */
let picN = 20;
export function renderOutings() {
  const s = S(), list = F.outingList(s), now = new Date(), y = String(now.getFullYear()), today = keyOf(now);
  const up = list.filter(o => o.planned && !F.outingDue(o, now)).reverse(), past = list.filter(o => !(o.planned && !F.outingDue(o, now)));
  const row = (o) => h('div', { class: 'item clickable', onClick: () => outingSheet(o) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, o.what || 'Meet-up', o.where ? h('span', { class: 'dim' }, `, ${o.where}`) : null), h('div', { class: 'meta' }, [`${relDay(fromKey(o.date))}${o.start != null ? ` ${F.hhmm(o.start)}` : ''}`, o.who.map(w => nameOf(w, o)).join(', ') || 'solo', o.rating ? '★'.repeat(o.rating) : '', o.cost ? `${o.cost.total} SAR` : ''].filter(Boolean).join(', '))), o.planned ? h('span', { class: `chip ${F.outingDue(o, now) ? 'warn' : 'sel'}` }, F.outingDue(o, now) ? 'did it happen?' : 'planned') : null);
  const touchRow = (t) => h('div', { class: 'item clickable', onClick: () => PU.touchSheet([], t) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, pw(F.TOUCH_KINDS.find(k => k[0] === t.kind)?.[1] || '✨', t.who.map(w => nameOf(w, t)).join(', '))), h('div', { class: 'meta' }, [relDay(fromKey(t.date)), t.note].filter(Boolean).join(', '))));
  const yr = past.filter(o => !o.planned && o.date.startsWith(y) && o.date <= today);
  const tops = (() => { const c = {}; for (const o of yr) for (const id of o.who) c[id] = (c[id] || 0) + 1; return Object.entries(c).filter(([id]) => s.friends?.[id]).sort((a, b) => b[1] - a[1]).slice(0, 5); })();
  const places = (() => { const c = {}; for (const o of yr) if (o.where) c[o.where] = (c[o.where] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3); })();
  const perMonth = Array.from({ length: 12 }, (_, m) => yr.filter(o => +o.date.slice(5, 7) === m + 1).length), maxM = Math.max(1, ...perMonth);
  const bal = Object.entries(F.balances(s)).filter(([id]) => s.friends?.[id]).sort((a, b) => b[1] - a[1]);
  const touches = F.touchList(s);
  return [h('h1', {}, 'Outings'), h('div', { class: 'row wrap ou-acts' }, h('button', { class: 'btn primary grow', onClick: () => inviteSheet([]) }, 'Plan a meet-up'), h('button', { class: 'btn grow', onClick: () => outingSheet(null) }, 'Log one')),
    h('div', { class: 'deck' },
      up.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'Coming up'), h('div', { class: 'list' }, up.map(row))) : null,
      (() => { const l = Object.values(s.pics || {}).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at); return l.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'Photos'), strip(l.slice(0, picN)), l.length > picN ? h('button', { class: 'btn sm ghost', onClick: () => { picN += 40; ctx.render(); } }, 'More photos') : null) : null; })(),
      safe('Places', LU.placesCard),
      bal.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, 'Money'), bal.map(([id, v]) => { const f = s.friends[id]; return h('div', { class: 'row nudge' }, av(f, { size: 34 }), h('div', { class: 'grow' }, h('div', { class: 'name' }, F.shortName(f)), h('div', { class: `tiny ${v > 0 ? 'ok' : 'late'}` }, v > 0 ? `owes you ${Math.round(v * 100) / 100} SAR` : `you owe ${Math.round(-v * 100) / 100} SAR`)), h('button', { class: 'btn sm', onClick: () => PU.settleSheet(f) }, 'Settle up')); })) : null,
      yr.length ? h('div', { class: 'card' }, h('div', { class: 'title' }, `${y} so far`), h('div', { class: 'yr' }, perMonth.map((n, m) => h('div', { class: `yr-m ${m === now.getMonth() ? 'now' : ''}`, title: `${MONTHS[m]}: ${n}` }, h('i', { style: { height: `${Math.round(n / maxM * 100)}%` } }), h('small', {}, MONTHS[m][0])))),
        h('div', { class: 'small' }, `${yr.length} meet-up${yr.length === 1 ? '' : 's'}, ${touches.filter(t => t.date.startsWith(y)).length} calls and messages`), tops.length ? h('div', { class: 'small muted' }, `Most with ${tops.map(([id, n]) => `${nameOf(id)} (${n})`).join(', ')}`) : null, places.length ? h('div', { class: 'small muted' }, `Favourite spots: ${places.map(([p, n]) => `${p} (${n})`).join(', ')}`) : null) : null),
    h('div', { class: 'card' }, h('div', { class: 'title' }, 'History'), past.length ? [h('div', { class: 'list' }, past.slice(0, histN).map(row)), past.length > histN ? h('button', { class: 'btn sm ghost', onClick: () => { histN += 80; ctx.render(); } }, `Show more (${past.length - histN} older)`) : null] : h('div', { class: 'small muted' }, 'No meet-ups yet. After a planned one Today asks if it happened, and it lands here with one tap.')),
    L.stickers(s, now).some(x => x.got) ? safe('Stickers', LU.stickersCard) : null,
    touches.length ? h('details', { class: 'card' }, h('summary', { class: 'title' }, `Calls and messages (${touches.length})`), h('div', { class: 'list' }, touches.slice(0, 60).map(touchRow))) : null];
}
