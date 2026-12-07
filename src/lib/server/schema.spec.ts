import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';

let database: Database.Database;

const count = (table: string) =>
	(database.prepare(`SELECT count(*) AS c FROM ${table}`).get() as { c: number }).c;

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
});

/** Insère un événement complet avec une ligne dans chaque table enfant. */
function seedEvent() {
	database.exec(`
		INSERT INTO admins (email, password_hash) VALUES ('a@x.io', 'h');
		INSERT INTO admin_sessions (id, admin_id, expires_at) VALUES ('s', 1, '2099-01-01');
		INSERT INTO admin_invites (token_hash, created_by, expires_at) VALUES ('t', 1, '2099-01-01');
		INSERT INTO events (slug, name) VALUES ('soiree', 'Soirée');
		INSERT INTO categories (event_id, position, title) VALUES (1, 0, 'Le plus drôle');
		INSERT INTO voters (event_id, token_hash) VALUES (1, 'v');
		INSERT INTO nominees (category_id, name, name_key) VALUES (1, 'Alice', 'alice');
		INSERT INTO nominations (voter_id, category_id, nominee_id) VALUES (1, 1, 1);
		INSERT INTO votes (voter_id, category_id, nominee_id) VALUES (1, 1, 1);
	`);
}

describe('schéma 0002', () => {
	it('applique les valeurs par défaut des événements', () => {
		database.exec("INSERT INTO events (slug, name) VALUES ('soiree', 'Soirée')");

		const row = database.prepare('SELECT phase, finalists_count, created_at FROM events').get();

		expect(row).toMatchObject({ phase: 'draft', finalists_count: 5 });
		expect((row as { created_at: string }).created_at).toMatch(/^\d{4}-\d{2}-\d{2} /);
	});

	it('refuse une phase inconnue', () => {
		expect(() =>
			database.exec("INSERT INTO events (slug, name, phase) VALUES ('s', 'n', 'oups')")
		).toThrow(/CHECK/);
	});

	it('refuse un nombre de finalistes hors de 4 à 6', () => {
		expect(() =>
			database.exec("INSERT INTO events (slug, name, finalists_count) VALUES ('s', 'n', 7)")
		).toThrow(/CHECK/);
	});

	it('rend l’email admin unique sans tenir compte de la casse', () => {
		database.exec("INSERT INTO admins (email, password_hash) VALUES ('A@x.io', 'h')");

		expect(() =>
			database.exec("INSERT INTO admins (email, password_hash) VALUES ('a@X.io', 'h')")
		).toThrow(/UNIQUE/);
	});

	it('refuse un doublon de nominé dans une catégorie', () => {
		seedEvent();

		expect(() =>
			database.exec(
				"INSERT INTO nominees (category_id, name, name_key) VALUES (1, 'ALICE', 'alice')"
			)
		).toThrow(/UNIQUE/);
	});

	it('refuse deux votes du même votant dans une catégorie', () => {
		seedEvent();

		expect(() =>
			database.exec('INSERT INTO votes (voter_id, category_id, nominee_id) VALUES (1, 1, 1)')
		).toThrow(/UNIQUE|PRIMARY KEY/);
	});

	it('supprimer un événement supprime toutes les tables enfants', () => {
		seedEvent();

		database.exec('DELETE FROM events');

		for (const table of ['categories', 'voters', 'nominees', 'nominations', 'votes']) {
			expect(count(table), table).toBe(0);
		}
	});

	it('supprimer un admin supprime ses sessions et invitations', () => {
		seedEvent();

		database.exec('DELETE FROM admins');

		expect(count('admin_sessions')).toBe(0);
		expect(count('admin_invites')).toBe(0);
	});
});

describe('schéma 0003', () => {
	it('supprimer un événement supprime les temps de lecture', () => {
		seedEvent();
		database.exec('INSERT INTO vote_dwell (voter_id, category_id, ms) VALUES (1, 1, 500)');

		database.exec('DELETE FROM events');

		expect(count('vote_dwell')).toBe(0);
	});

	it('date les bulletins déjà envoyés avec leur dernier vote', () => {
		const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
		for (const file of ['0001_init.sql', '0002_schema.sql']) {
			copyFileSync(join('migrations', file), join(dir, file));
		}
		const legacy = new Database(':memory:');
		migrate(legacy, dir);
		legacy.exec(`
			INSERT INTO events (slug, name) VALUES ('soiree', 'Soirée');
			INSERT INTO categories (event_id, position, title) VALUES (1, 0, 'A'), (1, 1, 'B');
			INSERT INTO voters (event_id, token_hash) VALUES (1, 'v'), (1, 'w');
			INSERT INTO nominees (category_id, name, name_key) VALUES (1, 'Alice', 'alice'), (2, 'Bob', 'bob');
			INSERT INTO votes (voter_id, category_id, nominee_id, updated_at)
				VALUES (1, 1, 1, '2026-01-01 20:00:00'), (1, 2, 2, '2026-01-01 21:00:00');
		`);
		copyFileSync('migrations/0003_abstention_dwell.sql', join(dir, '0003_abstention_dwell.sql'));

		migrate(legacy, dir);

		expect(legacy.prepare('SELECT id, ballot_submitted_at FROM voters ORDER BY id').all()).toEqual([
			{ id: 1, ballot_submitted_at: '2026-01-01 21:00:00' },
			{ id: 2, ballot_submitted_at: null }
		]);
	});
});
