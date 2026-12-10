import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { addCategory, createEvent, getEvent, setPhase } from './events';
import { createVoter, getVoter } from './voters';
import {
	MAX_DWELL_MS,
	SKIP,
	getVoterVotes,
	hasSubmittedBallot,
	recordDwell,
	submitVotes
} from './votes';

let database: Database.Database;
let eventId: number;
let categories: number[];
/** Finalistes (a, b) par catégorie. */
let finalists: Record<number, number[]>;

const event = () => getEvent(eventId, database)!;
const newVoter = (forEvent = eventId) =>
	getVoter({ id: forEvent }, createVoter(forEvent, database), database)!;
/** Choix du n-ième finaliste de chaque catégorie. */
const pick = (index: number) =>
	Object.fromEntries(categories.map((id) => [id, finalists[id][index]]));
const submit = (
	voter = newVoter(),
	choices: Record<number, number | typeof SKIP> = pick(0),
	now?: Date
) => submitVotes(event(), voter, choices, now, database);
const nominee = (categoryId: number, name: string, isFinalist = 1, hidden = 0) =>
	Number(
		database
			.prepare(
				'INSERT INTO nominees (category_id, name, name_key, is_finalist, hidden) VALUES (?, ?, ?, ?, ?)'
			)
			.run(categoryId, name, name, isFinalist, hidden).lastInsertRowid
	);

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	eventId = createEvent('Soirée', database).id;
	categories = ['Drôle', 'Gentil'].map(
		(title) => (addCategory(eventId, title, {}, '', {}, database) as { id: number }).id
	);
	finalists = {};
	for (const id of categories) finalists[id] = [nominee(id, 'A'), nominee(id, 'B')];
	setPhase(eventId, 'nominations', database);
	setPhase(eventId, 'voting', database);
});

describe('submitVotes', () => {
	it('enregistre un vote par catégorie', () => {
		const voter = newVoter();

		expect(submit(voter)).toEqual({ ok: true });
		expect(getVoterVotes(voter, database)).toEqual(pick(0));
	});

	it('remplace les votes précédents et met à jour updated_at', () => {
		const voter = newVoter();
		submit(voter, pick(0));
		database.prepare("UPDATE votes SET updated_at = '2000-01-01 00:00:00'").run();

		expect(submit(voter, pick(1))).toEqual({ ok: true });

		expect(getVoterVotes(voter, database)).toEqual(pick(1));
		expect(
			database.prepare("SELECT 1 FROM votes WHERE updated_at < '2001-01-01'").get()
		).toBeUndefined();
		expect(database.prepare('SELECT COUNT(*) AS n FROM votes').get()).toEqual({ n: 2 });
	});

	it('refuse hors phase de vote', () => {
		setPhase(eventId, 'closed', database);

		expect(submit()).toEqual({ ok: false, reason: 'wrong_phase' });
	});

	it("refuse un vote 1 seconde après l'échéance, accepte 1 seconde avant", () => {
		database.prepare("UPDATE events SET vote_deadline = '2026-06-01 20:00:00'").run();

		expect(submit(newVoter(), pick(0), new Date('2026-06-01T20:00:01Z'))).toEqual({
			ok: false,
			reason: 'wrong_phase'
		});
		expect(submit(newVoter(), pick(0), new Date('2026-06-01T19:59:59Z'))).toEqual({ ok: true });
	});

	it("exige un choix pour chaque catégorie et n'enregistre rien sinon", () => {
		const voter = newVoter();
		const [first, second] = categories;

		expect(submit(voter, { [first]: finalists[first][0] })).toEqual({
			ok: false,
			reason: 'missing',
			categoryIds: [second]
		});
		expect(getVoterVotes(voter, database)).toEqual({});
	});

	it("refuse un nominé non finaliste, masqué ou d'une autre catégorie, sans rien écrire", () => {
		const [first, second] = categories;
		const notFinalist = nominee(first, 'C', 0);
		const hidden = nominee(first, 'D', 1, 1);
		const voter = newVoter();

		for (const bad of [notFinalist, hidden, finalists[second][0], 999]) {
			expect(submit(voter, { ...pick(0), [first]: bad })).toEqual({
				ok: false,
				reason: 'invalid_choice'
			});
		}
		expect(getVoterVotes(voter, database)).toEqual({});
	});

	it("refuse un votant d'un autre événement", () => {
		const other = createEvent('Autre', database).id;

		expect(submit(newVoter(other))).toEqual({ ok: false, reason: 'unknown_voter' });
	});
});

describe('abstention', () => {
	it('accepte « je passe » dans une catégorie sans stocker de vote', () => {
		const voter = newVoter();
		const [first, second] = categories;

		expect(submit(voter, { [first]: SKIP, [second]: finalists[second][0] })).toEqual({ ok: true });

		expect(getVoterVotes(voter, database)).toEqual({ [second]: finalists[second][0] });
	});

	it('accepte un bulletin où tout est passé et le marque comme envoyé', () => {
		const voter = newVoter();
		expect(hasSubmittedBallot(voter, database)).toBe(false);

		expect(submit(voter, { [categories[0]]: SKIP, [categories[1]]: SKIP })).toEqual({ ok: true });

		expect(getVoterVotes(voter, database)).toEqual({});
		expect(hasSubmittedBallot(voter, database)).toBe(true);
	});

	it('passer une catégorie déjà votée supprime le vote', () => {
		const voter = newVoter();
		submit(voter, pick(0));

		submit(voter, { ...pick(0), [categories[0]]: SKIP });

		expect(getVoterVotes(voter, database)).toEqual({
			[categories[1]]: finalists[categories[1]][0]
		});
	});

	it("ne marque pas le bulletin comme envoyé s'il est refusé", () => {
		const voter = newVoter();

		submit(voter, { [categories[0]]: SKIP });

		expect(hasSubmittedBallot(voter, database)).toBe(false);
	});
});

describe('recordDwell', () => {
	const dwell = (voterId: number) =>
		database
			.prepare('SELECT category_id, ms FROM vote_dwell WHERE voter_id = ? ORDER BY category_id')
			.all(voterId);

	it('cumule les temps envoyés à chaque bulletin', () => {
		const voter = newVoter();
		const [first, second] = categories;

		recordDwell(voter, { [first]: 1200, [second]: 300 }, database);
		recordDwell(voter, { [first]: 800 }, database);

		expect(dwell(voter.id)).toEqual([
			{ category_id: first, ms: 2000 },
			{ category_id: second, ms: 300 }
		]);
	});

	it('borne chaque temps à 30 min et ignore les valeurs nulles, négatives ou invalides', () => {
		const voter = newVoter();
		const [first, second] = categories;

		recordDwell(voter, { [first]: 99_999_999, [second]: -5 }, database);
		recordDwell(voter, { [second]: Number.NaN }, database);

		expect(MAX_DWELL_MS).toBe(30 * 60 * 1000);
		expect(dwell(voter.id)).toEqual([{ category_id: first, ms: MAX_DWELL_MS }]);
	});

	it("ignore les catégories d'un autre événement", () => {
		const other = createEvent('Autre', database).id;
		const foreign = (addCategory(other, 'X', {}, '', {}, database) as { id: number }).id;
		const voter = newVoter();

		recordDwell(voter, { [foreign]: 1000 }, database);

		expect(dwell(voter.id)).toEqual([]);
	});
});
