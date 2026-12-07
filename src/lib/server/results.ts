import Database from 'better-sqlite3';
import { db } from './db';
import { listCategories, type CategoryRow } from './events';
import { listFinalists, type Finalist } from './votes';

type Handle = Database.Database;

export interface FinalistResult extends Finalist {
	votes: number;
}

export interface CategoryResult extends CategoryRow {
	/** Finalistes visibles, du plus voté au moins voté (0 vote inclus). */
	finalists: FinalistResult[];
	/** Tous les finalistes à égalité au maximum ; vide si personne n'a voté. */
	winners: FinalistResult[];
}

export interface Results {
	categories: CategoryResult[];
	/** Nombre d'invités ayant voté au moins une fois. */
	voters: number;
}

/** Résultats de l'événement, catégories dans l'ordre. Réservé à l'admin : contient les décomptes. */
export function getResults(eventId: number, database: Handle = db()): Results {
	const counts = new Map(
		(
			database
				.prepare(
					`SELECT v.nominee_id, COUNT(*) AS votes FROM votes v
					 JOIN voters ON voters.id = v.voter_id
					 WHERE voters.event_id = ? GROUP BY v.nominee_id`
				)
				.all(eventId) as { nominee_id: number; votes: number }[]
		).map((row) => [row.nominee_id, row.votes])
	);
	const finalists = listFinalists(eventId, database).map((finalist) => ({
		...finalist,
		votes: counts.get(finalist.id) ?? 0
	}));
	const { voters } = database
		.prepare(
			`SELECT COUNT(DISTINCT v.voter_id) AS voters FROM votes v
			 JOIN voters ON voters.id = v.voter_id WHERE voters.event_id = ?`
		)
		.get(eventId) as { voters: number };

	return {
		voters,
		categories: listCategories(eventId, database).map((category) => {
			// Tri stable : à égalité, l'ordre alphabétique de listFinalists est conservé.
			const ranked = finalists
				.filter((finalist) => finalist.category_id === category.id)
				.sort((a, b) => b.votes - a.votes);
			const max = ranked[0]?.votes ?? 0;
			return {
				...category,
				finalists: ranked,
				winners: max > 0 ? ranked.filter((finalist) => finalist.votes === max) : []
			};
		})
	};
}
