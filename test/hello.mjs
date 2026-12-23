// Saying hi: who comes up and why, the first lines, the dates for the phone's calendar, .vcf import, and what the shared files
// may hold. Pure logic, made-up people only. Run: TZ=Asia/Riyadh node test/hello.mjs
import * as F from '../docs/js/social.js';
import * as HI from '../docs/js/hello.js';
import * as HUB from '../docs/js/hub.js';
import * as CZ from '../docs/js/custom.js';
import * as R from '../docs/js/roster.js';
import { shifts, state } from './fixture.mjs';
import { checker } from './helpers-node.mjs';

const { check, bad } = checker(), at = (d, h, m = 0) => new Date(2026, 10, d, h, m);
R.set(shifts, { keep: false }); F.setTiming(CZ.custom(state).social);
const s = { ...state, outings: {}, polls: {}, asks: {}, touches: {} }, by = (l, id) => l.find(x => x.f.id === id);

console.log('who comes up');
let g = HI.goodPeople(s, at(16, 21, 15));
check(g[0].f.id === 'fz' && /Happy birthday Zed/.test(g[0].line.text), 'a birthday today comes first, with the wish');
check(!by(g, 'fq'), 'someone set to never on Today never comes up');
check(!by(HI.goodPeople(F.logTouch(s, { who: ['fa'], date: '2026-11-15' }, at(16, 9)), at(16, 21)), 'fa'), 'someone you talked to yesterday is left alone');
check(!by(HI.goodPeople(F.logOuting(s, { who: ['fa'], date: '2026-11-17', planned: true, what: 'Coffee' }, at(16, 9)), at(16, 21)), 'fa'), 'someone you see tomorrow anyway too');
check(!by(HI.goodPeople(s, at(16, 21), { skip: ['fz'] }), 'fz'), '“Someone else” passes them for today');
check(JSON.stringify(g.map(x => x.why)).match(/overdue|late/i) === null, 'no reason ever says overdue');

console.log('what they are doing');
check(HI.nowState(s, s.friends.fn, at(16, 22)).kind === 'working' && HI.nowState(s, s.friends.fn, at(17, 3)).kind === 'working', 'on a night: working, also after midnight');
const sleep = HI.nowState(s, { rotaKey: 'id:3' }, at(16, 11)); check(sleep.kind === 'asleep' && !sleep.ok && /16:00/.test(sleep.text), `after a night: ${sleep.text}`);
check(HI.nowState(s, s.friends.fa, at(16, 11)).text === 'off today' && HI.nowState(s, s.friends.fa, at(17, 11)).text === 'on shift until 20:00', 'off and on shift');
check(HI.nowState(s, s.friends.fa, new Date(2026, 11, 20, 11)).text === '', 'a day the rota does not cover says nothing');

console.log('first lines');
const o = HI.openers(s, { ...s.friends.fa, birthday: '' }, at(19, 21));
check(o[0].id === 'off' && o[0].text === "Hey Annie, we're both off tomorrow. Coffee?", `both off: ${o[0].text}`);
check(HI.openers(s, s.friends.fz, at(18, 12))[0].id === 'bdaylate', 'a birthday two days ago: belated');
check(HI.openers(F.logTouch(s, { who: ['fq'], date: '2026-09-10' }, at(16, 9)), s.friends.fq, at(16, 12)).some(x => x.id === 'while'), 'after two months: it has been a while');
const every = [8, 14, 21, 23].flatMap(h => [16, 17, 18, 19, 20, 25].flatMap(d => Object.values(s.friends).flatMap(f => ['en', 'ar', 'both'].flatMap(lang => HI.openers(s, f, at(d, h), { lang })))));
check(every.every(x => x.text && !/undefined|null|NaN|quiet|—/i.test(x.text)), `${every.length} lines: none broken, none says the word no ER doctor says`);
check(HI.openers(s, s.friends.fa, at(16, 12), { lang: 'ar' }).every(x => /[؀-ۿ]/.test(x.text)), 'Arabic lines too');
const own = HI.ownPattern('Yo Annie, shawarma?', s.friends.fa, o);
check(own === 'Yo {name}, shawarma?' && HI.openers(s, s.friends.fn, at(16, 12), { own })[1].text === 'Yo Nina, shawarma?', 'your own words come back with the right name');
check(HI.ownPattern(o[0].text, s.friends.fa, o) === '', 'Sudachi’s own line is not kept as yours');

console.log('the next time together');
const nt = HI.nextTogether(s, at(17, 7)); check(nt && R.shiftOf('id:1', nt.date).kind !== 'work' || nt.me.end <= 1440, `found ${nt.date.toDateString()}`);
check(HI.nextTogether(s, new Date(2027, 0, 5, 9), { days: 10 }) === null, 'past the last rota day: nothing is invented');

console.log('dates and what leaves the device');
const st = HUB.buildStatus(s, at(16, 9)), raw = JSON.stringify(st);
check(st.dates.length === 4 && st.dates.every(d => /^\d{4}-\d\d-\d\d$/.test(d.date) && d.lead === 3 && d.url.startsWith('https://sudachi.citrusgrove.dev/')), `dates: ${st.dates.map(d => `${d.title} ${d.date}`).join(', ')}`);
check([...st.dates].sort((a, b) => a.date.localeCompare(b.date)).every((d, i) => d === st.dates[i]) && new Set(st.dates.map(d => d.id)).size === 4, 'sorted, one id each');
check(HUB.buildStatus(s, at(17, 9)).dates.find(d => /Ann/.test(d.title)).id === st.dates.find(d => /Ann/.test(d.title)).id, 'the id stays the same from day to day');
check(st.dates.every(d => !/Able|Zane|Bright/.test(d.title)), 'first names only');
check(!/05550|\+9715|id:\d|FSED lead|ramen/.test(raw), 'no phone numbers, staff numbers or notes in status.json');
const withAsk = HUB.buildStatus(state, at(16, 9)); check(!/board exam/i.test(JSON.stringify({ p: withAsk.pending, i: withAsk.inbox })) && withAsk.pending.some(x => /Ask Annie something/.test(x)), 'what you want to ask someone stays in Sudachi');
const two = F.addFriend(F.addFriend(s, { id: 'm1', name: 'Sam Stone', birthday: '02-02' }), { id: 'm2', name: 'Sam Reed', birthday: '03-03' });
check(HUB.buildDates(two, at(16, 9)).map(d => d.title).filter(t => /Sam/.test(t)).join() === "Sam S.'s birthday,Sam R.'s birthday", 'two people with one first name get an initial');
check(HUB.buildDates({ friends: Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`p${i}`, { id: `p${i}`, name: `P${i} X`, birthday: '05-05', at: 1 }])) }, at(16, 9)).length === 40, 'at most 40');
check(!/friends-overdue|overdue for/.test(raw) && Array.isArray(st.extra.overdue) && !st.extra.overdue.length, 'nobody is called overdue in Citrus either');

console.log('Plans tab, contacts file');
check(!CZ.visibleTabs({ settings: {} }).includes('plans') && CZ.visibleTabs(state).includes('plans'), 'Plans shows once there is something in it');
check(CZ.visibleTabs({ settings: { custom: { tabs: { show: ['plans'] } } } }).includes('plans') && !CZ.visibleTabs({ ...state, settings: { custom: { tabs: { hidden: ['plans'] } } } }).includes('plans'), 'your own choice wins both ways');
const kept = CZ.setCustom({ settings: {} }, 'look', { fun: false }); check(!kept.settings.custom.tabs.hidden.length, 'changing another setting does not hide it for good');
check(CZ.custom({ settings: { custom: { loop: { on: true } } } }).loop.on === false && CZ.custom({ settings: { custom: { loop: { on: true, asked: true } } } }).loop.on, 'the weekly Claude packet is off until asked for');
const vcf = F.parseVCF('BEGIN:VCARD\r\nVERSION:2.1\r\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=D8=B3=D8=A7=\r\n=D9=85=D9=8A\r\nTEL;HOME:0110000000\r\nTEL;CELL:+966 50 000 0000\r\nADR:;;Secret street\r\nEMAIL:x@example.com\r\nEND:VCARD\r\nBEGIN:VCARD\nVERSION:3.0\nFN:Long Na\n me\\, MD\nitem1.TEL;type=pref:0500000000\nBDAY:--0314\nNOTE:private\nEND:VCARD');
check(vcf.length === 2 && vcf[0].name === 'سامي' && vcf[0].phone === '+966 50 000 0000' && vcf[1].name === 'Long Name, MD' && vcf[1].phone === '0500000000' && vcf[1].birthday === '03-14', 'Arabic names, the mobile number first, folded lines, grouped numbers');
check(!/Secret|example|private/.test(JSON.stringify(vcf)), 'addresses, e-mails and notes are not read');
if (bad()) { console.log(`${bad()} check(s) FAILED`); process.exit(1); } console.log('all good'); process.exit(0);
