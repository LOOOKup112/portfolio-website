# Portfolio Website with Blog CMS

A complete, database-powered personal website for **Cloudflare Pages**: public portfolio, blog, contact form and a private admin dashboard (`/admin/`).

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript (ES modules), light/dark mode |
| Backend | Cloudflare Pages Functions (REST API) |
| Database | Cloudflare D1 (SQLite) |
| File storage | Cloudflare R2 (image uploads) |
| Hosting | Cloudflare Pages, deployed from GitHub |

No PHP, MySQL or Node server is needed.

## Features
- **Public site:** Home (hero, about, skills, featured projects, latest posts, experience, education, CTA), Portfolio (category filter, detail dialog), Blog (search, categories, tags, pagination, featured posts, reading time, related posts, share links, SEO tags rendered on the server), Contact (validation, honeypot, rate limit, optional Turnstile, optional e-mail notification), custom pages at `/p/<slug>`, custom 404, `sitemap.xml`, `robots.txt`.
- **Admin CMS:** dashboard statistics, blog CRUD (draft / published / scheduled, visual + HTML editor, image upload, categories, tags, SEO, preview), portfolio CRUD (publish, feature, reorder, images), page editor (home, about, skills, experience, education, contact + custom pages), message inbox, website settings (name, logo, favicon, photo, colours, socials, SEO), password change.
- **Security:** PBKDF2-SHA256 hashing (Web Crypto), hashed server-side sessions, HttpOnly + Secure + SameSite=Strict cookies, CSRF token + Origin check, login rate limiting, prepared statements only, server-side HTML sanitiser, magic-byte upload validation, strict CSP. See `SECURITY.md`.

## Project layout
```
portfolio-website/
├── pages/                  # Cloudflare Pages build output directory (static files)
│   ├── index.html portfolio.html blog.html post.html contact.html page.html 404.html
│   ├── _headers            # security headers + CSP
│   ├── admin/              # admin UI (index, login, dashboard, blogs, blog-editor, projects, pages, messages, settings)
│   └── assets/{css,js,icons,images}
├── functions/              # Pages Functions (file-based routing)
│   ├── _lib/               # shared helpers (auth, crypto, sanitize, validation, ...)
│   ├── api/                # /api/*  (auth, blogs, projects, pages, contact, settings, admin/*)
│   ├── admin/_middleware.js        # gates /admin/* HTML pages
│   ├── api/admin/_middleware.js    # auth + CSRF for every /api/admin/* call
│   ├── blog/[slug].js  p/[slug].js # pretty URLs with server-injected SEO meta tags
│   ├── media/[[path]].js           # serves R2 uploads
│   └── sitemap.xml.js robots.txt.js
├── migrations/             # D1 SQL migrations (schema + seed data)
├── scripts/                # setup-admin.js, smoke-test.mjs
├── wrangler.toml  package.json  .dev.vars.example  .gitignore
└── README.md DEPLOYMENT.md SECURITY.md LICENSE
```

## Quick start (local development)
Requirements: Node.js 18+ and a free Cloudflare account (only needed for deployment).

```bash
npm install
npm run db:migrate:local          # creates the local D1 database (schema + sample content)
npm run admin:setup               # prompts for your admin e-mail and password (min. 12 chars)
cp .dev.vars.example .dev.vars    # optional secrets for local use
npm run dev                       # http://localhost:8788
```
Open `http://localhost:8788/admin/login`, sign in, then replace the sample content (name, photo, texts) under **Pages**, **Settings**, **Projects** and **Blog posts**.

Local D1/R2 data lives in `.wrangler/state/` (git-ignored). Delete that folder to start over.

## Deployment
Follow **[DEPLOYMENT.md](DEPLOYMENT.md)** (GitHub + Cloudflare Pages, D1, R2, secrets).

## API overview
Responses are JSON: `{ "success": true, "data": … }` or `{ "success": false, "error": { "code", "message", "details" } }`.

| Public | |
|---|---|
| `GET /api/blogs` (`page, limit, q, category, tag, featured`), `GET /api/blogs/:slug` | published posts (scheduled posts appear once their date has passed) |
| `GET /api/projects` (`featured=1`), `GET /api/pages`, `GET /api/pages/:slug`, `GET /api/settings` | |
| `POST /api/contact` | saves a message |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | session handling |

| Admin (session + `X-CSRF-Token` header required) | |
|---|---|
| `GET/POST /api/admin/blogs`, `GET/PUT/DELETE /api/admin/blogs/:id` | `PUT` accepts partial bodies, e.g. `{"status":"draft"}` |
| `GET/POST /api/admin/categories`, `PUT/DELETE …/:id`; `GET /api/admin/tags`, `DELETE …/:id` | |
| `GET/POST /api/admin/projects`, `GET/PUT/DELETE …/:id`, `POST …/reorder` | |
| `GET/POST /api/admin/pages`, `GET/PUT/DELETE /api/admin/pages/:slug` | |
| `GET /api/admin/messages`, `PUT/DELETE …/:id` | |
| `PUT /api/admin/settings`, `POST /api/admin/upload`, `POST /api/admin/password`, `GET /api/admin/stats` | |

## Testing
### Automated end-to-end smoke test (80 checks)
With the dev server running in another terminal:
```bash
BASE_URL=http://localhost:8788 ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='your-password' npm run test:smoke
```
It covers: public pages and APIs, 401 for every unauthenticated admin call, wrong-password rejection, cookie flags, CSRF enforcement, blog create/edit/publish/schedule/unpublish/delete (including XSS payload sanitising), categories, projects (incl. reorder, URL validation), page editing, custom pages, contact form (honeypot, validation, inbox), settings validation, image upload (valid PNG + disguised file rejected) and logout. It cleans up the records it creates, and can also be pointed at production (`BASE_URL=https://your-site.pages.dev`).

### Manual checklist
1. **Home / Portfolio / Blog** load with the seeded content; category filter, search and pagination work.
2. **Admin login:** wrong password shows an error; 5 failures lock the IP for 15 minutes; `/admin/dashboard` redirects to the login page when logged out.
3. **Blog:** create a post with the visual editor, an uploaded image and a code block → *Publish now* → open `/blog/<slug>`; edit it; unpublish it (public URL becomes 404); delete it.
4. **Projects / Pages / Settings:** edit, reorder, feature, hide; change the accent colour and see it on the site.
5. **Contact:** send a message → it appears in **Messages**; mark read/unread; delete.
6. **Responsive:** use browser dev tools at 360 px width (hamburger menu, admin sidebar drawer).
7. **Dark mode:** toggle in the header.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `no such table: …` | Migrations were not applied: `npm run db:migrate:local` (or `…:remote` in production). |
| `D1_ERROR … database_id` / binding `DB` undefined in production | Put your real id in `wrangler.toml` (`wrangler d1 create portfolio-db`), commit, redeploy. |
| Uploads return 503 "R2 not configured" | Create the bucket (`wrangler r2 bucket create portfolio-uploads`); R2 must be enabled on your account; keep the `UPLOADS` binding in `wrangler.toml`. |
| Can log in locally but not in production | Run `npm run admin:setup:remote`; production uses a different database from local. |
| Redirected to login after clicking an external link into /admin | Expected: cookies are `SameSite=Strict`; open /admin from the address bar. |
| 403 "Invalid or missing CSRF token" | Your session was replaced (e.g. logged in elsewhere). Reload the admin page. |
| Contact form: "Spam check failed" | `TURNSTILE_SECRET` is set but no/incorrect site key in Admin → Settings → Security. |
| Admin pages 404 on Pages | Build output directory must be `pages` (wrangler.toml `pages_build_output_dir` handles this). |
| `wrangler pages dev` ignores bindings | Update wrangler (`npm i -D wrangler@latest`); the config file must contain `pages_build_output_dir`. |
| Wrangler warns "Unable to fetch the Request.cf object" | Harmless when offline. |
#   p o r t f o l i o - w e b s i t e  
 