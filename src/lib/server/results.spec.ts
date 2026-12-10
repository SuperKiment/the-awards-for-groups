import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { addCategory, createEvent, setPhase } from './events';
import { getResults } from './results';
import { createVoter, getVoter } from './voters';
import { SKIP, submitVotes, type Choice } from './votes';
import { getEvent } from './events';

let database: Database.Database;
let eventId: number;
let categories: number[];
/** Finalistes (A, B, C) par catégorie. */
let finalists: Record<number, number[]>;

const nominee = (categoryId: number, name: string, isFinalist = 1, hidden = 0) =>
	Number(
		database
			.prepare(
				'INSERT INTO nominees (category_id, name, name_key, is_finalist, hidden) VALUES (?, ?, ?, ?, ?)'
			)
			.run(categoryId, name, name, isFinalist, hidden).lastInsertRowid
	);

/** Un invité vote pour les finalistes d'index donnés (un index par catégorie, null = je passe). */
const vote = (...indexes: (number | null)[]) => {
	const voter = getVoter({ id: eventId }, createVoter(eventId, database), database)!;
	const choices = Object.fromEntries(
		categories.map((id, i): [number, Choice] => [
			id,
			indexes[i] === null ? SKIP : finalists[id][indexes[i]]
		])
	);
	const result = submitVotes(getEvent(eventId, database)!, voter, choices, undefined, database);
	expect(result).toEqual({ ok: true });
};

const names = (list: { name: string }[]) => list.map((f) => f.name);

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	eventId = createEvent('Soirée', database).id;
	categories = ['Drôle', 'Gentil'].map(
		(title) => (addCategory(eventId, title, {}, '', {}, database) as { id: number }).id
	);
	finalists = {};
	for (const id of categories) {
		finalists[id] = [nominee(id, 'A'), nominee(id, 'B'), nominee(id, 'C')];
	}
	setPhase(eventId, 'nominations', database);
	setPhase(eventId, 'voting', database);
});

describe('getResults', () => {
	it('classe les finalistes par votes décroissants avec le gagnant', () => {
		vote(1, 0);
		vote(1, 0);
		vote(0, 0);

		const { categories: results, voters } = getResults(eventId, database);

		expect(voters).toBe(3);
		expect(results.map((c) => c.title)).toEqual(['Drôle', 'Gentil']);
		expect(results[0].finalists.map((f) => [f.name, f.votes])).toEqual([
			['B', 2],
			['A', 1],
			['C', 0]
		]);
		expect(names(results[0].winners)).toEqual(['B']);
	});

	it('montre tous les ex æquo comme gagnants', () => {
		vote(0, 0);
		vote(1, 0);

		const [first] = getResults(eventId, database).categories;

		expect(names(first.winners)).toEqual(['A', 'B']);
		expect(names(first.finalists)).toEqual(['A', 'B', 'C']);
	});

	it('inclut les finalistes à 0 vote et ne désigne aucun gagnant sans vote', () => {
		const { categories: results, voters } = getResults(eventId, database);

		expect(voters).toBe(0);
		expect(results[0].finalists.map((f) => f.votes)).toEqual([0, 0, 0]);
		expect(results[0].winners).toEqual([]);
	});

	it('ignore les non-finalistes et les nominés masqués', () => {
		const [first] = categories;
		nominee(first, 'D', 0);
		nominee(first, 'E', 1, 1);

		const [result] = getResults(eventId, database).categories;

		expect(names(result.finalists)).toEqual(['A', 'B', 'C']);
	});

	it('compte chaque votant une seule fois et ignore les autres événements', () => {
		vote(0, 1);
		vote(0, 1);
		const other = createEvent('Autre', database).id;
		createVoter(other, database);

		expect(getResults(eventId, database).voters).toBe(2);
		expect(getResults(other, database).voters).toBe(0);
	});

	it('suit la position des catégories', () => {
		database.prepare('UPDATE categories SET position = 5 WHERE id = ?').run(categories[0]);

		const { categories: results } = getResults(eventId, database);

		expect(results.map((c) => c.title)).toEqual(['Gentil', 'Drôle']);
	});
});

describe('abstentions', () => {
	it('ne compte que les votes exprimés et les abstentions par catégorie', () => {
		vote(0, null);
		vote(null, null);
		vote(1, 0);

		const { categories: results, voters } = getResults(eventId, database);

		expect(voters).toBe(3);
		expect(results.map((c) => [c.expressed, c.abstentions])).toEqual([
			[2, 1],
			[1, 2]
		]);
		expect(results[1].finalists.map((f) => f.votes)).toEqual([1, 0, 0]);
	});
});
