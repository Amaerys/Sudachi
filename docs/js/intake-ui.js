// The list to tick: things found in a file or a chat, person by person. Nothing is saved until you press Save, every line can be changed
// first, and all of it can be taken back in one press. What it found is only held on this screen.
import { h, toast, keyOf } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as I from './intake.js';
import * as PU from './person-ui.js';
import { lastsPick } from './facts-ui.js';
import { hint } from './hint.js';
import { ico } from './icons.js';
import { RECORD_MAPS } from './store.js';
import * as IBX from './inbox.js';

let ctx = null; const undone = new Set();   // taken back with Undo just now: ticked again when the same list is opened again
export function initIntake(c) { ctx = c; }
const S = () => ctx.S(), KEY = 'clementine.names';
/** Names you matched yourself before ("Mum" is Mona): on this device only. */
const names = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
export const known = names;
export const learn = (m) => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries({ ...names(), ...m }).slice(-600)))); } catch {} };

/** found: { title, items, left?, head? (nodes under the title), foot? } · done(saved): after saving. */
export function intakeSheet(found, { done = null, cal = null } = {}) {
  const items = found.items.map(x => ({ ...x })), people = I.peopleIn(S(), items, { cc: S().settings.cc, known: names() }), asked = new Set(people.filter(p => !p.to).map(p => p.key)), on = new Map(), edit = new Set(), byKey = (w) => people.find(p => p.key === (I.nk(w) || w));
  const wrap = h('div', { class: 'ik' }), ref = ctx.sheet([wrap]), st = (it) => { const p = it.who.length ? byKey(it.who[0]) : null, r = I.stateOf(S(), it, p?.to || '', it.who.map(w => byKey(w)?.to).filter(Boolean)); return r.state === 'gone' && undone.has(it.id) ? { state: 'new' } : r; };
  const ticked = (it) => { if (!on.has(it.id)) on.set(it.id, I.startsOn(it, st(it))); return on.get(it.id); }, ready = (it) => { const p = it.who.length ? byKey(it.who[0]) : { to: 'x' }; return p.to && p.to !== 'skip'; }, chosen = () => items.filter(it => ticked(it) && ready(it) && st(it).state !== 'same');
  const label = (p) => p.to === 'new' ? 'New person' : p.to === 'skip' ? 'Left out' : p.to ? S().friends?.[p.to] ? '' : 'Colleague on your rota' : 'Who is this?';
  const face = (p) => PU.ring(S().friends?.[p.to] || { id: p.key, name: p.name }, { size: 40 }), full = (p) => S().friends?.[p.to]?.name || R.bare(R.person(p.to)?.name || '') || p.name;
  const editor = (it) => {
    const inp = (k, props = {}) => { const e = h('input', { class: 'inp', value: it[k] ?? '', 'data-nodirty': '', ...props, onChange: () => { it[k] = e.value; } }); return e; }, f = (l, e) => h('label', { class: 'ik-f' }, h('span', {}, l), e), rows = [];
    if (it.type === 'person') rows.push(f('Name', inp('name0', { value: it.now || it.who[0], onChange: (e) => { const p = byKey(it.who[0]), v = e.target.value.trim(); if (v) { p.rename = v; } } })), f('Nickname', inp('nick')), f('Phone', inp('phone', { type: 'tel' })), f('They are', h('select', { onChange: (e) => { it.as = e.target.value; } }, F.FRIEND_KINDS.map(k => h('option', { value: k.id, selected: k.id === it.as }, k.label)))));
    if (it.type === 'birthday') rows.push(f('Day (dd/mm or dd/mm/yyyy)', inp('d0', { value: F.fmtBirthday(it.date), onChange: (e) => { const b = F.parseBirthday(e.target.value); if (b) it.date = b; else toast('That is not a date', 'err'); } })));
    if (['fact', 'food', 'ask', 'gift'].includes(it.type)) rows.push(f(I.TYPES[it.type][1], inp('text')));
    if (it.type === 'fact') rows.push(h('div', { class: 'ik-f' }, h('span', {}, 'How long is it true?'), lastsPick(it)));
    if (it.type === 'plan') rows.push(f('What', inp('what')), f('Where', inp('where')), h('div', { class: 'row wrap' }, f('Day', inp('date', { type: 'date' })), f('Time', inp('t0', { type: 'time', value: it.start == null ? '' : F.hhmm(it.start), onChange: (e) => { const m = /^(\d\d):(\d\d)/.exec(e.target.value); it.start = m ? +m[1] * 60 + +m[2] : null; } }))));
    if (it.type === 'rec') rows.push(f('Title', inp('title')), f('By', inp('by')));
    if (it.type === 'contact') rows.push(f('Day', inp('date', { type: 'date', max: keyOf(new Date()) })));
    if (it.type === 'ask') rows.push(f('Ask from', inp('due', { type: 'date' })));
    return h('div', { class: 'ik-ed' }, rows, h('button', { class: 'btn sm', onClick: () => { edit.delete(it.id); on.set(it.id, true); paint(); } }, 'OK'));
  };
  const row = (it) => {
    const s = st(it), [t, sub] = I.wordsOf(it, s), was = s.state === 'gone' ? 'You took this out before' : '', yes = ticked(it), box = h('input', { type: 'checkbox', checked: yes, 'aria-label': `${t}${sub ? `, ${sub}` : ''}`, onChange: () => { on.set(it.id, box.checked); foot(); } });
    return h('div', { class: 'ik-row' }, h('label', { class: 'ik-l' }, box, h('span', { class: 'ik-ic', 'aria-hidden': 'true' }, ico(I.TYPES[it.type][0], 20)), h('span', { class: 'grow' }, h('b', { dir: 'auto' }, t), sub || was ? h('small', { dir: 'auto' }, [sub, was].filter(Boolean).join(' · ')) : null, it.src ? h('small', { class: 'ik-src', dir: 'auto' }, `“${it.src}”`) : null)),
      cal && it.type === 'plan' && it.date ? h('button', { class: `chip ik-cal ${it.cal ? 'sel' : ''}`, 'aria-pressed': String(!!it.cal), title: 'Also in my calendar', 'aria-label': 'Also in my calendar', onClick: () => { it.cal = !it.cal; if (it.cal) on.set(it.id, true); paint(); } }, ico('calendar', 18)) : null,
      h('button', { class: 'btn sm ghost ik-pen', 'aria-label': `Change: ${t}`, 'aria-expanded': String(edit.has(it.id)), onClick: () => { edit.has(it.id) ? edit.delete(it.id) : edit.add(it.id); paint(); } }, ico('pen', 18)), edit.has(it.id) ? editor(it) : null);
  };
  const pickWho = (p) => { const s = S(), set = (to) => { p.to = to; paint(); }, btn = (to, l, sub) => h('button', { class: `chip ${p.to === to ? 'sel' : ''}`, 'aria-pressed': String(p.to === to), onClick: () => set(to) }, l, sub ? h('small', {}, ` ${sub}`) : null);
    const sel = h('select', { 'aria-label': `Someone else for ${p.name}`, onChange: () => { if (sel.value) set(sel.value); } }, h('option', { value: '' }, 'Someone you have…'), F.friendList(s).map(f => h('option', { value: f.id, selected: p.to === f.id }, f.name)));
    return h('div', { class: 'ik-who' }, h('div', { class: 'chips' }, p.options.map(o => btn(o.who, o.name, o.sub)), btn('new', '+ New person'), btn('skip', 'Leave out')), sel); };
  let footEl = null;
  const foot = () => { const n = chosen().length, open = people.filter(p => !p.to && items.some(it => (I.nk(it.who[0]) || it.who[0]) === p.key && ticked(it))).length; const next = h('div', { class: 'row sh-foot ik-foot' }, h('button', { class: 'btn primary grow', disabled: !n, onClick: save }, n ? `Save ${n} ${n === 1 ? 'thing' : 'things'}` : 'Nothing ticked'), open ? h('small', { class: 'dim' }, `${open} ${open === 1 ? 'name' : 'names'} not matched yet`) : null); footEl?.replaceWith(next); footEl = next; };
  const paint = () => {
    const top = ref.box.scrollTop, groups = people.map(p => ({ p, l: items.filter(it => it.who.length && byKey(it.who[0]) === p) })).filter(g => g.l.length), none = items.filter(it => !it.who.length), quiet = [], loud = [];
    for (const g of groups) { const fresh = g.l.filter(it => st(it).state !== 'same'); (fresh.length || !g.p.to ? loud : quiet).push({ ...g, fresh, same: g.l.length - fresh.length }); }
    loud.sort((a, b) => (asked.has(b.p.key) ? 1 : 0) - (asked.has(a.p.key) ? 1 : 0));
    const all = loud.flatMap(g => g.fresh).concat(none), anyOn = all.some(ticked);
    footEl = h('div'); wrap.replaceChildren(...[h('h2', { class: 'hinted' }, found.title, hint('About this list', ['Nothing is saved until you press Save. Untick what you don’t want, press the pen to change a line first.', 'Everything you save can be changed or removed later on the person’s page, and what is only true for a while can end on a day.', found.note].filter(Boolean))), ...[found.head].flat(),
      !items.length ? h('p', { class: 'muted' }, 'Nothing to add was found.') : null, all.length > 6 ? h('div', { class: 'row ik-all' }, h('span', { class: 'grow dim small' }, `${all.length} found, ${loud.length} ${loud.length === 1 ? 'person' : 'people'}`), h('button', { class: 'btn sm ghost', onClick: () => { for (const it of all) on.set(it.id, !anyOn); paint(); } }, anyOn ? 'Untick all' : 'Tick all')) : null,
      ...loud.map(({ p, fresh, same }) => h('section', { class: `ik-g ${p.to === 'skip' ? 'off' : ''}` }, h('div', { class: 'ik-h' }, face(p), h('div', { class: 'grow' }, h('b', { dir: 'auto' }, p.rename || full(p)), h('small', { class: 'dim' }, [label(p), p.to && p.to !== 'new' && p.to !== 'skip' && I.nk(full(p)) !== p.key ? `“${p.name}”` : '', same ? `${same} already saved` : ''].filter(Boolean).join(' · '))), asked.has(p.key) || p.open ? null : h('button', { class: 'btn sm ghost', 'aria-label': `${p.name} is someone else`, onClick: () => { p.open = true; paint(); } }, 'Not them?')),
        asked.has(p.key) || p.open ? pickWho(p) : null, p.to === 'skip' ? null : fresh.map(row))),
      none.length ? h('section', { class: 'ik-g' }, none.map(row)) : null,
      quiet.length ? h('p', { class: 'small dim' }, `Already saved: ${quiet.map(g => full(g.p)).join(', ')}.`) : null, ...[found.foot].flat(), footEl].filter(Boolean));
    foot(); ref.box.scrollTop = top;
  };
  const save = () => {
    const list = chosen(), before = S(), to = Object.fromEntries(people.map(p => [p.key, p.to || 'skip'])); if (!list.length) return;
    for (const it of list) if (it.type === 'person') { const p = byKey(it.who[0]); if (p.rename) { it.rename = p.rename; } }
    let res = null; ctx.update(x => { res = I.apply(x, list, to); return res.state; }); const after = S();
    learn(Object.fromEntries(people.filter(p => asked.has(p.key) || p.open).map(p => [p.key, p.to === 'new' ? res.people.get(p.key) : p.to]).filter(x => x[1])));
    ref.close(); ctx.render(); const plans = list.filter(it => it.type === 'plan' && it.cal && after.outings?.[it.id]); if (plans.length && cal) cal(plans.map(it => after.outings[it.id]));
    toast(`Saved ${res.saved} ${res.saved === 1 ? 'thing' : 'things'}`, 'ok', { ms: 12000, action: { label: 'Undo', run: () => { for (const it of list) undone.add(it.id); ctx.update(x => I.undo(x, before, after, ctx.revert, RECORD_MAPS)); ctx.render(); toast('Taken back'); } } }); done?.({ ...res, items: list });
  };
  paint(); return ref;
}
/** A file someone chose or shared: true when it was a people file (and the list is open). */
export function openPeopleFile(json) { const f = I.readFile(json); if (!f) return false; intakeSheet({ ...f, note: f.left ? `${f.left} lines in the file could not be read.` : '' }); return true; }
/** Picks from Claude (inbox.js): what is new and clear goes in at one press; a name that fits nobody, or two people, waits for you. */
export const inbox = {
  look(f, s, mark) {
    const r = I.readFile(f); if (!r) return null; const people = I.peopleIn(s, r.items, { cc: s.settings.cc, known: names() }), to = new Map(people.map(p => [p.key, p.to])), who = (w) => to.get(I.nk(w) || w) || '', ready = [], ask = [], open = new Set();
    for (const it of r.items) { const all = it.who.map(who), st = I.stateOf(s, it, all[0] || '', all.filter(Boolean)); if (all[0] === 'skip') continue;
      if (st.state === 'gone' ? !IBX.isNew(mark, it.id, 'gone') : !!mark.got?.[it.id]) continue; if (!I.startsOn(it, st.state === 'gone' ? { state: 'new' } : st)) continue;
      if (all.every(Boolean)) ready.push(it); else { ask.push(it); for (const w of it.who) if (!who(w)) open.add(I.nk(w) || w); } }
    return { title: r.title, ready, ask, names: open.size, to: Object.fromEntries(to) };
  },
  put: (s, ready, f) => I.apply(s, ready, inbox.look(f, s, {})?.to || {}).state,
  see(f, v) { const r = I.readFile(f), left = !v.ready.length && v.ask.length; intakeSheet({ ...r, items: left ? v.ask : r.items, note: r.left ? `${r.left} lines in the file could not be read.` : '' }, { done: (res) => ctx.update(s => IBX.setMark(s, f.id, { got: { ...IBX.markOf(s, f.id).got, ...Object.fromEntries((res.items || []).map(i => [i.id, 1])) } })) }); },
  undo: (before, after) => ctx.update(x => I.undo(x, before, after, ctx.revert, RECORD_MAPS)),
};
/** One file, whatever it is: a WhatsApp chat (.txt or .zip), people facts, contacts (.vcf), a backup. */
export async function openFile(f) {
  if (!f) return; let text = '', name = f.name || '';
  try { const head = new Uint8Array(await f.slice(0, 4).arrayBuffer()); if (head[0] === 0x50 && head[1] === 0x4b) { const z = await (await import('./zip.js')).textInZip(f); text = z.text; if (/_chat\.txt$/i.test(z.name) === false) name = z.name; } else text = await f.text(); } catch (e) { return toast(e.message || `Sudachi can’t read ${name}`, 'err'); }
  let j = null; if (/^\s*[{[]/.test(text)) try { j = JSON.parse(text); } catch {}
  if (j) { if (!openPeopleFile(j)) ctx.restore(j, name); return; }
  if (/BEGIN:VCARD/i.test(text)) return ctx.vcf?.(text);
  if (!(await ctx.chat(text, name))) toast(`${name || 'This file'} is not a WhatsApp chat or a file from your apps`, 'err');
}
export const openTest = (x) => openFile(typeof x === 'string' ? new File([x], 'WhatsApp Chat with Jon Jarl.txt') : new File([JSON.stringify(x)], 'people.json'));   // the lab and the tests
export function fileButton(cls = 'btn', label = 'From a file', then = null) { const inp = h('input', { type: 'file', accept: '.txt,.zip,.json,.vcf,text/plain,application/zip,application/json', style: { display: 'none' }, onChange: () => { const f = inp.files[0]; inp.value = ''; if (f) { then?.(); setTimeout(() => openFile(f), 0); } } }); return h('span', { class: 'fb' }, inp, h('button', { class: cls, onClick: () => inp.click() }, label)); }
// ───────────── what was recommended to you
const REC_KINDS = [['book', 'Book'], ['movie', 'Film'], ['show', 'Series'], ['anime', 'Anime'], ['manga', 'Manga'], ['game', 'Game'], ['album', 'Music'], ['', 'Other']], kindName = (k) => REC_KINDS.find(x => x[0] === (k || ''))?.[1] || k;
const recRow = (r, again, name = '') => h('div', { class: 'pf-row rec-row' }, h('span', { class: 'grow', dir: 'auto' }, r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.title) : r.title, h('small', { class: 'dim' }, [r.kind ? kindName(r.kind) : '', r.by, name].filter(Boolean).map(x => ` · ${x}`).join(''))), h('button', { class: 'btn sm ghost', 'aria-label': `Change ${r.title}`, onClick: () => recSheet(r, again) }, ico('pen', 17)));
/** On someone's page. */
export function recsPart(who, again) {
  const l = Object.values(S().recs || {}).filter(r => r.who === who).sort((a, b) => b.date.localeCompare(a.date)); if (!l.length) return null;
  return h('section', { class: 'pf-sec' }, h('h3', {}, 'They recommended'), l.map(r => recRow(r, again)));
}
/** On Plans: everything, whoever said it. */
export function recsCard() {
  const s = S(), l = Object.values(s.recs || {}).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)); if (!l.length) return null;
  const row = (r) => recRow(r, () => ctx.render(), s.friends?.[r.who] ? F.shortName(s.friends[r.who]) : '');
  return h('div', { class: 'card' }, h('div', { class: 'title hinted' }, 'Recommended to you', hint('Recommended to you', 'Books, films, games and music people told you about. MyLibrary can pick them up from here with the name of who said it.')), l.slice(0, 6).map(row), l.length > 6 ? h('details', {}, h('summary', { class: 'tiny dim' }, `${l.length - 6} more`), l.slice(6).map(row)) : null);
}
function recSheet(r, again) {
  const v = { ...r }, inp = (k, l) => h('div', { class: 'field' }, h('label', {}, l), h('input', { value: v[k] || '', 'aria-label': l, dir: 'auto', onInput: (e) => { v[k] = e.target.value; } }));
  const sel = h('select', { 'aria-label': 'Kind', onChange: (e) => { v.kind = e.target.value; } }, REC_KINDS.map(([k, l]) => h('option', { value: k, selected: k === (v.kind || '') }, l))), who = h('select', { 'aria-label': 'Who told you', onChange: (e) => { v.who = e.target.value; } }, h('option', { value: '' }, 'Nobody in particular'), F.friendList(S()).map(f => h('option', { value: f.id, selected: f.id === v.who }, f.name)));
  const set = (x) => ctx.update(st => ctx.revert(st, 'recs', 'rec', r.id, x)), ref = ctx.sheet([h('h2', {}, 'Recommended to you'), inp('title', 'Title'), inp('by', 'By'), h('div', { class: 'row wrap' }, h('div', { class: 'field grow' }, h('label', {}, 'Kind'), sel), h('div', { class: 'field grow' }, h('label', {}, 'Who told you'), who)),
    h('div', { class: 'row sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => { if (!String(v.title).trim()) return toast('Give it a title', 'err'); set({ ...v, title: v.title.trim().slice(0, 90), by: String(v.by || '').trim().slice(0, 60), at: Date.now() }); ref.close(); again?.(); } }, 'Save'), h('button', { class: 'btn danger', onClick: () => { set(null); ref.close(); again?.(); toast('Removed', '', { action: { label: 'Undo', run: () => { set(r); again?.(); } } }); } }, 'Remove'))]);
}
