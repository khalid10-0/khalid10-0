# Private deployment (Cloudflare Pages + Cloudflare Access)

Nothing here has been run. It needs your Cloudflare account, so do it (or log in and ask me to) when you are ready.

1. Create a free Cloudflare account and install Wrangler: `npm i -g wrangler`, then `wrangler login`.
2. Make sure the content is built: `node build.mjs` and `node video.mjs` (all `.mp4` present).
3. Upload the folder directly (no GitHub needed, content stays out of git):
   `wrangler pages deploy public --project-name german2-private`
   Limits: 25 MB per file (largest is ~16 MB), 20,000 files.
4. **Before sharing the link, lock it**: Cloudflare dashboard > Zero Trust > Access > Applications > Add > Self-hosted, enter the
   `german2-private.pages.dev` domain (also protect the `*.german2-private.pages.dev` preview URLs), add a policy
   *Allow — Emails — your email*. Free for up to 50 users. Only then open the site on your phone.
5. Keep `public/_headers` (it blocks search-engine indexing).

Do not enable GitHub Pages for this content: it is public for everyone.
