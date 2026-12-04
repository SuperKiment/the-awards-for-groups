import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from './migrate.js';

export { migrate };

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
