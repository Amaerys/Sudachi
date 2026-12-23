// The Germany circle: people who have done it, live there or learn with you, what each can help with, and what you want to ask them.
// Nothing new is stored: the circle is a group (id `germany`), the line about them a fact (`de-<friend>`), the questions are your asks.
// It starts empty, and only you put people in it.
import { h, toast } from './util.js';
import * as F from './social.js';
import * as K from './facts.js';
import * as L from './life.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import { hint } from './hint.js';
import { ico } from './icons.js';

let ctx = null;
export function initGermany(c) { ctx = c; }
export const GID = 'germany', isIn = (s, id) => !!s.groups?.[GID]?.members?.includes(id);
const S = () => ctx.S(), factId = (id) => `de-${id}`;
export const QUESTIONS = [
  ['Language', ['Which B2 course did you take, and would you take it again?', 'How did you practise speaking before the exam?']],
  ['Exams', ['What came up in your Fachsprachprüfung?', 'How long did you prepare for the Kenntnisprüfung, and with what?']],
  ['Papers', ['Which papers had to be translated, and who did it for you?', 'How long did your Ärztekammer take to answer?', 'What do you wish you had sent in earlier?']],
  ['Hospital', ['How did you find your first post?', 'Could I visit your department for a few days?', 'What are nights in internal medicine like there?']],
  ['Living there', ['How did you find a flat in the first months?', 'What surprised you most?']]];
const save = (s, members) => F.saveGroup(s, { id: GID, name: s.groups?.[GID]?.name || 'Germany', icon: s.groups?.[GID]?.icon || '✈️', members });
export function add(s, id, help = '') { const st = save(s, [...(s.groups?.[GID]?.members || []), id]); return help.trim() ? K.saveFact(st, { id: factId(id), who: id, name: s.friends?.[id]?.name || '', text: help }) : st; }

/** Put someone in: from your people, or somebody new with a name and what they know. */
export function addPerson(done = () => {}) {
  const s = S(), rest = F.byRecent(s).filter(f => !isIn(s, f.id)), inp = (p, l, x = {}) => h('input', { placeholder: p, 'aria-label': l, 'data-nofocus': '', ...x }), name = inp('Their name', 'Name'), help = inp('Works in Köln, passed the exam last year…', 'What they can help with', { maxlength: 300 }), phone = inp('+49 …', 'Phone or WhatsApp', { type: 'tel' }); let pick = '';
  const chips = h('div', { class: 'chips' }), paint = () => chips.replaceChildren(...rest.map(f => h('button', { type: 'button', class: `chip ${pick === f.id ? 'sel' : ''}`, 'aria-pressed': String(pick === f.id), onClick: () => { pick = pick === f.id ? '' : f.id; fresh.hidden = !!pick; paint(); } }, F.shortName(f)))), fresh = h('div', { class: 'grid2' }, SU.field('Or somebody new', name), SU.field('Phone or WhatsApp', phone)); paint();
  const box = ctx.sheet([h('h2', {}, 'Who can help?'), rest.length ? SU.field('From your people', chips) : null, fresh, SU.field('What they can help with', help),
    h('div', { class: 'row sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => {
      const n = name.value.trim(); if (!pick && !n) return toast('Pick someone, or write a name', 'err'); const before = S();
      ctx.update(x => { if (pick) return add(x, pick, help.value); const had = new Set(Object.keys(x.friends || {})), y = F.addFriend(x, { name: n, kind: 'other', phone: phone.value.trim(), every: 0 }), id = Object.keys(y.friends).find(k => !had.has(k)); return id ? add(y, id, help.value) : x; });
      box.close(); toast('In your Germany circle', 'ok', { action: { label: 'Undo', run: () => ctx.update(x => SU.undoTo(x, before)) } }); done();
    } }, 'Add'))]);
}
/** One question for one person: they come up when you write to them, and in Needs you before you see them. */
function askSheet(text) {
  const s = S(), l = F.friendList(s).filter(f => isIn(s, f.id)); if (!l.length) return addPerson();
  const t = h('input', { value: text, 'aria-label': 'Question', maxlength: 140, dir: 'auto', 'data-nofocus': '' }), box = ctx.sheet([h('h2', {}, 'Ask whom?'), SU.field('Question', t), h('div', { class: 'ci-row' }, l.map(f => h('button', { class: 'ci-person', onClick: () => { if (!t.value.trim()) return; const before = S(); ctx.update(x => L.addAsk(x, { who: f.id, text: t.value })); box.close(); toast(`Kept for ${F.shortName(f)}`, 'ok', { action: { label: 'Undo', run: () => ctx.update(x => SU.undoTo(x, before)) } }); } }, PU.ring(f, { size: 48 }), h('b', {}, F.shortName(f)))))]);
}
function helpSheet(f) {
  const cur = S().facts?.[factId(f.id)], t = h('textarea', { rows: 3, maxlength: 300, dir: 'auto', 'aria-label': 'What they can help with' }, cur?.text || ''), put = () => { const before = S(); ctx.update(x => t.value.trim() ? K.saveFact(x, { id: factId(f.id), who: f.id, name: f.name, text: t.value }) : cur ? ctx.revert(x, 'facts', 'fact', factId(f.id), null) : x); box.close(); if (cur && !t.value.trim()) toast('Removed', '', { action: { label: 'Undo', run: () => ctx.update(x => SU.undoTo(x, before)) } }); };
  const box = ctx.sheet([h('h2', {}, F.shortName(f)), SU.field('What they can help with', t), h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: put }, 'Save'), h('button', { class: 'btn', onClick: () => { const before = S(); ctx.update(x => save(x, x.groups[GID].members.filter(m => m !== f.id))); box.close(); toast(`${F.shortName(f)} is out of this circle, and still in Sudachi`, '', { action: { label: 'Undo', run: () => ctx.update(x => SU.undoTo(x, before)) } }); } }, 'Take out'))]);
}
/** People › Germany */
export function germanyView() {
  const s = S(), l = F.friendList(s).filter(f => isIn(s, f.id)), asked = (q) => Object.values(s.asks || {}).find(a => a.text === q && isIn(s, a.who));
  const card = (f) => { const help = s.facts?.[factId(f.id)]?.text || '', qs = L.askList(s, f.id); return h('div', { class: 'card de-p' }, h('div', { class: 'row' }, h('button', { class: 'nd-face', 'aria-label': `${f.name}: open`, onClick: () => PU.profileSheet(f) }, PU.ring(f, { size: 46 })), h('div', { class: 'grow' }, h('div', { class: 'name' }, F.shortName(f)), h('button', { class: 'de-help', dir: 'auto', onClick: () => helpSheet(f) }, help || 'What can they help with?')), h('button', { class: 'btn sm', onClick: () => SU.helloSheet(f) }, 'Write')),
    qs.length ? h('div', { class: 'de-qs' }, qs.map(a => h('div', { class: 'pf-row' }, h('span', { class: 'grow', dir: 'auto' }, a.text), h('button', { class: 'btn sm ghost', 'aria-label': `Asked: ${a.text}`, onClick: () => { ctx.update(x => L.doneAsk(x, a.id, true)); toast('Asked', 'ok', { action: { label: 'Undo', run: () => ctx.update(x => L.doneAsk(x, a.id, false)) } }); } }, 'Asked')))) : null); };
  return [h('div', { class: 'row wrap de-top' }, h('button', { class: `btn ${l.length ? '' : 'primary'}`, onClick: () => addPerson() }, '+ Add someone'), hint('Germany circle', ['People who have done it, live there or learn with you, what each can help with, and what you want to ask.', 'Only you put people here. A question you keep comes up when you write to them, and Write also has a first line in German.'])),
    l.length ? h('div', { class: 'deck' }, l.map(card)) : h('div', { class: 'card' }, h('b', {}, 'Nobody here yet'), h('p', { class: 'small muted' }, 'A doctor who moved, someone from a German class, a friend of a friend in Köln. One is enough to start.')),
    h('div', { class: 'card' }, h('div', { class: 'title' }, 'Worth asking'), QUESTIONS.map(([t, qs]) => h('section', { class: 'de-sec' }, h('h3', {}, t), qs.map(q => { const a = asked(q); return h('button', { class: `de-q ${a ? 'on' : ''}`, onClick: () => a ? PU.profileSheet(s.friends[a.who]) : askSheet(q) }, h('span', { class: 'grow' }, q), a ? h('small', {}, `${a.done ? 'asked' : 'for'} ${F.shortName(s.friends[a.who])}`) : ico('plus', 16)); }))), h('button', { class: 'btn sm', onClick: () => askSheet('') }, 'Your own question'))];
}
