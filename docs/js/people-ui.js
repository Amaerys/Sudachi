// People: friends and family, every colleague in the roster with their contact card, birthdays, and saved groups.
// Sudachi owns every contact card (phone, WhatsApp, Snapchat, Instagram, birthday, notes); Mandarin and Citrus read the
// handles from hub/clementine. A colleague's card is linked to their rota row by rota key; a friend's card is their friend record.
import { germanyView, GID } from './germany-ui.js';
import * as KU from './facts-ui.js';
import { hint } from './hint.js';
import { recallSheet } from './together-ui.js';
import { heldKey } from './menu.js';
import { ico, iw } from './icons.js';
import { pic, pw, isSign, picName } from './art.js';
import { shiftPic, shiftWords, weekOf } from './shift-ui.js';
import { recall, keep } from './keep.js';
import { fileButton } from './intake-ui.js';
import { h, toast, keyOf, fromKey, addDays, startOfDay, relDay, DAY_SHORT, MONTHS } from './util.js';
import * as F from './social.js';
import * as R from './roster.js';
import * as SU from './social-ui.js';
import * as PE from './person-ui.js';
import * as LU from './life-ui.js';

let ctx = null, seg = recall('people.seg', 'friends'), query = '', unit = recall('people.unit', 'all'), showN = 60, moreSegs = false;
export function initPeople(c) { ctx = c; }
const S = () => ctx.S();
const { field } = SU;
export const peoplePart = (p) => { if (['friends', 'circles', 'family', 'colleagues', 'birthdays', 'groups', 'germany'].includes(p)) seg = keep('people.seg', p); };
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const has = (v, q) => String(v || '').toLowerCase().includes(q);

// ───────────── a colleague's card (anyone in the roster)
/** The card for a rota key (a colleague) or a friend id. Friends open their own editor. */
export function personSheet(key) {
  const s = S(), fr = s.friends?.[key] || F.friendList(s).find(f => f.rotaKey === key);
  if (fr) return PE.profileSheet(fr);
  const p = R.person(key) || { key, name: s.contacts?.[key]?.name || key.replace(/^(id|name):/, ''), unit: '' }, c = F.contactOf(s, key), now = startOfDay(new Date());
  const box = ctx.sheet([h('h2', {}, R.bare(p.name)), h('div', { class: 'small muted' }, [R.UNIT_LABEL[p.unit] || 'Not in the current roster', c.nick ? `you call them ${c.nick}` : ''].filter(Boolean).join(' · ')),
    SU.reach({ name: p.name, phone: c.phone, whatsapp: c.whatsapp, snap: c.snap, insta: c.insta }, ''),
    !F.hasCard(c) ? h('div', { class: 'tiny dim' }, 'No numbers or socials saved yet.') : null,
    c.birthday ? h('div', { class: 'small' }, pw('🎂', F.fmtBirthday(c.birthday))) : null, c.note ? h('div', { class: 'small fr-note' }, c.note) : null,
    KU.factsPart(key, R.bare(p.name), () => { const y = box.box.scrollTop; box.close(); const b = personSheet(key); if (b) { b.box.classList.add('still'); b.box.scrollTop = y; } }),
    R.has() && R.person(key) ? weekOf(key) : null,
    h('div', { class: 'row wrap', style: { marginTop: '10px' } }, h('button', { class: 'btn primary grow', onClick: () => { box.close(); contactSheet(p); } }, F.hasCard(c) ? '✎ Edit card' : '＋ Numbers & socials'),
      h('button', { class: 'btn grow', onClick: () => { const before = S(); ctx.update(x => F.friendFromPerson(x, p)); box.close(); const f = F.friendList(S()).find(x => x.rotaKey === key); toast(`${R.bare(p.name)} is now a friend: their shifts feed Who is free`, 'ok', { action: { label: 'Undo', run: () => ctx.update(x => { let y = ctx.revert(x, 'friends', 'friend', f.id, undefined); return ctx.revert(y, 'contacts', 'contact', key, before.contacts?.[key]); }) } }); } }, '⭐ Make a friend'),
      R.has() ? h('button', { class: 'btn grow', onClick: () => { box.close(); SU.findSheet([key]); } }, '🔎 Find a day') : null)]);
  return box;
}
/** Edit a colleague's numbers, socials, nickname, birthday and note. */
export function contactSheet(p) {
  const key = p.key, c = F.contactOf(S(), key), inp = (k, ph = '', type = 'text') => h('input', { type, value: k === 'birthday' ? F.fmtBirthday(c[k]) : (c[k] || ''), placeholder: ph });
  const phone = inp('phone', '05… or +966…', 'tel'), wa = inp('whatsapp', 'if different from phone', 'tel'), snap = inp('snap', 'username or link'), ig = inp('insta', '@username or link'), nick = inp('nick', 'What you call them'), bd = inp('birthday', '14/03 or 14/03/1990'), note = h('textarea', { rows: 2, placeholder: 'Only on this card, never shared' }, c.note || '');
  const save = () => {
    const b = bd.value.trim(), bp = F.parseBirthday(b); if (b && !bp) return toast('Birthday not understood — try 14/03 or 14/03/1990', 'err');
    const dropped = [[snap, 'Snapchat'], [ig, 'Instagram']].filter(([el]) => el.value.trim() && !F.cleanHandle(el.value)).map(([, l]) => l);
    const prev = S().contacts?.[key];
    ctx.update(s => F.setContact(s, key, { phone: phone.value, whatsapp: wa.value, snap: snap.value, insta: ig.value, nick: nick.value, birthday: bp, note: note.value, name: p.name })); box.close();
    toast(dropped.length ? `${dropped.join(' and ')}: no username found, left empty` : 'Card saved', dropped.length ? 'err' : 'ok', dropped.length ? {} : { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'contacts', 'contact', key, prev)) } });
  };
  const box = ctx.sheet([h('h2', {}, R.bare(p.name)), h('div', { class: 'tiny dim' }, 'Opus and Citrus show the phone, WhatsApp, Snapchat and Instagram buttons from this card. The note stays here.'),
    h('div', { class: 'grid2' }, field('Phone', phone, SU.phoneHint(phone)), field('WhatsApp', wa, SU.phoneHint(wa))), h('div', { class: 'grid2' }, field('Snapchat', snap, SU.handleHint(snap)), field('Instagram', ig, SU.handleHint(ig))),
    h('div', { class: 'grid2' }, field('Nickname', nick), field('Birthday', bd)), field('Note', note),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary grow', onClick: save }, 'Save'), F.hasCard(c) || c.nick ? h('button', { class: 'btn danger', onClick: () => { const prev = S().contacts?.[key]; ctx.update(s => F.setContact(s, key, {})); box.close(); toast('Card cleared', '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'contacts', 'contact', key, prev)) } }); } }, 'Clear card') : null)]);
}

// ───────────── segments
function friendsSeg() {
  const s = S(), all = F.friendList(s), q = query.trim().toLowerCase();
  const list = q ? all.filter(f => has(f.name, q) || has(f.nick, q) || has((f.aka || []).join(' '), q) || has(f.place, q) || has(f.notes, q)) : all, fam = list.filter(f => f.kind === 'family'), rest = list.filter(f => f.kind !== 'family');
  return [h('input', { type: 'search', class: 'dir-search', placeholder: `Search ${all.length} friends and family`, value: query, 'data-nodirty': '', onInput: (e) => { query = e.target.value; ctx.render(); const i = document.querySelector('#view-people .dir-search'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }),
    h('div', { class: 'pp-tools' }, h('details', { class: 'pp-new', open: !all.length }, h('summary', { class: 'btn sm' }, '+ Add someone'), h('div', { class: 'row wrap pp-add' }, h('button', { class: 'btn sm', onClick: () => SU.friendSheet(null) }, 'Friend'), h('button', { class: 'btn sm', onClick: () => SU.friendSheet(null, { kind: 'family' }) }, 'Family'), R.has() ? h('button', { class: 'btn sm', onClick: () => { seg = keep('people.seg', 'colleagues'); ctx.render(); } }, 'Colleague') : null, SU.contactsButton('btn sm'), fileButton('btn sm'), h('button', { class: 'btn sm', onClick: () => ctx.chatHelp() }, 'WhatsApp chat'))), all.length ? h('button', { class: 'btn sm rc-open', onClick: () => recallSheet() }, iw('cards', 'Know your people')) : null),
    !all.length ? h('div', { class: 'card small muted' }, 'Nobody yet. Add friends and family here, or open Colleagues and make someone from the roster a friend: their shifts then come from Opus by themselves.') : null,
    rest.length ? [h('div', { class: 'tiny dim pp-head' }, `Friends (${rest.length})`), SU.friendsList(rest)] : null,
    fam.length ? [h('div', { class: 'tiny dim pp-head' }, `Family (${fam.length})`), SU.friendsList(fam)] : null,
    q && !list.length ? h('div', { class: 'empty small' }, `Nobody called “${query}”.`) : null];
}
function colleaguesSeg() {
  const s = S(), ppl = R.people(), q = query.trim().toLowerCase(), today = startOfDay(new Date()), friendKeys = new Map(F.friendList(s).filter(f => f.rotaKey).map(f => [f.rotaKey, f]));
  const fuzzy = q ? new Set(R.match(query).map(p => p.key)) : null;
  // colleagues with a card but no longer in the roster (left, or a month not loaded) stay findable
  const gone = Object.values(s.contacts || {}).filter(c => !R.person(c.key)).map(c => ({ key: c.key, name: c.name || c.key.replace(/^(id|name):/, ''), unit: '', group: 'Not in the roster' }));
  const rows = [...ppl, ...gone].filter(p => (unit === 'all' || p.group === unit) && (!q || has(p.name, q) || fuzzy.has(p.key) || has(F.contactOf(s, p.key).nick, q)));
  const counts = { all: ppl.length + gone.length }; for (const p of [...ppl, ...gone]) counts[p.group] = (counts[p.group] || 0) + 1;
  const row = (p) => { const c = F.contactOf(s, p.key), sh = R.shiftOf(p.key, today), fr = friendKeys.get(p.key), l = F.reachLinks(s, p.key, s.settings?.cc);
    return heldKey(h('div', { class: 'item clickable pp-row', onClick: () => personSheet(p.key) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, R.bare(p.name), fr ? [' ', ico('star', 14)] : '', c.nick && !fr ? h('span', { class: 'dim small' }, ` · ${c.nick}`) : null), h('div', { class: 'meta' }, [R.UNIT_LABEL[p.unit] || p.group, R.has() && R.person(p.key) ? `today ${shiftWords(sh, p.unit)}` : ''].filter(Boolean).join(' · '))), shiftPic(sh, 28, p.unit),
      h('span', { class: 'pp-ic' }, l.tel ? ico('phone', 15) : '', l.wa ? ico('chat', 15) : '', l.snap ? pic('👻', { size: 16 }) : '', l.insta ? ico('camera', 15) : '', c.birthday ? pic('🎂', { size: 16 }) : '')), p.key); };
  return [h('input', { type: 'search', class: 'dir-search', placeholder: `Search ${counts.all} colleagues (spelling can be rough)`, value: query, 'data-nodirty': '', onInput: (e) => { query = e.target.value; showN = 60; ctx.render(); const i = document.querySelector('#view-people .dir-search'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }),
    h('div', { class: 'chips', style: { margin: '6px 0' } }, [['all', 'All'], ['GPs', 'GPs'], ['Specialists', 'Specialists'], ['Nurses', 'Nurses'], ...(gone.length ? [['Not in the roster', 'Not in the roster']] : [])].filter(([k]) => k === 'all' || counts[k]).map(([k, l]) => h('button', { class: `chip ${unit === k ? 'sel' : ''}`, onClick: () => { unit = keep('people.unit', k); showN = 60; ctx.render(); } }, `${l} ${counts[k] || 0}`))),
    !R.has() ? h('div', { class: 'card small muted' }, 'No roster from Opus yet. Once Opus has your rotas (and you are signed in to the same Google account), everyone you work with appears here with their shifts.') : null,
    h('div', { class: 'list' }, rows.slice(0, showN).map(row)), rows.length > showN ? h('button', { class: 'btn ghost', onClick: () => { showN += 200; ctx.render(); } }, `Show ${rows.length - showN} more`) : null,
    q && !rows.length ? h('div', { class: 'empty small' }, `Nobody called “${query}” in the roster.`) : null];
}
/** Birthdays from Google: read the birthday events Google Calendar makes from your Google Contacts, match them, review, save. */
export async function googleBirthdaysSheet() {
  if (!ctx.signedIn()) return toast('Sign in with Google first (Settings)', 'err');
  const wrap = h('div', {}, h('div', { class: 'small muted' }, 'Reading the birthdays in your Google Calendar…'));
  const box = ctx.sheet([h('h2', {}, 'Birthdays from Google'), wrap]);
  let items; try { items = await ctx.googleBirthdays(); } catch (e) { wrap.replaceChildren(h('div', { class: 'small late' }, e.message)); return; }
  if (!items.length) { wrap.replaceChildren(h('p', { class: 'small' }, 'Google Calendar has no birthdays for you yet.'), h('p', { class: 'small muted' }, 'Calendar makes them from your Google Contacts: add birthdays there (contacts.google.com) and turn on Calendar › Settings › Birthdays, then try again. Contacts kept only on the phone (not in Google) don’t show up.')); return; }
  const ms = F.matchBirthdays(S(), items), pick = new Set(ms.map((m, i) => (m.status === 'new' && !m.fuzzy) ? i : -1).filter(i => i >= 0)), addNew = new Set();
  const fmt = (d) => F.fmtBirthday(d);
  const row = (m, i) => h('label', { class: 'item gb-row' }, h('input', { type: 'checkbox', checked: pick.has(i), disabled: m.status === 'same', onChange: (e) => { e.target.checked ? pick.add(i) : pick.delete(i); } }),
    h('div', { class: 'grow' }, h('div', { class: 'name' }, `${m.item.name}`, h('span', { class: 'dim' }, ` → ${m.target.name}${m.target.kind === 'contact' ? ' (colleague)' : ''}`)),
      h('div', { class: `meta ${m.status === 'differs' ? 'late' : ''}` }, `${m.item.label} ${fmt(m.item.date)}${m.status === 'same' ? ' · already saved' : m.status === 'differs' ? ` · you have ${fmt(m.current)}` : ''}${m.fuzzy ? ' · check the name matches' : ''}`)));
  const matched = ms.map((m, i) => [m, i]).filter(([m]) => m.target), loose = ms.map((m, i) => [m, i]).filter(([m]) => !m.target && m.item.kind === 'birthday');
  wrap.replaceChildren(h('div', { class: 'small muted' }, `Found ${items.length}. Ticked ones are saved; ones that differ from what you have are left unticked.`),
    matched.length ? h('div', { class: 'list gb-list' }, matched.map(([m, i]) => row(m, i))) : h('div', { class: 'small muted' }, 'None matched your friends or colleagues by name.'),
    loose.length ? h('details', { class: 'gb-loose' }, h('summary', { class: 'small' }, `${loose.length} not in Sudachi — add some as friends?`), h('div', { class: 'chips', style: { marginTop: '8px' } }, loose.map(([m, i]) => h('button', { class: 'chip', 'aria-pressed': 'false', onClick: (e) => { addNew.has(i) ? addNew.delete(i) : addNew.add(i); e.currentTarget.classList.toggle('sel', addNew.has(i)); e.currentTarget.setAttribute('aria-pressed', String(addNew.has(i))); } }, `${m.item.name} · ${fmt(m.item.date)}`)))) : null,
    h('div', { class: 'row wrap', style: { marginTop: '12px' } }, h('button', { class: 'btn primary grow', onClick: (e) => {
      const chosen = [...pick].map(i => ms[i]), adds = [...addNew].map(i => ms[i].item);
      if (!chosen.length && !adds.length) return toast('Tick at least one', 'err');
      ctx.cheer(e.currentTarget); ctx.update(x => adds.reduce((y, it) => F.addFriend(y, { name: it.name, birthday: it.date, kind: 'other', every: 30 }), F.applyBirthdays(x, chosen)));
      box.close(); toast(`Saved ${chosen.length} date${chosen.length === 1 ? '' : 's'}${adds.length ? `, added ${adds.length} friend${adds.length === 1 ? '' : 's'}` : ''}`, 'ok'); } }, 'Save ticked')));
}
/** Only the birthday, nothing else: type it, or ask them. */
export function birthdaySheet(f) {
  const bd = h('input', { inputmode: 'numeric', placeholder: '14/03 or 14/03/1990', 'aria-label': `${f.name}’s birthday`, value: F.fmtBirthday(f.birthday) }), ask = `Hey ${F.shortName(f)}, when is your birthday? I want to put it in my calendar`, u = F.waWith(f, ask, S().settings?.cc);
  const save = () => { const b = F.parseBirthday(bd.value.trim()); if (!b) return toast('Try 14/03 or 14/03/1990', 'err'); ctx.update(x => F.updateFriend(x, f.id, { birthday: b })); box.close(); toast(`${F.shortName(f)}: ${F.fmtBirthday(b)}`, 'ok', { action: { label: 'Undo', run: () => ctx.update(x => F.updateFriend(x, f.id, { birthday: f.birthday || '' })) } }); };
  bd.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const box = ctx.sheet([h('div', { class: 'pf-head' }, PE.ring(f, { size: 56 }), h('h2', {}, `${F.shortName(f)}’s birthday`)), field('Day and month', bd), h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: save }, 'Save'), u ? h('a', { class: 'btn', href: u, target: '_blank', rel: 'noopener', onClick: () => SU.inTouch(f.id) }, '💬 Ask them') : null)]);
}
function birthdaysSeg() {
  const s = S(), list = F.birthdays(s, new Date(), 366), missing = F.friendList(s).filter(f => !f.birthday);
  const byMonth = new Map(); for (const b of list) { const k = `${b.date.getFullYear()}-${b.date.getMonth()}`; if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(b); }
  const when = (b) => `${DAY_SHORT[b.date.getDay()]} ${b.date.getDate()} ${MONTHS[b.date.getMonth()].slice(0, 3)} · ${b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${days(b.inDays)}`}${b.friend ? '' : ' · colleague'}`;
  const plan = (b) => b.friend && b.inDays <= 21 ? h('button', { class: 'btn sm', onClick: (e) => { e.stopPropagation(); SU.inviteSheet([b.friend.id], null, `Surprise for ${b.name}’s birthday`); } }, 'Plan') : null;
  const row = (b) => h('div', { class: 'row nudge clickable', onClick: () => b.friend ? PE.profileSheet(b.friend) : personSheet(b.key) }, b.friend ? PE.ring(b.friend, { size: 36 }) : h('span', { class: 'ch-ic sm' }, b.birthday ? '🎂' : '📅'),
    h('div', { class: 'grow' }, h('div', { class: 'name' }, b.birthday ? b.name : `${b.name}: ${b.label}`, b.age ? h('span', { class: 'dim' }, b.birthday ? ` turns ${b.age}` : ` (${b.age} years)`) : null), h('div', { class: 'tiny dim' }, when(b))), plan(b));
  const months = [...byMonth.values()].map(l => h('div', { class: 'card' }, h('div', { class: 'title' }, `${MONTHS[l[0].date.getMonth()]} ${l[0].date.getFullYear()}`), l.map(row)));
  return [h('div', { class: 'pp-google' }, h('button', { class: 'btn', onClick: googleBirthdaysSheet }, 'Get birthdays from Google'), hint('About birthdays from Google', 'From your Google Contacts. You review before anything is saved.')),
    list.length ? months : h('div', { class: 'card small muted' }, 'No birthdays saved yet. Get them from Google above, or add them on friends’ and colleagues’ cards (14/03, or 14/03/1990 to see their age).'),
    missing.length ? h('details', { class: 'card', open: missing.length > list.length }, h('summary', { class: 'small' }, `No birthday saved for ${missing.length} friend${missing.length > 1 ? 's' : ''}`), h('div', { class: 'chips', style: { marginTop: '8px' } }, missing.map(f => h('button', { class: 'chip', onClick: () => birthdaySheet(f) }, F.shortName(f))))) : null];
}
const GROUP_PICS = ['👥', '🏠', '🏥', '⚽', '🎳', '🎮', '🎲', '🎬', '🎧', '☕', '🍽', '🍕', '📚', '🌴', '✈️', '🚗', '💪', '🌳', '⭐', '🔥'];
function groupSheet(g) {
  const s = S(), fr = F.friendList(s), v = { name: g?.name || '', icon: g?.icon || '👥', members: new Set(g?.members || []) };
  const name = h('input', { value: v.name, placeholder: 'Work friends, the padel lot…' }), icons = h('div', { class: 'gp-icons', role: 'radiogroup', 'aria-label': 'Picture' });
  const paintIcons = () => icons.replaceChildren(...[...new Set([v.icon, ...GROUP_PICS])].map(e => h('button', { type: 'button', class: `av-emo ${v.icon === e ? 'sel' : ''}`, role: 'radio', 'aria-checked': String(v.icon === e), 'aria-label': picName(e), onClick: () => { v.icon = e; paintIcons(); } }, pic(e, { size: 28 })))); paintIcons();
  const box = ctx.sheet([h('h2', {}, g ? 'Edit group' : 'New group'), field('Name', name), field('Picture', icons),
    h('div', { class: 'chips' }, fr.map(f => h('button', { class: `chip ${v.members.has(f.id) ? 'sel' : ''}`, 'aria-pressed': String(v.members.has(f.id)), onClick: (e) => { v.members.has(f.id) ? v.members.delete(f.id) : v.members.add(f.id); e.currentTarget.classList.toggle('sel', v.members.has(f.id)); e.currentTarget.setAttribute('aria-pressed', String(v.members.has(f.id))); } }, F.shortName(f)))),
    h('div', { class: 'row wrap', style: { marginTop: '10px' } }, h('button', { class: 'btn primary grow', onClick: () => { if (!name.value.trim()) return toast('Give the group a name', 'err'); if (!v.members.size) return toast('Pick at least one friend', 'err'); ctx.update(x => F.saveGroup(x, { id: g?.id, name: name.value, icon: v.icon, members: [...v.members] })); box.close(); } }, 'Save'),
      g ? h('button', { class: 'btn danger', onClick: () => { const prev = S().groups[g.id]; ctx.update(x => F.deleteGroup(x, g.id)); box.close(); toast('Group deleted', '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'groups', 'group', g.id, prev)) } }); } }, 'Delete') : null)]);
}
function groupsSeg() {
  const s = S(), list = F.groupList(s);
  return [h('div', { class: 'hinted small muted', style: { marginBottom: '8px' } }, 'Shortcuts for a few people at once', hint('About groups', 'Press Find a day or Invite all on a group and everyone in it is picked. Who is free gets a tab for each group.')),
    list.map(g => h('div', { class: 'card' }, h('div', { class: 'row' }, h('span', { class: 'ch-ic sm' }, g.icon || '👥'), h('div', { class: 'grow' }, h('div', { class: 'name' }, g.name), h('div', { class: 'tiny dim' }, g.members.map(id => F.shortName(s.friends[id])).join(', ') || 'nobody left')), h('button', { class: 'btn sm ghost', 'aria-label': `Edit ${g.name}`, onClick: () => groupSheet(g) }, '⋯')),
      h('div', { class: 'row wrap', style: { marginTop: '6px' } }, h('button', { class: 'btn sm grow', onClick: () => SU.findSheet(g.members) }, '🔎 Find a day'), h('button', { class: 'btn sm grow', onClick: () => SU.inviteSheet(g.members) }, '💬 Invite all'), h('button', { class: 'btn sm grow', onClick: () => ctx.go('free', `g:${g.id}`) }, 'Who is free')))),
    h('button', { class: 'btn', onClick: () => F.friendList(s).length ? groupSheet(null) : toast('Add some friends first', 'err') }, '+ New group')];
}
export function renderPeople() {
  const s = S(), used = { circles: F.friendList(s).some(f => f.circle), family: Object.keys(s.ties || {}).length > 0, groups: Object.keys(s.groups || {}).some(g => g !== GID), germany: !!s.groups?.[GID]?.members?.length };
  // Circles, trees and groups stay behind ··· until you use them
  const ALL = [['friends', 'Friends'], ['circles', 'Circles'], ['family', 'Trees'], ['colleagues', 'Colleagues'], ['birthdays', 'Birthdays'], ['groups', 'Groups'], ['germany', 'Germany']], SEGS = ALL.filter(([id]) => moreSegs || !(id in used) || used[id] || seg === id);
  const body = SU.safe(SEGS.find(x => x[0] === seg)?.[1] || 'People', () => seg === 'germany' ? germanyView() : seg === 'circles' ? LU.circlesView() : seg === 'family' ? LU.treesView() : seg === 'colleagues' ? colleaguesSeg() : seg === 'birthdays' ? birthdaysSeg() : seg === 'groups' ? groupsSeg() : friendsSeg());
  setTimeout(() => { const on = document.querySelector('#view-people .seg.scroll .active'), bar = on?.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }, 0);   // the chosen tab is in view on a phone
  return [h('h1', {}, 'People'), h('div', { class: 'seg scroll', role: 'tablist' }, SEGS.map(([id, l]) => h('button', { class: seg === id ? 'active' : '', role: 'tab', 'aria-selected': seg === id ? 'true' : 'false', onClick: () => { if (seg !== id) { seg = keep('people.seg', id); query = ''; showN = 60; } ctx.render(); } }, l)), SEGS.length < ALL.length ? h('button', { 'aria-label': 'More: circles, family tree, groups', title: 'Circles, trees, groups', onClick: () => { moreSegs = true; ctx.render(); } }, '···') : null), ...[body].flat(Infinity)];
}
