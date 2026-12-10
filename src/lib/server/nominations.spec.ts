import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './db';
import { addCategory, createEvent, getEvent, setPhase } from './events';
import { listVoterNominations, nameKey, proposeNominee } from './nominations';
import { uploadsDir } from './photos';
import { createVoter, getVoter } from './voters';

let database: Database.Database;
let eventId: number;
let slug: string;
let funny: number;
let kind: number;

const event = () => getEvent(eventId, database)!;
const newVoter = () => getVoter(event(), createVoter(eventId, database), database)!.id;
const propose = (voterId: number, categoryId: number, name: string, photo: string | null = null) =>
	proposeNominee(event(), voterId, { categoryId, name, photo }, database);
const nominees = (categoryId: number) =>
	database
		.prepare('SELECT name, name_key, photo_path FROM nominees WHERE category_id = ? ORDER BY id')
		.all(categoryId) as { name: string; name_key: string; photo_path: string | null }[];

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
	funny = (addCategory(eventId, 'Drôle', {}, '', {}, database) as { id: number }).id;
	kind = (addCategory(eventId, 'Gentil', {}, '', {}, database) as { id: number }).id;
	setPhase(eventId, 'nominations', database);
});

describe('nameKey', () => {
	it('minuscule, sans accents, espaces réduits et rognés', () => {
		expect(nameKey('  Éloïse  ')).toBe('eloise');
		expect(nameKey('Jean   PIERRE')).toBe('jean pierre');
		expect(nameKey('eloise')).toBe('eloise');
	});
});

describe('proposeNominee', () => {
	it('crée le nominé et la nomination du votant', () => {
		const voter = newVoter();

		expect(propose(voter, funny, ' Éloïse ')).toEqual({ ok: true });

		expect(nominees(funny)).toEqual([{ name: 'Éloïse', name_key: 'eloise', photo_path: null }]);
		expect(listVoterNominations(voter, database)).toEqual([
			{ category_id: funny, name: 'Éloïse', photo_path: null }
		]);
	});

	it('fusionne les doublons accent/casse en gardant la première graphie', () => {
		propose(newVoter(), funny, 'Éloïse');
		propose(newVoter(), funny, 'eloise ');
		propose(newVoter(), funny, 'ELOISE');

		expect(nominees(funny).map((n) => n.name)).toEqual(['Éloïse']);
		expect(database.prepare('SELECT COUNT(*) AS n FROM nominations').get()).toEqual({ n: 3 });
	});

	it('garde le même nom dans deux catégories comme deux nominés', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul');
		propose(voter, kind, 'Paul');

		expect(nominees(funny)).toHaveLength(1);
		expect(nominees(kind)).toHaveLength(1);
	});

	it('une seule nomination par votant et catégorie : la nouvelle remplace l’ancienne', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul');
		propose(voter, funny, 'Pierre');

		expect(listVoterNominations(voter, database).map((n) => n.name)).toEqual(['Pierre']);
	});

	it('la photo de la première proposition devient celle du nominé, la suivante ne l’écrase pas', () => {
		propose(newVoter(), funny, 'Paul', photoFile('a'));
		propose(newVoter(), funny, 'paul', photoFile('b'));

		expect(nominees(funny)[0].photo_path).toBe(jpg('a'));
	});

	it('supprime l’ancienne photo du votant quand elle n’est plus référencée', () => {
		propose(newVoter(), funny, 'Paul', photoFile('a'));
		const voter = newVoter();
		propose(voter, funny, 'Paul', photoFile('b'));
		propose(voter, funny, 'Pierre', photoFile('c'));

		expect(exists(jpg('a'))).toBe(true); // photo du nominé Paul, encore proposé
		expect(exists(jpg('b'))).toBe(false);
		expect(exists(jpg('c'))).toBe(true);
	});

	it('supprime la photo d’un nominé abandonné', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul', photoFile('a'));
		propose(voter, funny, 'Pierre');

		expect(exists(jpg('a'))).toBe(false);
	});

	it('supprime l’ancien nominé quand plus personne ne le propose, sauf finaliste ou masqué', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul');
		propose(voter, funny, 'Pierre');
		expect(nominees(funny).map((n) => n.name)).toEqual(['Pierre']);

		propose(newVoter(), funny, 'Zoé');
		database.prepare("UPDATE nominees SET is_finalist = 1 WHERE name = 'Pierre'").run();
		propose(voter, funny, 'Léa');
		expect(nominees(funny).map((n) => n.name)).toEqual(['Pierre', 'Zoé', 'Léa']);

		propose(voter, funny, 'Zoé');
		expect(nominees(funny).map((n) => n.name)).toEqual(['Pierre', 'Zoé']);
	});

	it('garde l’ancien nominé tant qu’un autre votant le propose', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul');
		propose(newVoter(), funny, 'paul');
		propose(voter, funny, 'Pierre');

		expect(nominees(funny).map((n) => n.name)).toEqual(['Paul', 'Pierre']);
	});

	it('sans nouvelle photo, garde celle du votant pour le même nominé seulement', () => {
		const voter = newVoter();
		propose(voter, funny, 'Paul', photoFile('a'));
		propose(voter, funny, 'paul');
		expect(listVoterNominations(voter, database)[0].photo_path).toBe(jpg('a'));

		propose(voter, funny, 'Pierre');
		expect(listVoterNominations(voter, database)[0].photo_path).toBeNull();
	});

	it('refuse un nom vide ou de plus de 60 caractères', () => {
		const voter = newVoter();

		expect(propose(voter, funny, '   ')).toEqual({ ok: false, reason: 'name_required' });
		expect(propose(voter, funny, 'x'.repeat(61))).toEqual({ ok: false, reason: 'name_too_long' });
		expect(propose(voter, funny, 'x'.repeat(60))).toEqual({ ok: true });
	});

	it('refuse une catégorie d’un autre événement ou inconnue', () => {
		const other = createEvent('Autre', database).id;
		const foreign = (addCategory(other, 'Z', {}, '', {}, database) as { id: number }).id;

		expect(propose(newVoter(), foreign, 'Paul')).toEqual({ ok: false, reason: 'not_found' });
		expect(propose(newVoter(), 9999, 'Paul')).toEqual({ ok: false, reason: 'not_found' });
	});

	it('refuse hors de la phase nominations, aussi à l’échéance', () => {
		const voter = newVoter();
		setPhase(eventId, 'draft', database);
		expect(propose(voter, funny, 'Paul')).toEqual({ ok: false, reason: 'wrong_phase' });

		setPhase(eventId, 'nominations', database);
		database.prepare("UPDATE events SET phase = 'voting' WHERE id = ?").run(eventId);
		expect(propose(voter, funny, 'Paul')).toEqual({ ok: false, reason: 'wrong_phase' });
		expect(nominees(funny)).toEqual([]);
	});
});

describe('listVoterNominations', () => {
	it('ne retourne que les propositions du votant', () => {
		const a = newVoter();
		const b = newVoter();
		propose(a, funny, 'Paul');

		expect(listVoterNominations(b, database)).toEqual([]);
	});
});
