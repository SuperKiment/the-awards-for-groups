// Module JS pur : importé aussi par scripts/create-admin.js, qui tourne sans compilation.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/**
 * Applique les migrations `NNNN_<slug>.sql` non encore jouées, une transaction chacune.
 * @param {import('better-sqlite3').Database} database
 * @param {string} dir
 */
export function migrate(database, dir) {
	database.exec(
		'CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT)'
	);
	const applied = new Set(
		/** @type {string[]} */ (
			database.prepare('SELECT version FROM schema_migrations').pluck().all()
		)
	);
	const insert = database.prepare(
		"INSERT INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'))"
	);
	const files = readdirSync(dir)
		.filter((file) => file.endsWith('.sql'))
		.sort();

	for (const file of files) {
		const version = basename(file, '.sql');
		if (applied.has(version)) continue;
		const sql = readFileSync(join(dir, file), 'utf8');
		database.transaction(() => {
			database.exec(sql);
			insert.run(version);
		})();
	}
}
