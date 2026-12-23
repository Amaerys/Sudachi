// "Read a WhatsApp chat": the file you share or choose is read here, on this device, and turned into the list to tick (intake-ui.js).
// The chat is only in memory while the list is open. What is remembered: which sender is you, and names you matched yourself.
import { h, toast, fromKey } from './util.js';
import * as F from './social.js';
import * as I from './intake.js';
import * as C from './chat.js';
import * as IK from './intake-ui.js';

let ctx = null;
export function initChat(c) { ctx = c; }
const KEY = 'clementine.chatMe', before = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }, remember = (n) => { try { localStorage.setItem(KEY, JSON.stringify([n, ...before().filter(x => x !== n)].slice(0, 8))); } catch {} };
const long = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), short = (k) => { const d = fromKey(k); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

/** One question at a time, with buttons. */
const ask = (title, sub, options) => new Promise(done => { let said = false; const ref = ctx.sheet([h('h2', {}, title), sub ? h('p', { class: 'small muted' }, sub) : null, h('div', { class: 'ch-ask' }, options.map(([v, l, s]) => h('button', { class: 'btn', dir: 'auto', onClick: () => { said = true; ref.close(); setTimeout(() => done(v), 0); } }, l, s ? h('small', {}, s) : null)))]); const o = new MutationObserver(() => { if (!ref.box.isConnected) { o.disconnect(); if (!said) done(null); } }); o.observe(document.body, { childList: true }); });

/** Text of a chat, and the name of its file. True when it was a chat. */
export async function openChat(text, file = '') {
  const now = new Date(); let chat = C.parse(text, { now }); if (!chat) return false; const title = C.nameFrom(file);
  if (chat.asks) { const o = await ask('Which day is this?', 'The last message in this chat has a date that can be read two ways.', [['dmy', long(chat.sample.dmy)], ['mdy', long(chat.sample.mdy)]]); if (!o) return true; chat = C.parse(text, { now, order: o }); }
  let me = C.whoAmI(chat, { title, before: before() });
  if (!me) { me = await ask('Which one is you?', 'Asked once.', chat.senders.slice(0, 40).map(s => [s, s])); if (!me) return true; } remember(me);
  const s = ctx.S(), cc = s.settings.cc, names = IK.known(), group = chat.senders.filter(x => x !== me).length > 1, match = new Map(), whoOf = (n) => { if (!match.has(n)) match.set(n, I.whoIs(s, n, /^\+?[\d\s()-]{8,}$/.test(n) ? n : '', { cc, known: names }).to); const w = match.get(n); return w && w !== 'skip' && w !== 'new' ? w : ''; };
  const r = C.find(chat, { me, now, title, group, known: whoOf }), items = r.items.map(I.cleanItem).filter(Boolean), other = title || r.other;
  // the person of a two-person chat may be somebody new: say so before the list
  const head = h('p', { class: 'small muted' }, `${group ? 'Group chat' : 'Chat'} up to ${long(chat.last)}. Read on this device only, and not kept.`);
  const rest = group ? chat.senders.length - 1 - r.mine.length : 0, foot = [
    r.polls.length ? h('details', { class: 'ch-more' }, h('summary', {}, `Polls (${r.polls.length})`), r.polls.map(p => h('div', { class: 'ch-poll' }, h('b', { dir: 'auto' }, p.q), p.options.map(o => h('div', { class: 'row small' }, h('span', { class: 'grow', dir: 'auto' }, o.t), h('span', { class: 'dim' }, String(o.votes))))))) : null,
    r.links.length ? h('details', { class: 'ch-more' }, h('summary', {}, `Links (${r.links.length})`), r.links.map(l => h('a', { class: 'ch-link', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, h('span', { class: 'grow' }, l.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)), h('small', { class: 'dim' }, short(l.date))))) : null,
    rest > 0 ? h('p', { class: 'small dim' }, `${rest} ${rest === 1 ? 'person here isn’t' : 'people here aren’t'} among yours, so nothing about them is offered.`) : null];
  IK.intakeSheet({ title: other ? `Chat with ${other}` : 'From this chat', items, head, foot, note: 'Found with plain rules, so check the words under each line. Health, money and family matters are never offered.' }, { cal: ctx.canCal?.() ? toCalendar : null });
  return true;
}
/** Plans ticked for the calendar too. Without a time they go in as an evening, 19:00, which you can move. */
async function toCalendar(list) {
  let ok = 0; for (const o of list) { try { const r = await ctx.addEvent({ title: `${o.what}${o.who.length ? ` with ${o.who.map(id => F.nameOn(ctx.S(), o, id)).join(', ')}` : ''}`, date: o.date, start: o.start ?? 1140, key: o.id }); if (r.status !== 'none') ok++; if (r.id) ctx.update(x => x.outings?.[o.id] ? { ...x, outings: { ...x.outings, [o.id]: { ...x.outings[o.id], eventId: r.id, at: Date.now() } } } : x, { silent: true }); } catch (e) { console.warn('calendar', e.message); } }
  toast(ok === list.length ? `${ok === 1 ? 'It is' : 'They are'} on your calendar too` : 'Not all of it went on your calendar. Open the plan to try again', ok === list.length ? 'ok' : 'err');
}
/** The steps, for whoever has not exported a chat before, and the button. */
export function chatHelp() {
  const ref = ctx.sheet([h('h2', {}, 'Read a WhatsApp chat'), h('p', { class: 'small muted' }, 'Sudachi looks for birthdays, plans, tips and things to ask, and shows you a list. You tick what to keep. The chat stays on this device and is not saved.'),
    h('ol', { class: 'ch-steps' }, h('li', {}, 'In WhatsApp, open the chat and press the three dots.'), h('li', {}, 'More, then Export chat, then Without media.'), h('li', {}, 'Choose Sudachi. If it isn’t in the list, save the file and open it here.')),
    h('div', { class: 'row sh-foot' }, IK.fileButton('btn primary grow', 'Open the file', () => ref.close()))]);
}
