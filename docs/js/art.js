// The drawn pictures (seventies.js: flat shapes in warm inks, made by one script for all the apps of the family, never edited here).
// They stand wherever the app used to show an emoji. This is the one place for them: the code and saved data may still name a picture by
// its old sign (a group's icon, a face somebody picked, what kind a wish is); the screen shows the drawing. util.js › h() puts it there
// when a piece of text is one sign and nothing else, or when a button's words start with one. Words the user typed are left alone.
import { signSvg, drawing, keyOf } from './seventies.js';
import { ico } from './icons.js';

/** In a button the calm line icon stands, where there is one: a colour picture on a red button is hard to see. */
const LINE = { '💬': 'chat', '📞': 'phone', '🔎': 'search', '👋': 'hand', '📝': 'note', '🗓': 'calendar', '📅': 'calendar', '👥': 'people', '✎': 'pen', '⬇': 'download', '⬆': 'upload', '↩': 'undo', '🗑': 'bin', '🙋': 'people', '⭐': 'star', '📌': 'pin' };
const bare = (s) => s.replace(/[\uFE0E\uFE0F]/g, '');
const SIGN = '(?:\\p{Extended_Pictographic}|✎)(?:\\uFE0F|[\\u{1F3FB}-\\u{1F3FF}])?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?)*', ONE = new RegExp(`^\\s*${SIGN}\\s*$`, 'u'), START = new RegExp(`^(${SIGN})\\s+(?=\\S)`, 'u');
const plain = /^[\s\d#*©®™↔↕▪▫▶◀☰✓✔✕✖★☆♥]+$/;   // signs of type, not pictures: they stay text

/** Signs a person may have saved that seventies.js has no line for. */
const ALSO = { '🎾': 'ball', '🏀': 'ball', '🏐': 'ball', '🏓': 'ball', '🏸': 'ball', '🏈': 'ball', '👪': 'family', '👫': 'family', '👬': 'family', '👭': 'family', '🧑': 'person', '👨': 'person', '👩': 'person', '😊': 'face-smile', '😃': 'face-smile', '😄': 'face-smile', '🙂': 'face-smile', '🍺': 'coffee', '🎸': 'music', '🎹': 'music', '🐻': 'dog', '🐰': 'cat', '🌹': 'flower', '🌻': 'flower', '🌺': 'flower', '💜': 'heart', '🖤': 'heart', '🤍': 'heart' };
const OWN = { '⚪': 'dot', '🤔': 'question', '☄': 'rocket' };   // means something else here than in the shared list
const named = (key) => OWN[bare(String(key))] || (keyOf(key) ? key : ALSO[bare(String(key))] || key);
/** One picture. key: a sign, or a drawing's name in seventies.js; a sign nothing stands for is a plain dot. label: for a picture that stands alone. */
export function pic(key, { size = 24, label = '', cls = '' } = {}) { const t = document.createElement('template'); t.innerHTML = signSvg(named(key), { size, label, cls }); return t.content.firstElementChild; }
/** Is this text one sign and nothing else? */
export const isSign = (t) => t.length < 24 && ONE.test(t) && !plain.test(t);
/** What h() puts for a piece of text, or null: leave it as it is. */
export function drawn(text, button) {
  if (!/[\u2190-\uFFFF]/.test(text)) return null;
  const one = (s) => { const l = button && LINE[bare(s)]; return l ? ico(l) : bare(s) === '✎' ? ico('pen') : pic(s); };
  if (isSign(text)) return [one(text.trim())];
  const m = button && START.exec(text); return m && !plain.test(m[1]) ? [one(m[1]), document.createTextNode(` ${text.slice(m[0].length)}`)] : null;
}
/** Picture, then words, for anything that is not a button: h('h3', {}, pw('📍', 'Your places')). */
export const pw = (key, ...words) => [pic(key), ' ', ...words];
/** The same words without the sign they start with: for a message, a label for a screen reader, a list the system draws. */
export const noSign = (t) => String(t).replace(START, '');
/** Is there a drawing for this sign? (A face with a sign nothing stands for shows the initials instead.) */
export const hasPic = (key) => !!(keyOf(key) || ALSO[bare(String(key))]);
/** What a picture is called, for a screen reader: 'face-party' → "face party". */
export const picName = (key) => (keyOf(key) || ALSO[bare(String(key))] || 'picture').replace(/-/g, ' ');
/** The same drawing on a canvas (the share card): x, y = its top left corner. */
export function paint(g, key, x, y, size) {
  g.save(); g.translate(x, y); g.scale(size / 48, size / 48); g.lineCap = g.lineJoin = 'round';
  for (const [, d, rest] of drawing(keyOf(key) || ALSO[bare(String(key))] || 'dot').matchAll(/<path d="([^"]+)" ([^>]+)\/>/g)) { const c = /(#[0-9a-f]{6})/i.exec(rest)?.[1] || '#f58a1f', w = /stroke-width="([\d.]+)"/.exec(rest)?.[1], p = new Path2D(d); if (w) { g.strokeStyle = c; g.lineWidth = +w; g.stroke(p); } else { g.fillStyle = c; g.fill(p); } }
  g.restore();
}
