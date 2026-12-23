// 1.13 in jsdom: one typed line, what Citrus hands over, a link, the search. Made-up people only.
import { boot, wait, $, $$, text, press, byText, closeAll, ok, done, errors } from './dom.mjs';
const at = process.argv[2] || '2026-12-24T14:00:00+03:00', width = +(process.argv[3] || 390), T = new Date(at), { seed, shifts, overtime, together } = await import('./lab/seed.js');
await boot({ time: at, width, store: { 'clementine.state.v1': seed('busy', T), 'clementine.shifts': shifts(T), 'clementine.overtime': overtime(T), ...together(T) } });
const state = () => JSON.parse(localStorage.getItem('clementine.state.v1')), type = async (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); await wait(20); }, saved = async () => { await wait(350); return state(); };
const app = window.__clementine, LNU = await import('../docs/js/line-ui.js'), newest = (m) => Object.values(m).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
const add = async (t) => { await closeAll(); await press($('#fab')); await type($('.ln-in'), t); };
// the line in the + sheet
await add('dinner with Annie and Jon tomorrow at 8 at Lantern House');
ok('it says what it understood', /Dinner with Annie and JJ/.test(text('.ln-what')) && /Tomorrow · 20:00 · Lantern House · planned/.test(text('.ln-when')), text('.ln-out'));
ok('the button says plan', byText('.ln .btn.primary', 'Plan it'));
const n0 = Object.keys(state().outings).length; await press($('.ln .btn.primary'), 60);
{ const s = await saved(), o = newest(s.outings); ok('planned once', Object.keys(s.outings).length === n0 + 1 && o.planned && o.start === 1200 && o.who.join() === 'ann,jon' && o.where === 'Lantern House', JSON.stringify(o)); ok('said with Undo', /Planned for tomorrow/.test(text('#toasts')), text('#toasts')); }
await press(byText('#toasts button', 'Undo'), 60); ok('undone', Object.keys((await saved()).outings).length === n0);
// a name nobody has: asked, and Enter saves nothing
await add('coffee with Zelda yesterday 60 sar'); ok('a stranger is a question', /Who is Zelda\?/.test(text('.ln-ask')) && $('.ln .btn.primary').disabled, text('.ln-out'));
$('.ln-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(30); ok('Enter does not save a question', $('.ln-in'));
await press(byText('.ln-ask .chip', 'Add as a friend')); await press(byText('.ln .chip', 'Split')); ok('split shows the share', /30 SAR each/.test(text('.ln-out')), text('.ln-out'));
const f0 = Object.keys(state().friends).length; await press($('.ln .btn.primary'), 60);
{ const s = await saved(), o = newest(s.outings); ok('friend made, bill split', Object.keys(s.friends).length === f0 + 1 && o.cost.total === 60 && o.cost.split.length === 2 && !o.planned, JSON.stringify(o)); }
await press(byText('#toasts button', 'Undo'), 60);
{ const s = await saved(); ok('undo takes the new friend back too', Object.keys(s.friends).length === f0 && Object.keys(s.outings).length === n0, [Object.keys(s.friends).length, f0]); }
await add('called Annie'); ok('a call', /Talked to Annie/.test(text('.ln-what'))); await press($('.ln .btn.primary'), 60); ok('call kept', newest((await saved()).touches).kind === 'call');
await add('padel with Jon on Saturday 7pm'); await press(byText('.ln .btn', 'More'), 60); await wait(350);
ok('More opens the whole form, filled in', /Log an outing/.test(text('.sheet h2')) && $('.sheet input[type=time]').value === '19:00' && $$('.sheet input').some(i => i.value === 'Padel'), text('.sheet').slice(0, 120));
await add('hello there my good friend'); ok('words it can’t read: said, nothing offered', /Say what you did/.test(text('.ln-out')) && !$('.ln .btn'), text('.ln-out')); await closeAll();
// the search takes it too
document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); await wait(60); await type($('.search input'), 'coffee with Annie yesterday'); ok('the search offers it', /Save this outing/.test(text('.search .res')), text('.search .res'));
await press(byText('.search .item', 'coffee with Annie'), 100); ok('…and opens it', /Coffee with Annie/.test(text('.ln-what'))); await closeAll();
// Citrus: one clear, one question, one of another app
const item = (id, x) => ({ id, to: 'clementine', type: 'outing', at: '', date: '2026-12-23', data: { what: 'Coffee', who: ['Annie'] }, raw: 'coffee with annie', ...x }), own = (s) => Object.keys(s.outings).filter(k => k.startsWith('cx-'));
const file = { app: 'citrus', kind: 'outbox', contract: 1, items: [item('one1'), item('two2', { type: 'touch', data: { who: ['Zelda'], kind: 'call' }, raw: 'called zelda' }), item('zzz3', { to: 'zest', type: 'meal' })] };
LNU.takeBox(file); await wait(60);
{ const s = await saved(); ok('the clear one is saved', s.outings['cx-one1']?.who.join() === 'ann' && !Object.keys(s.touches).some(k => k.startsWith('cx-')), own(s)); ok('and said', /From Citrus: coffee with Annie/.test(text('#toasts')), text('#toasts')); }
{ const t = LNU.takenNow(); ok('taken is told', t.two2?.s === 'ask' && t.one1?.s === 'done' && !t.zzz3, JSON.stringify(t)); }
LNU.takeBox(file); ok('twice changes nothing', own(await saved()).length === 1);
await press($('nav.tabs button[data-view="today"]'), 60); const row = $$('.nd-row').find(r => /called zelda/.test(text(r))); ok('Today asks', row && /Zelda is not in Sudachi yet/.test(text(row)), text('.nd'));
if (row) { await press(byText('.btn', 'Choose', row), 80); ok('the sheet', /Who is Zelda/.test(text('.sheet')), text('.sheet')); await press(byText('.sheet .btn', 'Don’t save'), 60); ok('declined', LNU.takenNow().two2?.s === 'no', JSON.stringify(LNU.takenNow())); LNU.takeBox(file); ok('and stays away', !LNU.waiting().length && !(await saved()).touches['cx-two2']); }
// a link
const code = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); await closeAll();
await LNU.takeLink(code(item('lnk4')), async () => null); await wait(60); ok('by link only: shown, not saved', /From Citrus/.test(text('.sheet')) && !(await saved()).outings['cx-lnk4'], text('.sheet'));
await press($('.sheet .sh-foot .btn.primary'), 60); ok('saved on the tap', !!(await saved()).outings['cx-lnk4']); await closeAll();
await LNU.takeLink(code(item('lnk5')), async () => ({ items: [item('lnk5')] })); ok('in Citrus’s own file: saved at once', !!(await saved()).outings['cx-lnk5'] && !$('.sheet-bg'));
await LNU.takeLink('abc', async () => null); ok('a broken link says so', /can’t read/.test(text('#toasts')), text('#toasts'));
// plan my evening
await closeAll(); await press($('nav.tabs button[data-view="today"]'), 60); await press(byText('.fc .btn', 'Plan'), 80); ok('the evening opens from Today', $('.ev') && text('.ev-when').length > 5, text('.sheet'));
{ for (let i = 0; i < 12 && !$('.ev-list .ev-row'); i++) await press($('.ev .step-b[aria-label="Next evening"]')); const row = $('.ev-list .ev-row'); ok('ideas with a time', row && /With .+, \d\d:\d\d to \d\d:\d\d/.test(text(row)), text('.ev')); const first = text('.ev-list');
  if (byText('.ev .btn', 'Other ideas')) { await press(byText('.ev .btn', 'Other ideas')); ok('others are others', text('.ev-list') !== first); }
  await press(byText('.ev .chip', 'At home')); ok('at home stays chosen', text('.ev .chip.sel') === 'At home'); await press(byText('.ev .chip', 'Anything')); await press($('.ev-list .ev-row > .btn'), 80);
  ok('Ask opens the invite, filled in', $$('.sheet-bg').length === 2 && $$('.sheet textarea').some(t => t.value.length > 10), text($$('.sheet').pop()).slice(0, 200)); }
await closeAll();
// shifts taken for each other
(await import('../docs/js/swaps.js')).set({ app: 'mandarin', kind: 'swaps', contract: 1, items: [{ date: '2026-12-23', kind: 'got', who: 'id:2' }] });
await press($('nav.tabs button[data-view="people"]'), 60); await press($$('.fr-row').find(r => /Annie/.test(text(r))), 80); ok('on their page', /Annie took your shift yesterday/.test(text('.sheet')), text('.sheet').slice(0, 200)); await closeAll();
// your story, and photos (jsdom has no canvas and no IndexedDB: the records are put in, the pictures stay a quiet frame)
{ const ST2 = await import('../docs/js/story-ui.js'); app.store.update(s => ({ ...s, pics: { pw1aaaaaaa: { id: 'pw1aaaaaaa', who: ['ann'], outing: '', date: '2026-12-20', note: 'By the sea', w: 40, h: 30, at: Date.now() } } })); await wait(60);
  await press($$('.fr-row').find(r => /Annie/.test(text(r))), 80); ok('the page has the photo', $$('.sheet .ph').length === 1); await press($('.pf-story'), 120); ok('the story opens', /You and Annie/.test(text('.sy h2')) && $$('.sy-e').length > 0, text('.sheet').slice(0, 200)); ok('no counts, no calls', !/\d+ (calls|meet-ups)/.test(text('.sy')));
  await press($('.sy .ph'), 80); ok('a photo opens large', $('.pv') && $('.pv input').value === 'By the sea', text('.pv')); await press(byText('.pv .btn', 'Remove'), 80); ok('removed', !Object.keys((await saved()).pics).length); await press(byText('#toasts button', 'Undo'), 80); ok('and back', !!(await saved()).pics.pw1aaaaaaa); void ST2; await closeAll();
  await press($('nav.tabs button[data-view="outings"]'), 80); ok('all photos on Outings', $('#view-outings .ph'), text('#view-outings').slice(0, 100)); }
// the Germany circle: empty at first, a person, a question, a line in German
{ await press($('#fab'), 60); await press(byText('.sheet .ad-item', 'Germany circle'), 120); await wait(300); ok('it starts empty', /Nobody here yet/.test(text('#view-people')) && !state().groups.germany, text('#view-people').slice(0, 200)); const f1 = Object.keys(state().friends).length;
  await press(byText('#view-people .btn', 'Add someone'), 60); await type($('.sheet input[aria-label="Name"]'), 'Greta Grün'); await type($('.sheet input[aria-label="What they can help with"]'), 'Works in Köln'); await press(byText('.sheet .btn.primary', 'Add'), 100);
  { const s = await saved(), id = s.groups.germany?.members[0]; ok('somebody new is in', id && s.friends[id].name === 'Greta Grün' && s.facts[`de-${id}`]?.text === 'Works in Köln', JSON.stringify(s.groups.germany)); } await wait(300);
  await press(byText('#view-people .de-q', 'find a flat'), 60); await press(byText('.sheet .ci-person', 'Greta'), 100); ok('the question is kept', /for Greta/.test(text(byText('#view-people .de-q', 'find a flat'))), text(byText('#view-people .de-q', 'find a flat'))); await wait(300);
  await press(byText('#view-people .de-p .btn', 'Write'), 80); await press(byText('.sheet .btn', 'Auf Deutsch'), 40); ok('a line in German', /^Hallo Greta, ich habe eine Frage: How did you find a flat/.test($('.sheet textarea').value), $('.sheet textarea').value); await closeAll();
  await press(byText('#toasts button', 'Undo'), 60); void f1; }
// 1.14.3: the logo plays, the name goes home
{ await closeAll(); await wait(320); const L = $$('[data-lp="logo"]'), N = $$('[data-lp="name"]'); ok('both brands have both buttons', L.length === 2 && N.length === 2 && [...L, ...N].every(b => b.tagName === 'BUTTON' && b.getAttribute('aria-label')), [L.length, N.length]);
  ok('one drawing, twice', $('.topbar .mark').innerHTML === $('.rail-brand .mark').innerHTML);
  const where = () => document.documentElement.dataset.view, q = () => $('#view-people input');
  for (const b of N) { await press($('nav.tabs button[data-view="people"]')); await wait(40); for (const l of L) await press(l); ok('the logo stays where you are', where() === 'people', where()); await press(b, 60); ok('the name goes home', where() === 'today', where()); await press(b, 20); ok('and stays there', where() === 'today'); }
  await press($('nav.tabs button[data-view="people"]')); await wait(40); await press(byText('#view-people [role="tab"]', 'Friends'), 40); ok('there is a search on People', !!q());
  await type(q(), 'Ann'); await press(N[0], 60); await press($('nav.tabs button[data-view="people"]')); await wait(40); ok('what you typed is still there', q().value === 'Ann', q()?.value); await type(q(), ''); }
void errors; done(`walk2 ${width}px`);
