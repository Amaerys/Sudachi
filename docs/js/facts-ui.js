// Small things to know about a person, on their page and on a colleague's card, and the one question when a name fits two people.
import { h, toast, fromKey, keyOf, addDays, DAY_SHORT, MONTHS } from './util.js';
import * as K from './facts.js';
import * as F from './social.js';

let ctx = null;
export function initFacts(c) { ctx = c; }
const S = () => ctx.S(), day = (k) => { if (!k) return ''; const d = fromKey(k); return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const undo = (msg, id, prev) => toast(msg, '', { action: { label: 'Undo', run: () => ctx.update(x => ctx.revert(x, 'facts', 'fact', id, prev)) } });
/** The list with an add line. who: friend id or rota key. again(): draw the sheet anew. */
export function factsPart(who, name, again) {
  const list = K.factsOf(S(), who), past = K.pastFacts(S(), who), row = (f) => h('button', { class: 'pf-row pf-fact', onClick: () => factSheet(f, again) }, h('span', { class: 'grow', dir: 'auto' }, f.text), h('span', { class: 'dim tiny' }, f.until ? `until ${day(f.until)}` : f.temp ? 'for now' : f.src === 'citrus' ? `from your journal, ${day(f.date)}` : day(f.date))), inp = h('input', { class: 'inp', 'data-nofocus': '', placeholder: 'Likes tea, new baby, hates mornings…', 'aria-label': `Something to know about ${name}`, onKeydown: (e) => { if (e.key === 'Enter') add(); } });
  const add = () => { if (!inp.value.trim()) return; ctx.update(x => K.saveFact(x, { who, name, text: inp.value })); again(); };
  return h('section', { class: 'pf-sec' }, h('h3', {}, 'Good to know'), list.map(row), past.length ? h('details', { class: 'pf-past' }, h('summary', { class: 'tiny dim' }, `Earlier (${past.length})`), past.map(row)) : null,
    h('div', { class: 'row pf-add' }, inp, h('button', { class: 'btn sm', onClick: add }, 'Add')));
}
/** Always, or only for a while: chips and a day. Writes into v: { until, temp }. */
export function lastsPick(v) {
  const wrap = h('div', { class: 'chips' }), set = (until, temp) => { v.until = until; v.temp = temp; paint(); }, inDays = (n) => keyOf(addDays(new Date(), n));
  const paint = () => { const d = h('input', { type: 'date', class: 'pf-until', 'aria-label': 'Until', value: v.until || '', onChange: () => set(d.value, !!d.value || v.temp) }), chip = (l, on, run) => h('button', { type: 'button', class: `chip ${on ? 'sel' : ''}`, 'aria-pressed': String(on), onClick: run }, l);
    wrap.replaceChildren(chip('Always', !v.temp && !v.until, () => set('', false)), chip('For now', v.temp && !v.until, () => set('', true)), chip('A month', false, () => set(inDays(30), true)), d); };
  paint(); return wrap;
}
function factSheet(f, again) {
  const v = { until: f.until || '', temp: !!f.temp };
  const s = S(), t = h('textarea', { rows: 3 }, f.text), people = F.friendList(s), sel = h('select', { 'aria-label': 'About' }, !s.friends?.[f.who] ? h('option', { value: f.who, selected: true }, F.friendList(s).find(x => x.rotaKey === f.who)?.name || f.name || 'This person') : null, people.map(p => h('option', { value: p.id, selected: p.id === f.who }, p.name)));
  const box = ctx.sheet([h('h2', {}, 'Good to know'), f.src === 'citrus' ? h('div', { class: 'small muted' }, `From your journal, ${day(f.date)}. A change you make here stays, also when the journal changes.`) : null, h('div', { class: 'field' }, h('label', {}, 'What'), t), h('div', { class: 'field' }, h('label', {}, 'About'), sel), h('div', { class: 'field' }, h('label', {}, 'How long is it true?'), lastsPick(v)),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn primary grow', onClick: () => { if (!t.value.trim()) return; ctx.update(x => K.saveFact(x, { ...f, text: t.value, who: sel.value, ...v })); box.close(); toast('Saved', 'ok'); again?.(); } }, 'Save'),
      h('button', { class: 'btn danger', onClick: () => { const prev = S().facts[f.id]; ctx.update(x => K.deleteFact(x, f.id)); box.close(); undo('Removed', f.id, prev); again?.(); } }, 'Remove'))]);
}
/** "Who is Omar?": asked once per name; the answer holds for later facts too. */
export function whoSheet(q) {
  const pick = (who) => { ctx.update(x => K.decide(x, q.name, who)); box.close(); toast('Got it. Tap the fact on their page to move it', 'ok'); };
  const box = ctx.sheet([h('h2', {}, `Who is ${q.name}?`), h('div', { class: 'small muted' }, `From your journal: ${q.facts.map(f => `“${f.text}”`).join(', ')}`),
    h('div', { class: 'list', style: { margin: '10px 0' } }, q.options.map(o => h('button', { class: 'item clickable', style: { textAlign: 'left' }, onClick: () => pick(o.who) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, o.name), o.sub ? h('div', { class: 'meta' }, o.sub) : null)))),
    h('div', { class: 'row wrap sh-foot' }, h('button', { class: 'btn', onClick: () => pick('new') }, 'Someone new'), h('button', { class: 'btn ghost', onClick: () => { ctx.update(x => q.facts.reduce((a, f) => K.deleteFact(a, f.id), x)); box.close(); toast('Left out'); } }, 'Leave it out'))]);
}
