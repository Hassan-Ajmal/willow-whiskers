# Willow & Whiskers

> **Concept demo, not a real shop.** "Willow & Whiskers" is a fictional brand. The address, phone number and email are fictional, and the sample customer story is labelled as a sample.

<!-- SCREENSHOT / GIF: add a capture of the site here, e.g. ![Willow & Whiskers](docs/screenshot.gif) -->

An editorial pet-shop website whose hero is a film of a clay shiba whose head follows your cursor, with a small zero-dependency Node backend that stores reservations, messages and newsletter sign-ups.

## Features
- Cursor-scrubbed hero video (touch-drag on phones) with HTTP Range support so seeking is instant
- Auto-playing entry animation, typewriter concierge, reveal-on-scroll, curtain-style section transitions
- Synthesized sound effects (Web Audio, no audio files). Sound is on by default with an always-visible on/off toggle
- Shop with filters, product photos (optional) and a reserve-in-store dialog (3-day hold, pay in store)
- Contact form and opt-in newsletter (both work even without JavaScript), password-protected staff inbox (`/admin.html`) with refresh and delete (for removal requests and tidying)
- Privacy notice, styled 404, SEO/social tags, structured data, skip link, reduced-motion support

## Tech stack, and why zero dependencies
HTML, CSS and vanilla JavaScript on a Node.js (18+) server using only `http`, `fs`, `path` and `crypto`. No `npm install`, nothing to patch, nothing to supply-chain, and the whole backend is readable in one sitting.

## Run it
```
node server.js
```
Open http://localhost:3000. Serve through `server.js`, not by double-clicking `index.html` (video scrubbing needs Range requests).

## Configuration
| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `TRUST_PROXY` | Number of reverse proxies in front of the app (e.g. `1` on Render/Railway/Nginx, `2` for Cloudflare + host). Needed so rate limits apply per visitor, not to everyone at once. Client IPs are read from the **right** of `X-Forwarded-For`, because the left side can be forged. Leave unset when running locally. |
| `ADMIN_KEY` | Staff inbox key. **If unset, a random key is generated and printed once at startup.** A key you supply is never printed. |

**A deployed site MUST set a long random `ADMIN_KEY`** (for example `openssl rand -base64 24`) and must be served over **HTTPS only**, because the admin key and visitors' personal data travel over the wire. Behind a proxy that terminates TLS, forward `X-Forwarded-Proto: https` and the server will add HSTS. Never commit a real key: `.env` is git-ignored and `.env.example` holds names only. Note the server does not load `.env` itself; set variables in your shell or host.

Brand details to change for a real client: `EMAIL` and `CURRENCY` at the top of `public/script.js`, the address/phone in `public/index.html`, the JSON-LD block, the canonical/OG URLs, and `public/privacy.html`.

## Project structure
```
server.js            routes, rate limits, security headers, static files (Range, ETag)
data/products.json   the shelf; add "image":"assets/your-photo.jpg" to a product to show a photo
data/*.json          submissions (git-ignored, created on first use)
public/              index.html, privacy.html, 404.html, admin.html (+ .js/.css), styles.css, script.js
public/assets/       hero.mp4, poster.jpg, og.jpg, icons, fonts/ (self-hosted, with OFL.txt)
CREDITS.md  LICENSE  .env.example  .gitignore
```

## Security notes
Reservations are checked against `products.json` on the server, I/O is non-blocking with a per-file write queue, strict CSP (no inline script or style), nosniff, frame denial, referrer and permissions policies, timing-safe admin key check, admin brute-force limit (10 failures / 15 min), per-IP form rate limit, honeypot spam field, body size cap, atomic JSON writes, method allow-lists, and a path-traversal guard. Submissions live in `data/`, which is outside the web root and never served.

## Performance
`/assets/*` is cached for a year (`immutable`): rename a file when you replace it. HTML, CSS and JS use `ETag`/`Last-Modified` revalidation. Fonts are self-hosted with `font-display: swap`, and the poster and two fonts are preloaded.
Re-encode a new hero film smaller (target under 1.5 MB; keep `-g 2 -an` so every other frame is a keyframe for smooth scrubbing):
```
ffmpeg -i input.mp4 -an -vf scale=1280:-2 -c:v libx264 -preset veryslow -crf 25 -g 2 -keyint_min 2 -pix_fmt yuv420p -movflags +faststart public/assets/hero.mp4
```

## Legal, privacy and compliance notes
- **Asset licences:** ship only assets cleared for commercial use. AI-generated media must come from a tool and plan whose terms allow commercial use; stock assets need their licence kept on file. Fill in `CREDITS.md`.
- **Fonts:** Instrument Serif and Hanken Grotesk are SIL OFL, self-hosted so visitors' IP addresses are not sent to Google (a GDPR concern). Licence text: `public/assets/fonts/OFL.txt`.
- **Privacy:** the site sets no cookies and uses no analytics or third-party scripts. If analytics are ever added, EU visitors need consent first, and the privacy notice must be updated. Honour the retention periods stated in `privacy.html` (this demo has no automatic deletion).
- **Newsletter:** sign-up is explicit opt-in. Before any email is sent, every message needs an unsubscribe link and a real sender identity (CAN-SPAM in the US, GDPR in the EU). People who only reserved or sent a contact message must never receive marketing.
- **Honest marketing:** no fake reviews, ratings, "as seen in" logos or badges. Replace the sample story only with a real customer story and written permission.
- **Name:** "Willow & Whiskers" is fictional. Before commercial use, check the name against existing businesses and trademarks in the target country.
- **Accessibility:** US business sites are generally judged against WCAG 2.1 AA (ADA claims). The skip link, contrast, focus styles, tap targets, form status announcements and reduced-motion support serve that goal. Re-test after any redesign.

## Licence
Code: MIT, see `LICENSE` (covers code only). Media and fonts: see `CREDITS.md`.
