import Database from 'better-sqlite3';
import { db } from './db';
import type { Phase } from './events';
import { cleanName, deleteUnreferencedPhoto, upsertNominee } from './nominations';

type Handle = Database.Database;
type Failure<Reason extends string> = { ok: false; reason: Reason };
type Result<Reason extends string = never> =
	{ ok: true } | Failure<'not_found' | 'wrong_phase' | Reason>;

export interface NomineeRow {
	id: number;
	category_id: number;
	name: string;
	photo_path: string | null;
	is_finalist: number;
	hidden: number;
	/** Nombre de propositions reçues. */
	count: number;
	/** Photos fournies par les propositions de ce nominé. */
	photos: string[];
}

/** La modération n'est possible qu'avant l'ouverture du vote. */
const isModerable = (phase: Phase) => phase === 'draft' || phase === 'nominations';

const nomineeContext = (nomineeId: number, database: Handle) =>
	database
		.prepare(
			`SELECT n.id, n.category_id, n.photo_path, e.slug, e.phase FROM nominees n
			 JOIN categories c ON c.id = n.category_id JOIN events e ON e.id = c.event_id WHERE n.id = ?`
		)
		.get(nomineeId) as
		| { id: number; category_id: number; photo_path: string | null; slug: string; phase: Phase }
		| undefined;

/** Nominés de l'événement, les plus proposés d'abord (ex æquo : le plus ancien d'abord). */
export function listNominees(eventId: number, database: Handle = db()): NomineeRow[] {
	const rows = database
		.prepare(
			`SELECT n.id, n.category_id, n.name, n.photo_path, n.is_finalist, n.hidden,
				(SELECT COUNT(*) FROM nominations WHERE nominee_id = n.id) AS count
			 FROM nominees n JOIN categories c ON c.id = n.category_id WHERE c.event_id = ?
			 ORDER BY c.position, count DESC, n.created_at, n.id`
		)
		.all(eventId) as Omit<NomineeRow, 'photos'>[];
	const photos = database
		.prepare(
			`SELECT DISTINCT nn.nominee_id, nn.photo_path FROM nominations nn
			 JOIN categories c ON c.id = nn.category_id WHERE c.event_id = ? AND nn.photo_path IS NOT NULL`
		)
		.all(eventId) as { nominee_id: number; photo_path: string }[];
	return rows.map((row) => ({
		...row,
		photos: photos.filter((p) => p.nominee_id === row.id).map((p) => p.photo_path)
	}));
}

/** Pour chaque catégorie : finalistes = les `finalists_count` nominés non masqués les plus proposés. */
export function preselectFinalists(eventId: number, database: Handle = db()): Result {
	const event = database
		.prepare('SELECT phase, finalists_count FROM events WHERE id = ?')
		.get(eventId) as { phase: Phase; finalists_count: number } | undefined;
	if (!event) return { ok: false, reason: 'not_found' };
	if (!isModerable(event.phase)) return { ok: false, reason: 'wrong_phase' };
	const setFinalist = database.prepare('UPDATE nominees SET is_finalist = ? WHERE id = ?');
	const taken = new Map<number, number>();
	database.transaction(() => {
		for (const nominee of listNominees(eventId, database)) {
			const count = taken.get(nominee.category_id) ?? 0;
			const finalist = !nominee.hidden && count < event.finalists_count;
			if (finalist) taken.set(nominee.category_id, count + 1);
			setFinalist.run(finalist ? 1 : 0, nominee.id);
		}
	})();
	return { ok: true };
}

export function setFinalist(
	nomineeId: number,
	isFinalist: boolean,
	database: Handle = db()
): Result<'hidden'> {
	const nominee = nomineeContext(nomineeId, database);
	if (!nominee) return { ok: false, reason: 'not_found' };
	if (!isModerable(nominee.phase)) return { ok: false, reason: 'wrong_phase' };
	const { changes } = database
		.prepare('UPDATE nominees SET is_finalist = ? WHERE id = ? AND (hidden = 0 OR ? = 0)')
		.run(isFinalist ? 1 : 0, nomineeId, isFinalist ? 1 : 0);
	return changes ? { ok: true } : { ok: false, reason: 'hidden' };
}

/** Masquer un nominé lui retire aussi son statut de finaliste. */
export function setHidden(nomineeId: number, hidden: boolean, database: Handle = db()): Result {
	const nominee = nomineeContext(nomineeId, database);
	if (!nominee) return { ok: false, reason: 'not_found' };
	if (!isModerable(nominee.phase)) return { ok: false, reason: 'wrong_phase' };
	database
		.prepare(
			'UPDATE nominees SET hidden = ?, is_finalist = CASE WHEN ? = 1 THEN 0 ELSE is_finalist END WHERE id = ?'
		)
		.run(hidden ? 1 : 0, hidden ? 1 : 0, nomineeId);
	return { ok: true };
}

/** Ajoute un nominé sans proposition ; fusionne avec un nominé existant de même nom normalisé. */
export function addNominee(
	categoryId: number,
	name: string,
	photo: string | null,
	database: Handle = db()
): Result<'name_required' | 'name_too_long'> {
	const category = database
		.prepare(
			'SELECT e.slug, e.phase FROM categories c JOIN events e ON e.id = c.event_id WHERE c.id = ?'
		)
		.get(categoryId) as { slug: string; phase: Phase } | undefined;
	if (!category) return { ok: false, reason: 'not_found' };
	if (!isModerable(category.phase)) return { ok: false, reason: 'wrong_phase' };
	const cleaned = cleanName(name);
	if (!cleaned.ok) return cleaned;
	upsertNominee(categoryId, cleaned.name, cleaned.key, photo, database);
	deleteUnreferencedPhoto(category.slug, photo, database);
	return { ok: true };
}

/** Rattache les propositions de `sourceId` à `targetId` puis supprime `sourceId`. */
export function mergeNominees(
	sourceId: number,
	targetId: number,
	database: Handle = db()
): Result<'invalid_merge'> {
	const source = nomineeContext(sourceId, database);
	const target = nomineeContext(targetId, database);
	if (!source || !target) return { ok: false, reason: 'not_found' };
	if (!isModerable(source.phase)) return { ok: false, reason: 'wrong_phase' };
	if (sourceId === targetId || source.category_id !== target.category_id) {
		return { ok: false, reason: 'invalid_merge' };
	}
	// Un votant n'a qu'une nomination par catégorie : pas de conflit possible sur (voter, catégorie).
	database.transaction(() => {
		database
			.prepare('UPDATE nominations SET nominee_id = ? WHERE nominee_id = ?')
			.run(targetId, sourceId);
		database
			.prepare('UPDATE nominees SET photo_path = COALESCE(photo_path, ?) WHERE id = ?')
			.run(source.photo_path, targetId);
		database.prepare('DELETE FROM nominees WHERE id = ?').run(sourceId);
	})();
	deleteUnreferencedPhoto(source.slug, source.photo_path, database);
	return { ok: true };
}

/** Choisit la photo du nominé parmi celles de ses propositions. */
export function setNomineePhoto(
	nomineeId: number,
	photo: string,
	database: Handle = db()
): Result<'photo_invalid'> {
	const nominee = nomineeContext(nomineeId, database);
	if (!nominee) return { ok: false, reason: 'not_found' };
	if (!isModerable(nominee.phase)) return { ok: false, reason: 'wrong_phase' };
	const proposed = database
		.prepare('SELECT 1 FROM nominations WHERE nominee_id = ? AND photo_path = ?')
		.get(nomineeId, photo);
	if (!proposed) return { ok: false, reason: 'photo_invalid' };
	database.prepare('UPDATE nominees SET photo_path = ? WHERE id = ?').run(photo, nomineeId);
	deleteUnreferencedPhoto(nominee.slug, nominee.photo_path, database);
	return { ok: true };
}
