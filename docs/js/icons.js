// Small line icons for buttons, drawn like the tab bar's: 24 × 24, one stroke, no fill, the colour of the text beside them.
// A button says what it does in words; the icon only helps the eye find it. So every icon is aria-hidden.
const NS = 'http://www.w3.org/2000/svg', el = (t, a, ...kids) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };

const D = {
  gift: 'M4 9h16v4H4zM5.500 13v8h13v-8M12 9v12M12 9C9 9 7 8 7 6s3-3 5 3c2-6 5-5 5-3s-2 3-5 3',
  tick: 'M5 12.5l4.500 4.500L19 7',
  hide: 'M4 4l16 16M9.500 5.500A9.500 9.500 0 0 1 12 5c6 0 9.500 7 9.500 7a17 17 0 0 1-3 3.700M6 7.500A16 16 0 0 0 2.500 12S6 19 12 19a9 9 0 0 0 4-.9M10 10a3 3 0 0 0 4 4',
  star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z',
  up: 'M12 19V6M6 12l6-6 6 6', down: 'M12 5v13M6 12l6 6 6-6',
  hand: 'M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 11V4.500a1.500 1.500 0 0 1 3 0V11M13 11V5.500a1.500 1.500 0 0 1 3 0V12M16 12V8.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.500-1.500-6-4l-2.500-4a1.400 1.400 0 0 1 2.500-1.500L8 13',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 16l5-5 4 4 3-3 6 6M15.5 8.5h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4M8 11h6M11 8v6',
  leave: 'M12 21V11M12 11c0-4 3-7 8-7 0 4-3 7-8 7zM12 11c0-4-3-7-8-7 0 4 3 7 8 7zM5 21h14',
  cloud: 'M7 18a4 4 0 0 1-.6-7.95A6 6 0 0 1 18 9.5a4.25 4.25 0 0 1 0 8.5zM12 11v5M9.5 13.5L12 16l2.5-2.5',
  sync: 'M20 11a8 8 0 0 0-14.5-4.500L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.500L20 16M20 20v-4h-4',
  undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',
  check: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
  phone: 'M6 3h3l2 5-2.5 1.500a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
  chat: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  spark: 'M12 3l2.2 5.800L20 11l-5.8 2.200L12 19l-2.2-5.800L4 11l5.8-2.200z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12a7 7 0 0 0-.1-1.200l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.1-1.200L14 3h-4l-.5 2.700a7 7 0 0 0-2.1 1.200l-2.3-1-2 3.4 2 1.500a7 7 0 0 0 0 2.400l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.1 1.200L10 21h4l.5-2.700a7 7 0 0 0 2.1-1.200l2.3 1 2-3.4-2-1.500A7 7 0 0 0 19 12z',
  list: 'M9 4h6v3H9zM9 5.500H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.500a1 1 0 0 0-1-1h-3M9 12h6M9 16h4',
  apps: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  open: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  pin: 'M12 21s7-6.2 7-11.500A7 7 0 0 0 5 9.500C5 14.8 12 21 12 21zM12 7.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  swap: 'M7 4L3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8',
  note: 'M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 20v-5h5M8 9h8M8 13h4',
  people: 'M9 4.500a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20a6.5 6.5 0 0 1 13 0M17 6.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM15.5 14.500a5 5 0 0 1 6 5',
  plus: 'M12 5v14M5 12h14',
  bin: 'M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l1 12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-12M10.5 11v5M13.5 11v5',
  pen: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500',
  food: 'M7 3v6a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17.500 3c-2 1-3 3.500-3 6.500 0 2 1 3.500 3 3.500zM17.500 3v18',
  cake: 'M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM4 15.500c2 0 2 1.500 4 1.500s2-1.500 4-1.500 2 1.500 4 1.500 2-1.500 4-1.500M12 11V8M12 5.500c-1-1-.5-2 0-3 .5 1 1 2 0 3z',
  cards: 'M8 7h10a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 18 21H8a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 8 7zM4 16V5a2 2 0 0 1 2-2h9M13 11.500l1 2 2 .3-1.500 1.500.4 2.200-1.900-1-1.900 1 .4-2.200L10 13.800l2-.3z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.500a2.5 2.5 0 1 1 3.7 2.200c-.8.5-1.2 1-1.2 1.800M12 17h.01',
};
export const hasIco = (name) => Object.hasOwn(D, name);
/** A line icon as an inline SVG, or null for a name there is no drawing for. */
export function ico(name, size = 17) {
  if (!hasIco(name)) return null;
  return el('svg', { viewBox: '0 0 24 24', width: size, height: size, class: `ic ic-${name}`, 'aria-hidden': 'true', focusable: 'false' }, el('path', { d: D[name] }));
}
/** Icon then words: what a button holds. */
export const iw = (name, ...words) => [ico(name), ...words];
