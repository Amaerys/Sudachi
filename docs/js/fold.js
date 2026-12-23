// The folded corner of a card is a button, as in Opus: press it and the card shrinks to one line, press again and it opens. Which cards
// were left closed is remembered on this device (how this screen is arranged, not data). A closed card draws its own line: its name, a
// short note ("3 free today") and what must not be missed (`must`: a birthday today), so nothing of its content has to be measured.
import { h } from './util.js';

const KEY = 'clementine.folded';
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
const save = (set) => { try { localStorage.setItem(KEY, JSON.stringify([...set].slice(-80))); } catch {} };
export const isFolded = (id) => load().has(id);
export function setFolded(id, on) { const s = load(); on ? s.add(id) : s.delete(id); save(s); }
export const foldedCount = () => load().size;
export const openAll = () => save(new Set());
/** Give a card its corner. id: stable, never made from words that change. */
export function foldable(card, id, name, { note = '', must = [] } = {}) {
  if (!card) return card;
  const paint = (shut) => { card.classList.toggle('folded', shut); btn.setAttribute('aria-expanded', String(!shut)); btn.setAttribute('aria-label', `${shut ? 'Open' : 'Fold'} ${name}`); btn.title = shut ? 'Open' : 'Fold'; };
  const flip = (e) => { e?.stopPropagation(); const shut = !card.classList.contains('folded'); setFolded(id, shut); paint(shut); if (e && shut) btn.focus({ preventScroll: true }); };
  const btn = h('button', { type: 'button', class: 'fold-btn', onClick: flip }, h('i', { 'aria-hidden': 'true' }));
  const list = must.filter(Boolean).slice(0, 3);
  card.prepend(h('button', { type: 'button', class: 'fold-bar', 'aria-label': `Open ${name}`, onClick: flip }, h('b', {}, name), note ? h('span', {}, note) : null), list.length ? h('div', { class: 'fold-must' }, list.map(t => h('div', {}, t))) : null);
  card.append(btn); card.classList.add('can-fold'); card.dataset.card = id; paint(isFolded(id));
  return card;
}
