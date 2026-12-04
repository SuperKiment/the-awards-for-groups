// Crée un compte admin : `npm run create-admin -- <email>`.
// Mot de passe lu dans ADMIN_PASSWORD, sinon demandé deux fois sans écho.
// Tourne avec node seul (aussi dans l'image Docker de production).
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/migrate.js';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/lib/server/password.js';

/** @param {string} message */
function fail(message) {
	console.error(message);
	process.exit(1);
}

/** Demande le mot de passe deux fois, sans écho dans le terminal. */
async function promptPassword() {
	const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
	const rl = createInterface({ input: process.stdin, output: silent, terminal: true });
	/**
	 * @param {string} question
	 * @returns {Promise<string>}
	 */
	const ask = (question) =>
		new Promise((resolve) => {
			process.stdout.write(question);
			rl.question('', (answer) => {
				process.stdout.write('\n');
				resolve(answer);
			});
		});
	const password = await ask('Mot de passe : ');
	const confirmation = await ask('Confirmer : ');
	rl.close();
	if (password !== confirmation) fail('Les mots de passe ne correspondent pas.');
	return password;
}

const email = process.argv[2]?.trim();
if (!email?.includes('@')) fail('Usage : create-admin <email>');

const password = process.env.ADMIN_PASSWORD ?? (await promptPassword());
if (password.length < MIN_PASSWORD_LENGTH) {
	fail(`Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.`);
}

const path = process.env.DATABASE_PATH ?? 'data/awards.db';
mkdirSync(dirname(path), { recursive: true });
const database = new Database(path);
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');
database.pragma('busy_timeout = 5000');
migrate(database, process.env.MIGRATIONS_DIR ?? 'migrations');

try {
	database
		.prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)')
		.run(email, hashPassword(password));
} catch (error) {
	if (error instanceof Database.SqliteError && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
		fail(`L'email ${email} est déjà utilisé.`);
	}
	throw error;
}
console.log(`Admin ${email} créé.`);
