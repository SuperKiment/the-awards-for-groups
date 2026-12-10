import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { addCategory, createEvent, getEvent, setPhase } from './events';
import { getCategoryStats, pickStats, type Stat } from './stats';
import { createVoter, getVoter } from './voters';
import { SKIP, recordDwell, submitVotes, type Choice } from './votes';

let database: Database.Database;
let eventId: number;
let categories: number[];
/** Finalistes (A, B, C) par catégorie. */
let finalists: Record<number, number[]>;

const nominee = (categoryId: number, name: string) =>
	Number(
		database
			.prepare(
				'INSERT INTO nominees (category_id, name, name_key, is_finalist) VALUES (?, ?, ?, 1)'
			)
			.run(categoryId, name, name).lastInsertRowid
	);

const newVoter = () => getVoter({ id: eventId }, createVoter(eventId, database), database)!;

/** Un invité vote pour les finalistes d'index donnés (null = je passe) ; retourne le votant. */
const vote = (...indexes: (number | null)[]) => {
	const voter = newVoter();
	const choices = Object.fromEntries(
		categories.map((id, i): [number, Choice] => [
			id,
			indexes[i] === null ? SKIP : finalists[id][indexes[i]]
		])
	);
	expect(submitVotes(getEvent(eventId, database)!, voter, choices, undefined, database)).toEqual({
		ok: true
	});
	return voter;
};

/** Proposition pendant les nominations, par un nouvel invité. */
const propose = (categoryId: number, nomineeId: number, photo: string | null = null) =>
	database
		.prepare(
			'INSERT INTO nominations (voter_id, category_id, nominee_id, photo_path) VALUES (?, ?, ?, ?)'
		)
		.run(newVoter().id, categoryId, nomineeId, photo);

const stats = () => getCategoryStats(eventId, database);
const statsOf = (index: number) => stats()[index].stats;
const value = (list: Stat[], key: Stat['key']) => list.find((stat) => stat.key === key)?.value;
const keys = (list: Stat[]) => list.map((stat) => stat.key);

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	eventId = createEvent('Soirée', database).id;
	categories = ['Drôle', 'Gentil', 'Danseur'].map(
		(title) => (addCategory(eventId, title, {}, '', {}, database) as { id: number }).id
	);
	finalists = {};
	for (const id of categories) {
		finalists[id] = [nominee(id, 'A'), nominee(id, 'B'), nominee(id, 'C')];
	}
	setPhase(eventId, 'nominations', database);
	setPhase(eventId, 'voting', database);
});

describe('getCategoryStats', () => {
	it('suit les catégories dans leur ordre', () => {
		expect(stats().map((c) => c.categoryId)).toEqual(categories);
	});

	it('donne votants, part du gagnant et avance sur le deuxième', () => {
		vote(0, 0, 0);
		vote(0, 1, 0);
		vote(1, 2, 0);

		const first = statsOf(0);

		expect(value(first, 'voters')).toBe(3);
		expect(value(first, 'share')).toBe(67);
		expect(value(first, 'margin')).toBe(1);
		expect(keys(first)).not.toContain('tie');
	});

	it('signale une égalité sans avance ni part individuelle', () => {
		vote(0, 0, 0);
		vote(1, 1, 0);

		const first = statsOf(0);

		expect(value(first, 'tie')).toBe(2);
		expect(value(first, 'share_tie')).toBe(50);
		expect(keys(first)).not.toContain('share');
		expect(keys(first)).not.toContain('margin');
	});

	it('compte les abstentions de la catégorie', () => {
		vote(0, null, 0);
		vote(null, null, 0);

		expect(value(statsOf(0), 'abstentions')).toBe(1);
		expect(value(statsOf(1), 'abstentions')).toBe(2);
		expect(keys(statsOf(2))).not.toContain('abstentions');
		expect(keys(statsOf(1))).not.toContain('voters');
	});

	it('résume les nominations et qui avait proposé le gagnant', () => {
		const [first] = categories;
		const [a, b] = finalists[first];
		propose(first, a, 'a.jpg');
		propose(first, a);
		propose(first, b, 'b.jpg');
		vote(0, 0, 0);

		const list = statsOf(0);

		expect(value(list, 'nominations')).toBe(3);
		expect(value(list, 'names')).toBe(2);
		expect(value(list, 'photos')).toBe(2);
		expect(value(list, 'proposers')).toBe(2);
	});

	it('cumule les propositions des ex æquo', () => {
		const [first] = categories;
		const [a, b] = finalists[first];
		propose(first, a);
		propose(first, b);
		vote(0, 0, 0);
		vote(1, 0, 0);

		const list = statsOf(0);

		expect(value(list, 'proposers_tie')).toBe(2);
		expect(keys(list)).not.toContain('proposers');
	});

	it('donne le temps moyen passé et désigne les catégories la plus hésitante et la plus rapide', () => {
		const [first, second, third] = categories;
		recordDwell(vote(0, 0, 0), { [first]: 4000, [second]: 20_000, [third]: 9000 }, database);
		recordDwell(vote(0, 0, 0), { [first]: 2000, [second]: 10_000 }, database);

		const [one, two, three] = stats().map((c) => c.stats);

		expect(value(one, 'dwell')).toBe(3);
		expect(value(two, 'dwell')).toBe(15);
		expect(value(three, 'dwell')).toBe(9);
		expect(keys(two)).toContain('most_hesitant');
		expect(keys(one)).toContain('fastest');
		expect(keys(three)).not.toContain('most_hesitant');
		expect(keys(three)).not.toContain('fastest');
	});

	it('désigne la catégorie la plus disputée des nominations', () => {
		const [first, second] = categories;
		propose(first, finalists[first][0]);
		propose(second, finalists[second][0]);
		propose(second, finalists[second][1]);

		expect(keys(statsOf(1))).toContain('busiest_nominations');
		expect(keys(statsOf(0))).not.toContain('busiest_nominations');
	});

	it("ne désigne aucun record en cas d'égalité", () => {
		const [first, second] = categories;
		propose(first, finalists[first][0]);
		propose(second, finalists[second][0]);

		expect(stats().flatMap((c) => keys(c.stats))).not.toContain('busiest_nominations');
	});

	it('donne les heures (Paris) du dernier vote et du plus ancien vote encore valable', () => {
		vote(0, 0, 0);
		vote(0, 0, 0);
		const [first] = categories;
		const at = database.prepare('UPDATE votes SET updated_at = ? WHERE rowid = ?');
		const rows = database
			.prepare('SELECT rowid FROM votes WHERE category_id = ? ORDER BY rowid')
			.pluck()
			.all(first) as number[];
		at.run('2026-06-01 19:05:00', rows[0]);
		at.run('2026-06-01 21:42:00', rows[1]);

		const list = statsOf(0);

		expect(value(list, 'oldest_vote')).toBe('21:05');
		expect(value(list, 'last_vote')).toBe('23:42');
	});

	it('donne le nombre total de votants sur la première catégorie seulement', () => {
		vote(0, 0, 0);
		vote(null, null, null);

		expect(value(statsOf(0), 'total_voters')).toBe(2);
		expect(keys(statsOf(1))).not.toContain('total_voters');
	});

	it('omet les faits nuls et ne donne aucun nom', () => {
		vote(0, null, 0);

		const all = stats().flatMap((c) => c.stats);

		for (const stat of all) {
			expect(stat.value, stat.key).not.toBe(0);
			expect(String(stat.value ?? '')).toMatch(/^(\d+|\d\d:\d\d)?$/);
		}
		expect(keys(statsOf(1))).toEqual(['abstentions']);
	});
});

describe('pickStats', () => {
	const pool: Stat[] = ['voters', 'share', 'margin', 'dwell', 'last_vote', 'photos'].map((key) => ({
		key: key as Stat['key'],
		value: 1
	}));

	it('tire 3 ou 4 faits distincts du lot', () => {
		for (const roll of [0, 0.49, 0.5, 0.99]) {
			const picked = pickStats(pool, () => roll);

			expect(picked.length).toBe(roll < 0.5 ? 3 : 4);
			expect(new Set(picked).size).toBe(picked.length);
			for (const stat of picked) expect(pool).toContain(stat);
		}
	});

	it('garde tout le lot quand il est petit, sans le modifier', () => {
		const small = pool.slice(0, 2);

		const picked = pickStats(small);

		expect(picked).toHaveLength(2);
		expect(picked).toEqual(expect.arrayContaining(small));
		expect(small.map((s) => s.key)).toEqual(['voters', 'share']);
	});
});
