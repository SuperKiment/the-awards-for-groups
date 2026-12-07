import Database from 'better-sqlite3';
import { db } from './db';
import { effectivePhase, type EventRow } from './events';
import { deletePhoto } from './photos';

export const MAX_NAME_LENGTH = 60;

type Handle = Database.Database;

/** Clé de fusion des doublons : minuscules, sans accents, espaces réduits et rognés. */
export const nameKey = (name: string) =>
	name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Supprime la photo du disque si plus aucun nominé ni aucune nomination ne la référence. */
export function deleteUnreferencedPhoto(
	slug: string,
	file: string | null,
	database: Handle = db()
): void {
	if (!file) return;
	const used = database
		.prepare(
			'SELECT 1 FROM nominations WHERE photo_path = ? UNION ALL SELECT 1 FROM nominees WHERE photo_path = ?'
		)
		.get(file, file);
	if (!used) deletePhoto(slug, file);
}

/** Supprime un nominé que plus personne ne propose (sauf finaliste ou masqué : choix de l'admin) ; retourne sa photo. */
function removeIfAbandoned(nomineeId: number, database: Handle): string | null {
	const row = database
		.prepare(
			`DELETE FROM nominees WHERE id = ? AND is_finalist = 0 AND hidden = 0
			 AND NOT EXISTS (SELECT 1 FROM nominations WHERE nominee_id = nominees.id)
			 RETURNING photo_path`
		)
		.get(nomineeId) as { photo_path: string | null } | undefined;
	return row?.photo_path ?? null;
}

/** Valide et normalise un nom saisi ; retourne le nom ou la raison du refus. */
export function cleanName(
	raw: string
):
	| { ok: true; name: string; key: string }
	| { ok: false; reason: 'name_required' | 'name_too_long' } {
	const name = raw.trim().replace(/\s+/g, ' ');
	if (!name) return { ok: false, reason: 'name_required' };
	if (name.length > MAX_NAME_LENGTH) return { ok: false, reason: 'name_too_long' };
	return { ok: true, name, key: nameKey(name) };
}

/** Crée le nominé de la catégorie s'il n'existe pas (première graphie conservée) et retourne son id. */
export function upsertNominee(
	categoryId: number,
	name: string,
	key: string,
	photo: string | null,
	database: Handle
): number {
	const row = database
		.prepare(
			`INSERT INTO nominees (category_id, name, name_key, photo_path) VALUES (?, ?, ?, ?)
			 ON CONFLICT (category_id, name_key) DO UPDATE SET photo_path = COALESCE(photo_path, excluded.photo_path)
			 RETURNING id`
		)
		.get(categoryId, name, key, photo) as { id: number };
	return row.id;
}

/**
 * Enregistre la proposition du votant pour une catégorie (une seule, remplaçable pendant les nominations).
 * Sans nouvelle photo, la photo déjà fournie par le votant n'est conservée que pour le même nominé.
 */
export function proposeNominee(
	event: Pick<EventRow, 'id' | 'slug' | 'phase' | 'vote_deadline'>,
	voterId: number,
	input: { categoryId: number; name: string; photo: string | null },
	database: Handle = db()
):
	| { ok: true }
	| { ok: false; reason: 'wrong_phase' | 'not_found' | 'name_required' | 'name_too_long' } {
	if (effectivePhase(event) !== 'nominations') return { ok: false, reason: 'wrong_phase' };
	const category = database
		.prepare('SELECT 1 FROM categories WHERE id = ? AND event_id = ?')
		.get(input.categoryId, event.id);
	if (!category) return { ok: false, reason: 'not_found' };
	const cleaned = cleanName(input.name);
	if (!cleaned.ok) return cleaned;

	const previous = database
		.prepare(
			'SELECT nominee_id, photo_path FROM nominations WHERE voter_id = ? AND category_id = ?'
		)
		.get(voterId, input.categoryId) as
		{ nominee_id: number; photo_path: string | null } | undefined;
	const sameNominee =
		previous &&
		database
			.prepare('SELECT 1 FROM nominees WHERE id = ? AND name_key = ?')
			.get(previous.nominee_id, cleaned.key);
	const photo = input.photo ?? (sameNominee ? previous.photo_path : null);
	const abandoned = database.transaction(() => {
		const nomineeId = upsertNominee(input.categoryId, cleaned.name, cleaned.key, photo, database);
		database
			.prepare(
				`INSERT INTO nominations (voter_id, category_id, nominee_id, photo_path) VALUES (?, ?, ?, ?)
				 ON CONFLICT (voter_id, category_id) DO UPDATE SET nominee_id = excluded.nominee_id, photo_path = excluded.photo_path`
			)
			.run(voterId, input.categoryId, nomineeId, photo);
		return previous && previous.nominee_id !== nomineeId
			? removeIfAbandoned(previous.nominee_id, database)
			: null;
	})();
	deleteUnreferencedPhoto(event.slug, previous?.photo_path ?? null, database);
	deleteUnreferencedPhoto(event.slug, abandoned, database);
	return { ok: true };
}

export interface VoterNomination {
	category_id: number;
	name: string;
	photo_path: string | null;
}

/** Propositions du votant uniquement : un invité ne voit jamais celles des autres. */
export function listVoterNominations(voterId: number, database: Handle = db()): VoterNomination[] {
	return database
		.prepare(
			`SELECT n.category_id, e.name, n.photo_path FROM nominations n
			 JOIN nominees e ON e.id = n.nominee_id WHERE n.voter_id = ?`
		)
		.all(voterId) as VoterNomination[];
}
