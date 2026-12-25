# Sudachi (formerly Clementine): repair guide

## 1. What it is
The owner's people app: who to say hi to, who is free around the shifts, outings, birthdays, small facts, shared bills. Live at https://sudachi.citrusgrove.dev/ (Cloudflare Worker `sudachi`). Split from Citrus Maxima (Amaerys/citrus-maxima) on 16/11/2026 after Mandarin (now Opus), renamed on 26/11/2026: the screen says **Sudachi** (social red `#ff4d5e`, a red wheel with a heart and a small orange family wheel). The internal id stays `clementine` (Drive tag, status `app`, storage keys, packet names) until a coordinated rename across Citrus, Opus and the drive layout: changing it alone would orphan the data on every device. Another app, MyLibrary, still uses the id `sudachi`. Plain English in the UI, dates dd/mm/yyyy, metric. Vanilla ES modules, no build step, no dependencies, no AI or API calls. It works without Google.

## 2. Map of the code (`docs/` is the whole site)
- `index.html`: the shell and the theme before first paint. `css/app.css`: one long file, newest rules at the end win. `sw.js`: offline.
- `js/app.js`: start-up, tabs, `render()`, sync, calendar, sheets, search, Settings, backup and restore, `?do=` links, `VERSION`.
- `js/store.js`: the one state, the device copies, `sanitize`, `mergeStates`, `RECORD_MAPS`. `devstore.js`: IndexedDB. `store-alerts.js`: the "damaged copy" message.
- `js/google.js`: sign-in, Drive and Calendar. `cloudparts.js`: how the state is split into files. `backup-check.js`: what a restore lets in.
- `js/social.js`: friends, free time, outings, touches, birthdays, balances (pure). `hello.js`: who to write to and the first line (pure). `life.js`: circles, life events, things to ask, trees (pure). `extras.js`: polls, wishlist, treats (pure). `facts.js`: small facts, also from the journal (pure).
- `js/today-ui.js`: Today and its cards, Arrange Today. `grid-ui.js`: who is free, people × days. `social-ui.js`: Free, Outings, the day sheet, the + sheet, the outing sheet. `person-ui.js`: a person's page, log a call, settle up. `people-ui.js`: the People tab, birthdays. `life-ui.js`, `plans-ui.js`, `facts-ui.js`, `avatar.js`, `card.js`: their sheets.
- `js/menu.js`: what a hold or right click opens (a person, a colleague, a day). `hold.js`: holds and swipes. `hint.js`: the "?" (`hint`, `about`). `fold.js`: the folding corner. `keep.js`: which filter and view this device was on. `places.js`, `icons.js`: pictures and place colours, copied from Opus (change them there first). `shift-ui.js`: a shift as a picture and in words (`shiftPic`, `shiftWords`, `weekOf`).
- `js/together.js`: what you could do with someone, from MyLibrary, Zest, the wishlist and rated places (pure); `recall.js`: cards about your people (pure); `together-ui.js`: both on screen.
- `js/intake.js`: things from a file or a chat, matched to people and saved once (pure; shape: kind `sudachi-people`, version 1); `intake-ui.js`: the list to tick, Undo, and what someone recommended (`recsCard` on Plans).
- `js/evening.js`: the hours between two shifts (nine hours of rest before the next one), who is free, one idea each from `together.js`; it never says that a place is open. `evening-ui.js` is its sheet.
- `js/swaps.js`: Opus `swaps.json` (who took whose shift). Plain lines with a date, never a count or a balance, never published (also not through `extra.hello`).
- `js/photos.js`: the records are the collection `pics` (in LATE_MAPS, so an old version passes them on); the pictures are JPEGs in their own IndexedDB `clementine-photos` and one file each in `photos/` in Sudachi's Drive folder. They go up after the data, a few at a time, and a fault there never touches a save, a sync or a backup. A removed one leaves both places a day later. `story.js`, `story-ui.js`: your story with someone. Photos never go into status.json, the journal feed or the weekly packet.
- `js/germany-ui.js`: the Germany circle. No data of its own: a group with the id `germany`, facts `de-<friend>`, and asks. Nobody is put in it by the app.
- `js/line.js`: one typed line into an outing or a call, with plain rules (pure; dates and activities come from `chat.js`), and the same shape from Citrus's outbox (`fromCitrus`). A name that fits two people, or nobody, is a question and never a guess. `line-ui.js`: shows what was understood, asks, saves with Undo; items from Citrus have the id `cx-<id>`, so nothing comes in twice and a deleted one stays away; an item that comes only by link waits for a tap (contract: `handover/citrus-outbox-contract.md` in the family's shared notes). `extra.outbox.taken` in status.json is read off those records.
- `js/chat.js`: an exported WhatsApp chat into proposals, with plain rules (pure; every date order, 12 and 24 hours, Arabic digits, groups, polls); `zip.js`: only the chat text out of a big zip; `chat-ui.js`: asks the date order and which sender is you, then the list. The chat is never stored or sent. Health, money, family trouble and patients are never offered (`HANDSOFF`), and in a group only the user's own people get lines. Never count or rank who writes how much. Shared files arrive by POST in `sw.js` (`takeShare`), wait in the cache `clementine-shared` and are deleted when read.
- `js/logoplay.js`: the logo's little act and the name as the way home, made in the logo thread from one source: copy a new one over it, never edit it. It copies the `.mark` svg in `index.html` (twice: top bar and `.rail-brand`), so keep both the same.
- `js/seventies.js`: the family's drawings, made by one script in the drawn-art thread: copy a new one over it, never edit it. `js/art.js` puts them on screen: `h()` turns a piece of text that is one emoji into its drawing, and in a button also the emoji its words start with (a line icon from `icons.js` where there is one); elsewhere write `pw('🎂', 'Birthday')`. Emojis stay only as names in the code and in saved data. No emoji on any screen or in a suggested message (`test/walk.mjs` watches every screen it opens); words the user typed stay.
- `outbox.json` (`HUB.buildOutbox`): recommendations for MyLibrary in the shape of the Citrus hand-over (type `add`, plus `from`, a first name).
- `js/roster.js`: who works when, and colleagues' overtime, from Opus. `hub.js`: what Sudachi tells the other apps (pure). `custom.js`: Settings › Customise.
- `docs/js/feedback.js` (24/12/2026, shared by all the apps, the same file everywhere): "Needs a fix or an idea", the last thing in Settings and a row in the hold menus. It keeps a line (and a picture) here and sends it to the owner's own Drive, tag `citrusFeedback`; Claude reads it only when the owner asks. The apps never call Claude. Its key is `clementine.feedback`.

## 3. Run, test, release
```
python3 -m http.server -d docs 8000     # open http://localhost:8000/
bash test/all.sh                        # must pass before every deploy; Playwright from /opt/npm-tools
JSDOM_DIR=/folder/with/jsdom node test/walk.mjs [time] [width]   # the real app with made-up people, no browser needed
TZ=Asia/Riyadh node test/taps.mjs       # one test
OLD_DIR=/folder/with/1.7.0 JSDOM_DIR=... node test/upgrade.mjs   # an update loses nothing, and the old version still reads our files
sh scripts-bump.sh                      # before every deploy: module list and cache name in docs/sw.js
```
- Release: raise `VERSION` in `docs/js/app.js`, add a short entry to README, tests pass, bump, push to `main`. Cloudflare Workers Builds deploys each push (no build command, deploy `npx wrangler deploy`; the domain is set in the Cloudflare dashboard, not in `wrangler.jsonc`).
- Check it: `curl -s https://sudachi.citrusgrove.dev/sw.js | grep "const CACHE"` must show the name in the repo; Settings shows the version. A device that had the app open gets it a few seconds after opening, by itself.
- Go back: Cloudflare › Workers › `sudachi` › Deployments › Rollback, or `git revert` and push. Data is not touched by either.
- See any pushed commit before it is released, at any size and with made-up people: `/lab?ref=<commit>&w=390&seed=busy&ui=paper,clean,arcade&view=today,free&z=.7&do=hold:.td-face` (`docs/lab.html`, `test/lab/`). It runs in a frame with storage of its own and cannot touch real data.
- Browser tests pin the clock (`page.clock.install`) and run in Asia/Riyadh. Keep `tools/check-imports.mjs` green: every named import and `X.name` use must exist.
- Add seminal upgrades to the App Building Master Log (skill: app-master-log).

## 4. Data
- One data owner per kind: every contact card (friends, family, colleagues, nurses), friends and groups, outings, polls, wishlist, treats, birthdays belong to Sudachi. Shifts and rotas belong to Opus (read from `hub/mandarin/shifts.json` by `roster.js`). Goals belong to Citrus Plan.
- State: localStorage `clementine.state.v1` (quick copy), IndexedDB `clementine` (two alternating copies), `clementine.state.v1.bak` (last clean start), `clementine.state.corrupt.<time>` (a copy that could not be read).
- Device only: `clementine.google` (token), `clementine.google.mode`, `clementine.ui`, `clementine.dirty` (not on Drive yet), `clementine.drive.*`, `clementine.hub`, `clementine.shifts`, `clementine.events` (calendar), `clementine.hi` (passed over today), `clementine.folded` (closed cards), `clementine.view` (filters and views), `clementine.overtime`, `clementine.names` (names from files matched by hand), `clementine.together` (what MyLibrary and Zest gave last), `clementine.preRestore`.
- Collections: `friends, contacts, groups, outings, polls, wishlist, treats, touches, life, asks, ties, facts, reviews, recs`, plus `settings`, `deleted` (tombstones `friend:<id>` and so on), `stamps`. Each record has `at` (last edit). An outing: `{date, start?, who[], what, where, rating, notes, planned, bring[], cost}`. A touch: `{who[], kind, date, note}`. Shapes are commented in `defaults()` in `store.js`.
- Cards link to rota rows by rota key: `id:<staff id>` or `name:<lower-case name>`, the same keys Opus uses.
- Drive (contract: `HUB.md` in the Citrus repo, layout: `claude/drive-layout.md`): folders are found by tag `appProperties.citrusApp = clementine`, oldest if twins, old path `My Apps/hub/clementine` only as a fallback (`folderOf` in `google.js`). Inside: `state.json` (core with friends and contacts) + `part-00…07.json`, `status.json`, `contacts.json`, `journal.json`, `backups/` (14 daily copies, plus one before a restore, a merge, a migration or a mass delete).
- Reads Opus `swaps.json` (contract: `opus/what-sudachi-needs.md` in the shared notes) when it is there.
- Reads Citrus `outbox.json` (items with `to: clementine`, types `outing` and `touch`) at every sync.
- Reads: Opus `shifts.json` (`months` when it has it) and `overtime.json` (colleagues' overtime, `kind: 'team-overtime'`; it is other people's work: never publish it, share it or put it in a packet), Zest `status.json` (`extra.shopping.bought`, `extra.together`) and `journal.json` (places with stars), MyLibrary `status.json` (`extra.now`, `extra.pick`, or `extra.together` once it sends it), Citrus `people-facts.json`, once Citrus `state.json`.
- Others read: Opus reads `state.json` (friends + contacts) for its Call and WhatsApp buttons; Citrus reads `status.json` (contract 2, `drive.byTag: true`, `dates`, `extra`) and `journal.json` (`kind: journal-feed`, contract 1: notes on outings); `contacts.json` is numbers by rota key, never notes. Built in `hub.js`, checked by `test/hub.mjs`.

## 5. What must never change
- The keys, IndexedDB name, Drive tag, app id and packet names above; `PARTS = 8` and `CORE_MAPS` in `cloudparts.js`; the shapes of `friends` and `contacts`; the field names in the shared files.
- The Google client id in `store.js` (shared by the whole family) and the return address `https://sudachi.citrusgrove.dev/`.
- Never write into another app's Drive folder. Sudachi tags only its own folder, never moves or renames it, never creates My Apps once a tag exists.
- Never add a migration that drops something. Unknown fields and collections are kept on purpose.
- Never commit real names, phone numbers, handles or staff IDs: tests use made-up people (`test/fixture.mjs`); real data stays out of the repo (`test/data/` is git-ignored).
- status.json: no phone numbers, staff numbers, notes or asks; `dates` carry first names only.
- Tone (1.5): never "overdue", "late", red or a count of people you owe. One hello a day (`hello.js`), and every WhatsApp or call button logs the contact through `SU.inTouch` with an Undo. Features nobody uses stay hidden until they hold something (`CZ.custom().tabs.auto`, `renderPeople`).

- Things from outside (a file, a chat, another app) are proposals: `intakeSheet`, nothing saved before the user presses Save, never a guessed person, ids from the content (`im-…`) so nothing doubles, and a tombstone keeps what was removed away.
- A fact may carry `until` (last day it is true) and `temp`; `factsOf` gives only what holds today, `pastFacts` the rest. Nothing is deleted when it ends.
- `together.js`: ideas come only from saved words and what the user already has; say why in each row, leave out food someone avoids for the whole group, and never claim a like that was not written down. `recall.js`: cards open only when the user opens them; keep no score, no count, no reminder.
- Everything a hold or a swipe does has an ordinary button too. A rota code (D1, QX) never shows on screen: `shiftWords` and `shiftPic` say the place.
- Explanations go behind the "?"; dates, warnings and anything missing stay in view. Only a card that folds has the orange corner.

## 6. Known traps
- `foldable` (`fold.js`) draws its own one-line bar, so a card folds whatever is in it; give it an id that never changes with the words. Cards outside Today get it in `foldCards` (`app.js`) from their `.title`; put `data-fold` on a card whose title changes.
- A new card for Today: add it to `CARDS` in `custom.js` (third item `true` = hidden until wanted) and to `BUILD`, `TITLE` and `WEIGHT` in `today-ui.js`.
- After a sheet closes, clicks are swallowed for 280 ms (double taps): a test must wait that long.
- Place colours are named classes (`.pl-upv`); never write `[class*="pl-"]`, because `.pl-top` and `.pl-medal` are something else.
- The service worker caches `./`, never `index.html` (Cloudflare answers it with a 308, and a cached redirect cannot open the app), and asks for the page without its query, so shared contacts stay on the phone. `test/daily.mjs` serves the site that way.
- `sw.js` serves this release's files from the device only. A new release is fetched in the background, each file checked against `FILES` (sums written by `scripts-bump.sh`: run it after the last edit, or the release never installs), and `updates.js` lets it take over when nothing is touched, when the app goes to the background, or on Refresh. Reason: in the minute after a deploy Cloudflare mixes old and new files, and a mixed start was an empty screen (1.10.0). The guard script in `index.html` tries again by itself when a start fails. `test/sw.mjs`.
- `FONT_CSS` in `sw.js` must be the same address as in `index.html`, or the headings have no font offline.
- `render()` replaces the whole screen. Doing that between press and release loses a mouse click (that is why `renewOnTap` in `google.js` speaks up once, and late).
- A sheet that shows a change is closed and opened again; keep `scrollTop` and add the class `still`, as `refresh` in `person-ui.js` does, or it jumps to the top.
- A new collection goes in `RECORD_MAPS` (`store.js`), in `MAPS` in `backup-check.js` and in `LATE_MAPS` in `cloudparts.js` (so it stays in state.json: 1.9 and older drop what they don't know from a part, `test/upgrade.mjs`). Until 1.7 five were missing there and a restore dropped them (`test/taps.mjs` checks it).
- `inTouch` waits a moment before it redraws, so that the WhatsApp link opens first; its message appears when you come back.
- Free time is honest: an evening between two long shifts does not count, and a day the rota does not cover is "rota not in Opus yet", never a day off.
- `node --check` misses module errors: use `node --experimental-default-type=module --check <file>`.
- Shared with the family, the same in every app (change it everywhere or nowhere): `docs/js/quiet.js` and the one-line script at the top of `index.html` that hands Google's answer to it. Without that line Sudachi would start a second time inside the hidden frame. `test/quiet.mjs`.
- The one backup in Citrus: `checkBackup` takes Sudachi's part out of a file of `kind: 'family-backup'`, and `?do=restore&file=<Drive id>` opens the usual preview with it. Citrus's `test/family.mjs` runs that against this repo. A collection added to `RECORD_MAPS` in `store.js` must also be in `MAPS` in `backup-check.js`, or a restore loses it.
- `status.json` › `extra.months` (`buildMonths` in `hub.js`): plain counts per month for the year page in Citrus. No names, no notes.

## 7. If X breaks, look at Y
- Won't sync: Settings › Diagnostics for the last problem; then `refreshAllInner` in `app.js`. A failed sync tries again after 30 s, 2, 5 and 15 min.
- Asks for Google again: since this release `quiet.js` fetches the next hour's key in a hidden frame, so a tap is only needed when that fails (the browser blocks Google's cookies in frames, or Google wants its yes again). the token lives one hour by design. A small Reconnect in the top bar is normal; the banner appears only after a day without a sync (`authBanner`). A Google Cloud project in "Testing" also ends the permission after 7 days. An error page at Google: the return address is missing in the Google client.
- Shows an old version: compare `const CACHE` live and in the repo (was the bump forgotten?), then close and open the app twice.
- White screen or "This screen hit a problem": the message is on the card; run `node tools/check-imports.mjs`, then `test/smoke.mjs`.
- Lost data: Settings › Backup and data › restore a daily backup; the `backups/` folder on Drive; the `clementine.state.*` keys above. Drive also keeps older versions of `state.json`.
- Nobody shows as free: is the rota in Opus loaded that far, and is the person linked to a rota row? Then `syncHub` in `app.js` and `roster.js`.
- Nothing from Sudachi in Citrus or Opus: Settings › Your apps › Publish now, then look at `status.json`, `journal.json` and `state.json` in the Drive folder (`publish` in `app.js`).

`docs/js/typing.js` is the same file in seven apps (Citrus tests it for all: `../citrus-maxima/test/typing.mjs`): a redraw goes between `holdTyping(el)` and its answer, and every new sheet calls `giveBack(box)`. Change it in all of them or in none.

`docs/js/inbox.js` is the same file in Sudachi, Broom, MyLibrary and Zest: picks from Claude (`picks-<app>.json` in the Drive folder tagged `claude`, read only) as one line on Today with Add, See them, Not now and Undo. What was taken is kept in `settings['inbox:<file id>']`. Test for all four: `../citrus-maxima/test/inbox.mjs`.

`docs/js/syncsign.js` (the same file in seven apps, test: `../citrus-maxima/test/sign.mjs`): the sync sign is green only when Drive has everything; a ring means not sent yet, red means the last try failed.

1.17: the weekly Claude review is gone (the user, 24/12/2026). The collection `reviews` and `settings.custom.loop` stay in the data, in sync and in backups; nothing shows them.

1.20.0: the tablet (Galaxy Tab S8 Ultra, 1480 x 924 CSS px sideways, 924 x 1480 upright, 735 or 985 in split screen). Its rules are the last block of `app.css`, between 900 and 1599 px or for fingers, so the phone and the large monitor keep their page. `turn.js` (the same file as in Citrus and Opus) draws the page again when the tablet is turned and keeps the words typed and the card in view. A `.fold-btn` with a negative `top` stops Chromium from breaking columns before its card, so it sits at 0 in every page of columns. Look before a release: `citrus.citrusgrove.dev/lab?app=Sudachi&seed=busy&ref=<pushed commit>`; `against=<commit>` compares the phone and the monitor.
