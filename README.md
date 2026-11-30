<div align="center">

# USSAIN — Book Designer Portfolio

A full-stack portfolio website for a book designer, with a custom admin dashboard to manage every book, cover, video and text on the site.

**[ussainisawi.com](https://ussainisawi.com)**

[![Tests](https://github.com/vannbo-93/book-portfolio/actions/workflows/tests.yml/badge.svg)](https://github.com/vannbo-93/book-portfolio/actions/workflows/tests.yml)

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)

</div>

<!-- Add a screenshot of the home page: save it as docs/home.png and uncomment the line below -->
<!-- ![Home page](docs/home.png) -->

---

## Overview

The site is linked from the designer's social media bios, so it is built mobile-first and opens fast inside the Instagram in-app browser. It showcases book covers and interior spreads with motion-heavy, editorial-style sections. Everything visitors see is editable from a private dashboard at `/admin`: no code changes are needed to publish a new book.

## Features

### Public site
- **3D spinning book** built with CSS 3D transforms only (no WebGL), draggable with momentum.
- **Works page** with category filters (Journals, Workbooks, Guides & Ebooks, Nonfiction) that show only categories containing books, shareable through the URL (`/work?category=journals`).
- **Book pages** with the cover, project details and double-page spreads that open in a full-screen viewer (keyboard arrows, swipe and pinch-to-zoom on phones).
- **Scroll-driven sections**: stacked panels with looping videos, an expanding video reel, word-by-word text reveal and animated counters.
- **Smooth scrolling** (Lenis) and page-slide transitions, with a reduced-motion fallback.
- **Contact form** saved to the database, with an email notification to the designer. Visitors can add project details (format, length, timeline), and an optional **Message me on Instagram** button opens a direct chat (the app on phones, the profile on computers).
- **Optimized media**: Cloudinary delivers images in WebP/AVIF at the exact width needed, and videos are compressed and lighter on phones.
- **Social previews and SEO**: a build step pre-renders a static HTML page for every route and every book with its own title, description and cover image (Open Graph), so links shared on WhatsApp, Instagram, LinkedIn and X show the right book. It also generates `sitemap.xml` and `robots.txt`.
- **Privacy-friendly analytics**: page views are counted as anonymous daily totals. No cookies, no IP addresses and no third-party scripts: the browser only keeps the date of its last visit, so a visitor is counted once per day.

### Admin dashboard (`/admin`)
- **Books**: create, edit, publish/draft and drag-to-reorder, with the cover, spreads, book format, categories and project details. The slug is formatted automatically while typing.
- **Bulk upload**: select many spreads at once; files are sorted by name and uploaded in batches with a progress counter.
- **Image checks**: a warning appears when an image is too small for its place on the site, or when a JPEG is in CMYK (print colors that can look wrong on screens).
- **Content lists**: exclusive covers, testimonials (shown only with the client's consent), FAQ, services, numbers and experience.
- **3D book**: choose up to 12 covers for the spinning book on the home page.
- **Settings**: contact info, clock and time zone, availability status, social links, Instagram username and the three home-page videos.
- **Messages**: an inbox for the contact form, with the project details.
- **Analytics**: visitors, visits and page views per day, most viewed books, traffic sources (Instagram, Google, direct…), pages and devices, compared with the previous period. The admin's own visits are excluded.
- **Account**: change the password, download a full JSON backup, and see the automatic backup status (a backup is emailed every 30 days by default, with an "Email a backup now" button).
- **Uploads** go straight to Cloudinary. Unsaved uploads are cleaned up automatically, and removed images are deleted from storage on save.
- **Automatic site rebuild**: after books change, the API triggers a new build of the static site (through a Render deploy hook), so share previews and the sitemap stay up to date.

## Architecture

```mermaid
flowchart LR
    V[Visitor / Admin] -->|ussainisawi.com| F[Frontend<br/>React + Vite<br/>Render Static Site]
    F -->|REST API| B[Backend<br/>Express 5<br/>api.ussainisawi.com]
    B --> DB[(MongoDB Atlas)]
    B --> C[Cloudinary<br/>images & videos]
    B --> M[SMTP<br/>notifications & backups]
    B -.->|deploy hook| F
    V -.->|optimized media| C
```

The frontend and backend live in one repository and deploy as two separate services. The API runs on a subdomain of the site, so the admin session cookie stays first-party, which matters for Safari.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Motion, React Router, Lenis |
| Backend | Node.js, Express 5, TypeScript, Mongoose, Zod |
| Auth | JWT in an httpOnly cookie, bcrypt, rate limiting |
| Media | Cloudinary (upload + on-the-fly transformations) |
| Email | Nodemailer over SMTP |
| Hosting | Render (Static Site + Web Service), MongoDB Atlas |
| Testing | Vitest, Supertest, mongodb-memory-server, Testing Library, MSW, Playwright |
| Code quality | Prettier, ESLint, TypeScript type checks, GitHub Actions |

## Project structure

```
book-portfolio/
├── FRONTEND/
│   ├── scripts/          # prerender.mjs: per-page HTML, sitemap.xml, robots.txt
│   └── src/
│       ├── pages/        # Home, Works, Book, About/Services, Contact, Process, 404
│       ├── components/   # Site sections (BookFan, StackReveal, SpreadLightbox…)
│       ├── admin/        # Dashboard (lazy-loaded, separate from the public bundle)
│       ├── data/         # siteData.ts (all content from the API), categories, contact options
│       └── lib/          # API client, Cloudinary helpers, smooth scroll, analytics tracker
└── BACKEND/
    └── src/
        ├── routes/ controllers/ models/   # REST API
        ├── content/      # Generic registry for list-type content
        ├── middleware/   # Auth, uploads, error handling
        ├── services/     # Cloudinary, email, auto backup, site rebuild
        └── scripts/      # create-admin, seed, restore
```

## Getting started

### Prerequisites
- Node.js 20 or newer
- A MongoDB database (local, or a free MongoDB Atlas cluster)
- A Cloudinary account (free tier works)

### 1. Backend

```bash
cd BACKEND
npm install
cp .env.example .env      # then fill in your own values
npm run create-admin -- you@example.com   # asks for a password (hidden)
npm run dev               # http://localhost:4000
```

Optional: `npm run seed` adds placeholder content for local development, and `npm run seed -- --clear` removes it.

### 2. Frontend

```bash
cd FRONTEND
npm install
npm run dev               # http://localhost:5173 (admin at /admin)
```

During development the frontend talks to `http://localhost:4000` by default.

## Environment variables

**Backend** (`BACKEND/.env`, see `.env.example`):

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string (include the database name) |
| `CLIENT_URL` | Allowed frontend origins, comma-separated (CORS) |
| `NODE_ENV` | `development` or `production` |
| `JWT_SECRET` | Long random string (32+ characters) used to sign admin sessions |
| `SESSION_DAYS` | Admin session length in days (default `7`) |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Cloudinary credentials |
| `CLOUDINARY_FOLDER` | Upload folder (default `book-portfolio`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Optional: email notifications for new messages |
| `NOTIFY_EMAIL` | Optional: who receives those notifications |
| `SITE_DEPLOY_HOOK` | Optional: the static site's Render deploy hook URL, to rebuild it automatically after books change. Secret |
| `BACKUP_EVERY_DAYS` | Days between automatic email backups (default `30`, `0` = off). Needs SMTP |
| `BACKUP_EMAIL` | Optional: where backups are sent (defaults to `NOTIFY_EMAIL`) |

The server validates every variable at startup and exits with a clear message if one is missing or invalid.

**Frontend** (`FRONTEND/.env`):

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend URL. It is read at build time, so changing it requires a rebuild. The prerender step also uses it to fetch the books. |
| `SITE_URL` | Optional: the public site URL used in previews and the sitemap (default `https://ussainisawi.com`) |

> Never commit `.env` files. Real secrets belong only in `.env` locally and in the hosting provider's environment settings.

## Scripts

| Where | Command | Description |
|---|---|---|
| BACKEND | `npm run dev` | Start the API with auto-reload |
| BACKEND | `npm run build` / `npm start` | Compile TypeScript and run in production |
| BACKEND | `npm run create-admin -- <email>` | Create the admin, or reset its password (logs out all devices) |
| BACKEND | `npm run restore -- <file.json> --yes` | Restore a backup downloaded from the dashboard. Without `--yes` it only shows what would change. A section missing from the file (for example one added to the site after the backup) is left as it is |
| FRONTEND | `npm run dev` | Start the Vite dev server |
| FRONTEND | `npm run build` | Type-check, build to `dist/`, then pre-render pages and the sitemap |
| FRONTEND | `npm run lint` | Run ESLint |
| both | `npm test` | Run the unit and integration tests (Vitest) |
| FRONTEND | `npm run coverage` | Run the frontend tests with a coverage report (`coverage/index.html`) |
| FRONTEND | `npm run e2e` | Run the end-to-end tests in a real browser (Playwright). It starts its own test API and site |
| both | `npm run format` / `npm run format:check` | Format the code with Prettier, or only check it |

## Deployment

Both apps are deployed on [Render](https://render.com):

| Service | Type | Root | Build command | Output / start |
|---|---|---|---|---|
| API | Web Service | `BACKEND` | `npm ci --include=dev && npm run build` | `npm start`, health check `/api/health` |
| Site | Static Site | `FRONTEND` | `npm ci --include=dev && npm run build` | publish `dist`, rewrite rules below |

The static site needs these **Rewrite** rules (not Redirect), in this order, so each URL serves its pre-rendered page:

| Source | Destination |
|---|---|
| `/books/:slug` | `/books/:slug/index.html` |
| `/work` | `/work/index.html` |
| `/services` | `/services/index.html` |
| `/process` | `/process/index.html` |
| `/about` | `/about/index.html` |
| `/contact` | `/contact/index.html` |
| `/*` | `/index.html` |

The static site also needs these **HTTP Response Headers** (Render → the Site service → HTTP Response Headers → Add Rule, request path `/*`). Unlike the Content Security Policy, which the build adds to every page, these can only be sent by the host:

| Name | Value |
|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Frame-Options` | `DENY` |
| `Content-Security-Policy` | `frame-ancestors 'none'` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

`--include=dev` is needed because `NODE_ENV=production` would otherwise skip TypeScript during the build. Render's outbound IPs are allow-listed in MongoDB Atlas. Note that SMTP needs a paid Render instance, because free instances block outgoing mail ports.

## Testing and quality

Every change is tested automatically before it reaches the live site. The tests were written on 28 November 2026, and the developer then reviewed all of the testing code by hand over two days, on 29 and 30 November 2026.

| Level | Tool | Tests | What it covers |
|---|---|---|---|
| API integration | Vitest + Supertest, on a throwaway in-memory MongoDB | 122 | Login and sessions (including forged and expired tokens, and the login attempt limit), admin-only access, books (create, publish, trash, restore), contact form (including the notification email to the designer and the hourly message limit), uploads, backup and restore (including refusing a wrong file, a dry run without `--yes`, and the 30-day email schedule), analytics (including lookalike domains), CMYK detection on real-world and damaged JPEGs, input validation, rate limits |
| Frontend unit | Vitest | 31 | API client (including no connection and file uploads), image URL helpers, analytics tracker, slug formatting (including Arabic, French, œ/æ/ß and symbols, identical to the API), turning API data into site content |
| Components | Vitest + Testing Library + MSW (fake API replies) | 12 | Site loading: loading screen, error with "Try again", retry. Contact form: topics, optional project questions, sending, the hidden bot trap, no double send, error with the email fallback. Admin login: success and wrong password |
| End-to-end | Playwright, in a real Chromium on desktop and iPhone size | 19 | A visitor browses, filters (including an unknown category in the link) and opens books, and sends a message. Missing pages show a 404 that search engines are told not to index. The admin logs in, adds a cover, publishes a book and sees it on the public site (the upload service is simulated) |

- **Realistic and isolated.** The end-to-end tests run on the production build, against their own test API and database. They never touch the live site, real accounts or the internet, and every test starts from the same data.
- **Strict.** A test fails on any JavaScript error in the page, or on anything the Content Security Policy blocks.
- **Fake data only.** Tests use example emails, passwords and files. No real secret is needed to run them.
- **Continuous integration.** GitHub Actions runs three jobs in parallel on every pull request and every push to `main`:
  1. Backend: formatting, types and tests.
  2. Frontend: formatting, types, lint, tests and coverage.
  3. End-to-end tests, on desktop and mobile.
- **Protected `main` branch.** Changes land only through pull requests, and only when all three jobs pass. Force pushes and branch deletion are blocked.
- **Consistent code.** Prettier formats both apps with one shared config, and ESLint checks the React code. The one-time formatting commit is listed in `.git-blame-ignore-revs`, so `git blame` still shows who wrote each line.
- **Coverage.** The frontend logic that matters (API client, data loading, contact form, login) must stay at 80% of lines and 75% of branches, or CI fails. The report is kept with every CI run. Animated sections and pages are covered by the end-to-end tests instead.
- **Dependencies** are checked with `npm audit`: 0 known vulnerabilities in both apps.

## Security

- Admin password hashed with bcrypt, and the session stored in an httpOnly, secure, SameSite cookie.
- Changing the password invalidates every other active session.
- All admin routes are protected server-side. The `/admin` page itself holds no data.
- Rate limits on login, the contact form and the analytics endpoint, plus a honeypot field against bots.
- Request bodies validated with Zod. Uploads are admin-only, limited in size, and checked against the file's real content (its signature bytes), not only its name or declared type. They must live in the site's own Cloudinary folder.
- Backup files are ignored by git, so visitors' messages can never be committed to this public repository.
- Helmet security headers, and CORS restricted to the site's domains.
- The site's pages carry a Content Security Policy (added at build time in `FRONTEND/vite.config.ts`): scripts only from the site itself, images and video only from the site and Cloudinary, and requests only to the API. A new outside source must be added there first. The E2E tests run on the production build and fail on any blocked resource.
- The host adds HSTS, anti-framing and referrer headers to the static site (see [Deployment](#deployment)).

## Credits

- **Design & content:** [USSAIN](https://ussainisawi.com), book designer
- **Development:** [Mohamed El Aissaoui](https://github.com/vannbo-93) (VANNBO)

All book designs, images and texts shown on the site belong to their owner and are not covered by any license in this repository.
