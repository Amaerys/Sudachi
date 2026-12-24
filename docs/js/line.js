// One typed line → an outing or a call, with plain rules on this device: "dinner with Ann and Jon tomorrow at 8 at Lantern House".
// English, simple German and Arabic. Nothing is saved here: the screen (line-ui.js) shows what was understood first. Two people of the
// same name are a question, never a guess. Citrus's one-line box hands the same things over (fromCitrus). Pure.
import { keyOf, addDays, startOfDay } from './util.js';
import { asciiDigits } from './social.js';
import * as F from './social.js';
import * as I from './intake.js';
import * as R from './roster.js';
import { whenIn, actOf, DAY_RE, BITS } from './chat.js';

const B = '(?<![\\p{L}\\p{N}])', E = '(?![\\p{L}\\p{N}])', re = (src, f = 'iu') => new RegExp(B + '(?:' + src + ')' + E, f);
const TOUCH = [
  ['call', re('(?:i |ich |just )?(?:called|rang|phoned|call with|spoke (?:to|with)|talked (?:to|with)|on the phone with|habe? (?=.*(?:angerufen|telefoniert))|telefoniert mit|angerufen|اتصلت (?:على|ب)?|كلمت|كلّمت|مكالمة مع)')],
  ['message', re('(?:i |ich |just )?(?:texted|messaged|message to|wrote to|wrote|geschrieben (?:mit|an)|راسلت|كتبت ل)')],
  ['visit', re('(?:i |just )?(?:visited|dropped by|besucht|زرت)')]];
const SAW = re('(?:i |we |just )?(?:met(?: up)?(?: with)?|saw|hung out with|bumped into|getroffen|قابلت|شفت)'), DID = re('had|went|was|were|did|ate|watched|played|war|waren|hatten|gingen|كان|رحنا|تعشينا|تغدينا');
const YESTERDAY = re('yesterday|last night|gestern(?: abend)?|أمس|امس|مبارح|البارح'), BEFORE = re('the day before yesterday|day before yesterday|vorgestern|قبل أمس|قبل امس|أول أمس|اول امس'), AGO = re('(\\d{1,2}) days? ago|vor (\\d{1,2}) tagen|قبل (\\d{1,2}) (?:يوم|ايام|أيام)'), LAST = re('last|letzten?|letzter|الماضي|الماضية|اللي فات');
const MONEY = /(?<![\d.,])(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:sar|sr|riyals?|rials?|ريال|﷼)(?![\p{L}])/iu, FOR = /(?:^|\s)(?:for|für|ب)\s*(\d{2,5})(?=\s|$|[,.])(?!\s*(?:people|persons|personen|min|hours|h\b))/iu, BARE = /(?:^|\s)(\d{2,5})(?=\s*$|\s+(?:i paid|split|shared|geteilt|دفعت))/iu;
const IPAID = re('i paid(?: for (?:it|all|everyone))?|paid by me|on me|ich habe bezahlt|habe bezahlt|(?:انا |أنا )?دفعت(?: انا| أنا)?|على حسابي'), PAID = /(?<![\p{L}])(\p{L}[\p{L}'’-]*) (?:paid|hat bezahlt)(?![\p{L}])/iu, SPLIT = re('split(?: (?:it|the bill|evenly|between us))?|shared(?: the bill)?|we split|geteilt|بالنص|قطة|قطّة');
const MARK = /(?<=^|\s)(with|w\/|mit|مع|at|@|in|im|bei|beim|في|عند)(?=\s)|(?<=\s)@(?=\S)/iu, WITH = /^(?:with|w\/|mit|مع)$/i, AND = /\s*(?:,|،|&|\+)\s*|\s+(?:and|und|y)\s+|\s+و\s*(?=\p{L})/iu;
const FILL = /^(?:(?:i|we|had|have|having|went|going|go|for|to|out|a|an|the|let'?s|lets|some|did|was|just|plan|log|quick|wir|ich|hatten|gingen|zum|zur|einen|eine|ein|رحنا|نروح)\s+)+/i;
const clean = (t) => t.replace(/\s+/g, ' ').replace(/^[\s,.;:،-]+|[\s,.;:،-]+$/g, '').trim(), cap = (t) => t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t, esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Your people as they are named in a line: every way each can be called → who it could be. */
function names(s) {
  const m = new Map(), put = (n, f, rank) => { const k = I.nk(n); if (k.length < 2) return; const e = m.get(k) || []; if (!e.some(x => x.who === f.id)) e.push({ who: f.id, name: f.name, rank, sub: F.FRIEND_KINDS.find(x => x.id === f.kind)?.label || '' }); m.set(k, e); };
  for (const f of F.friendList(s)) { put(f.name, f, 0); if (f.nick) put(f.nick, f, 0); for (const a of f.aka || []) put(a, f, 0); put(I.nk(f.name).split(' ')[0], f, 1); if (f.nick) put(I.nk(f.nick).split(' ')[0], f, 1); }
  return m;
}
/** A name in the line → { key, name, to, options }: one person that fits, or a question. */
function person(s, name, all, opts) {
  const k = I.nk(name), l = all.get(k) || [], kn = opts.known?.[k]; if (kn && s.friends?.[kn]) return { key: k, name, to: kn, options: [] };
  if (l.length === 1) return { key: k, name, to: l[0].who, options: [] }; if (l.length > 1) return { key: k, name, to: '', options: l };
  const w = I.whoIs(s, name, '', { cc: opts.cc, known: {} }), to = w.to && w.to !== 'new' ? w.to : ''; if (to || w.options.length) return { key: k, name, to, options: w.options };
  // a colleague on the rota with that first name is offered, never taken
  const mine = new Set(F.friendList(s).map(f => f.rotaKey).filter(Boolean)), near = k.includes(' ') ? [] : R.people().filter(p => p.key !== R.meKey() && !mine.has(p.key) && I.nk(p.name).split(' ')[0] === k).slice(0, 6).map(p => ({ who: p.key, name: R.bare(p.name), sub: R.UNIT_LABEL[p.unit] || '' }));
  return { key: k, name, to: '', options: near };
}
/** → null, or { type: 'outing' | 'touch', what, kind, who: [{key, name, to, options}], where, date, start, planned, cost: null | {total, paidBy, split}, raw } */
export function parseLine(text, s, { now = new Date(), cc = '966', known = {} } = {}) {
  const raw = String(text || '').trim().slice(0, 200); let t = ` ${asciiDigits(raw).replace(/\s+/g, ' ')} `.replace(/(?<!with |and |met |saw )\bmay (\d{1,2})(?![\d:.]|\s*[ap]\.?m)/i, '$1 may'); if (raw.length < 3) return null;
  const today = keyOf(now), day0 = startOfDay(now), cut = (rx) => { const m = rx.exec(t); if (m) t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`.replace(/\s+/g, ' '); return m; }, opts = { cc, known };
  // ── the bill, before the clock: "240 sar", "for 240", "45 i paid"
  let total = 0, paidBy = '', split = false; const mine = cut(IPAID); if (mine) paidBy = 'me'; else { const p = PAID.exec(t); if (p && !/^(we|i|they|you|he|she|wer)$/i.test(p[1])) { paidBy = p[1]; cut(PAID); } } if (cut(SPLIT)) split = true;
  const money = cut(MONEY); if (money) total = +money[1].replace(',', '.');
  // ── the day and the time
  let date = '', past = false, m; const w = whenIn(t, now), dow = DAY_RE.findIndex(r => r.test(t));
  if (cut(BEFORE)) { date = keyOf(addDays(day0, -2)); past = true; } else if (cut(YESTERDAY)) { date = keyOf(addDays(day0, -1)); past = true; } else if ((m = cut(AGO))) { date = keyOf(addDays(day0, -(m[1] || m[2] || m[3]))); past = true; }
  const touch = TOUCH.find(([, r]) => r.test(t)), saw = !touch && SAW.test(t), did = past || !!touch || saw || DID.test(t) || LAST.test(t);
  if (!date && w) { date = w.date; if (did && w.date > today) { const back = dow >= 0 ? (day0.getDay() - dow + 7) % 7 || 7 : 0; if (back) date = keyOf(addDays(day0, -back)); } }
  const start = w ? w.start : whenIn(`${t} today`, now)?.start ?? null, words = BITS.some(r => r.test(t)); for (const r of BITS) cut(r); if (did) cut(LAST);
  if (!total) { const f = cut(FOR) || cut(BARE); if (f) total = +f[1]; }
  // ── what · with whom · where
  const all = names(s), who = [], seen = new Set(), add = (n) => { const x = clean(n); if (!x || /^(?:me|myself|everyone|everybody|all|them|him|her|us|family|friends|the \p{L}+)$/iu.test(x)) return; const p = person(s, x, all, opts), id = p.to || p.key; if (p.key && !seen.has(id)) { seen.add(id); who.push(p); } };
  if (touch) cut(touch[1]); else if (saw) cut(SAW);
  // people of yours named anywhere, the longest name first ("annie coffee tomorrow"); an everyday word is a name only with a capital
  const list = [...all.keys()].filter(k => k.length > 2).sort((a, b) => b.length - a.length), take = (seg) => { let x = seg; for (const k of list) { const r = new RegExp(`${B}${esc(k).replace(/ /g, '\\s+')}${E}(?!['’]s\\b)`, 'iu'), h = r.exec(x.normalize('NFC')); if (h && !(COMMON.has(k) && h[0] === h[0].toLowerCase())) { add(h[0]); x = `${x.slice(0, h.index)} ${x.slice(h.index + h[0].length)}`; } } return clean(x); };
  const parts = []; { let rest = t.trim(), mark = touch || saw ? 'with' : ''; for (;;) { const h = MARK.exec(rest); parts.push([mark.toLowerCase(), clean(h ? rest.slice(0, h.index) : rest)]); if (!h) break; mark = h[0]; rest = rest.slice(h.index + h[0].length); } }
  let head = '', where = ''; const places = [];
  for (const [k, seg] of parts) { if (!seg) continue; if (!k) { head = seg; continue; } if (WITH.test(k)) { let tail = ''; for (const [i, n] of seg.split(AND).entries()) { const short = named(n, all); if (short) { add(short[0]); tail = short[1]; } else if (i === 0 || n.split(' ').length <= 3) add(n); } if (tail && !head) head = tail; } else places.push([k, seg]); }
  for (const [k, seg] of places) { if (!where && !/^\d/.test(seg)) where = cap(seg.replace(/^(?:the|der|die|das|dem|den) /i, '')); else if (!where) where = seg; else where += ` ${k} ${seg}`; }
  if (!who.length || head) head = take(head.replace(/\s+(?:and|und|&)\s+/gi, ' , ')).replace(/\s*,\s*,?\s*/g, ' ').trim();
  head = clean(clean(head).replace(FILL, '')); const act = actOf(raw), what = head && (/[^\u0000-\u024f]/.test(head) || !/\s/.test(head)) && act && actOf(head) ? act.what : cap(head.slice(0, 60)) || (act && act.what !== 'Meet up' ? act.what : '');
  if (!who.length && !act && !touch) return null; if (!who.length && !what) return null;
  if (touch || (saw && !what && !where && !total)) return who.length ? { type: 'touch', kind: touch ? touch[0] : 'visit', what: '', who, where: '', date: date && date <= today ? date : today, start: null, planned: false, cost: null, note: what && !actOf(what) ? what : '', raw } : null;
  const nowMin = now.getHours() * 60 + now.getMinutes(), d = date || today, planned = d > today || (d === today && !did && (start != null ? start > nowMin : words));
  const cost = total > 0 ? { total, paidBy: 'me', split: split || paidBy ? 'all' : 'me', by: paidBy && paidBy !== 'me' ? person(s, paidBy, all, opts) : null } : null;
  return { type: 'outing', kind: act?.kind || 'activity', what: what || 'Meet-up', who, where: where.slice(0, 80), date: d, start, planned, cost, note: '', raw };
}
const COMMON = new Set(['may', 'will', 'joy', 'hope', 'mark', 'bill', 'rose', 'dawn', 'sunny', 'art', 'grace', 'faith', 'rich', 'pat', 'sam', 'an', 'mum', 'dad'].filter(x => !['sam', 'mum', 'dad', 'an'].includes(x)));
/** A piece after "with" that starts with somebody of yours: [name, what is left]. "ann padel" → ['ann', 'padel']. */
function named(seg, all) { const w = clean(seg).split(' '); for (let n = Math.min(4, w.length); n > 0; n--) { const k = I.nk(w.slice(0, n).join(' ')); if (all.has(k)) return [w.slice(0, n).join(' '), w.slice(n).join(' ')]; } return null; }

/** Save it. to: { key: friend id | rota key | 'new' | 'skip' } for the names that were a question. → { state, id } */
export function saveLine(s, r, { id, to = {} } = {}, now = new Date()) {
  let st = s; const one = (p) => { const x = I.ensure(st, to[p.key] || p.to, p.name); st = x.state; return x.id; }, who = r.who.map(one).filter(Boolean);
  if (r.type === 'touch') return who.length ? { state: F.logTouch(st, { id, who, kind: r.kind, date: r.date, note: r.note }, now), id } : { state: s, id: '' };
  const c = r.cost, payer = c?.by ? one(c.by) || 'me' : 'me'; if (payer !== 'me' && !who.includes(payer)) who.push(payer);
  return { state: F.logOuting(st, { id, date: r.date, start: r.start, who, what: r.what, where: r.where, notes: r.note, planned: r.planned, cost: c ? { total: c.total, paidBy: payer, split: c.split === 'all' ? ['me', ...who] : ['me'] } : null }, now), id };
}

// ───────────── what Citrus hands over (handover/citrus-outbox-contract.md)
export const ACCEPTS = ['outing', 'touch'];
const okDay = (d, now) => /^\d{4}-\d\d-\d\d$/.test(d || '') && keyOf(new Date(`${d}T12:00:00`)) === d ? d : keyOf(now), str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
/** One item of its outbox.json → the same shape parseLine gives, with id `cx-…`; null for a type or a shape that is not ours. */
export function fromCitrus(it, s, { now = new Date(), cc = '966', known = {} } = {}) {
  if (!it || typeof it !== 'object' || it.to !== 'clementine' || !ACCEPTS.includes(it.type) || !/^[\w-]{3,60}$/.test(it.id || '') || !it.data || typeof it.data !== 'object') return null;
  const d = it.data, all = names(s), opts = { cc, known }, who = (Array.isArray(d.who) ? d.who : [d.who]).map(n => str(n, 60)).filter(Boolean).slice(0, 20).map(n => person(s, n, all, opts)), date = okDay(it.date, now), h = /^(\d\d?):(\d\d)$/.exec(it.time || ''), base = { id: `cx-${it.id}`, who, date, raw: str(it.raw, 200) };
  if (it.type === 'touch') return who.length ? { ...base, type: 'touch', kind: { call: 'call', message: 'message', met: 'visit' }[d.kind] || 'other', what: '', where: '', start: null, planned: false, cost: null, note: str(d.note, 200), date: date > keyOf(now) ? keyOf(now) : date } : null;
  const what = str(d.what, 80), sar = +d.sar, by = str(d.paidBy, 60); if (!what && !who.length) return null;
  return { ...base, type: 'outing', kind: 'activity', what: what || 'Meet-up', where: str(d.where, 80), start: h ? Math.min(1439, +h[1] * 60 + +h[2]) : null, planned: d.planned === true || date > keyOf(now), note: str(d.notes, 500), cost: sar > 0 && sar < 1e6 ? { total: sar, paidBy: 'me', split: by ? 'all' : 'me', by: by && by !== 'me' ? person(s, by, all, opts) : null } : null };
}
/** Everyone in it is known, so it can be saved without a question. */
export const settled = (r) => r.who.every(p => p.to) && (!r.cost?.by || !!r.cost.by.to);
/** Is it here already, or was it here and removed? */
export const had = (s, id) => !!(s.outings?.[id] || s.touches?.[id] || s.deleted?.[`outing:${id}`] || s.deleted?.[`touch:${id}`]);
/** Why an item waits, in one plain sentence. */
export const whyAsk = (r) => { const p = [...r.who, r.cost?.by].find(x => x && !x.to); return !p ? '' : p.options.length > 1 ? `More than one person fits ${p.name}` : p.options.length ? `Is ${p.name} ${p.options[0].name}?` : `${p.name} is not in Sudachi yet`; };
/** "Don't save": leaves the same mark as something deleted, so no device takes it again. */
export const markOf = (r) => `${r.type === 'touch' ? 'touch' : 'outing'}:${r.id}`;
export const decline = (s, r) => ({ ...s, deleted: { ...(s.deleted || {}), [markOf(r)]: Date.now() } });
export const undecline = (s, r) => { const deleted = { ...(s.deleted || {}) }; delete deleted[markOf(r)]; return { ...s, deleted }; };
/** extra.outbox.taken for status.json: what came from Citrus in the last 60 days, read off the records and the marks of deleted ones. */
export function takenOf(s, asks = [], now = new Date(), url = 'https://sudachi.citrusgrove.dev/') {
  const from = +now - 60 * 864e5, out = {}, id = (k) => k.slice(3);
  for (const [k, at] of Object.entries(s.deleted || {})) { const m = /^(?:outing|touch):(cx-.+)$/.exec(k); if (m && +at > from) out[id(m[1])] = { s: 'no', why: 'Not kept in Sudachi' }; }
  for (const x of asks) out[id(x.r.id)] = { s: 'ask', why: x.why };
  for (const [k, o] of Object.entries(s.outings || {})) if (k.startsWith('cx-') && (o.at || 0) > from) out[id(k)] = { s: 'done', url: `${url}?do=open&id=${k}` };
  for (const [k, t] of Object.entries(s.touches || {})) if (k.startsWith('cx-') && (t.at || 0) > from) out[id(k)] = { s: 'done', ...(t.who?.[0] ? { url: `${url}?do=open&id=${t.who[0]}` } : {}) };
  return out;
}
