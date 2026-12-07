import Database from 'better-sqlite3';
import { db } from './db';
import { effectivePhase, listCategories, type EventRow } from './events';
import type { Voter } from './voters';

type Handle = Database.Database;

export type SubmitVotesResult =
	| { ok: true }
	| { ok: false; reason: 'wrong_phase' | 'unknown_voter' | 'invalid_choice' }
	| { ok: false; reason: 'missing'; categoryIds: number[] };

/** Valeur du choix « je ne sais pas / je passe » : aucun vote stocké pour la catégorie. */
export const SKIP = 'skip';
export type Choice = number | typeof SKIP;

/** Plafond d'un temps de lecture envoyé avec un bulletin (30 min). */
export const MAX_DWELL_MS = 30 * 60 * 1000;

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

/** Vrai si l'invité a déjà envoyé un bulletin, même entièrement passé. */
export function hasSubmittedBallot(voter: Pick<Voter, 'id'>, database: Handle = db()): boolean {
	return !!database
		.prepare('SELECT 1 FROM voters WHERE id = ? AND ballot_submitted_at IS NOT NULL')
		.get(voter.id);
}

/**
 * Enregistre (ou remplace) les votes d'un invité : un choix par catégorie de l'événement, tout ou rien.
 * « Je passe » efface le vote de la catégorie. Voter pour soi-même est permis.
 */
export function submitVotes(
	event: Pick<EventRow, 'id' | 'phase' | 'vote_deadline'>,
	voter: Voter,
	choices: Record<number, Choice>,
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
	const remove = database.prepare('DELETE FROM votes WHERE voter_id = ? AND category_id = ?');
	const upsert = database.prepare(
		`INSERT INTO votes (voter_id, category_id, nominee_id) VALUES (?, ?, ?)
		 ON CONFLICT (voter_id, category_id)
		 DO UPDATE SET nominee_id = excluded.nominee_id, updated_at = datetime('now')`
	);
	return database.transaction((): SubmitVotesResult => {
		for (const category of categories) {
			const choice = choices[category.id];
			if (choice !== SKIP && !isFinalist.get(choice, category.id)) {
				return { ok: false, reason: 'invalid_choice' };
			}
		}
		for (const category of categories) {
			const choice = choices[category.id];
			if (choice === SKIP) remove.run(voter.id, category.id);
			else upsert.run(voter.id, category.id, choice);
		}
		database
			.prepare("UPDATE voters SET ballot_submitted_at = datetime('now') WHERE id = ?")
			.run(voter.id);
		return { ok: true };
	})();
}

/**
 * Ajoute au cumul les temps de lecture (ms) envoyés avec un bulletin, chacun borné à 30 min.
 * Les catégories d'un autre événement et les valeurs nulles ou invalides sont ignorées.
 */
export function recordDwell(
	voter: Voter,
	dwell: Record<number, number>,
	database: Handle = db()
): void {
	const add = database.prepare(
		`INSERT INTO vote_dwell (voter_id, category_id, ms)
		 SELECT ?, id, ? FROM categories WHERE id = ? AND event_id = ?
		 ON CONFLICT (voter_id, category_id) DO UPDATE SET ms = ms + excluded.ms`
	);
	database.transaction(() => {
		for (const [categoryId, ms] of Object.entries(dwell)) {
			const clamped = Math.min(Math.round(ms), MAX_DWELL_MS);
			if (clamped > 0) add.run(voter.id, clamped, Number(categoryId), voter.event_id);
		}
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
