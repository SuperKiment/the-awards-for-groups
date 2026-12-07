import Database from 'better-sqlite3';
import { db } from './db';
import { effectivePhase, listCategories, type EventRow } from './events';
import type { Voter } from './voters';

type Handle = Database.Database;

export type SubmitVotesResult =
	| { ok: true }
	| { ok: false; reason: 'wrong_phase' | 'unknown_voter' | 'invalid_choice' }
	| { ok: false; reason: 'missing'; categoryIds: number[] };

/** Votes d'un invité : catégorie → nominé choisi. */
export function getVoterVotes(voter: Pick<Voter, 'id'>, database: Handle = db()) {
	const rows = database
		.prepare('SELECT category_id, nominee_id FROM votes WHERE voter_id = ?')
		.all(voter.id) as { category_id: number; nominee_id: number }[];
	return Object.fromEntries(rows.map((row) => [row.category_id, row.nominee_id])) as Record<
		number,
		number
	>;
}

/**
 * Enregistre (ou remplace) les votes d'un invité : un choix par catégorie de l'événement, tout ou rien.
 * Voter pour soi-même est permis.
 */
export function submitVotes(
	event: Pick<EventRow, 'id' | 'phase' | 'vote_deadline'>,
	voter: Voter,
	choices: Record<number, number>,
	now: Date = new Date(),
	database: Handle = db()
): SubmitVotesResult {
	if (effectivePhase(event, now) !== 'voting') return { ok: false, reason: 'wrong_phase' };
	if (voter.event_id !== event.id) return { ok: false, reason: 'unknown_voter' };

	const categories = listCategories(event.id, database);
	const missing = categories.filter((category) => !choices[category.id]).map((c) => c.id);
	if (missing.length) return { ok: false, reason: 'missing', categoryIds: missing };

	const isFinalist = database.prepare(
		'SELECT 1 FROM nominees WHERE id = ? AND category_id = ? AND is_finalist = 1 AND hidden = 0'
	);
	const upsert = database.prepare(
		`INSERT INTO votes (voter_id, category_id, nominee_id) VALUES (?, ?, ?)
		 ON CONFLICT (voter_id, category_id)
		 DO UPDATE SET nominee_id = excluded.nominee_id, updated_at = datetime('now')`
	);
	return database.transaction((): SubmitVotesResult => {
		for (const category of categories) {
			if (!isFinalist.get(choices[category.id], category.id)) {
				return { ok: false, reason: 'invalid_choice' };
			}
		}
		for (const category of categories) upsert.run(voter.id, category.id, choices[category.id]);
		return { ok: true };
	})();
}

export interface Finalist {
	id: number;
	category_id: number;
	name: string;
	photo_path: string | null;
}

/** Finalistes visibles de l'événement, triés par nom. Aucun score ni décompte. */
export function listFinalists(eventId: number, database: Handle = db()): Finalist[] {
	return database
		.prepare(
			`SELECT n.id, n.category_id, n.name, n.photo_path FROM nominees n
			 JOIN categories c ON c.id = n.category_id
			 WHERE c.event_id = ? AND n.is_finalist = 1 AND n.hidden = 0
			 ORDER BY n.name_key`
		)
		.all(eventId) as Finalist[];
}
