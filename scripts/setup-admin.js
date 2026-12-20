#!/usr/bin/env node
/**
 * First-time administrator setup (there is NO public registration endpoint).
 *
 *   node scripts/setup-admin.js --local              # local dev database
 *   node scripts/setup-admin.js --remote             # production D1 database
 *   node scripts/setup-admin.js --remote --reset     # change the password of an existing admin
 *
 * Optional: --email you@example.com  --name "Your Name"
 * Non-interactive: ADMIN_EMAIL and ADMIN_PASSWORD environment variables.
 *
 * The password is hashed here with PBKDF2-SHA256 (same format the Worker verifies) and only the hash is sent to D1.
 */
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync, unlinkSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readline from 'node:readline';

const DB_NAME = 'portfolio-db';
const args = process.argv.slice(2);
const has = (n) => args.includes(`--${n}`);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i > -1 ? args[i + 1] : undefined; };

if (has('local') === has('remote')) { console.error('Specify exactly one of --local or --remote.'); process.exit(1); }
const target = has('remote') ? '--remote' : '--local';

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.stdoutMuted = false;
    rl._writeToOutput = (s) => { if (rl.stdoutMuted && !/[\r\n]/.test(s)) rl.output.write('*'); else rl.output.write(s); };
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
    rl.stdoutMuted = hidden;
  });
}

function wrangler(extra) {
  const r = spawnSync('npx', ['wrangler', 'd1', 'execute', DB_NAME, target, ...extra], { encoding: 'utf8', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error(r.stdout || ''); console.error(r.stderr || ''); console.error('wrangler failed. Have you created the database and run the migrations?'); process.exit(1); }
  return r.stdout;
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const email = (opt('email') || process.env.ADMIN_EMAIL || await ask('Admin email: ')).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { console.error('Invalid email address.'); process.exit(1); }
const name = (opt('name') || process.env.ADMIN_NAME || 'Admin').trim().slice(0, 80);

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await ask('Password (min 12 characters): ', true);
  const again = await ask('Repeat password: ', true);
  if (password !== again) { console.error('Passwords do not match.'); process.exit(1); }
}
if (password.length < 12) { console.error('Password must be at least 12 characters.'); process.exit(1); }

const ITER = 100000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITER, 32, 'sha256');
const stored = `pbkdf2$${ITER}$${salt.toString('base64')}$${hash.toString('base64')}`;

const countJson = wrangler(['--json', '--command', 'SELECT COUNT(*) AS n FROM admins']);
let count = 0;
try { count = JSON.parse(countJson)[0].results[0].n; } catch { /* ignore */ }

let sql;
if (has('reset')) {
  if (!count) { console.error('No administrator exists yet. Run without --reset.'); process.exit(1); }
  sql = `UPDATE admins SET password_hash = ${q(stored)} WHERE email = ${q(email)}; DELETE FROM sessions WHERE admin_id IN (SELECT id FROM admins WHERE email = ${q(email)});`;
} else {
  if (count) { console.error('An administrator already exists. Use --reset to change the password.'); process.exit(1); }
  sql = `INSERT INTO admins (email, name, password_hash) SELECT ${q(email)}, ${q(name)}, ${q(stored)} WHERE NOT EXISTS (SELECT 1 FROM admins);`;
}

const dir = mkdtempSync(join(tmpdir(), 'admin-setup-'));
const file = join(dir, 'setup.sql');
writeFileSync(file, sql, { mode: 0o600 });
try { wrangler(['--file', file]); } finally { try { unlinkSync(file); rmSync(dir, { recursive: true }); } catch { /* ignore */ } }
console.log(`\n✔ Administrator ${has('reset') ? 'password updated' : 'created'} for ${email} (${has('remote') ? 'production' : 'local'} database).`);
console.log('  Sign in at /admin/login');
