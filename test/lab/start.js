// The lab's start (docs/lab.html): made-up people in, the app up, then a script if one was asked for.
const o = window.LAB, put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
if (o.ui) put('clementine.ui', { ui: o.ui });
if (o.seed) { const L = await import('./seed.js'), now = new Date(); put('clementine.state.v1', L.seed(o.seed, now)); put('clementine.shifts', L.shifts(now, { extras: o.old !== '1' })); if (o.old !== '1') put('clementine.overtime', L.overtime(now)); if (L.together) for (const [k, v] of Object.entries(L.together(now))) put(k, v); }
if (o.view) location.hash = '#' + o.view;
await import('../../docs/js/app.js');
if (o.run) { await new Promise(r => setTimeout(r, 1200)); try { const m = await import(`./${o.run.replace(/[^\w-]/g, '')}.js`); await m.default(o.say); } catch (e) { o.say('✗ stopped: ' + (e.stack || e.message)); } }
