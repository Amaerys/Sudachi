// Made-up people for the lab (docs/lab.html) and the jsdom tests: a busy circle around a hospital rota, with odd ones in it.
// Nobody here is real. The same every time (no Math.random); dates move with the day you open it.
const pad = (x) => String(x).padStart(2, '0');
export const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const plus = (now, n) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); d.setDate(d.getDate() + n); return d; };
const k = (now, n) => key(plus(now, n)), md = (now, n) => k(now, n).slice(5);
// a rota row: one letter a day, repeated. U day at UPV · u its night · L day at LPV · e its evening · O office · S Six Flags · H headquarters · A annual leave · . off
const CODE = { U: 'D1', u: 'N1', L: 'D2', e: 'E2', O: 'D4', S: 'SF1', H: 'HQ', A: 'AL', D: 'D', N: 'N' };
const LEGEND = {
  D1: { label: 'Day · Upper Village', site: 'Upper Village', type: 'D', start: '08:00', end: '20:00', place: 'upv' }, N1: { label: 'Night · Upper Village', site: 'Upper Village', type: 'N', start: '20:00', end: '08:00', place: 'upv' },
  D2: { label: 'Day · Lower Village', site: 'Lower Village', type: 'D', start: '08:00', end: '20:00', place: 'lpv' }, E2: { label: 'Evening · Lower Village', site: 'Lower Village', type: 'E', start: '14:00', end: '23:00', place: 'lpv' },
  D4: { label: 'Day · Lower Office', site: 'Lower Office', type: 'D', start: '08:00', end: '17:00', place: 'lpo' }, SF1: { label: 'Day · Six Flags', site: 'Six Flags', type: 'SF', start: '10:00', end: '20:00', place: 'sf' },
  HQ: { label: 'Headquarters', site: 'Headquarters', type: 'AD', place: 'hq' },
};
const PEOPLE = [
  // id, name, nick, kind, rota row (key, unit, pattern), more
  ['ann', 'Ann Able', 'Annie', 'gp', ['id:2', 'gp', 'UUU..uu...LL'], { fav: true, circle: 'inner', birthday: 1, avatar: { type: 'char', char: { body: 'round', eyes: 'sparkle', mouth: 'grin', top: 'hijab' }, hue: 300 }, food: 'No seafood', phone: '0555000111', insta: 'ann_a' }],
  ['bo', 'Bo Bright', '', 'gp', ['id:3', 'gp', '..LLee..OOO'], { circle: 'close', birthday: 9, avatar: { type: 'emoji', emoji: '🎮' }, phone: '0555000112' }],
  ['cy', 'Cy Cole', '', 'gp', ['id:4', 'gp', 'LL..uuu...U'], { circle: 'close', phone: '0555000113' }],
  ['di', 'Dina Dale', 'Di', 'gp', ['id:5', 'gp', 'SSS...OO..e'], { circle: 'friends', birthday: 40, phone: '0555000114' }],
  ['ed', 'Ed Eaves', '', 'colleague', ['id:6', 'fsed', 'DD..NN..'], { circle: 'friends', phone: '0555000115' }],
  ['fay', 'Fay Fern', '', 'nurse', ['name:fay fern', 'nurse', 'NN...DDD.'], { circle: 'friends', avatar: { type: 'emoji', emoji: '🦊' }, phone: '0555000116', onToday: 'always' }],
  ['gus', 'Gus Grove', '', 'gp', ['id:8', 'gp', 'HHHHH..'], { phone: '0555000117' }],
  ['hal', 'Hal Hart', '', 'gp', ['id:9', 'gp', 'AAAAAAAAAA..UU'], { circle: 'wider', phone: '' }],
  ['ivy', 'Ivy Ibsen', '', 'other', null, { fav: true, circle: 'inner', weeklyOff: [5, 6], phone: '+4915100000001', birthday: 0, food: 'Loves spicy food' }],
  ['jon', 'Jon Jarl', 'JJ', 'other', null, { circle: 'close', weeklyOff: [5, 6], phone: '0555000119' }],
  ['kim', 'Kim Keller', '', 'other', null, { onToday: 'never', phone: '' }],
  ['mum', 'Mona Moss', 'Mum', 'family', null, { circle: 'inner', weeklyOff: [0, 1, 2, 3, 4, 5, 6], phone: '0555000121', birthday: 17 }],
  ['sam', 'Sam Moss', '', 'family', null, { circle: 'inner', weeklyOff: [5, 6], phone: '0555000122' }],
  ['bo2', 'Bo Baker', '', 'other', null, { circle: 'wider', phone: '0555000123' }],
];
const ME = 'UU..LL.u..';
export function shifts(now, { extras = true } = {}) {
  const days = [], roster = {}, codes = (row) => { const o = {}; for (let i = -7; i < 42; i++) { const c = row[(i + 700) % row.length]; if (c !== '.') o[k(now, i)] = CODE[c]; } return o; };
  for (let i = -7; i < 42; i++) { const c = ME[(i + 700) % ME.length], code = CODE[c], L = LEGEND[code]; days.push(c === '.' ? { date: k(now, i), kind: 'off', code: '' } : { date: k(now, i), kind: 'work', code, label: L.label, type: L.type, site: L.site, start: L.start, end: L.end, overnight: L.type === 'N', ...(extras ? { icon: L.place } : {}) }); }
  // two of your own overtime days on days off
  let n = 0; for (const d of days) if (extras && d.date > k(now, 0) && d.kind === 'off' && n < 1) { n++; Object.assign(d, { kind: 'work', code: 'QX', label: 'Overtime · Old Fort', type: 'D', site: 'Old Fort', place: 'Old Fort', part: 'Day', start: '08:00', end: '20:00', overtime: true, icon: 'fort' }); }
  roster['id:1'] = { name: 'Dr Test Me', unit: 'gp', days: codes(ME) };
  for (const [, name, , , r] of PEOPLE) if (r) roster[r[0]] = { name: r[1] === 'nurse' ? name : `Dr ${name}`, unit: r[1], days: codes(r[2]) };
  for (let i = 0; i < 26; i++) roster[`id:${100 + i}`] = { name: `Dr Extra Person${i}`, unit: i % 3 ? 'gp' : 'uv', days: codes(['UU..', 'LLL...', 'ee..', 'DD...N'][i % 4]) };
  const { HQ, ...hours } = LEGEND, strip = ({ place, ...l }) => l, months = {}; for (let i = -7; i < 42; i++) months[k(now, i).slice(0, 7)] = LEGEND; void HQ;
  return { app: 'mandarin', contract: 2, updatedAt: now.toISOString(), knownTo: k(now, 41), me: { name: 'Dr Test Me', key: 'id:1' }, days, roster, legend: Object.fromEntries(Object.entries(hours).map(([c, l]) => [c, strip(l)])), ...(extras ? { months } : {}) };
}
/** Colleagues' overtime, as Opus publishes it (overtime.json): Bo today, Ann in two days, and Cy at a place without hours. */
export function overtime(now) {
  return { app: 'mandarin', kind: 'team-overtime', contract: 1, updatedAt: now.toISOString(), from: k(now, -7), to: k(now, 41), months: [k(now, 0).slice(0, 7)],
    people: { 'id:3': { [k(now, 0)]: 'QX', [k(now, 6)]: 'BX' }, 'id:2': { [k(now, 3)]: 'BX' }, 'id:4': { [k(now, 2)]: 'ZZ' } },
    places: { QX: { name: 'Old Fort', short: 'Fort', icon: 'fort', start: '08:00', end: '20:00' }, BX: { name: 'Bright City', short: 'City', icon: 'city', start: '16:00', end: '02:00' }, ZZ: { name: 'ZZ', short: 'ZZ', icon: '' } } };
}
export function seed(name, now) {
  const at = +now - 6 * 864e5, friends = {};
  for (const [id, full, nick, kind, r, m] of PEOPLE) { const { birthday, ...x } = m; friends[id] = { id, name: full, nick, kind, rotaKey: r ? r[0] : '', phone: '', whatsapp: '', snap: '', insta: '', birthday: birthday == null ? '' : md(now, birthday), every: 30, notes: '', sched: {}, weeklyOff: [], hours: {}, fav: false, createdAt: at, at, ...x }; }
  const o = (id, n, who, what, where, x = {}) => ({ id, date: k(now, n), who, what, where, rating: 0, notes: '', planned: false, at, ...x });
  const outings = [o('o1', -3, ['ann', 'bo'], 'Dinner', 'Lantern House', { rating: 5, notes: 'The lamb again', cost: { total: 240, paidBy: 'me', split: ['me', 'ann', 'bo'], settled: ['bo'] } }), o('o2', -12, ['ivy'], 'Coffee', 'Blue Door', { rating: 4 }), o('o3', -26, ['jon', 'cy'], 'Game night', 'Jon’s place', { rating: 5 }), o('o4', -40, ['mum', 'sam'], 'Lunch', 'Home'), o('o5', -61, ['ann'], 'Coffee', 'Blue Door', { rating: 4 }), o('o6', -364, ['jon'], 'Padel', 'Court 3', { rating: 3 }),
    o('o7', 5, ['ann', 'jon'], 'Padel', 'Court 3', { planned: true, start: 1200, bring: [{ id: 'b1', item: 'Balls', who: 'jon', done: false }] }), o('o8', -1, ['cy'], 'Shawarma', '', { planned: true, start: 1260 })];
  const t = (id, n, who, kindT, note = '') => ({ id, who, kind: kindT, date: k(now, n), note, at }), touches = [t('t1', -2, ['ivy'], 'call', 'New flat'), t('t2', -9, ['bo'], 'message'), t('t3', -33, ['di'], 'message'), t('t4', -5, ['mum'], 'call')];
  const f = (id, who, text) => ({ id, who, name: friends[who].name, text, date: k(now, -20), src: '', at }), facts = [f('f1', 'ann', 'Loves mystery novels and noir films'), f('f2', 'bo', 'Plays strategy games'), f('f3', 'ivy', 'Has a cat called Pixel'), f('f4', 'jon', 'Training for a half marathon'), f('f5', 'jon', 'Loves anime')];
  const map = (l) => Object.fromEntries(l.map(x => [x.id, x]));
  const s = { app: 'clementine', version: 1, updatedAt: at, friends, contacts: { 'id:100': { key: 'id:100', name: 'Dr Extra Person0', phone: '0566000333', birthday: md(now, 4), at } }, groups: { g1: { id: 'g1', name: 'Padel lot', icon: '🎾', members: ['ann', 'jon', 'cy'], at } }, outings: map(outings), touches: map(touches), facts: map(facts),
    polls: {}, treats: {}, life: { l1: { id: 'l1', who: 'ivy', kind: 'move', date: k(now, -30), note: 'A flat by the river', yearly: false, at } }, asks: { q1: { id: 'q1', who: 'ann', text: 'How did the exam go?', due: k(now, -1), at } }, ties: {}, reviews: {},
    wishlist: { w1: { id: 'w1', name: 'Rooftop café', kind: 'food', city: 'Riyadh', note: '', url: '', with: ['ann'], done: '', at }, w2: { id: 'w2', name: 'Edge of the World', kind: 'trip', city: '', note: '', url: '', with: [], done: '', at } },
    deleted: {}, stamps: {}, migrated: { from: 'citrus', at, counts: {} }, settings: {} };
  if (name === 'empty') return { ...s, friends: {}, contacts: {}, groups: {}, outings: {}, touches: {}, facts: {}, life: {}, asks: {}, wishlist: {} };
  if (name === 'many') for (let i = 0; i < 40; i++) s.friends[`x${i}`] = { ...s.friends.kim, id: `x${i}`, name: `Extra Person${i} Longname`, rotaKey: `id:${100 + i}`, onToday: 'auto' };
  return s;
}
/** What MyLibrary and Zest gave last time (made-up titles, dishes and places). */
export function together(now) {
  return { 'clementine.together': { at: now.toISOString(), media: [{ kind: 'movie', title: 'Noir on Seventh Street', tags: ['crime', 'noir'], state: 'want', stars: 0, minutes: 110 }, { kind: 'game', title: 'Tactics of Tin', tags: ['strategy', 'co-op'], state: 'loved', stars: 5, minutes: 0 }, { kind: 'anime', title: 'Paper Lanterns', tags: ['fantasy'], state: 'now', stars: 0, minutes: 24 }],
    dishes: [{ title: 'Peanut noodles', tags: ['noodles'], has: ['peanut', 'noodles'], stars: 5 }, { title: 'Chilli chicken', tags: ['spicy'], has: ['chicken', 'chilli'], stars: 4 }, { title: 'Prawn curry', tags: ['curry'], has: ['prawn'], stars: 5 }], places: [{ name: 'Harbour Grill', stars: 5, last: key(now) }] } };
}
/** A file of people facts, as another tool would write it (people-import.md). Made-up people. */
export function peopleFile(now) {
  const i = (id, type, who, x = {}) => ({ id, type, who, ...x });
  return { app: 'clementine', kind: 'sudachi-people', version: 1, title: 'From your WhatsApp list', items: [
    i('1', 'birthday', 'Cy Cole', { date: '1994-02-14' }), i('2', 'fact', 'Cy Cole', { text: 'Learning the oud' }), i('3', 'contact', 'Cy Cole', { date: k(now, -2), how: 'call' }), i('4', 'birthday', 'Ann Able', { date: '01-30' }), i('5', 'fact', 'Ann Able', { text: 'On nights until the new year', until: k(now, 8) }), i('6', 'fact', 'Ann Able', { text: 'Loves mystery novels and noir films' }),
    i('7', 'person', 'Lea Lind', { as: 'other', nick: 'Lea', phone: '+49 151 00000002', circle: 'friends', met: 'The book club' }), i('8', 'birthday', 'Lea Lind', { date: '08-03' }), i('9', 'plan', ['Lea Lind', 'Jon Jarl'], { what: 'Board game night', kind: 'activity' }), i('10', 'plan', ['Jon Jarl', 'Max Unknown'], { what: 'Desert camping', date: k(now, 12), time: '16:00', where: 'Red Sands' }),
    i('11', 'fact', 'Bo', { text: 'Wants to learn chess' }), i('12', 'ask', 'Ivy Ibsen', { text: 'How is the new flat?', due: k(now, 1) }), i('13', 'food', 'Jon Jarl', { text: 'No mushrooms' }), i('14', 'rec', 'Jon Jarl', { title: 'The Tin Orchard', kind: 'book', by: 'R. Hale' }), i('15', 'fact', 'Omar Oak', { text: 'Runs a pottery studio' }), i('16', 'birthday', 'Extra Person3', { date: '05-05' }), i('17', 'nonsense', 'X'), { type: 'fact' } ] };
}
/** An exported chat, all invented: month first, 24 hours, as an Android phone in English writes it. */
export function chatText(now) {
  const d = (n, t) => { const x = plus(now, n); return `${x.getMonth() + 1}/${x.getDate()}/${String(x.getFullYear()).slice(2)}, ${t} - `; }, L = [];
  L.push(`${d(-420, '20:01')}Messages and calls are end-to-end encrypted. Only people in this chat can read them. Learn more.`);
  L.push(`${d(-365 + 18, '09:12')}Test Me: Happy birthday Jon!! 🎉`, `${d(-365 + 18, '09:30')}Jon Jarl: thank you man`);
  L.push(`${d(-60, '21:10')}Jon Jarl: I love anime`, `${d(-40, '21:11')}Jon Jarl: my favourite band is The Paper Boats`, `${d(-40, '21:12')}Test Me: <Media omitted>`, `${d(-30, '18:00')}Jon Jarl: you should watch "The Glass Harbour", great movie`, `${d(-29, '18:00')}Jon Jarl: I'm learning Portuguese these days\nand it is hard`, `${d(-29, '18:03')}Jon Jarl: my doctor said I have to rest <This message was edited>`);
  L.push(`${d(-20, '13:00')}Test Me: we should go camping sometime`, `${d(-3, '13:20')}Jon Jarl: I have an exam on Sunday, wish me luck`, `${d(-2, '19:00')}Test Me: dinner on ${plus(now, 4).getDate()} ${plus(now, 4).toLocaleString('en', { month: 'long' })} at 8 at Lantern House?`, `${d(-2, '19:05')}Jon Jarl: yes perfect`, `${d(-2, '19:06')}Jon Jarl: This message was deleted`, `${d(-1, '22:14')}Jon Jarl: ok see you`);
  return L.join('\n');
}
