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
	/** Votes exprimés dans la catégorie. */
	expressed: number;
	/** Bulletins envoyés sans vote dans la catégorie (« je passe »). */
	abstentions: number;
}

export interface Results {
	categories: CategoryResult[];
	/** Nombre d'invités ayant envoyé un bulletin, même entièrement passé. */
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
	const voters = database
		.prepare('SELECT COUNT(*) FROM voters WHERE event_id = ? AND ballot_submitted_at IS NOT NULL')
		.pluck()
		.get(eventId) as number;
	const expressed = new Map(
		(
			database
				.prepare(
					`SELECT v.category_id, COUNT(*) AS n FROM votes v
					 JOIN categories c ON c.id = v.category_id
					 WHERE c.event_id = ? GROUP BY v.category_id`
				)
				.all(eventId) as { category_id: number; n: number }[]
		).map((row) => [row.category_id, row.n])
	);

	return {
		voters,
		categories: listCategories(eventId, database).map((category) => {
			// Tri stable : à égalité, l'ordre alphabétique de listFinalists est conservé.
			const ranked = finalists
				.filter((finalist) => finalist.category_id === category.id)
				.sort((a, b) => b.votes - a.votes);
			const max = ranked[0]?.votes ?? 0;
			const count = expressed.get(category.id) ?? 0;
			return {
				...category,
				finalists: ranked,
				winners: max > 0 ? ranked.filter((finalist) => finalist.votes === max) : [],
				expressed: count,
				abstentions: Math.max(voters - count, 0)
			};
		})
	};
}
