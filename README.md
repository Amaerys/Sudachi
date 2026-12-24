# Sudachi — Social & People (formerly Clementine)

The people app of the citrus family, split out of Citrus Maxima on 16/11/2026 as **Clementine** and renamed **Sudachi** on 26/11/2026 (the old media app called Sudachi becomes MyLibrary). Its brand is a social red, and its logo is a red citrus wheel with a heart at its core beside a smaller orange wheel from the family: you and a friend.

**The internal id is still `clementine`**: the Drive tag (`citrusApp = clementine`), status.json `app`, localStorage and IndexedDB keys and this repository's address. Changing them would orphan your data on every device and break Mandarin's Call/WhatsApp buttons and Citrus's panel, so they move only in a coordinated step across the apps.

Sudachi owns every contact card and everything social:

- **Today**: **Say hi** (one person, why now, and a first line that fits both rotas; one tap opens WhatsApp and counts as being in touch, with Undo), or your next plan when there is one; **Free with you** (the next day you really share free time, with faces); **Needs you** (at most three, one action each) only when something waits; **You and your people** (rings) only when there is something to show; the week. The **+** holds every way to add.
- **Free**: the who-is-free grid (people by days, three weeks) for everyone, family, colleagues or a group, a day sheet with everyone on one timeline, and **Find a day** for any mix of friends, family, colleagues and nurses.
- **People**: friends and family as rows. Tap one for their **profile**: reach them, when you are free together, their dates, gift ideas, money between you, notes, and everything you did together. Also: every colleague in the roster with their contact card, a birthdays-and-dates calendar (with **Get birthdays from Google**: reads the birthday and anniversary events Google Calendar makes from your Google Contacts, matches them to friends and colleagues, and saves what you tick), and saved groups. **Circles**: your people as rings of closeness (inner, close, friends, wider), each with its own keep-in-touch gap. **Trees**: a family tree that works out how anyone is related (aunt, first cousin once removed, sibling-in-law…), and a friend tree of who introduced whom and who knows whom. Profiles also hold their circle, life events (new job, a move, a baby, an exam… with a reminder to ask how it went), things to ask next time, how you met and food notes.
- **Outings**: plans coming up, money (who owes whom from shared bills, settle up), your year (meet-ups per month, who you saw most, favourite spots), **your places** (every place you met people, ranked by your ratings, with who you go with), **stickers** and your weeks-in-a-row streak, the history, and calls and messages.
- **Plans**: time polls (picking a time creates the plan and the calendar event), the wishlist, and team treats. The tab appears once there is something in it (+ › More opens it before that).
- **Sheets that do the work**: plan a meet-up (one time → a plan on your calendar; several → a poll); an outing with who brings what and the bill split; a share card picture for WhatsApp; who is coming (going / maybe / can’t, with the food notes of who is invited); share my free time as text; log a call or message (it counts as being in touch).

## 1.19 (24/12/2026)
- **Also called**: other spellings and names of a person (Edit), shown on their page and found by the search, a typed line, a chat or a file. A file can put a name right (`now`): the same person keeps everything, and the old name stays as another spelling.

## 1.18 (24/12/2026)
- A file of people facts can say that somebody is not the person with the same first name (`apart: true` on a `person`), so Sudachi doesn't ask, and can hold a gift you already gave (type `gift`).

## 1.14 (23/12/2026)
- **The logo plays** when you press it (every fourth time: hide and seek), and **the name goes home** to Today (1.14.3). It keeps still when celebrations or movement are off.
- **Your story** with someone (on their page, or hold their face): what you did together, their big days, gifts and your photos, by year. Photos are made small, stay on your devices and in your own Drive (folder `photos`), and are never shown to other apps. They are not inside a downloaded backup file.
- **Plan my evening** (Today, the + sheet, or the key `e`): your real free hours between two shifts, who is free in them, and one idea with each, from your places, wishlist, MyLibrary and Zest. Something for yourself too. When you don't have somebody's hours, it offers to ask them (1.14.1).
- **Germany circle** (+ > More, then People > Germany): people who can help on the way, what each knows, what you want to ask them, and a first line in German. It starts empty.
- **Shifts you took for each other**, from Opus (2.28 or later, `swaps.json`): a line on their page, and a thank you when someone worked for you.

## 1.13 (23/12/2026)
- **Type it in one line** (the + sheet, the search, or the key `t`): "dinner with Annie tomorrow at 8, 120 SAR". It shows what it understood, asks when a name fits two people, and saves on your tap, with Undo. English, German and Arabic.
- Outings and calls typed in Citrus arrive here by themselves; when Sudachi can't tell who you meant, Today asks.
- The search in Citrus can open a person or an outing here (`?do=open&id=`).
- The sign-out button says that it signs you out of all your Citrus apps. A link or a shared chat is never lost to an update.

## 1.12 (23/12/2026)
- Drawn pictures in place of emojis on every screen, in the Seventies print of the family. Pick one as a face or for a group. The first lines Sudachi suggests for WhatsApp are plain words now.

## 1.11 (23/12/2026)
- 1.11.3 and 1.11.2: looks for a new version every time it starts, and never stays on the old one until the next start.
- 1.11.1: signing in is fixed. The button at the top says Sign in when you are signed out, one press opens Google and brings you back, and with the shared sign-in one app counts for all of them.
- Read a WhatsApp chat: export it without media and share it to Sudachi, or open the file under + > More. You get a list of plans, birthdays, tips and things to ask, and tick what to keep. It is read on the device, and the chat is not saved.
- Recommended to you, on Plans: books, films, games and music people told you about, ready for MyLibrary (`outbox.json`).

## 1.10 (23/12/2026)
- 1.10.1: Sudachi opens at once, also on weak signal, and an update takes over only when all of it has arrived. Settings > Diagnostics > Check for a new version.
- **People facts from a file** (People > + Add someone > From a file): birthdays, new people, last chats, likes, plans and recommendations, person by person, each with a tick and a pencil. Nothing is saved before Save, one press takes it all back, and the same file twice adds nothing twice.
- **For now:** a small thing about someone can end on a day. After that it moves to Earlier by itself.
- A plan without a day asks for one on Today, only when you are both free.

## 1.9 (23/12/2026)
- 1.9.1: your question for the weekly review opens with its saved text again.
- **Do together**, on everyone's page and in an invitation: a film, book or game from MyLibrary, a dish or a place from Zest, your own wishlist and places, matched to what you saved about them. Each says why, and food they avoid is left out. Settings > Customise > Arrange Today can put it on Today.
- **Know your people**, on People: ten cards from the small things you saved. No score, no reminder.

## 1.8 (23/12/2026)
- **Places on people's days**, in the same pictures and colours as Opus, and a friend on overtime is at work, not free (needs `overtime.json` from Opus; everything else works without it).
- **Hold a face** (or right click): call, WhatsApp, talked today, plan, log an outing, their page. Hold a day or a card's title too. Swipe or use ‹ › for the next day or week.
- **Your own Today**: fold a card at its orange corner, move it, take it off, add the grid or the birthdays (Arrange this screen). Folds, filters and views stay after a refresh.
- **Who is free, people by days**: three weeks that slide under the names, the best days marked, a press lights up the row and the column, groups as filters.
- **Less text**: explanations wait behind a "?".

## 1.7 (23/12/2026)
- **A call in two taps**: + shows the faces, last seen first; a tap logs it for today, with Undo.
- **An outing without typing**: what you usually do and where are chips; Save stays in view.
- A fact added on someone's page appears where you are, the page no longer jumps to the top.
- **Restoring a backup brings everything back**: life events, things to ask, family links, facts and reviews used to be left out.
- Opens in under 2 seconds on weak signal; Google being away is a small Reconnect, not a banner, and no longer swallows clicks; the phone keyboard no longer covers Save.

## 1.5 (23/12/2026)
- **Nobody is "overdue"**: an empty log is not a debt, and long gaps are said in plain words ("in touch 5 weeks ago"). `hello.js` picks who to write to and drafts the line from the rota (pure, no AI, no network; it never uses the word no ER doctor says about a shift).
- **True free time**: the evening between two long day shifts is for rest (Settings › Your day can change it), and a day the rota does not cover is "rota not in Opus yet", never a day off.
- `status.json` gains `dates` (birthdays and saved dates, first names only, up to 400 days) and `extra.hello`; the overdue list and count are gone, and what you want to ask someone and staff numbers no longer go in it.
- Offline opening fixed (Cloudflare redirects /index.html, so only `./` is cached); a contact shared to Sudachi never leaves the phone in the address; "Erase this device" clears both copies.

## 1.4 (26/11/2026)
- **The family cloud model** (claude/cloud-model.md, after Sudachi-the-library 1.4 and Zest 1.0): IndexedDB with two alternating copies on the device, tabs told of saves, one tab syncs at a time; Drive as a core `state.json` (settings, tombstones, **friends and contacts, where Mandarin reads them**) plus 8 part files, so one edit uploads one small file; deadlines on every request, retries at 30 s / 2 / 5 / 15 min, a stop that asks before a mass delete from another device, damaged files set aside; a plain **Your data** card opens Settings. “Not on Drive yet” survives a reload.
- **The signature**: the wheel logo (spins while syncing; the heart beats when you point at it), the corner fold on each screen's lead card, the fitted peel under titles, the pip on the active tab and today.
- **The people board** at 1600 px and up (the 27" monitor): next plan, who is free today, birthdays, money, quick actions, your streak.
- **Share to Sudachi** from any app (a maps link, a message, a contact): log an outing there, plan a meet-up, add to the wishlist, add a person, or save something to ask.
- **Arabic** next to English for invites and “Share my free time” (English / عربي / Both).
- **Apps working together**: what you bring to plans this week is published as `extra.supplies.need` for Zest's list, and Zest's `extra.shopping.bought` ticks it off (Sudachi changes only its own data).
- System Back steps back inside the app; the Steam Deck controller works (A, B, D-pad, L/R); animations pause after 20 s idle; nothing smaller than 12 px.

## How it fits with the other apps

One Google Drive tree for every app (see `HUB.md` in Citrus). Clementine finds every folder by its `citrusApp` tag (claude/drive-layout.md), so Citrus can move them into `Citrus/…`; today its own is `My Apps/hub/clementine/`, later `Citrus/Life/People - Clementine/`. It writes only there:

| File | For | What is in it |
|---|---|---|
| `state.json` | Clementine on your other devices (and Mandarin's read-only contact buttons) | everything Clementine keeps (merged per record, newest edit wins) |
| `status.json` | Citrus (contract v2) | one-line summary, next meet-up, pending items (birthdays, outings to confirm, polls), birthday tasks offered to Citrus, `dates` for the phone’s calendar, metrics, deep links |
| `contacts.json` | Mandarin, Citrus | phone, WhatsApp, Snapchat, Instagram and nickname by rota key — never notes |
| `backups/state-YYYY-MM-DD.json` | you | one copy a day, newest 14, plus a copy before a migration or restore |

Clementine **reads** only `hub/mandarin/shifts.json` (your days, the roster by rota key, the GP legend) and, once, `hub/citrus/state.json` to bring friends, contact cards, outings, polls, the wishlist, treats and the Social timing over (with Undo).

Deep links: `…/Clementine/?from=citrus&do=today|free|find|invite|log|call|share|outings|birthdays|people|colleagues|groups|plans|poll|add`.

Faces: initials, an emoji, a character you build (shape, eyes, mouth, something on top — leaf, bow, cap, ghutra, hijab, crown, headphones, curls), or a photo (cropped and shrunk on the device, kept only in Clementine's own state.json), with a ring colour of your choice. Your own face shows on Today.

Look (synced): accent (clementine, peach, berry, lime, sky, grape), bubbly or classic shapes, comfy or compact, celebrations on or off.

Design: the citrus family's Manrope and Arcade / Clean / Paper interfaces, in Clementine's own palette (plum-ink, clementine, pith, leaf), Bricolage Grotesque for headings, and the segmented avatar ring (one hue per person).

## Development

Vanilla ES modules in `docs/`, no build step; GitHub Pages serves `/docs` from `main`.

```
bash test/all.sh      # every test; deploy only when it passes
sh scripts-bump.sh    # before each deploy: module list and cache name in the service worker
```

Browser tests use Playwright and an in-memory Google (`test/fake-google.mjs`), with made-up people in `test/fixture.mjs`. No real names, phone numbers or handles in the repo.
