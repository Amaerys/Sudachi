// Photos of you and your people. The record (`pics`: who, which day, which outing, a line) travels with your data like everything else;
// the picture itself is made small, stays on this device in a store of its own, and goes one by one into the folder `photos` in Sudachi's
// own Drive folder, after the data is safe. Nothing here can make a save, a sync or a backup fail: every step ends on its own.
// Making it small also drops what a camera writes into a file (the place, the phone).
import { uid, keyOf } from './util.js';

const DB = 'clementine-photos', MAX = 1400, IDS = 'clementine.photos.drive', DAY = 864e5, PER_SYNC = 12;
export const FOLDER = 'photos', nameOf = (id) => `${id}.jpg`, idOf = (name) => /^(p[a-z0-9]{8,40})\.jpg$/.exec(name || '')?.[1] || '';
let dbp = null;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no store')); let r; try { r = indexedDB.open(DB, 1); } catch (e) { return rej(e); }
  r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('blobs')) r.result.createObjectStore('blobs', { keyPath: 'id' }); };
  r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbp = null; }; res(db); }; r.onerror = r.onblocked = () => { dbp = null; rej(r.error || new Error('no store')); };
}));
const ask = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction('blobs', mode), q = fn(t.objectStore('blobs')); let out; if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error || new Error('not kept')); }));
export const putBlob = (id, blob) => ask('readwrite', st => st.put({ id, blob, at: Date.now() }));
export const getBlob = (id) => ask('readonly', st => st.get(id)).then(x => x?.blob || null).catch(() => null);
export const dropBlob = (id) => ask('readwrite', st => st.delete(id)).catch(() => {});
export const localIds = () => ask('readonly', st => st.getAllKeys()).then(l => l || []).catch(() => []);
/** Settings › Erase this device. */
export async function erase() { try { (await open()).close(); } catch {} dbp = null; await new Promise(res => { try { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch { res(); } }); }

/** A picture file → a small JPEG { blob, w, h }. Throws when the browser can't read it (HEIC on some phones). */
export async function shrink(file, max = MAX) {
  let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { img = await createImageBitmap(file); }
  const k = Math.min(1, max / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), hh = Math.max(1, Math.round(img.height * k)), c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.drawImage(img, 0, 0, w, hh); img.close?.();
  for (const q of [.8, .65, .5]) { const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (!blob) break; if (blob.size < 420000 || q === .5) return { blob, w, h: hh }; } throw new Error('unreadable');
}
/** The records: { id, who: [friend ids], outing, date, note, w, h, at } */
export const newId = () => `p${uid()}`.slice(0, 40);
export function addPic(s, p) { const id = p.id || newId(), date = /^\d{4}-\d\d-\d\d$/.test(p.date || '') ? p.date : keyOf(new Date()); return { ...s, pics: { ...(s.pics || {}), [id]: { id, who: [...new Set((p.who || []).filter(x => typeof x === 'string' && x))].slice(0, 30), outing: String(p.outing || '').slice(0, 60), date, note: String(p.note || '').trim().slice(0, 200), w: +p.w || 0, h: +p.h || 0, at: Date.now() } } }; }
const byDate = (a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0);
export const picsOfOuting = (s, id) => Object.values(s.pics || {}).filter(p => id && p.outing === id).sort(byDate);
export const picsWith = (s, who) => { const o = s.outings || {}; return Object.values(s.pics || {}).filter(p => p.who.includes(who) || (p.outing && o[p.outing]?.who?.includes(who))).sort(byDate); };

// ───────────── Drive: G is google.js (photoDir, listPhotos, upPhoto, downPhoto, binPhoto); every call may fail and nothing minds
const known = () => { try { return JSON.parse(localStorage.getItem(IDS) || '{}') || {}; } catch { return {}; } }, keepKnown = (m) => { try { localStorage.setItem(IDS, JSON.stringify(m)); } catch {} };
/** Photos of yours that are only on this device so far. */
export async function waiting(s) { const k = known(), here = new Set(await localIds()); return Object.keys(s.pics || {}).filter(id => here.has(id) && !k[id]); }
/** After a sync: new ones go up, removed ones leave a day later (so Undo always finds them). → { up, gone, left, error } */
export async function syncPhotos(s, G, root, now = Date.now()) {
  const out = { up: 0, gone: 0, left: 0, error: '' }, pics = s.pics || {}, dead = Object.entries(s.deleted || {}).filter(([k, at]) => k.startsWith('pic:') && now - at > DAY).map(([k]) => k.slice(4)).filter(id => !pics[id]);
  try {
    const here = new Set(await localIds()); let k = known(); for (const id of dead) if (here.has(id)) await dropBlob(id);
    const todo = Object.keys(pics).filter(id => here.has(id) && !k[id]); if (!todo.length && !dead.some(id => k[id])) return out;
    k = Object.fromEntries((await G.listPhotos(root)).map(f => [idOf(f.name), f.id]).filter(x => x[0])); keepKnown(k);
    for (const id of dead) if (k[id]) { await G.binPhoto(k[id]); delete k[id]; keepKnown(k); out.gone++; }
    const up = todo.filter(id => !k[id]); out.left = Math.max(0, up.length - PER_SYNC);
    for (const id of up.slice(0, PER_SYNC)) { const blob = await getBlob(id); if (!blob) continue; k[id] = await G.upPhoto(root, nameOf(id), blob); keepKnown(k); out.up++; }
  } catch (e) { out.error = String(e?.message || e); }
  return out;
}
const urls = new Map();
/** A picture just made: shown at once, without reading it back. */
export const hold = (id, blob) => { urls.set(id, URL.createObjectURL(blob)); };
/** An address for <img>: from this device, else fetched from your Drive once and kept here. '' when it is not to be had now. */
export async function urlOf(id, { G = null, root = '' } = {}) {
  if (urls.has(id)) return urls.get(id); let blob = await getBlob(id);
  if (!blob && G?.isSignedIn?.()) try { let k = known(); if (!k[id]) { k = Object.fromEntries((await G.listPhotos(root)).map(f => [idOf(f.name), f.id]).filter(x => x[0])); keepKnown(k); } if (k[id]) { blob = new Blob([await G.downPhoto(k[id])], { type: 'image/jpeg' }); await putBlob(id, blob).catch(() => {}); } } catch { blob = null; }
  if (!blob) return ''; const u = URL.createObjectURL(blob); urls.set(id, u); if (urls.size > 80) { const [old, a] = urls.entries().next().value; urls.delete(old); setTimeout(() => URL.revokeObjectURL(a), 60000); } return u;
}
