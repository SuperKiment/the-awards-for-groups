import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { createEvent, getEvent } from './events';
import { VOTER_COOKIE, createVoter, getVoter, resolveVoter, voterCookieOptions } from './voters';

let database: Database.Database;
let event: NonNullable<ReturnType<typeof getEvent>>;

/** Faux jeu de cookies : mémorise les `set` pour les inspecter. */
function fakeCookies(initial: Record<string, string> = {}) {
	const jar = new Map(Object.entries(initial));
	const sets: { name: string; value: string; options: unknown }[] = [];
	return {
		sets,
		get: (name: string) => jar.get(name),
		set: (name: string, value: string, options: unknown) => {
			jar.set(name, value);
			sets.push({ name, value, options });
		}
	};
}

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	event = getEvent(createEvent('Soirée', database).id, database)!;
});

describe('createVoter / getVoter', () => {
	it('stocke le sha256 du jeton, jamais le jeton', () => {
		const token = createVoter(event.id, database);

		expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
		const row = database.prepare('SELECT token_hash FROM voters').get() as { token_hash: string };
		expect(row.token_hash).toBe(createHash('sha256').update(token).digest('hex'));
	});

	it('retrouve le votant par son jeton pour son événement', () => {
		const token = createVoter(event.id, database);

		expect(getVoter(event, token, database)).toMatchObject({ event_id: event.id });
	});

	it('refuse un jeton inconnu', () => {
		expect(getVoter(event, 'inconnu', database)).toBeNull();
	});

	it('refuse le jeton d’un autre événement', () => {
		const other = getEvent(createEvent('Autre', database).id, database)!;
		const token = createVoter(other.id, database);

		expect(getVoter(event, token, database)).toBeNull();
	});
});

describe('resolveVoter', () => {
	it('crée un votant et pose le cookie quand il est absent', () => {
		const cookies = fakeCookies();

		const voter = resolveVoter(event, cookies, database);

		expect(cookies.sets).toHaveLength(1);
		expect(cookies.sets[0]).toMatchObject({
			name: VOTER_COOKIE,
			options: { path: `/e/${event.slug}`, httpOnly: true, sameSite: 'lax' }
		});
		expect(getVoter(event, cookies.sets[0].value, database)?.id).toBe(voter.id);
	});

	it('réutilise le votant quand le cookie est valide', () => {
		const token = createVoter(event.id, database);
		const cookies = fakeCookies({ [VOTER_COOKIE]: token });

		const voter = resolveVoter(event, cookies, database);

		expect(voter.id).toBe(getVoter(event, token, database)!.id);
		expect(cookies.sets).toHaveLength(0);
	});

	it('remplace un cookie invalide par un nouveau votant', () => {
		const cookies = fakeCookies({ [VOTER_COOKIE]: 'périmé' });

		resolveVoter(event, cookies, database);

		expect(cookies.sets).toHaveLength(1);
		expect(database.prepare('SELECT COUNT(*) AS n FROM voters').get()).toEqual({ n: 1 });
	});
});

describe('voterCookieOptions', () => {
	it('limite le cookie au chemin de l’événement, 30 jours', () => {
		expect(voterCookieOptions('abc')).toMatchObject({
			path: '/e/abc',
			maxAge: 30 * 24 * 3600
		});
	});
});
