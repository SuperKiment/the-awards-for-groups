import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';

let dir: string;
let database: Database.Database;

const write = (name: string, sql: string) => writeFileSync(join(dir, name), sql);
const tables = () =>
	database
		.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
		.all()
		.map((row) => (row as { name: string }).name);
const versions = () =>
	database
		.prepare('SELECT version FROM schema_migrations ORDER BY version')
		.all()
		.map((row) => (row as { version: string }).version);

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'migrations-'));
	database = new Database(':memory:');
});

describe('migrate', () => {
	it('applique les migrations dans l’ordre lexical', () => {
		write('0002_second.sql', 'INSERT INTO a VALUES (2);');
		write('0001_first.sql', 'CREATE TABLE a (n INTEGER); INSERT INTO a VALUES (1);');

		migrate(database, dir);

		expect(database.prepare('SELECT n FROM a ORDER BY rowid').all()).toEqual([{ n: 1 }, { n: 2 }]);
		expect(versions()).toEqual(['0001_first', '0002_second']);
	});

	it('ignore les migrations déjà appliquées au second passage', () => {
		write('0001_first.sql', 'CREATE TABLE a (n INTEGER); INSERT INTO a VALUES (1);');

		migrate(database, dir);
		migrate(database, dir);

		expect(database.prepare('SELECT count(*) AS c FROM a').get()).toEqual({ c: 1 });
	});

	it('annule une migration en échec sans la marquer appliquée', () => {
		write('0001_ok.sql', 'CREATE TABLE a (n INTEGER);');
		write('0002_bad.sql', 'CREATE TABLE b (n INTEGER); INSERT INTO missing VALUES (1);');

		expect(() => migrate(database, dir)).toThrow();

		expect(tables()).not.toContain('b');
		expect(versions()).toEqual(['0001_ok']);
	});
});
