// A WhatsApp chat you exported, read on this device with plain rules: no AI, no network, and the chat itself is never kept. Pure.
// parse() turns the text into messages; find() turns them into items to tick (intake.js), in the words of the chat, each with the line it
// came from. A rule here may miss things. It must not make things up: what is only probable starts without a tick.
import { keyOf, addDays, startOfDay } from './util.js';
import { asciiDigits } from './social.js';
import { nk } from './facts.js';

const MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, pad = (n) => String(n).padStart(2, '0');
const HEAD = /^\[?(\d{1,4})\s?[/.\-]\s?(\d{1,2})\s?[/.\-]\s?(\d{1,4})[,،]?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s?([ap]\.?\s?m\.?|ص|م)?\]?\s?(?:[-–]\s)?(.*)$/i;
const SYSTEM = /(end-to-end encrypted|created (this )?group|created group|changed (the|this|their|to)|added|removed|joined|left$|security code|disappearing messages|pinned a message|you're now an admin|now an admin|started a call|Ende-zu-Ende|من طرف إلى طرف)/i;
const GONE = /^(this message was deleted|you deleted this message|null|diese nachricht wurde gelöscht|تم حذف هذه الرسالة|حذفت هذه الرسالة)\.?$/i, MEDIA = /^<?(media omitted|medien ausgeschlossen|تم استبعاد الوسائط|(image|video|audio|sticker|gif|document|contact card) omitted)>?$/i, CALL = /^(missed )?(voice|video) call\b/i;

/** The text of an exported chat → { msgs, order, asks, senders, first, last } or null when it isn't one.
 *  order: 'dmy' | 'mdy' | 'ymd'. asks: true when day and month can't be told apart; then `sample` shows both readings. */
export function parse(text, { order = '', now = new Date() } = {}) {
  const lines = String(text || '').replace(MARKS, '').replace(/[\u202f\u00a0]/g, ' ').split(/\r?\n/), rows = [];
  for (const line of lines) {
    const m = HEAD.exec(/^\D{0,2}[\d٠-٩۰-۹]/.test(line) ? asciiDigits(line) : '');
    if (m && (m[1].length === 4 || m[3].length >= 2) && +m[4] < 24 && +m[5] < 60) rows.push({ m, body: line.slice(line.length - m[8].length) });
    else if (rows.length) rows[rows.length - 1].body += '\n' + line;
  }
  if (rows.length < 2) return null; const guess = orderOf(rows, now), ord = order || guess.order, msgs = [];
  for (const { m, body } of rows) {
    const [a, b, c] = [m[1], m[2], m[3]].map(Number), [y, mo, d] = ord === 'ymd' ? [a, b, c] : ord === 'mdy' ? [c, a, b] : [c, b, a]; let h = +m[4]; const ap = (m[7] || '').toLowerCase().replace(/[.\s]/g, '');
    if (ap === 'pm' || ap === 'م') { if (h < 12) h += 12; } else if ((ap === 'am' || ap === 'ص') && h === 12) h = 0;
    const at = new Date(y < 100 ? 2000 + y : y, mo - 1, d, h, +m[5], +(m[6] || 0)); if (at.getMonth() !== mo - 1) continue;
    const s = /^([^:\n]{1,70}?):\s([\s\S]*)$/.exec(body) || /^([^:\n]{1,70}?):$/.exec(body);
    if (!s || (SYSTEM.test(s[1]) && /["“”]|\b(changed|added|created)\b/.test(s[1]))) { msgs.push({ at, who: '', text: body.trim(), kind: 'system' }); continue; }
    msgs.push(kindOf({ at, who: s[1].replace(/^~\s*/, '').trim(), text: (s[2] || '').trim() }));
  }
  const senders = new Map(); for (const x of msgs) if (x.who) senders.set(x.who, (senders.get(x.who) || 0) + 1);
  if (!senders.size) return null; return { msgs, order: ord, asks: !order && guess.asks, sample: guess.sample, senders: [...senders.keys()], first: msgs[0].at, last: msgs[msgs.length - 1].at };
}
function kindOf(x) {
  let t = x.text.replace(/\s*<(this message was edited|diese nachricht wurde bearbeitet|تم تعديل هذه الرسالة)>\s*$/i, '').trim(), kind = 'text', poll = null;
  if (!t || GONE.test(t)) kind = 'deleted'; else if (MEDIA.test(t)) kind = 'media'; else if (CALL.test(t)) kind = 'call';
  else if (/\((file attached|Datei angehängt|الملف مرفق)\)/i.test(t)) { const r = t.split('\n').slice(1).join('\n').trim(); if (r) t = r; else kind = 'media'; }   // a picture with words: the words count
  else if (/^POLL:/i.test(t)) { const l = t.split('\n').map(v => v.trim()).filter(Boolean), q = l.find((v, i) => i && !/^OPTION:/i.test(v)) || l[0].replace(/^POLL:\s*/i, ''); kind = 'poll'; poll = { q, options: l.filter(v => /^OPTION:/i.test(v)).map(v => { const m = /^OPTION:\s*(.*?)(?:\s*\((\d+)[^)]*\))?$/i.exec(v); return { t: m[1].trim(), votes: +(m[2] || 0) }; }) }; }
  return { ...x, text: t, kind, ...(poll ? { poll } : {}) };
}
/** Day first or month first? Told by numbers over 12, then by which reading runs forward in time and not into the future. */
function orderOf(rows, now) {
  const n = rows.map(r => [+r.m[1], +r.m[2], +r.m[3]]); if (rows[0].m[1].length === 4) return { order: 'ymd', asks: false };
  const a = n.filter(x => x[0] > 12).length, b = n.filter(x => x[1] > 12).length; if (a !== b) return { order: a > b ? 'dmy' : 'mdy', asks: false };
  const read = (o) => n.map(([p, q, y]) => new Date(y < 100 ? 2000 + y : y, (o === 'mdy' ? p : q) - 1, o === 'mdy' ? q : p)), bad = (o) => { const d = read(o); let k = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[i - 1]) k++; return k + d.filter(x => x > addDays(now, 1)).length; };
  const x = bad('dmy'), y = bad('mdy'), last = n[n.length - 1]; if (x !== y) return { order: x < y ? 'dmy' : 'mdy', asks: false };
  return { order: 'dmy', asks: last.length > 0 && n.some(([p, q]) => p !== q), sample: { dmy: read('dmy')[n.length - 1], mdy: read('mdy')[n.length - 1] } };
}

// ───────────── a day in words, seen from the day of the message
const DAYS = [['sunday', 'sun', 'sonntag', 'الاحد', 'الأحد'], ['monday', 'mon', 'montag', 'الاثنين', 'الإثنين'], ['tuesday', 'tues?', 'dienstag', 'الثلاثاء', 'الثلاثا'], ['wednesday', 'wed', 'mittwoch', 'الاربعاء', 'الأربعاء'], ['thursday', 'thur?s?', 'donnerstag', 'الخميس'], ['friday', 'fri', 'freitag', 'الجمعة', 'الجمعه'], ['saturday', 'sat', 'samstag', 'السبت']];
const MONTHS = [['jan(?:uary)?', 'januar', 'يناير'], ['feb(?:ruary)?', 'februar', 'فبراير'], ['mar(?:ch)?', 'märz', 'مارس'], ['apr(?:il)?', 'أبريل', 'ابريل'], ['may', 'mai', 'مايو'], ['june?', 'juni', 'يونيو'], ['july?', 'juli', 'يوليو'], ['aug(?:ust)?', 'أغسطس', 'اغسطس'], ['sept?(?:ember)?', 'سبتمبر'], ['oct(?:ober)?', 'oktober', 'أكتوبر', 'اكتوبر'], ['nov(?:ember)?', 'نوفمبر'], ['dec(?:ember)?', 'dezember', 'ديسمبر']];
const B = '(?<![\\p{L}\\p{N}])', E = '(?![\\p{L}\\p{N}])', re = (src, f = 'iu') => new RegExp(B + '(?:' + src + ')' + E, f), DAY_LIST = DAYS.map(l => re(l.join('|'))), MON = MONTHS.map(l => l.join('|')), ALLMON = MON.join('|');
export const DAY_RE = DAY_LIST;
const DM = re(`(\\d{1,2})(?:st|nd|rd|th|\\.)?\\s*(?:of\\s+)?(${ALLMON})\\.?,?\\s*(\\d{4})?`), MD = re(`(${ALLMON})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})?`);
const TODAY = re('today|tonight|this (?:evening|afternoon|morning)|heute|اليوم|الليلة|الليله'), TOMORROW = re('tomorrow|tmrw?|tmw|2moro|morgen|بكرة|بكره|بكرا|غدا|غداً'), AFTER = re('day after tomorrow|übermorgen|بعد بكرة|بعد بكره|بعد غد'), PAST = re('yesterday|last (?:night|week|month|year|time|\\p{L}+day)|gestern|letzte\\p{L}*|أمس|امس|مبارح');
/** The pieces of a line that say when, longest first: cut out by line.js. */
export const BITS = [AFTER, new RegExp(`(?:(?<=\\s)(?:on|am|den|the|يوم)\\s+)?${DM.source}`, 'iu'), new RegExp(`(?:(?<=\\s)on\\s+)?${MD.source}`, 'iu'), TOMORROW, /(?<=\s)(?:um\s+)?\d{1,2}(?:[:.]\d{2})?\s*uhr(?![\p{L}])/iu, /(?<=\s)(?:at|by|around|um|@|الساعة|الساعه)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\b\.?|مساءً?|صباحاً?|م|ص)?(?=[\s,.]|$)/iu, /(?<![\d/.:])\d{1,2}(?::\d{2})?\s*[ap]\.?m\b\.?/iu, /(?<![\d/.:])\d{1,2}:\d{2}(?![\d:])/u, /(?:(?<=\s)on\s+)?(?<![\d/.:])\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?(?![\d/:])/u, re('in \\d{1,2} days?|in \\d{1,2} tagen|بعد \\d{1,2} (?:يوم|ايام|أيام)'), ...DAY_RE.map(r => new RegExp(`(?:(?<=\\s)(?:on|am|this|next|last|nächsten?|letzten?|يوم)\\s+)*${r.source}(?:\\s+(?:evening|night|morning|afternoon|abend|القادم|الجاي))?`, 'iu')), TODAY];
const monthOf = (w) => MON.findIndex(x => new RegExp(`^(?:${x})$`, 'iu').test(w));
/** → { date, start (minutes or null), sure } or null. */
export function whenIn(text, base) {
  const t = asciiDigits(text), b = startOfDay(base), near = (y, m, d) => { let x = new Date(y || b.getFullYear(), m, d); if (x.getMonth() !== m) return null; if (!y && x < addDays(b, -60)) x = new Date(b.getFullYear() + 1, m, d); return x; }; let date = null, sure = true, m;
  if (AFTER.test(t)) date = addDays(b, 2); else if (TOMORROW.test(t)) date = addDays(b, 1);
  else if ((m = DM.exec(t))) date = near(+m[3] || 0, monthOf(m[2]), +m[1]); else if ((m = MD.exec(t)) && !/^(may|mar|sun|sat)$/.test(m[1])) date = near(+m[3] || 0, monthOf(m[1]), +m[2]);
  else if ((m = /(?<![\d/.:])(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?(?![\d/:])/.exec(t)) && +m[1] && +m[2] && (+m[1] <= 31 && +m[2] <= 12 || +m[1] <= 12 && +m[2] <= 31) && !/(?:€|\$|sar|usd|kg|km|%)/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 5))) { const dm = +m[2] <= 12; date = near(m[3] ? +m[3] < 100 ? 2000 + +m[3] : +m[3] : 0, (dm ? +m[2] : +m[1]) - 1, dm ? +m[1] : +m[2]); sure = +m[1] > 12 || +m[2] > 12; }
  else if ((m = re('in (\\d{1,2}) days?|in (\\d{1,2}) tagen|بعد (\\d{1,2}) (?:يوم|ايام|أيام)').exec(t))) date = addDays(b, +(m[1] || m[2] || m[3]));
  else { const i = DAY_RE.findIndex(r => r.test(t)); if (i >= 0) { const n = (i - b.getDay() + 7) % 7; date = addDays(b, n || 7); sure = !re('next|nächst\\p{L}*|القادم|القادمة|الجاي|الجاية').test(t); } else if (TODAY.test(t)) date = b; }
  if (!date) return null; return { date: keyOf(date), start: timeIn(t), sure };
}
function timeIn(t) {
  let m = /(?<![\d/.:])(\d{1,2})[:.](\d{2})\s*([ap])?\.?m?\b/i.exec(t) || /(?<![\d/.:])(\d{1,2})()\s*([ap])\.?m\b/i.exec(t); const eve = re('tonight|evening|dinner|movie|cinema|night|عشاء|الليلة|مساء|abend|abendessen|kino').test(t); let h, min = 0;
  if (m) { h = +m[1]; min = +(m[2] || 0); if (m[3] && /p/i.test(m[3]) && h < 12) h += 12; else if (m[3] && /a/i.test(m[3]) && h === 12) h = 0; else if (!m[3] && h > 0 && h < 12 && (h < 8 || eve)) h += 12; }
  else if ((m = /(?:\bat|\bby|\baround|@|\bum|الساعة|الساعه)\s*(\d{1,2})(?![\d:./%])(?!\s*(?:th|st|nd|rd|people|sar|km|min))/i.exec(t))) { h = +m[1]; if (h > 0 && h < 12 && (h < 8 || eve || /[مليل]{3,}|مساء/.test(t))) h += 12; }
  return h == null || h > 23 || min > 59 ? null : h * 60 + min;
}

// ───────────── what may be worth keeping
// never suggested: health, money, family trouble, patients, secrets. A line with one of these words is not looked at at all
const HANDSOFF = re('doctor|hospital|clinic|surg\\p{L}*|operation|sick|ill|illness|fever|pain|cancer|diabet\\p{L}*|pregnan\\p{L}*|miscarr\\p{L}*|pills?|medic\\p{L}*|allerg\\p{L}*|depress\\p{L}*|anxi\\p{L}*|therap\\p{L}*|suicid\\p{L}*|diagnos\\p{L}*|died|dead|death|funeral|passed away|divorc\\p{L}*|broke up|break ?up|cheat\\p{L}*|loans?|debts?|salary|salaries|rent|owes?|sar|riyals?|dollars?|bank|iban|transfer\\p{L}*|passwords?|otp|pin|code|visa|iqama|passport|arrest\\p{L}*|police|court|patients?|pts?|mrn|triage|icu|gcs|admitted|discharged?|مستشفى|مريض|مريضة|المريض|المريضة|عملية|دواء|حامل|طلاق|وفاة|توفى|توفي|توفت|راتب|راتبي|سلف|تحويل|حول|بنك|ريال|كلمة السر|جواز|تأشيرة|إقامة|krank\\p{L}*|arzt\\p{L}*|schwanger|geld|gehalt|schulden|gestorben|scheidung|passwort')
  , ACTS = [['dinner', 'Dinner', 'food'], ['lunch', 'Lunch', 'food'], ['breakfast', 'Breakfast', 'food'], ['brunch', 'Brunch', 'food'], ['iftar', 'Iftar', 'food'], ['suhoor|suhur|sahoor', 'Suhoor', 'food'], ['coffee|café|cafe', 'Coffee', 'food'], ['game night|board games?', 'Game night', 'activity'], ['movies?|cinema', 'Cinema', 'activity'], ['padel|paddle', 'Padel', 'activity'], ['football|soccer', 'Football', 'activity'], ['basketball', 'Basketball', 'activity'], ['bowling', 'Bowling', 'activity'], ['kart(?:s|ing)', 'Karting', 'activity'], ['hik(?:e|ing)', 'Hike', 'activity'], ['gym', 'Gym', 'activity'], ['picnic', 'Picnic', 'activity'], ['camp(?:ing)?|kashta', 'Camping', 'trip'], ['desert', 'Desert trip', 'trip'], ['road ?trip|trip|travel together', 'Trip', 'trip'], ['beach', 'Beach', 'trip'], ['concert', 'Concert', 'activity'], ['wedding', 'Wedding', 'activity'], ['birthday (?:party|dinner)', 'Birthday party', 'activity'], ['part(?:y|ies)', 'Party', 'activity'], ['gathering|get[- ]?together', 'Gathering', 'activity'], ['book club', 'Book club', 'activity'], ['meeting|besprechung|اجتماع', 'Meeting', 'activity'],
    ['عشاء|عشا|نتعشى|abendessen', 'Dinner', 'food'], ['غداء|نتغدى|mittagessen', 'Lunch', 'food'], ['فطور|نفطر|frühstück\\p{L}*', 'Breakfast', 'food'], ['قهوة|قهوه|kaffee', 'Coffee', 'food'], ['سينما|فيلم|فلم|kino', 'Cinema', 'activity'], ['بادل', 'Padel', 'activity'], ['كورة|كوره|fußball', 'Football', 'activity'], ['كشتة|كشته|تخييم|zelten', 'Camping', 'trip'], ['رحلة|رحله|سفرة|ausflug', 'Trip', 'trip'], ['حفلة|حفله|عزومة|عزومه|feier|party', 'Party', 'activity'], ['زواج|عرس|hochzeit', 'Wedding', 'activity'], ['طلعة|طلعه|نطلع|نتقابل|نتلاقى|نلتقي|meet(?: ?up)?|hang ?out|catch up|see (?:you|u|each other)|treffen|sehen uns', 'Meet up', 'activity']].map(([r, w, k]) => [re(r), w, k])
  , WANT = re("let'?s|lets|we should|we have to|we need to|we must|shall we|wanna|want to|when are we|when will we|how about|would you like|lass uns|wir sollten|wir müssen|wollen wir|خلينا|خلنا|لازم|نبغى|نبي|ودي|يلا|وش رايك|ايش رايك|إيش رأيك"), NOPE = re("can'?t (?:make it|come|do)|cancel(?:led|ed)?|postpon\\p{L}*|not coming|won'?t make|لن|ما اقدر|ما أقدر|الغي\\p{L}*|abgesagt|verschoben"), YES = re("yes|yeah|yep|yup|sure|ok(?:ay|ie)?|deal|perfect|great|done|see you|in ?sha ?allah|inshallah|تمام|اوكي|أوكي|ان شاء الله|إن شاء الله|اكيد|أكيد|ايوه|نعم|ja|klar|gerne|passt|super");
const WISH = /\b(?:happy\s+(?:birth\s?day|b-?day|bday)|hbd|many happy returns)\b|(?:herzlichen glückwunsch|alles (?:gute|liebe))\s+zum geburtstag|عيد ميلاد سعيد|عيد ميلادك|ميلاد سعيد/iu, BELATED = /belated|late|sorry|missed|nachträglich|متأخر/i, MINE = /\bmy (?:birth\s?day|b-?day|bday)\b|عيد ميلادي|(?:mein geburtstag|ich habe .{0,12}geburtstag)/iu;
const EVENTS = [[re("(?:final )?exams?|midterms?|quiz|prüfung|klausur|اختبار|امتحان"), 'How did the exam go?'], [re('(?:job )?interview|vorstellungsgespräch|مقابلة'), 'How did the interview go?'], [re('presentation|präsentation|عرض تقديمي'), 'How did the presentation go?'], [re('thesis|viva|defen[cs]e'), 'How did the defence go?'], [re('driving test|führerschein'), 'How did the driving test go?'], [re('flight|vacation|holidays?|travell?ing|urlaub|سفر|مسافر\\p{L}*'), 'How was the trip?'], [re('moving (?:house|home|out|in|to)|new (?:flat|apartment|place|house)|umzug|بيت جديد|شقة جديدة'), 'How is the new place?'], [re('new job|first day at|neuer job|وظيفة جديدة|دوام جديد'), 'How is the new job?'], [re('graduat\\p{L}*|abschluss|تخرج\\p{L}*'), 'How was the graduation?']], OWN = re("i'?ve|i have|i am|i'?m|my|i got|i start|ich|mein\\p{L}*|عندي|انا|أنا|عندنا");
const NOTHING = /^(it|its|it's|that|this|these|those|you|u|ya|him|her|them|they|he|she|me|us|how|when|what|why|the way|to (?:see|know|hear|say|be|think)|your|ur|my|his|their|when|so|both|all|everything|nothing|one|some|a lot|being|having)\b/i;
const LIKE = /\bi\s+(?:really |absolutely |just |also |honestly |do )*(love|adore|enjoy|like|hate|can'?t stand|don'?t like|dislike)\s+([^.!?\n,;()"“”]{3,60})/i, FAV = /\bmy (?:all[- ]time )?favou?rite ([\p{L} ]{3,24}?) (?:is|are|was)\s+([^.!?\n,;()]{2,60})/iu, NOW = /\bi(?:'m| am|ve started| started|'ve started)\s+(learning|studying|reading|playing|watching|training for|taking up|practicing|practising)\s+([^.!?\n,;()"“”]{2,50})/i, EAT = /\bi (?:don'?t|do not|never|can'?t) eat ([\p{L} ]{3,30})/iu, VEG = /\bi(?:'m| am)(?: a)? (vegetarian|vegan)\b/i, ARLIKE = /(?<!\p{L})(?:انا |أنا )?(ما )?(?:احب|أحب|اعشق|أعشق)\s+([\p{L} ]{3,40})/u;
const MEDIA_KIND = [[/movies?|films?|cinema|imdb|letterboxd|فيلم|فلم/iu, 'movie'], [/anime|crunchyroll|myanimelist|انمي|أنمي/iu, 'anime'], [/manga/i, 'manga'], [/series|season|episodes?|show|netflix|مسلسل|serie/iu, 'show'], [/games?|steam|playstation|switch|لعبة|spiel/iu, 'game'], [/novel|books?|goodreads|كتاب|رواية|buch/iu, 'book'], [/album|songs?|spotify|podcast|اغنية|أغنية/iu, 'album']];
const VERB = [[/(?:^|\b)(?:watch|see|finish(?:ed)? watching)\b|شوف|تفرج|schau/iu, 'movie'], [/\bread\b|اقرأ|اقرا|\blies\b/iu, 'book'], [/\bplay\b|العب/iu, 'game'], [/\blisten to\b|اسمع|\bhör/iu, 'album']], TELL = /\b(?:you|u|ya|y'all|we)(?:'ve| have| should| must| need| gotta| got| both| all| really| guys)*\s*(?:got )?(?:to |gotta )?(?:watch|read|play|check(?: out)?|try|see|listen)\b|\b(?:recommend(?:ed|s|ation)?|must[- ](?:watch|read|play)|you(?:'d| would| will|'ll) (?:love|like|enjoy))\b|^(?:watch|read|play|listen to|check out)\s+(?=["“«A-Z])|أنصحك|انصحك|لازم (?:تشوف|تقرا|تقرأ|تلعب)|empfehl|musst du (?:sehen|lesen|spielen)/iu;
const QUOTED = /[“"«„]([^”"»“\n]{2,70})[”"»“]/u, TITLE = /(?:watch(?:ing)?|read(?:ing)?|play(?:ing)?|see|listen to|check out|try|recommend(?:ed)?|called|named|is)\s+(?:the (?:movie|film|book|novel|game|series|show|anime|manga|album) |a (?:movie|book|game|show) called )?((?:\p{Lu}|\d)[\p{L}\p{N}'’&:-]*(?:\s+(?:(?:\p{Lu}|\d)[\p{L}\p{N}'’&:-]*|of|the|and|a|an|in|on|to|for|with|at|no|wa|de|la|von|der|die|das|und)(?=\s|$|[.,!?]))*)/u, SMALL = /\s+(of|the|and|a|an|in|on|to|for|with|at|no|wa|de|la|von|der|die|das|und)$/i;
const LINK = /https?:\/\/[^\s<>"]+/gi, SITE = [[/letterboxd\.com\/film\/([\w-]+)/i, 'movie'], [/goodreads\.com\/book\/show\/\d+[.-]([\w-]+)/i, 'book'], [/store\.steampowered\.com\/app\/\d+\/([\w-]+)/i, 'game'], [/myanimelist\.net\/anime\/\d+\/([\w-]+)/i, 'anime'], [/myanimelist\.net\/manga\/\d+\/([\w-]+)/i, 'manga']];
const cap = (t) => t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t, tidy = (t) => t.replace(/\p{Extended_Pictographic}|[\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/\s+/g, ' ').replace(/\s*(?:\b(?:too|so much|a lot|very much|btw|lol|haha+|though|tho|actually|right now|these days|tbh|man|bro)\b\s*)+$/i, '').replace(/[\s,;:–-]+$/, '').trim(), short = (t) => tidy(t).slice(0, 150);
const phoneLike = (n) => /^\+?[\d\s()-]{8,}$/.test(asciiDigits(n));

/** The activity a text names → { what, kind } or null. */
export const actOf = (t) => { for (const [r, w, k] of ACTS) if (r.test(t)) return { what: w, kind: k }; return null; };
/** Messages → { items, polls, links, group, other }. me: which sender is you. names: your people (so a wish in a group finds its person). */
export function find(chat, { me = '', group = null, now = new Date(), known = () => '', title = '' } = {}) {
  const all = chat.msgs.filter(m => m.who && !['deleted', 'media'].includes(m.kind)), others = chat.senders.filter(s => s !== me), isGroup = group ?? others.length > 1, items = [], today = keyOf(now), mine = (m) => m.who === me, src = (m) => short(m.text.replace(LINK, '').trim()) || '', key = (m) => keyOf(m.at);
  const who = (n) => ({ who: n, ...(phoneLike(n) ? { phone: n } : {}) }), add = (x) => { items.push(x); return x; }, ok = (m) => m.kind === 'text' && m.text.length < 700 && !HANDSOFF.test(m.text), ago = (d) => keyOf(addDays(startOfDay(now), -d)), ours = (n) => !isGroup || !!known(n);   // in a group only your own people get a record
  // last in touch: the newest line you both could read
  if (!isGroup && others[0]) { const l = [...chat.msgs].reverse().find(m => m.who); if (l && key(l) <= today) add({ type: 'contact', ...who(others[0]), date: key(l), how: l.kind === 'call' && !/^missed/i.test(l.text) ? 'call' : 'message' }); }
  // birthdays
  const wishes = new Map(), wish = (n, m, sure) => { const k = nk(n) || n, e = wishes.get(k) || { n, days: new Map(), m, sure: false }; const md = key(m).slice(5), y = e.days.get(md) || { years: new Set(), from: new Set() }; y.years.add(key(m).slice(0, 4)); y.from.add(m.who); e.days.set(md, y); e.sure ||= sure; e.m = m; wishes.set(k, e); };
  for (const m of all) {
    if (m.kind !== 'text') continue;
    if (MINE.test(m.text) && !mine(m) && ours(m.who)) { const w = whenIn(m.text, m.at); if (w) add({ type: 'birthday', ...who(m.who), date: w.date.slice(5), src: src(m), sure: w.sure }); continue; }
    if (!WISH.test(m.text) || BELATED.test(m.text) || m.text.length > 400) continue;
    if (!isGroup) { if (mine(m) && others[0]) wish(others[0], m, false); continue; }
    const after = tidy(m.text.replace(WISH, '\u0001').split('\u0001')[1] || '').replace(/^[\s,!.@]+(?:to |dear |my )*/i, ''), w = after.split(/[\s,!.]+/).filter(Boolean); for (const n of [w.slice(0, 3).join(' '), w.slice(0, 2).join(' '), w[0]]) if (n && known(n)) { wish(n, m, false); break; }
  }
  for (const e of wishes.values()) { const [md, v] = [...e.days].sort((a, b) => b[1].years.size - a[1].years.size || b[1].from.size - a[1].from.size)[0]; if (!items.some(i => i.type === 'birthday' && nk(i.who) === nk(e.n))) add({ type: 'birthday', ...who(e.n), date: md, src: src(e.m), sure: v.years.size > 1 || v.from.size > 2 }); }
  // plans: with a day still ahead, or without one and not long ago
  const act = actOf, where = (t) => { const m = /\b(?:at|in)\s+((?:the\s+)?\p{Lu}[\p{L}\p{N}'’&-]*(?:\s+\p{Lu}[\p{L}\p{N}'’&-]*){0,3})/u.exec(t); return m && !DAY_RE.some(r => r.test(m[1])) && !new RegExp(`^(?:${ALLMON})\\b`, 'iu').test(m[1]) ? m[1] : ''; }, plans = new Map(), withs = (m) => isGroup ? (mine(m) || !known(m.who) ? [] : [m.who]) : [others[0]].filter(Boolean);
  all.forEach((m, i) => {
    if (!ok(m) || PAST.test(m.text)) return; const a = act(m.text), w = a && whenIn(m.text, m.at), next = all.slice(i + 1, i + 12).filter(x => +x.at - +m.at < 864e5);
    if (a && w && w.date >= today && w.date <= keyOf(addDays(now, 400))) { const no = all.slice(i + 1, i + 60).some(x => key(x) <= w.date && NOPE.test(x.text)), yes = next.some(x => x.who !== m.who && YES.test(x.text)), k = `${w.date}`, had = plans.get(k); plans.set(k, { type: 'plan', who: [...new Set([...(had?.who || []), ...withs(m)])], what: a.what === 'Meet up' && had ? had.what : a.what, kind: a.kind, date: w.date, time: w.start != null ? `${pad(Math.floor(w.start / 60))}:${pad(w.start % 60)}` : had?.time || '', where: where(m.text) || had?.where || '', src: src(m), sure: w.sure && yes && !no }); }
    else if (a && !w && a.what !== 'Meeting' && WANT.test(m.text) && key(m) >= ago(90) && !plans.has(a.what)) plans.set(a.what, { type: 'plan', who: withs(m), what: a.what, kind: a.kind, where: where(m.text), src: src(m), sure: false });
  });
  const dated = [...plans.values()].filter(p => p.date).sort((a, b) => a.date.localeCompare(b.date)), open = [...plans.values()].filter(p => !p.date && !dated.some(d => d.what === p.what)).slice(-5); for (const p of [...dated, ...open]) if (p.what !== 'Meet up' || p.date) add(p);
  // things to ask, things to know: only what someone said about themselves
  const asked = new Set(), facts = new Set(), fact = (m, text, x = {}) => { const t = cap(tidy(text)), k = `${m.who} ${nk(t)}`; if (t.length < 6 || facts.has(k)) return; facts.add(k); add({ type: 'fact', ...who(m.who), text: t, date: key(m), src: src(m), sure: false, ...x }); };
  for (const m of [...all].reverse()) {
    if (mine(m) || !ok(m) || !ours(m.who)) continue; const t = m.text; let r;
    if (key(m) >= ago(45) && OWN.test(t) && !/\?\s*$/.test(t)) for (const [rx, q] of EVENTS) if (rx.test(t) && !asked.has(m.who + q)) { const w = whenIn(t, m.at); asked.add(m.who + q); if (!w || w.date >= ago(14)) add({ type: 'ask', ...who(m.who), text: q, due: w && w.date > today ? w.date : '', src: src(m), sure: !!w && w.sure }); break; }
    if ((r = VEG.exec(t))) add({ type: 'food', ...who(m.who), text: cap(r[1].toLowerCase()), src: src(m), sure: true }); else if ((r = EAT.exec(t)) && !NOTHING.test(r[1])) add({ type: 'food', ...who(m.who), text: `No ${tidy(r[1]).replace(/^(any|the)\s+/i, '')}`, src: src(m), sure: false });
    if ((r = FAV.exec(t))) fact(m, `Favourite ${r[1].trim().toLowerCase()}: ${r[2]}`, { sure: true });
    else if ((r = NOW.exec(t)) && !NOTHING.test(r[2])) fact(m, `${r[1]} ${r[2]}`, { temp: true });
    else if ((r = LIKE.exec(t)) && !NOTHING.test(r[2].trim()) && r[2].trim().split(/\s+/).length <= 7) { const v = r[1].toLowerCase(), no = /hate|stand|don|dislike/.test(v); fact(m, `${no ? 'Does not like' : 'Likes'} ${r[2]}`); }
    else if ((r = ARLIKE.exec(t)) && r[2].trim().split(/\s+/).length <= 4 && !/^(ان|أن|اقول|لك|فيك|كذا)/.test(r[2])) fact(m, `${r[1] ? 'Does not like' : 'Likes'} ${r[2]}`);
  }
  // what someone told you to watch, read or play
  const seen = new Set(), links = [];
  for (const m of [...all].reverse()) {
    if (m.kind !== 'text') continue; const urls = m.text.match(LINK) || [], bare = m.text.replace(LINK, ' ').trim(); for (const u of urls) { const url = u.replace(/[).,!?]+$/, ''); if (!links.some(l => l.url === url)) links.push({ url, who: m.who, date: key(m) }); }
    if (mine(m) || HANDSOFF.test(bare)) continue; let title = '', kind = '', url = '', sure = false;
    for (const u of urls) for (const [r, k] of SITE) { const x = r.exec(u); if (x && !title) { title = x[1].replace(/[_-]+/g, ' ').trim(); if (title === title.toLowerCase()) title = title.replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()); kind = k; url = u; sure = true; } }
    if (!title && TELL.test(bare)) { const q = QUOTED.exec(bare), t = q ? null : TITLE.exec(bare); title = q ? q[1] : t ? t[1].replace(/\s+(?:on|in|at)\s+(?:the\s+)?(?:Switch|Steam|Netflix|PlayStation|PS\d|PC|Prime|Xbox|Spotify|Shahid|Apple|HBO|Disney|Hulu|YouTube|Crunchyroll|Kindle|Audible|Friday|Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday)\b.*$/, '').replace(SMALL, '').replace(SMALL, '') : ''; sure = !!q; if (/^(I|We|You|It|This|That|The|My|And|But|Also)$/.test(title)) title = ''; kind = (MEDIA_KIND.find(([r]) => r.test(bare + urls.join(' '))) || VERB.find(([r]) => r.test(bare)) || [])[1] || ''; if (!kind) title = ''; url = urls[0] || ''; }
    title = tidy(title); const k = nk(title); if (!k || k.length < 2 || seen.has(k)) continue; seen.add(k); add({ type: 'rec', who: ours(m.who) ? m.who : [], title, kind, url, date: key(m), src: src(m), sure });
  }
  const polls = all.filter(m => m.kind === 'poll' && key(m) >= ago(120)).reverse().slice(0, 6).map(m => ({ ...m.poll, who: m.who, date: key(m) }));
  for (const p of polls) { const best = [...p.options].sort((a, b) => b.votes - a.votes)[0], w = best && best.votes && whenIn(best.t, new Date(p.date + 'T12:00')); if (w && w.date >= today && !items.some(i => i.type === 'plan' && i.date === w.date)) add({ type: 'plan', who: [], what: act(p.q)?.what || tidy(p.q).slice(0, 60), kind: act(p.q)?.kind || 'activity', date: w.date, time: w.start != null ? `${pad(Math.floor(w.start / 60))}:${pad(w.start % 60)}` : '', src: `${p.q} ${best.t}`, sure: false }); }
  return { items, polls, links: links.slice(0, 12), group: isGroup, other: isGroup ? '' : others[0] || title, mine: chat.senders.filter(s => s !== me && ours(s)) };
}
/** "WhatsApp Chat with Lea.txt" → "Lea": the other person or the group. */
export const nameFrom = (file) => { const m = /(?:chat (?:with|mit)|chat -|دردشة واتساب مع|محادثة واتساب مع)\s*(.+?)(?:\s*\(\d+\))?\.(?:txt|zip)$/i.exec(String(file || '').replace(/_/g, ' ')); return m ? m[1].trim() : ''; };
/** Which sender is you, when it can be told: the one who isn't the name of the chat, or one you said before. */
export function whoAmI(chat, { title = '', before = [] } = {}) { const b = chat.senders.find(s => before.includes(s)); if (b) return b; if (chat.senders.length === 2 && title) { const o = chat.senders.find(s => nk(s) === nk(title)); if (o) return chat.senders.find(s => s !== o); } return ''; }
