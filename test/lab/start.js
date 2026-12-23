// The lab's start (docs/lab.html): made-up people in, the app up, then a script if one was asked for.
const o = window.LAB, put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
if (o.ui) put('clementine.ui', { ui: o.ui });
if (o.seed) { const L = await import('./seed.js'), now = new Date(); put('clementine.state.v1', L.seed(o.seed, now)); put('clementine.shifts', L.shifts(now, { extras: o.old !== '1' })); if (o.old !== '1') put('clementine.overtime', L.overtime(now)); if (L.together) for (const [k, v] of Object.entries(L.together(now))) put(k, v); }
if (o.view) location.hash = '#' + o.view;
await import('../../docs/js/app.js');
if (o.run) { await new Promise(r => setTimeout(r, 1200)); try { const m = await import(`./${o.run.replace(/[^\w-]/g, '')}.js`); await m.default(o.say); } catch (e) { o.say('✗ stopped: ' + (e.stack || e.message)); } }
// do=text:Arrange this|click:.fold-btn|hold:.td-face|scroll:600|wait:300 — what a finger would do, for a picture
if (o.do) { const pause = (ms) => new Promise(r => setTimeout(r, ms)), seen = (el) => el.getClientRects().length > 0; await pause(900);
  for (const step of o.do.split('|')) { const [, act, arg] = /^(\w+):(.*)$/s.exec(step) || []; if (!act) continue; const all = act === 'text' ? [...document.querySelectorAll('button, a, summary, [role=button]')].filter(e => e.textContent.includes(arg)) : ['click', 'hold'].includes(act) ? [...document.querySelectorAll(arg)] : [], top = [...document.querySelectorAll('.sheet-bg')].pop(), el = all.filter(seen).find(e => !top || top.contains(e)) || all.filter(seen)[0];
    if (act === 'file') { const L = await import('./seed.js'), U = await import('../../docs/js/intake-ui.js'); await U.openTest(L[arg](new Date())); } else if (act === 'wait') await pause(+arg); else if (act === 'scroll') { (top?.querySelector('.sheet') || window).scrollTo(0, +arg); } else if (!el) o.say(`✗ nothing for ${step}`); else if (act === 'hold') el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); else el.click(); await pause(350); } }
