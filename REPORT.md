# German 2 — mobile port: final report

## Result
All **30 sessions** of *Fluenz German 2* are available on the phone/desktop web app in `C:\Users\pc\fluenz-lesson3`
(copy ready for GitHub: `C:\Users\pc\Desktop\German2-GitHub`). Original program files were only read, never modified; no
protection or licence mechanism was touched (all content files are plain XML / MP3 / WAV / JPEG / PNG / FLV).

| Item | Result |
|---|---|
| Sessions | 30 / 30 (session 20 recovered, see below) |
| Videos converted to MP4 (H.264/AAC) | 87 / 87, all decode cleanly, durations match the originals (`reports/video-check.txt`) |
| Audio files | 3120 files, 132.6 min, all decode cleanly (`reports/audio-check.txt`) |
| Conformance vs original XML | 30 / 30 match: drill list, order, types, instructions, item counts and order, every text, every audio/image/video link (`reports/conformance.md`) |
| End-to-end test (Playwright + Edge) | every exercise of every session solved with the original answers: 4078 / 4078 checks passed (`reports/smoke-output.txt`) |
| Visual test | screenshots at 390×844, 768×1024, 1920×1080 for every exercise type (`test/shots-visual`) |
| Size | 820 MB, 4887 files; largest file 15 MB |

## Design
Follows the original program (studied from its own screenshots, `settings.ini` colours and UI files): black menu with red bands, big
session number and the 01–30 grid; exercises over the original city photos in each exercise's original colour; bottom buttons
*Back / Answer / Next / Words / Next Workout*; *Session N* and *% Complete*; *Accents & shortcuts*. Mobile first, scales to tablet/desktop.
Content is unchanged: no questions, answers, translations, images or voices were added. (My earlier extra "word order" exercise and
Arabic instruction texts were removed.)

## Progress saving (on the device, automatic)
Last session / exercise / screen (menu offers **Continue**), score per exercise, and mistakes: a wrong answer is remembered and the
same original screen can be repeated from **Review mistakes**.

## Not available / not recoverable (nothing invented)
* **Session 20**: the installer put its exercise files in `09/09_0201/` instead of `09/09_2001/` (empty). They were found and used (`reports/misplaced-files.json`).
* Sessions **11, 20, 26** have no *dialog* video in the installation (consistent with `skiplist=11,20,26`).
* Every conversation XML references a full-conversation audio (`…_conversation_0000`) and per-line pictures that do not exist in the installation; they are not shown (`reports/missing.json`).
* Cannot be reproduced because their logic is in the compiled Director program: *Challenge mode*, *Music*, *Help*, exact behaviour of *Words*
  (shown as the exercise's word list) and the original lesson flow (intro video → dialog video → exercises in file order → outro video is my reading of the file order).
* Exercise H is shown as the original "Basic / Advanced conversation" screens; its microphone record/replay works only where the browser allows it (HTTPS or localhost).
* Fluenz's generic instruction videos (`11/11_0000_*`) and Flash UI files (`07/`) were studied but not used (original mapping unknown).

## Publishing status
* **Course content is NOT published anywhere.** It is copyrighted by Fluenz; GitHub Pages sites are public even for private repositories.
* GitHub (`khalid10-0/khalid10-0`): code + a content-free demo are pushed; the repository was **public** when checked. Make it Private before pushing the content.
* Pages: workflow `.github/workflows/pages.yml` publishes only the content-free demo (`tools/make-demo.mjs`, with a guard that fails on any media).
  One manual step is still needed: GitHub > Settings > Pages > Source = **GitHub Actions**. Until then the site URL shows 404.
  Expected URL: `https://khalid10-0.github.io/khalid10-0/`
* Ready-to-upload folder with everything: `C:\Users\pc\Desktop\German2-GitHub` (use GitHub Desktop, private repository; see `UPLOAD-TO-GITHUB.txt`).

## Run locally
`node serve.mjs 8080` in `C:\Users\pc\fluenz-lesson3`, then open http://localhost:8080 (PC) or http://172.20.10.14:8080 (phone on the same network).
