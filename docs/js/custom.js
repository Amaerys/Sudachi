// Your choices for how Sudachi looks and behaves — synced with your state (settings.custom), unlike the per-device interface.
// Pure: defaults, sanitising and small getters. Settings › Customise edits it. `social` is the same shape Citrus used, so the
// migration brings your wake / late / shortest-meet timing over unchanged.
export const TABS = [['today', 'Today'], ['free', 'Free'], ['people', 'People'], ['outings', 'Outings'], ['plans', 'Plans']];
export const DEFAULTS = {
  start: 'today',
  tabs: { hidden: [], order: TABS.map(t => t[0]) },
  social: { days: 0, wake: 8 * 60, late: 24 * 60, minMeet: 90, lang: 'en', evenings: false, own: '' },   // lang: texts you send — en | ar | both   // days 0 = fit the screen
  remind: { birthdays: 3 },                                         // days ahead a birthday becomes "waiting on you" (and a task offered to Citrus)
  today: { show: 'free', sort: 'free', max: 12, order: [], sections: { order: [], hidden: [] }, hidden: { date: '', ids: [] }, cards: { order: [], hidden: [] } },
  look: { accent: 'clementine', shape: 'bubbly', density: 'comfy', fun: true },
  me: { avatar: null },
};
/** The cards on Today, in their default order. Hide any; the faces row is the hero and always first. */
// 1.4 calm Today: the parts you can hide (rings, the week) and the kinds of thing "Needs you" may bring up (always worst first)
export const SECTIONS = [['rings', 'You and your people (rings)'], ['week', 'The week strip'], ['due', 'Did it happen?'], ['birthdays', 'Birthdays and dates'], ['asks', 'Things to ask'], ['overdue', 'Someone to say hi to'], ['money', 'Money between you'], ['polls', 'Open polls'], ['memories', 'Memories and anniversaries'], ['wishes', 'Plans without a day'], ['treat', 'Team treats'], ['review', 'The weekly review from Claude']];
/** What "Needs you" may bring up: the sections that are not cards of their own. */
export const NEEDS = SECTIONS.filter(([id]) => !['rings', 'week'].includes(id));
// 1.8: every card on Today can be moved, folded or put away. The last one in each row says whether a new card starts hidden.
export const CARDS = [['next', 'Say hi, or what is next'], ['faces', 'Free with you'], ['needs', 'Needs you'], ['rings', 'You and your people'], ['week', 'The week'], ['birthdays', 'Birthdays coming up', true], ['together', 'Something to do together', true], ['grid', 'Who is free, day by day', true]];
export const FACE_SHOW = [['free', 'Who is free today'], ['favs', 'Favourites only'], ['pinned', 'Only people I pin']];
export const FACE_SORT = [['free', 'Free soonest'], ['longest', 'Most time together'], ['overdue', 'Longest since you talked'], ['name', 'Name'], ['manual', 'My own order']];
export const ACCENTS = [['red', 'Sudachi red', '#ff4d5e'], ['clementine', 'Orange', '#ff6a3d'], ['peach', 'Peach', '#ff9466'], ['berry', 'Berry', '#ff4f8b'], ['lime', 'Lime', '#8fd14f'], ['sky', 'Sky', '#4fb4ff'], ['grape', 'Grape', '#a77bff']];
const arr = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(x => ok.includes(x)))] : [];
const num = (v, lo, hi, d) => Number.isFinite(+v) && v !== '' && v !== null ? Math.max(lo, Math.min(hi, Math.round(+v))) : d;
const ids = (l) => l.map(x => Array.isArray(x) ? x[0] : x);
/** Clean, complete settings — never trust what came from storage or another device. */
export function custom(s) {
  const c = s?.settings?.custom || {}, t = c.tabs || {};
  const order = [...arr(t.order, ids(TABS)), ...ids(TABS).filter(x => !(t.order || []).includes(x))];
  const hidden = arr(t.hidden, ids(TABS)).filter(x => x !== 'today');   // Today can't be hidden: it's home
  const sc = c.social || {}, used = [s?.polls, s?.wishlist, s?.treats].some(m => m && Object.keys(m).length), show = arr(t.show, ids(TABS));
  const out = {
    start: ids(TABS).includes(c.start) && !hidden.includes(c.start) && !(c.start === 'plans' && !used && !show.includes('plans')) ? c.start : 'today',
    // Plans stays out of the way until there is a poll, a place to try or a treat in it (or you ask for it here)
    tabs: { hidden, order, show, auto: used || show.includes('plans') || hidden.includes('plans') ? [] : ['plans'] },
    social: { days: [0, 7, 10, 14, 21].includes(+sc.days) ? +sc.days : 0, wake: num(sc.wake, 4 * 60, 14 * 60, 480), late: num(sc.late, 18 * 60, 26 * 60, 1440), minMeet: num(sc.minMeet, 30, 360, 90), evenings: sc.evenings === true, own: typeof sc.own === 'string' ? sc.own.slice(0, 200) : '', lang: ['en', 'ar', 'both'].includes(sc.lang) ? sc.lang : 'en' },
    remind: { birthdays: num(c.remind?.birthdays, 0, 14, 3) },
    today: (() => { const t = c.today || {}, so = arr(t.sections?.order, ids(SECTIONS)), hid = t.hidden && typeof t.hidden === 'object' ? t.hidden : {};
      return { show: ids(FACE_SHOW).includes(t.show) ? t.show : 'free', sort: ids(FACE_SORT).includes(t.sort) ? t.sort : 'free', max: num(t.max, 3, 40, 12), order: Array.isArray(t.order) ? t.order.filter(x => typeof x === 'string').slice(0, 200) : [],
        sections: { order: [...so, ...ids(SECTIONS).filter(x => !so.includes(x))], hidden: arr(t.sections?.hidden, ids(SECTIONS)) },
        cards: (() => { const c = t.cards || {}, have = arr(c.order, ids(CARDS)), order = have.length ? [...have] : ids(CARDS); if (have.length) for (const [id] of CARDS) if (!have.includes(id)) order.splice(ids(CARDS).indexOf(id), 0, id);
          const old = arr(t.sections?.hidden, ['rings', 'week']); return { order, hidden: have.length ? [...arr(c.hidden, have), ...CARDS.filter(([id, , off]) => off && !have.includes(id)).map(x => x[0])] : [...CARDS.filter(x => x[2]).map(x => x[0]), ...old] }; })(),
        hidden: { date: /^\d{4}-\d\d-\d\d$/.test(hid.date || '') ? hid.date : '', ids: Array.isArray(hid.ids) ? hid.ids.filter(x => typeof x === 'string').slice(0, 100) : [] } }; })(),
    look: (() => { const l = c.look || {}; return { accent: ids(ACCENTS).includes(l.accent) ? l.accent : 'red', shape: ['bubbly', 'classic'].includes(l.shape) ? l.shape : 'bubbly', density: ['comfy', 'compact'].includes(l.density) ? l.density : 'comfy', fun: l.fun !== false }; })(),
    me: { avatar: c.me?.avatar && typeof c.me.avatar === 'object' ? c.me.avatar : null },
    loop: { on: c.loop?.on === true && c.loop?.asked === true, asked: c.loop?.asked === true, note: String(c.loop?.note || '').slice(0, 600) },   // the weekly Claude loop (claude/claude-loop.md)
  };
  if (out.social.late - out.social.wake < 4 * 60) out.social.late = Math.min(26 * 60, out.social.wake + 4 * 60);
  return out;
}
/** Change one part: returns the new state (patch is merged one level deep). */
export function setCustom(s, part, patch) { const cur = custom(s); return { ...s, settings: { ...s.settings, custom: { ...cur, [part]: typeof patch === 'object' && !Array.isArray(patch) ? { ...cur[part], ...patch } : patch } } }; }
export const toggleIn = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
export function move(list, id, dir) { const i = list.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= list.length) return list; const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; return l; }
/** Move, hide or show a card on Today. The old switches for the rings and the week stay in step, for a device that still runs 1.7. */
export function setCards(s, patch) { const t = custom(s).today, cards = { ...t.cards, ...patch }, sh = t.sections.hidden.filter(x => !['rings', 'week'].includes(x)); return setCustom(s, 'today', { cards, sections: { ...t.sections, hidden: [...sh, ...['rings', 'week'].filter(x => cards.hidden.includes(x))] } }); }
export const visibleTabs = (s) => { const c = custom(s); return c.tabs.order.filter(t => !c.tabs.hidden.includes(t) && !c.tabs.auto.includes(t)); };
