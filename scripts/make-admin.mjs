// Promotes an account to admin, creating it first if the email is new.
//   npm run make-admin -- --email you@example.com --name "Your Name" --password "…"
// On Supabase, set the role in the dashboard instead (see README).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { migrate } from '../lib/migrate.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, index, all) => {
    if (arg.startsWith('--')) pairs.push([arg.slice(2), all[index + 1]?.startsWith('--') ? '' : all[index + 1] ?? '']);
    return pairs;
  }, []),
);

const email = String(args.email || '').trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Pass --email you@example.com');
  process.exit(1);
}

const dbPath = process.env.DATABASE_PATH || path.join(root, 'database', 'RAFA Associates.sqlite');
if (!fs.existsSync(dbPath)) {
  console.error(`No database at ${dbPath}. Run "npm run db:init" first.`);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(root, 'database', 'schema.sql'), 'utf8'));
migrate(db);

const existing = db.prepare('SELECT id, email, role FROM users WHERE email = ? COLLATE NOCASE').get(email);

if (existing) {
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
  console.log(`${email} is now an admin. Sign out and back in to pick up the role.`);
} else {
  const password = String(args.password || '');
  if (password.length < 8) {
    console.error(`No account exists for ${email}. Pass --password (8+ characters) to create one.`);
    db.close();
    process.exit(1);
  }
  const name = String(args.name || email.split('@')[0]).trim();
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  db.prepare("INSERT INTO users (full_name, email, password_hash, password_salt, role) VALUES (?, ?, ?, ?, 'admin')")
    .run(name, email, hash, salt);
  console.log(`Created admin account ${email}. Sign in at /login, then open /admin.`);
}

db.close();
