import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { addCategory, createEvent, getEvent, setPhase, updateEvent } from './events';
import {
	addNominee,
	listNominees,
	mergeNominees,
	preselectFinalists,
	setFinalist,
	setHidden,
	setNomineePhoto
} from './moderation';
import { proposeNominee } from './nominations';
import { uploadsDir } from './photos';
import { createVoter, getVoter } from './voters';

let database: Database.Database;
let eventId: number;
let slug: string;
let cat: number;
let other: number;

const event = () => getEvent(eventId, database)!;
const propose = (categoryId: number, name: string, photo: string | null = null) =>
	proposeNominee(
		event(),
		getVoter(event(), createVoter(eventId, database), database)!.id,
		{ categoryId, name, photo },
		database
	);
/** Nombre de propositions voulu pour chaque nom, dans l'ordre. */
function proposeMany(categoryId: number, counts: Record<string, number>) {
	for (const [name, count] of Object.entries(counts)) {
		for (let i = 0; i < count; i++) propose(categoryId, name);
	}
}
const list = (categoryId = cat) =>
	listNominees(eventId, database).filter((n) => n.category_id === categoryId);
const byName = (name: string, categoryId = cat) => list(categoryId).find((n) => n.name === name)!;
const finalists = (categoryId = cat) =>
	list(categoryId)
		.filter((n) => n.is_finalist)
		.map((n) => n.name);

/** Nom de photo valide pour une lettre donnée (22 caractères + extension). */
const jpg = (letter: string) => `${letter.repeat(22)}.jpg`;

/** Crée un vrai fichier photo dans le dossier de l'événement et retourne son nom. */
function photoFile(letter: string) {
	mkdirSync(uploadsDir(slug), { recursive: true });
	writeFileSync(join(uploadsDir(slug), jpg(letter)), 'x');
	return jpg(letter);
}
const exists = (name: string) => existsSync(join(uploadsDir(slug), name));

beforeEach(() => {
	process.env.UPLOADS_DIR = mkdtempSync(join(tmpdir(), 'uploads-'));
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	({ id: eventId, slug } = createEvent('Soirée', database));
	cat = (addCategory(eventId, 'Drôle', {}, '', {}, database) as { id: number }).id;
	other = (addCategory(eventId, 'Gentil', {}, '', {}, database) as { id: number }).id;
	setPhase(eventId, 'nominations', database);
});

describe('listNominees', () => {
	it('trie par nombre de propositions décroissant, ex æquo par ancienneté', () => {
		proposeMany(cat, { Alice: 1, Bob: 3, Chloé: 1 });

		expect(list().map((n) => [n.name, n.count])).toEqual([
			['Bob', 3],
			['Alice', 1],
			['Chloé', 1]
		]);
	});

	it('liste les photos des propositions de chaque nominé', () => {
		propose(cat, 'Alice', photoFile('a'));
		propose(cat, 'alice', photoFile('b'));

		expect(byName('Alice').photos.sort()).toEqual([jpg('a'), jpg('b')]);
	});
});

describe('preselectFinalists', () => {
	it('choisit les N plus proposés par catégorie, ex æquo départagés par ancienneté', () => {
		updateEvent(eventId, { name: 'S', voteDeadline: null, finalistsCount: 4 }, database);
		proposeMany(cat, { A: 1, B: 5, C: 3, D: 1, E: 2, F: 1 });
		proposeMany(other, { X: 2 });

		expect(preselectFinalists(eventId, database)).toEqual({ ok: true });

		expect(finalists().sort()).toEqual(['A', 'B', 'C', 'E']);
		expect(finalists(other)).toEqual(['X']);
	});

	it('ignore les masqués et réinitialise les anciens finalistes', () => {
		updateEvent(eventId, { name: 'S', voteDeadline: null, finalistsCount: 4 }, database);
		proposeMany(cat, { A: 5, B: 4, C: 3, D: 2, E: 1 });
		preselectFinalists(eventId, database);
		setHidden(byName('A').id, true, database);

		preselectFinalists(eventId, database);

		expect(finalists().sort()).toEqual(['B', 'C', 'D', 'E']);
		expect(byName('A').is_finalist).toBe(0);
	});

	it('est refusé après la phase nominations', () => {
		database.prepare("UPDATE events SET phase = 'voting' WHERE id = ?").run(eventId);

		expect(preselectFinalists(eventId, database)).toEqual({ ok: false, reason: 'wrong_phase' });
	});
});

describe('setFinalist / setHidden', () => {
	beforeEach(() => proposeMany(cat, { A: 2, B: 1 }));

	it('coche et décoche finaliste', () => {
		const id = byName('B').id;

		expect(setFinalist(id, true, database)).toEqual({ ok: true });
		expect(byName('B').is_finalist).toBe(1);
		setFinalist(id, false, database);
		expect(byName('B').is_finalist).toBe(0);
	});

	it('masquer retire le statut de finaliste et empêche de le redevenir', () => {
		const id = byName('A').id;
		setFinalist(id, true, database);

		expect(setHidden(id, true, database)).toEqual({ ok: true });
		expect(byName('A')).toMatchObject({ hidden: 1, is_finalist: 0 });
		expect(setFinalist(id, true, database)).toEqual({ ok: false, reason: 'hidden' });

		setHidden(id, false, database);
		expect(setFinalist(id, true, database)).toEqual({ ok: true });
	});

	it('refuse un nominé inconnu et les phases voting et suivantes', () => {
		const id = byName('A').id;
		expect(setFinalist(9999, true, database)).toEqual({ ok: false, reason: 'not_found' });

		database.prepare("UPDATE events SET phase = 'voting' WHERE id = ?").run(eventId);
		expect(setFinalist(id, true, database)).toEqual({ ok: false, reason: 'wrong_phase' });
		expect(setHidden(id, true, database)).toEqual({ ok: false, reason: 'wrong_phase' });
	});
});

describe('addNominee', () => {
	it('ajoute un nominé avec sa photo, sans proposition', () => {
		expect(addNominee(cat, ' Zoé ', jpg('z'), database)).toMatchObject({ ok: true });

		expect(byName('Zoé')).toMatchObject({ count: 0, photo_path: jpg('z'), is_finalist: 0 });
	});

	it('fusionne avec un nominé existant de même clé et supprime la photo en trop', () => {
		propose(cat, 'Zoé', photoFile('a'));
		photoFile('z');

		addNominee(cat, 'zoe', jpg('z'), database);

		expect(list()).toHaveLength(1);
		expect(byName('Zoé').photo_path).toBe(jpg('a'));
		expect(exists(jpg('z'))).toBe(false);
	});

	it('valide le nom, la catégorie et la phase', () => {
		expect(addNominee(cat, ' ', null, database)).toEqual({ ok: false, reason: 'name_required' });
		expect(addNominee(cat, 'x'.repeat(61), null, database)).toEqual({
			ok: false,
			reason: 'name_too_long'
		});
		expect(addNominee(9999, 'A', null, database)).toEqual({ ok: false, reason: 'not_found' });
		database.prepare("UPDATE events SET phase = 'closed' WHERE id = ?").run(eventId);
		expect(addNominee(cat, 'A', null, database)).toEqual({ ok: false, reason: 'wrong_phase' });
	});
});

describe('mergeNominees', () => {
	it('déplace les nominations vers la cible et supprime la source', () => {
		proposeMany(cat, { Alice: 2, Alicia: 1 });

		expect(mergeNominees(byName('Alicia').id, byName('Alice').id, database)).toEqual({ ok: true });

		expect(list().map((n) => [n.name, n.count])).toEqual([['Alice', 3]]);
	});

	it('la cible prend la photo de la source si elle n’en a pas, sinon garde la sienne', () => {
		propose(cat, 'Alice');
		propose(cat, 'Alicia', photoFile('s'));
		mergeNominees(byName('Alicia').id, byName('Alice').id, database);
		expect(byName('Alice').photo_path).toBe(jpg('s'));

		propose(cat, 'Bob', photoFile('b'));
		propose(cat, 'Bobby', photoFile('y'));
		mergeNominees(byName('Bobby').id, byName('Bob').id, database);
		expect(byName('Bob').photo_path).toBe(jpg('b'));
		expect(byName('Bob').photos.sort()).toEqual([jpg('b'), jpg('y')]);
		expect(exists(jpg('y'))).toBe(true); // reste une photo de proposition
	});

	it('refuse la fusion d’un nominé avec lui-même ou avec une autre catégorie', () => {
		proposeMany(cat, { A: 1 });
		proposeMany(other, { B: 1 });
		const a = byName('A').id;

		expect(mergeNominees(a, a, database)).toEqual({ ok: false, reason: 'invalid_merge' });
		expect(mergeNominees(a, byName('B', other).id, database)).toEqual({
			ok: false,
			reason: 'invalid_merge'
		});
		expect(mergeNominees(a, 9999, database)).toEqual({ ok: false, reason: 'not_found' });
	});
});

describe('setNomineePhoto', () => {
	it('choisit parmi les photos des propositions du nominé', () => {
		propose(cat, 'Alice', photoFile('a'));
		propose(cat, 'Alice', photoFile('b'));
		const id = byName('Alice').id;

		expect(setNomineePhoto(id, jpg('b'), database)).toEqual({ ok: true });
		expect(byName('Alice').photo_path).toBe(jpg('b'));
	});

	it('refuse une photo qui n’est pas celle d’une de ses propositions', () => {
		propose(cat, 'Alice', photoFile('a'));
		propose(cat, 'Bob', photoFile('b'));

		expect(setNomineePhoto(byName('Alice').id, jpg('b'), database)).toEqual({
			ok: false,
			reason: 'photo_invalid'
		});
		expect(byName('Alice').photo_path).toBe(jpg('a'));
	});
});
