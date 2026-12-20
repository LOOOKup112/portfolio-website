# Deployment guide (GitHub → Cloudflare Pages)

## 1. Prerequisites
- Cloudflare account (free plan works). R2 requires adding a payment method but the free tier (10 GB) is generous.
- GitHub account, Git, Node.js 18+.

```bash
npm install
npx wrangler login
```

## 2. Create the D1 database
```bash
npx wrangler d1 create portfolio-db
```
Copy the printed `database_id` into **wrangler.toml** (`[[d1_databases]]` → `database_id`). The id is not a secret and may be committed.

Apply the schema and starter content to **production**:
```bash
npm run db:migrate:remote        # = wrangler d1 migrations apply portfolio-db --remote
```
Later schema changes: add `migrations/0003_….sql` and run the same command.

## 3. Create the R2 bucket (image uploads)
```bash
npx wrangler r2 bucket create portfolio-uploads
```
The binding `UPLOADS` is already declared in `wrangler.toml`. Uploaded files are served through `/media/…` by the Pages Function, so the bucket stays private (no public bucket URL needed).

## 4. Create the administrator (once)
```bash
npm run admin:setup:remote
```
You are asked for e-mail and password (min 12 chars). Only a PBKDF2 hash is sent to D1. There is no registration endpoint; to change the password later use Admin → Settings, or `node scripts/setup-admin.js --remote --reset`.

## 5. Push to GitHub
```bash
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<you>/portfolio-website.git
git push -u origin main
```
`.gitignore` already excludes `.dev.vars`, `node_modules` and `.wrangler`. Never commit secrets.

## 6. Connect Cloudflare Pages
Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → select the repo.

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | *(leave empty)* |
| Build output directory | `pages` |
| Root directory | *(empty)* |

Because `wrangler.toml` contains `pages_build_output_dir`, Pages reads bindings (D1 `DB`, R2 `UPLOADS`) from the file. Pages Functions in `/functions` are detected and deployed automatically. Click **Save and Deploy**.

> If your dashboard shows bindings as "managed by wrangler.toml", that is expected. If you prefer dashboard-managed bindings, delete `wrangler.toml`'s binding sections and add them under *Settings → Bindings* (D1 variable `DB`, R2 variable `UPLOADS`).

## 7. Environment variables and secrets (optional features)
*Pages project → Settings → Variables and Secrets* (add as **Secret**, for Production and Preview):

| Name | Purpose |
|---|---|
| `TURNSTILE_SECRET` | Contact-form CAPTCHA. Create a widget at Cloudflare → Turnstile, put the **site key** in Admin → Settings → Security. |
| `RESEND_API_KEY`, `MAIL_FROM`, `NOTIFY_EMAIL` | E-mail notification for new messages via [Resend](https://resend.com) (`MAIL_FROM` must be on a verified domain). |
| `IP_HASH_SALT` | Random string used to salt hashed visitor IPs. |

Redeploy after changing secrets (Deployments → ⋯ → Retry deployment, or push a commit).

## 8. Custom domain
Pages project → **Custom domains → Set up a domain**. HTTPS is automatic and cookies become `Secure` automatically.

## 9. Production smoke test
```bash
BASE_URL=https://<your-site>.pages.dev ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='…' npm run test:smoke
```

## 10. Manual deploy (without Git integration)
```bash
npx wrangler pages project create portfolio-website --production-branch main   # first time only
npm run deploy                                                                  # wrangler pages deploy
```

## Local vs production
| | Local | Production |
|---|---|---|
| Start | `npm run dev` | Git push / `npm run deploy` |
| D1 | `.wrangler/state` (`--local`) | Cloudflare D1 (`--remote`) |
| R2 | local emulation | real bucket |
| Secrets | `.dev.vars` | Pages → Variables and Secrets |
| Admin user | `npm run admin:setup` | `npm run admin:setup:remote` |

## Backups
`npx wrangler d1 export portfolio-db --remote --output backup.sql` (store it privately; it contains contact messages).
