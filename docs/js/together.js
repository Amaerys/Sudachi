// What you could do with someone, from what you already have: the films, books and games in MyLibrary, the dishes and rated places in
// Zest, your own wishlist and places, matched to what you saved about the person. Pure, plain word lists, no network, no AI.
// Every suggestion says why, in words you can check. Nothing here is guessed about a person: no saved words, no match.
import { keyOf } from './util.js';
import * as F from './social.js';
import * as K from './facts.js';
import * as L from './life.js';
import * as X from './extras.js';

const KEY = 'clementine.together', str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), arr = (v, n = 60) => Array.isArray(v) ? v.slice(0, n) : [], isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const EMPTY = () => ({ media: [], dishes: [], places: [], at: '' });
const MEDIA = { movie: '🎬', film: '🎬', series: '📺', tv: '📺', show: '📺', anime: '📺', book: '📚', comic: '📚', manga: '📚', game: '🎮', album: '🎧', podcast: '🎧' };
export const mediaIcon = (kind) => MEDIA[kind] || '🎬';
/** MyLibrary's status.json → [{ kind, title, tags, state, stars }]. `extra.together` when it sends one, else what is on the shelf and today's pick. */
export function readLibrary(j) {
  if (!isObj(j) || j.app !== 'sudachi') return []; const e = isObj(j.extra) ? j.extra : {}, one = (m, state) => isObj(m) && str(m.title, 90) ? { kind: str(m.kind, 14).toLowerCase(), title: str(m.title, 90), tags: arr(m.tags, 12).map(t => str(t, 24).toLowerCase()).filter(Boolean), state: ['want', 'now', 'loved'].includes(m.state) ? m.state : state, stars: Math.max(0, Math.min(5, +m.stars || 0)), minutes: Math.max(0, +m.minutes || 0) } : null;
  const l = isObj(e.together) ? arr(e.together.items, 80).map(m => one(m, 'want')) : [...arr(e.now, 6).map(m => one(m, 'now')), one(e.pick, 'want')], seen = new Set();
  return l.filter(m => m && !seen.has(m.title.toLowerCase()) && seen.add(m.title.toLowerCase()));
}
/** Zest's status.json and journal.json → { dishes, places }. Places come from the journal feed (a place with stars), dishes from `extra.together`, else the meal on the plan. */
export function readZest(st, feed) {
  const e = isObj(st) && st.app === 'zest' && isObj(st.extra) ? st.extra : {}, t = isObj(e.together) ? e.together : {}, dish = (d) => isObj(d) && str(d.title, 80) ? { title: str(d.title, 80), tags: arr(d.tags, 12).map(x => str(x, 24).toLowerCase()).filter(Boolean), has: arr(d.has, 30).map(x => str(x, 30).toLowerCase()).filter(Boolean), stars: Math.max(0, Math.min(5, +d.stars || 0)) } : null;
  const dishes = arr(t.dishes, 60).map(dish).filter(Boolean), m = new Map(), put = (name, stars, date) => { const n = str(name, 60); if (!n) return; const k = n.toLowerCase(), p = m.get(k) || { name: n, sum: 0, n: 0, last: '' }; if (stars > 0) { p.sum += stars; p.n++; } if (date > p.last) p.last = date; m.set(k, p); };
  for (const p of arr(t.places, 60)) if (isObj(p)) put(p.name, +p.stars || 0, str(p.last, 10));
  if (isObj(feed) && feed.kind === 'journal-feed' && feed.app === 'zest') for (const x of arr(feed.entries, 3000)) if (isObj(x) && x.place) put(x.place, +x.stars || 0, str(x.date, 10));
  return { dishes, places: [...m.values()].map(p => ({ name: p.name, stars: p.n ? Math.round(p.sum / p.n * 10) / 10 : 0, last: p.last })).sort((a, b) => b.stars - a.stars).slice(0, 60) };
}
let mem = null;
/** What the other apps gave last time, kept on this device only (it can always be read again). */
export function load() { if (mem) return mem; try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); mem = isObj(j) ? { ...EMPTY(), media: arr(j.media, 80), dishes: arr(j.dishes), places: arr(j.places), at: str(j.at, 30) } : EMPTY(); } catch { mem = EMPTY(); } return mem; }
export function keepAll(x) { mem = { ...EMPTY(), ...load(), ...x, at: new Date().toISOString() }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} return mem; }
export const reset = () => { mem = null; };

// words that mean the same thing: what you wrote about a person on the left finds the tag, the kind or the title on the right
const TOPICS = [
  ['mystery', /myster|whodunn?it|detective|crime|noir|murder/], ['horror', /horror|scary|creepy|ghost/], ['fantasy', /fantasy|dragons?|magic|wizard/], ['science fiction', /sci-?\s?fi|science fiction|space|dystop/], ['comedy', /comed(y|ies)|funny|sitcom|stand-?up/], ['romance', /roman(ce|tic)|love stor/], ['history', /histor(y|ical)|\bwars?\b/], ['drama', /\bdramas?\b/], ['thriller', /thriller|suspense/], ['documentary', /documentar/], ['anime', /anime|manga|ghibli/], ['superheroes', /superhero|marvel|batman|comics?\b/],
  ['strategy games', /strategy|chess|board games?/], ['co-op games', /co-?op\b|multiplayer|dota|fifa|football games?/], ['role-playing games', /\brpg|role-?play|souls/], ['hip hop', /hip-?hop|\brap\b/], ['jazz', /jazz/], ['rock', /\brock\b|metal/], ['classics', /classics?\b|russian novels?|dostoevsk|austen/], ['non-fiction', /non-?fiction|biograph|psycholog|econom/],
  ['spicy food', /spicy|spice|chil+i|hot sauce/], ['sushi', /sushi|japanese food|ramen/], ['seafood', /seafood|\bfish\b|shrimp|prawn/], ['pasta', /pasta|italian food/], ['pizza', /pizza/], ['burgers', /burgers?/], ['steak', /steaks?|grill|bbq|barbecue|kebab|shawarma/], ['curry', /curr(y|ies)|biryani|indian food/], ['noodles', /noodles?|thai food|chinese food/], ['breakfast', /breakfast|brunch|pancakes?|eggs/], ['dessert', /desserts?|cakes?|sweets?|chocolate|ice cream|kunafa/], ['coffee', /coffee|caf[eé]|espresso|latte/], ['tea', /\bteas?\b|matcha|karak/], ['salads', /salads?/], ['soup', /soups?/],
  ['the outdoors', /hik(e|ing)|camping|desert|outdoors?|climb|nature/], ['sports', /padel|tennis|football|basketball|gym|running|swim/], ['cinema', /cinema|\bfilms?\b|movies?/], ['reading', /\bread(s|ing)?\b|\bbooks?\b|novels?/], ['gaming', /\bgam(es?|ing|er)\b|playstation|xbox|steam deck/], ['music', /music|concerts?|vinyl/], ['art', /\barts?\b|museum|gallery|painting/], ['photography', /photograph/], ['karaoke', /karaoke|sing(s|ing)\b/],
];
const KIND_TOPIC = { movie: 'cinema', film: 'cinema', book: 'reading', comic: 'reading', manga: 'anime', game: 'gaming', anime: 'anime', album: 'music' };
const topicsIn = (t) => { const x = String(t || '').toLowerCase(); return TOPICS.filter(([, re]) => re.test(x)).map(([n]) => n); };
const NOT = /\b(?:allerg\w*(?: to)?|avoids?|hates?|dislikes?|no|not|without|can'?t (?:eat|have|stand)|cannot (?:eat|have)|does ?n[o']?t (?:eat|like|drink|have)|never eats?|intoleran\w*(?: to)?)\b\s*(?:any |the |to )?([^.;,!\n]{2,40})/gi;
const PLAIN = { vegetarian: ['meat', 'chicken', 'beef', 'lamb', 'fish', 'shrimp', 'prawn', 'steak', 'burger', 'turkey', 'kebab', 'shawarma', 'tuna', 'salmon', 'sausage'], vegan: ['meat', 'chicken', 'beef', 'lamb', 'fish', 'shrimp', 'prawn', 'steak', 'burger', 'turkey', 'kebab', 'shawarma', 'tuna', 'salmon', 'sausage', 'egg', 'cheese', 'milk', 'cream', 'butter', 'yoghurt', 'yogurt', 'honey'] };
const FAMILY = { nut: ['nut', 'almond', 'cashew', 'pistachio', 'walnut', 'pecan', 'hazelnut', 'peanut', 'satay', 'pesto'], seafood: ['fish', 'shrimp', 'prawn', 'crab', 'lobster', 'tuna', 'salmon', 'sushi', 'squid'], shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'mussel'], dairy: ['milk', 'cheese', 'cream', 'butter', 'yoghurt', 'yogurt'], lactose: ['milk', 'cheese', 'cream', 'yoghurt', 'yogurt'], gluten: ['bread', 'pasta', 'noodle', 'flour', 'pizza', 'burger', 'wrap', 'cake', 'couscous'], spic: ['spicy', 'chili', 'chilli', 'hot'], pork: ['pork', 'bacon', 'ham'], meat: PLAIN.vegetarian };
/** What someone does not eat, as words to look for in a dish. Read from what you wrote about them; a doubt counts as a no. */
export function avoids(text) {
  const t = String(text || '').toLowerCase(), out = new Set(); let m; NOT.lastIndex = 0;
  while ((m = NOT.exec(t))) for (let w of m[1].split(/[^\p{L}]+/u)) { if (w.length < 3 || /^(and|the|any|too|very|much|food|foods|things?|stuff|with|for|but|she|his|her|they|likes?|really|lots?)$/.test(w)) continue; w = w.replace(/(es|s|y)$/, ''); if (w.length < 3) continue; out.add(w); for (const [k, l] of Object.entries(FAMILY)) if (w.startsWith(k) || k.startsWith(w)) l.forEach(x => out.add(x)); }
  for (const [k, l] of Object.entries(PLAIN)) if (new RegExp(`\\b${k}`).test(t) && !new RegExp(`\\bnot? (a )?${k}`).test(t)) l.forEach(x => out.add(x));
  return [...out];
}
/** The words you saved about someone, apart from what they avoid: { likes: text, food: their food line, no: [...] }. */
export function known(s, f) {
  const facts = K.factsOf(s, f.id).map(x => x.text), all = [...facts, f.food || '', f.notes || ''].filter(Boolean), no = avoids(all.join('. '));
  const likes = all.join('. ').replace(NOT, ' '); return { likes, topics: topicsIn(likes), food: str(f.food, 160), no };
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), bad = (no, ...words) => { const t = words.flat().join(' ').toLowerCase(); return no.some(w => t.includes(w)); };
/** "Jon's place" is not an idea for an evening with somebody else. */
function someonesHome(s, name, ids) {
  const t = String(name).toLowerCase().replace(/’/g, "'"), m = /^(.+?)(?:'s|s')(?: (?:place|home|house|flat|apartment|villa|room))?$/.exec(t); if (/^(my |our |the )?(home|place|flat|house)$/.test(t)) return !ids.some(id => s.friends?.[id]?.kind === 'family');
  if (!m) return false; const o = Object.values(s.friends || {}).filter(f => [f.name, f.nick, String(f.name).split(' ')[0]].some(n => n && n.toLowerCase() === m[1])); return o.length > 0 && !o.some(f => ids.includes(f.id));
}
/** Up to `n` things to do with one or more people: [{ icon, title, what, why, src, food }], the ones that fit what you know first.
 *  `what` goes into the plan and the message. Food someone may not eat is left out for the whole group. */
export function suggest(s, ids, { data = load(), now = new Date(), n = 6 } = {}) {
  const fr = ids.map(id => s.friends?.[id]).filter(Boolean); if (!fr.length) return []; const who = fr.map(f => ({ f, k: known(s, f), n: F.shortName(f) })), no = [...new Set(who.flatMap(w => w.k.no))], notes = who.filter(w => w.k.food).map(w => fr.length > 1 ? `${w.n}: ${w.k.food}` : w.k.food), out = [];
  const add = (score, x) => { if (!out.some(y => y.title.toLowerCase() === x.title.toLowerCase())) out.push({ score, food: '', ...x }); };
  const fits = (topics) => { const l = who.map(w => ({ w, t: w.k.topics.filter(t => topics.includes(t)) })).filter(x => x.t.length); return l.length ? { score: l.length * 12 + l.reduce((a, x) => a + x.t.length, 0) * 2, why: l.map(x => `${x.w.n} likes ${x.t.slice(0, 2).join(' and ')}`).join(', ') } : null; };
  for (const m of data.media) {
    const kt = KIND_TOPIC[m.kind], tp = [...new Set([...m.tags.flatMap(topicsIn), ...topicsIn(m.title)])], hit = fits(tp), soft = !hit && kt ? fits([kt]) : null, h = hit || soft; if (!h || ['podcast'].includes(m.kind)) continue;
    const verb = /movie|film/.test(m.kind) ? `Watch ${m.title}` : /series|tv|show|anime/.test(m.kind) ? `Watch ${m.title}` : m.kind === 'game' ? `Play ${m.title}` : /book|comic|manga/.test(m.kind) ? `Talk about ${m.title}` : `Listen to ${m.title}`;
    add(h.score - (soft ? 3 : 0) + (m.state === 'loved' ? 3 : m.state === 'now' ? 1 : 2) + m.stars / 2, { icon: MEDIA[m.kind] || '🎬', title: verb, what: verb, why: `${h.why}. ${m.state === 'loved' ? 'You loved it' : m.state === 'now' ? 'You are on it now' : 'On your list'} in MyLibrary.`, src: 'MyLibrary' });
  }
  for (const d of data.dishes) { if (bad(no, d.title, d.tags, d.has)) continue; const h = fits([...new Set([...topicsIn(d.title), ...d.tags.flatMap(topicsIn)])]); if (h || d.stars >= 4) add((h ? h.score : 3) + d.stars, { icon: '🍳', title: `Cook ${d.title}`, what: `${d.title} at my place`, why: `${h ? `${h.why}. ` : ''}${d.stars ? `You gave it ${d.stars}★ in Zest.` : 'From your recipes in Zest.'}`, src: 'Zest', food: notes.join(' · ') }); }
  for (const p of data.places) { if (p.stars < 4 && p.stars > 0) continue; if (bad(no, p.name)) continue; const h = fits(topicsIn(p.name)); if (!h && !p.stars) continue; add((h ? h.score : 4) + p.stars, { icon: '🍽️', title: p.name, what: `Dinner at ${p.name}`, where: p.name, why: `${h ? `${h.why}. ` : ''}${p.stars ? `You gave it ${p.stars}★ in Zest.` : 'You ate there before.'}`, src: 'Zest', food: notes.join(' · ') }); }
  // your own places and wishlist: things you both know, or one of you wants to try
  for (const p of L.topPlaces(s, now, 12)) if (p.rating >= 4 && !bad(no, p.name) && !someonesHome(s, p.name, ids)) { const been = p.people.filter(([id]) => ids.includes(id)).length; add(6 + p.rating + been * 2, { icon: '📍', title: p.name, what: p.whats[0] ? `${p.whats[0]} at ${p.name}` : p.name, where: p.name, why: `${p.rating}★ from you${been ? ', and you went there together' : ''}.`, src: '', food: notes.join(' · ') }); }
  for (const w of X.wishList(s)) { const named = (w.with || []).some(id => ids.includes(id)); if (!named && w.with?.length) continue; if (w.kind === 'food' && bad(no, w.name)) continue; const h = fits(topicsIn(`${w.name} ${w.note || ''}`)); add((named ? 16 : 7) + (h ? h.score : 0), { icon: X.wishIcon(w.kind), title: w.name, what: w.name, why: named ? `On your wishlist with ${who.filter(x => w.with.includes(x.f.id)).map(x => x.n).join(', ')}.` : `${h ? `${h.why}. ` : ''}On your wishlist.`, src: '', food: w.kind === 'food' ? notes.join(' · ') : '' }); }
  // what you usually do together, when nothing better is known
  const usual = {}; for (const o of F.outingList(s)) if (!o.planned && o.what && o.date <= keyOf(now) && o.who.some(id => ids.includes(id)) && (o.rating || 0) >= 4) usual[o.what] = (usual[o.what] || 0) + 1;
  for (const [what, c] of Object.entries(usual)) add(5 + c, { icon: '🔁', title: `${cap(what)} again`, what: cap(what), why: 'You both had a good time.', src: '' });
  // different things first: never five films in a row
  out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)); const seen = {}, pick = [], rest = []; for (const x of out) { seen[x.icon] = (seen[x.icon] || 0) + 1; (seen[x.icon] <= 2 ? pick : rest).push(x); } return [...pick, ...rest].slice(0, n);
}
