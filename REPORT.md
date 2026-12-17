# German 2 — mobile port: work report

## What was built
A phone-first web version of the installed *Fluenz German 2* (all 30 sessions) in `C:\Users\pc\fluenz-lesson3`.
Original files were only read, never modified; no protection or licence mechanism was touched (all content files are
plain XML / MP3 / WAV / JPEG / PNG / FLV).

* **Screens follow the original program** (studied from its own screenshots, `settings.ini` and Flash UI files):
  black menu with red bands, big session number and the `01–30` grid; drill screens over the original city photos with the
  original per-drill colours; bottom buttons *Back / Answer / Next / Words / Next Workout*; *Session N* and *% Complete*;
  *Accents & shortcuts* (ä ö ü ß).
* **Content untouched**: titles from `sinopsis.xml`, session order, drill order and instructions, every question, answer,
  translation, audio, image and video comes from the original files. No questions, translations, images or voices were added.
  The extra "word order" exercise and Arabic instruction texts I had added earlier were **removed**.
* **Progress**: last session / exercise / screen (Continue button), scores per exercise, and mistakes (the same original
  screen can be repeated from *Review mistakes*). Stored on the device only.
* Videos converted from old VP6/FLV to H.264 MP4 (phones cannot play FLV). Speaker photos are cropped to the person only
  (the originals are transparent full-frame PNGs meant to be layered over the background photo).

## Conformance (see `reports/conformance.md`)
Independent re-parse of the original XML vs. the app data: **30 of 30 sessions match** (drill list, order, types,
instructions, item counts and order, every text, every audio/image/video link).

## Findings / items not recoverable (nothing was invented for them)
* **Session 20**: the installer put its exercise files in `09/09_0201/` instead of `09/09_2001/` (which is empty). They were
  found and used read-only (`reports/misplaced-files.json`).
* Sessions 11, 20 and 26 have no *dialog* video file in the installation (matches `skiplist=11,20,26` in `settings.ini`).
* Every conversation XML points to a full-conversation audio (`..._conversation_0000`) and per-line pictures that do not exist
  in the installation; they are simply not shown (`reports/missing.json`).
* **Not reproduced because their logic lives in the compiled Director program and cannot be read**: *Challenge mode*, *Music*,
  *Help*, and the exact behaviour of *Words* (shown here as the exercise's word list) and the lesson flow (intro video, dialog
  video, exercises in file order, outro video last). Drill H's microphone/recorder (from the original screenshots) is
  implemented as record-and-replay of your own voice where the browser allows it (needs HTTPS or localhost).
* Fluenz's extra instruction videos (`11/11_0000_*`) and the Flash files in `07/` were studied but not used, because the
  original mapping to screens is unknown.

## Publishing status
Nothing has been published. See `README.md`: the GitHub repository is currently *public*, and GitHub Pages is public even for
private repositories, so uploading the course content there would expose copyrighted material. Code is committed locally;
content folders are git-ignored. Awaiting your decision (a private option is Cloudflare Pages + Access).

## Tests
* `test/smoke.mjs` — plays every session end to end in Edge via Playwright, solving every exercise with the original answers.
* `test/visual.mjs` — Playwright screenshots at 390×844, 768×1024, 1920×1080 for every exercise type (`test/shots-visual`).
* `tools/verify.mjs` — conformance check.
