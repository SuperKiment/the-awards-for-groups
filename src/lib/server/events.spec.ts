import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import {
	PHASES,
	addCategory,
	createEvent,
	deleteCategory,
	deleteEvent,
	effectivePhase,
	getEvent,
	getEventBySlug,
	listCategories,
	listEvents,
	moveCategory,
	setPhase,
	updateCategory,
	updateEvent
} from './events';

let database: Database.Database;
let eventId: number;

const titles = (id: number) => listCategories(id, database).map((c) => c.title);
const phase = (id: number) => getEvent(id, database)!.phase;

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	eventId = createEvent('Soirée 2026', database).id;
});

describe('createEvent / lecture', () => {
	it('crée un événement en brouillon avec un slug de 10 caractères URL-safe', () => {
		const { id, slug } = createEvent('Autre', database);

		expect(slug).toMatch(/^[A-Za-z0-9_-]{10}$/);
		expect(getEvent(id, database)).toMatchObject({ name: 'Autre', slug, phase: 'draft' });
	});

	it('génère des slugs distincts', () => {
		expect(createEvent('A', database).slug).not.toBe(createEvent('B', database).slug);
	});

	it('retrouve un événement par slug, null si inconnu', () => {
		const { slug } = createEvent('Autre', database);

		expect(getEventBySlug(slug, database)?.name).toBe('Autre');
		expect(getEventBySlug('inconnu', database)).toBeNull();
		expect(getEvent(9999, database)).toBeNull();
	});

	it('liste les événements, le plus récent en premier', () => {
		const second = createEvent('Second', database).id;

		expect(listEvents(database).map((e) => e.id)).toEqual([second, eventId]);
	});
});

describe('updateEvent', () => {
	it('met à jour nom, échéance et nombre de finalistes', () => {
		const result = updateEvent(
			eventId,
			{ name: ' Nouveau ', voteDeadline: '2026-07-15 18:30:00', finalistsCount: 6 },
			database
		);

		expect(result).toEqual({ ok: true });
		expect(getEvent(eventId, database)).toMatchObject({
			name: 'Nouveau',
			vote_deadline: '2026-07-15 18:30:00',
			finalists_count: 6
		});
	});

	it('accepte une échéance vide', () => {
		updateEvent(
			eventId,
			{ name: 'X', voteDeadline: '2026-07-15 18:30:00', finalistsCount: 5 },
			database
		);
		updateEvent(eventId, { name: 'X', voteDeadline: null, finalistsCount: 5 }, database);

		expect(getEvent(eventId, database)!.vote_deadline).toBeNull();
	});

	it('refuse un nom vide', () => {
		expect(
			updateEvent(eventId, { name: '  ', voteDeadline: null, finalistsCount: 5 }, database)
		).toEqual({
			ok: false,
			reason: 'name_required'
		});
	});

	it.each([3, 7, 4.5])('refuse %s finalistes', (finalistsCount) => {
		expect(
			updateEvent(eventId, { name: 'X', voteDeadline: null, finalistsCount }, database)
		).toEqual({
			ok: false,
			reason: 'finalists_invalid'
		});
	});

	it('refuse un événement inconnu', () => {
		expect(
			updateEvent(9999, { name: 'X', voteDeadline: null, finalistsCount: 5 }, database)
		).toEqual({
			ok: false,
			reason: 'not_found'
		});
	});
});

describe('deleteEvent', () => {
	let uploads: string;

	beforeEach(() => {
		uploads = mkdtempSync(join(tmpdir(), 'uploads-'));
		process.env.UPLOADS_DIR = uploads;
	});

	it('supprime l’événement, ses catégories et son dossier de photos', () => {
		const { slug } = getEvent(eventId, database)!;
		addCategory(eventId, 'Drôle', {}, '', {}, database);
		mkdirSync(join(uploads, slug));
		writeFileSync(join(uploads, slug, 'a.jpg'), 'x');

		deleteEvent(eventId, database);

		expect(getEvent(eventId, database)).toBeNull();
		expect(listCategories(eventId, database)).toEqual([]);
		expect(existsSync(join(uploads, slug))).toBe(false);
	});

	it('ne plante pas si le dossier de photos n’existe pas', () => {
		expect(() => deleteEvent(eventId, database)).not.toThrow();
		expect(getEvent(eventId, database)).toBeNull();
	});
});

describe('catégories', () => {
	it('ajoute en fin de liste avec traductions non vides seulement', () => {
		const result = addCategory(
			eventId,
			' Drôle ',
			{ en: 'Funny', es: ' ', de: '' },
			' Celui qui fait rire ',
			{ en: ' The funny one ', it: ' ' },
			database
		);

		expect(result).toEqual({ ok: true, id: expect.any(Number) as number });
		expect(listCategories(eventId, database)[0]).toMatchObject({
			title: 'Drôle',
			title_i18n: '{"en":"Funny"}',
			description: 'Celui qui fait rire',
			description_i18n: '{"en":"The funny one"}'
		});
	});

	it('conserve l’ordre d’ajout', () => {
		addCategory(eventId, 'A', {}, '', {}, database);
		addCategory(eventId, 'B', {}, '', {}, database);

		expect(titles(eventId)).toEqual(['A', 'B']);
	});

	it('refuse un titre français vide', () => {
		expect(addCategory(eventId, ' ', {}, '', {}, database)).toEqual({
			ok: false,
			reason: 'title_required'
		});
	});

	it('modifie une catégorie', () => {
		const result = addCategory(eventId, 'A', {}, '', {}, database);
		const id = (result as { id: number }).id;

		expect(
			updateCategory(id, 'A2', { it: 'Il più' }, 'Desc', { it: 'Descrizione' }, database)
		).toEqual({ ok: true });
		expect(listCategories(eventId, database)[0]).toMatchObject({
			title: 'A2',
			title_i18n: '{"it":"Il più"}',
			description: 'Desc',
			description_i18n: '{"it":"Descrizione"}'
		});
	});

	it('supprime une catégorie', () => {
		const id = (addCategory(eventId, 'A', {}, '', {}, database) as { id: number }).id;

		expect(deleteCategory(id, database)).toEqual({ ok: true });
		expect(titles(eventId)).toEqual([]);
	});

	it('déplace vers le haut et vers le bas, sans effet aux extrémités', () => {
		const a = (addCategory(eventId, 'A', {}, '', {}, database) as { id: number }).id;
		const b = (addCategory(eventId, 'B', {}, '', {}, database) as { id: number }).id;
		addCategory(eventId, 'C', {}, '', {}, database);

		moveCategory(b, 'up', database);
		expect(titles(eventId)).toEqual(['B', 'A', 'C']);
		moveCategory(a, 'down', database);
		expect(titles(eventId)).toEqual(['B', 'C', 'A']);
		moveCategory(b, 'up', database);
		expect(titles(eventId)).toEqual(['B', 'C', 'A']);
	});

	it('ne déplace pas entre événements', () => {
		const other = createEvent('Autre', database).id;
		const a = (addCategory(eventId, 'A', {}, '', {}, database) as { id: number }).id;
		addCategory(other, 'Z', {}, '', {}, database);

		moveCategory(a, 'down', database);

		expect(titles(eventId)).toEqual(['A']);
		expect(titles(other)).toEqual(['Z']);
	});

	it('refuse toute modification hors brouillon', () => {
		const id = (addCategory(eventId, 'A', {}, '', {}, database) as { id: number }).id;
		setPhase(eventId, 'nominations', database);

		const locked = { ok: false, reason: 'locked' };
		expect(addCategory(eventId, 'B', {}, '', {}, database)).toEqual(locked);
		expect(updateCategory(id, 'A2', {}, '', {}, database)).toEqual(locked);
		expect(deleteCategory(id, database)).toEqual(locked);
		expect(moveCategory(id, 'down', database)).toEqual(locked);
		expect(titles(eventId)).toEqual(['A']);
	});

	it('autorise de nouveau les modifications après retour en brouillon', () => {
		addCategory(eventId, 'A', {}, '', {}, database);
		setPhase(eventId, 'nominations', database);
		setPhase(eventId, 'draft', database);

		expect(addCategory(eventId, 'B', {}, '', {}, database).ok).toBe(true);
	});

	it('signale une catégorie ou un événement inconnu', () => {
		expect(addCategory(9999, 'A', {}, '', {}, database)).toEqual({
			ok: false,
			reason: 'not_found'
		});
		expect(updateCategory(9999, 'A', {}, '', {}, database)).toEqual({
			ok: false,
			reason: 'not_found'
		});
		expect(deleteCategory(9999, database)).toEqual({ ok: false, reason: 'not_found' });
		expect(moveCategory(9999, 'up', database)).toEqual({ ok: false, reason: 'not_found' });
	});
});

describe('setPhase', () => {
	beforeEach(() => {
		addCategory(eventId, 'A', {}, '', {}, database);
	});

	it('avance phase par phase puis recule', () => {
		const { id } = listCategories(eventId, database)[0];
		for (const name of ['a', 'b']) {
			database
				.prepare(
					'INSERT INTO nominees (category_id, name, name_key, is_finalist) VALUES (?, ?, ?, 1)'
				)
				.run(id, name, name);
		}
		for (const next of PHASES.slice(1)) {
			expect(setPhase(eventId, next, database)).toEqual({ ok: true });
			expect(phase(eventId)).toBe(next);
		}
		expect(setPhase(eventId, 'closed', database)).toEqual({ ok: true });
		expect(phase(eventId)).toBe('closed');
	});

	it('refuse de sauter une phase ou de rester sur place', () => {
		const invalid = { ok: false, reason: 'invalid_transition' };
		expect(setPhase(eventId, 'voting', database)).toEqual(invalid);
		expect(setPhase(eventId, 'draft', database)).toEqual(invalid);
		expect(phase(eventId)).toBe('draft');
	});

	it('refuse de quitter le brouillon sans catégorie', () => {
		const empty = createEvent('Vide', database).id;

		expect(setPhase(empty, 'nominations', database)).toEqual({
			ok: false,
			reason: 'no_categories'
		});
		expect(phase(empty)).toBe('draft');
	});

	it('refuse de passer au vote tant qu’une catégorie a moins de 2 finalistes non masqués', () => {
		const second = (addCategory(eventId, 'B', {}, '', {}, database) as { id: number }).id;
		const [first] = listCategories(eventId, database);
		setPhase(eventId, 'nominations', database);
		const nominee = database.prepare(
			'INSERT INTO nominees (category_id, name, name_key, is_finalist, hidden) VALUES (?, ?, ?, ?, ?)'
		);
		nominee.run(first.id, 'a1', 'a1', 1, 0);
		nominee.run(first.id, 'a2', 'a2', 1, 0);
		nominee.run(second, 'b1', 'b1', 1, 0);
		nominee.run(second, 'b2', 'b2', 1, 1); // masqué : ne compte pas
		nominee.run(second, 'b3', 'b3', 0, 0); // pas finaliste

		expect(setPhase(eventId, 'voting', database)).toEqual({
			ok: false,
			reason: 'not_enough_finalists'
		});
		expect(phase(eventId)).toBe('nominations');

		database.prepare('UPDATE nominees SET is_finalist = 1, hidden = 0 WHERE name = ?').run('b3');
		expect(setPhase(eventId, 'voting', database)).toEqual({ ok: true });
	});

	it('autorise de reculer du vote vers les nominations sans condition', () => {
		database.prepare("UPDATE events SET phase = 'voting' WHERE id = ?").run(eventId);

		expect(setPhase(eventId, 'nominations', database)).toEqual({ ok: true });
	});

	it('refuse un événement inconnu', () => {
		expect(setPhase(9999, 'nominations', database)).toEqual({ ok: false, reason: 'not_found' });
	});
});

describe('effectivePhase', () => {
	const now = new Date('2026-07-15T18:00:00Z');
	const voting = (vote_deadline: string | null) => ({ phase: 'voting' as const, vote_deadline });

	it('passe en closed quand l’échéance de vote est dépassée', () => {
		expect(effectivePhase(voting('2026-07-15 17:59:59'), now)).toBe('closed');
	});

	it('reste en voting avant l’échéance ou sans échéance', () => {
		expect(effectivePhase(voting('2026-07-15 18:00:01'), now)).toBe('voting');
		expect(effectivePhase(voting(null), now)).toBe('voting');
	});

	it('ne touche pas aux autres phases', () => {
		expect(
			effectivePhase({ phase: 'nominations', vote_deadline: '2020-01-01 00:00:00' }, now)
		).toBe('nominations');
		expect(effectivePhase({ phase: 'reveal', vote_deadline: '2020-01-01 00:00:00' }, now)).toBe(
			'reveal'
		);
	});
});
