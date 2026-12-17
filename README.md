# German 2 — personal mobile port

A phone-friendly web version of the installed *Fluenz German 2* program, for the owner's own study. It reads the original
program folder (read-only), converts the content into web formats, and shows it with the original lesson order, exercise
order, texts, audio, images and videos. Nothing is invented.

## Rebuild from the installed program
```
npm install
node build.mjs        # lessons -> public/data, public/media (originals are only read)
node video.mjs        # VP6/FLV videos -> H.264 MP4 (long; resumable)
node tools/verify.mjs # conformance report -> reports/conformance.md
node serve.mjs 8080   # local test server
node test/smoke.mjs   # plays every lesson end to end (Playwright + Edge)
```

## Publishing (needs an explicit decision by the owner)
* `public/media` and `public/data` are in `.gitignore` because they are copyrighted course content.
* The repository `khalid10-0/khalid10-0` was **public** when checked (anonymous access worked). It is also GitHub's special
  profile-README repository name. Make it private (Settings > Danger zone) or use a different private repository.
* GitHub Pages sites are public even for private repositories (except GitHub Enterprise Cloud), so Pages is not a private
  hosting option. A private option is Cloudflare Pages + Cloudflare Access (email login).
* Size: about 0.5-0.6 GB total (videos ~ 17 MB each, the largest file is ~16 MB). Within GitHub (100 MB/file) and Cloudflare
  Pages (25 MB/file, 20,000 files) limits.
