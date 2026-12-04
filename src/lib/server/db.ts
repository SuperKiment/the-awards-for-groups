import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import Database from 'better-sqlite3';

/** Applique les migrations `NNNN_<slug>.sql` non encore jouées, une transaction chacune. */
export function migrate(database: Database.Database, dir: string): void {
	database.exec(
		'CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT)'
	);
	const applied = new Set(
		database.prepare('SELECT version FROM schema_migrations').pluck().all() as string[]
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

let instance: Database.Database | undefined;

/** Singleton paresseux : ouvre la base et migre au premier appel. */
export function db(): Database.Database {
	if (instance) return instance;
	const path = process.env.DATABASE_PATH ?? 'data/awards.db';
	mkdirSync(dirname(path), { recursive: true });
	const database = new Database(path);
	database.pragma('journal_mode = WAL');
	database.pragma('foreign_keys = ON');
	database.pragma('busy_timeout = 5000');
	migrate(database, process.env.MIGRATIONS_DIR ?? 'migrations');
	instance = database;
	return instance;
}
