import Database from 'better-sqlite3';
import { db } from './db';
import { utcToParis } from './paris-time';
import { getResults } from './results';

type Handle = Database.Database;

export type StatKey =
	| 'voters'
	| 'abstentions'
	| 'share'
	| 'share_tie'
	| 'margin'
	| 'tie'
	| 'nominations'
	| 'names'
	| 'photos'
	| 'proposers'
	| 'proposers_tie'
	| 'dwell'
	| 'last_vote'
	| 'oldest_vote'
	| 'total_voters'
	| 'most_hesitant'
	| 'fastest'
	| 'busiest_nominations';

/** Fait marquant d'une catégorie ; value : nombre, heure `HH:MM` (Paris) ou rien pour un record. */
export interface Stat {
	key: StatKey;
	value?: number | string;
}

export interface CategoryStats {
	categoryId: number;
	stats: Stat[];
}

/** Lignes `category_id → n` d'une requête paramétrée par l'événement. */
function byCategory(sql: string, eventId: number, database: Handle) {
	const rows = database.prepare(sql).all(eventId) as { category_id: number; n: number }[];
	return new Map(rows.map((row) => [row.category_id, row.n]));
}

/** Catégorie au record (max ou min) si au moins deux catégories ont une valeur et le record est unique. */
function record(values: Map<number, number>, pick: 'max' | 'min'): number | undefined {
	const sorted = [...values].sort(([, a], [, b]) => (pick === 'max' ? b - a : a - b));
	if (sorted.length < 2 || sorted[0][1] === sorted[1][1]) return undefined;
	return sorted[0][0];
}

const hour = (utc: string) => utcToParis(utc).slice(11);

/**
 * Faits marquants par catégorie, pour la projection et la page de résultats.
 * Ne révèle rien des autres finalistes que l'écart entre le gagnant et le deuxième.
 */
export function getCategoryStats(eventId: number, database: Handle = db()): CategoryStats[] {
	const results = getResults(eventId, database);
	const nominations = byCategory(
		`SELECT n.category_id, COUNT(*) AS n FROM nominations n
		 JOIN categories c ON c.id = n.category_id WHERE c.event_id = ? GROUP BY n.category_id`,
		eventId,
		database
	);
	const names = byCategory(
		`SELECT n.category_id, COUNT(DISTINCT n.nominee_id) AS n FROM nominations n
		 JOIN categories c ON c.id = n.category_id WHERE c.event_id = ? GROUP BY n.category_id`,
		eventId,
		database
	);
	const photos = byCategory(
		`SELECT n.category_id, COUNT(*) AS n FROM nominations n
		 JOIN categories c ON c.id = n.category_id
		 WHERE c.event_id = ? AND n.photo_path IS NOT NULL GROUP BY n.category_id`,
		eventId,
		database
	);
	const dwell = byCategory(
		`SELECT d.category_id, AVG(d.ms) AS n FROM vote_dwell d
		 JOIN categories c ON c.id = d.category_id WHERE c.event_id = ? GROUP BY d.category_id`,
		eventId,
		database
	);
	const proposers = database.prepare(
		'SELECT COUNT(*) FROM nominations WHERE nominee_id IN (SELECT value FROM json_each(?))'
	);
	const times = database.prepare(
		'SELECT MIN(updated_at) AS oldest, MAX(updated_at) AS last FROM votes WHERE category_id = ?'
	);
	const hesitant = record(dwell, 'max');
	const fastest = record(dwell, 'min');
	const busiest = record(nominations, 'max');

	return results.categories.map((category, index) => {
		const stats: Stat[] = [];
		const add = (key: StatKey, value?: number | string) => stats.push({ key, value });
		const { winners, finalists, expressed } = category;
		const isTie = winners.length > 1;

		if (index === 0 && results.voters) add('total_voters', results.voters);
		if (expressed) add('voters', expressed);
		if (category.abstentions) add('abstentions', category.abstentions);
		if (winners.length) {
			add(isTie ? 'share_tie' : 'share', Math.round((winners[0].votes / expressed) * 100));
			if (isTie) add('tie', winners.length);
			else if (finalists.length > 1) add('margin', winners[0].votes - finalists[1].votes);
			const proposed = proposers.pluck().get(JSON.stringify(winners.map((w) => w.id))) as number;
			if (proposed) add(isTie ? 'proposers_tie' : 'proposers', proposed);
		}
		if (nominations.get(category.id)) add('nominations', nominations.get(category.id));
		if ((names.get(category.id) ?? 0) > 1) add('names', names.get(category.id));
		if (photos.get(category.id)) add('photos', photos.get(category.id));
		const seconds = Math.round((dwell.get(category.id) ?? 0) / 1000);
		if (seconds) add('dwell', seconds);
		const { oldest, last } = times.get(category.id) as { oldest: string | null; last: string };
		if (oldest) {
			add('last_vote', hour(last));
			if (hour(oldest) !== hour(last)) add('oldest_vote', hour(oldest));
		}
		if (category.id === hesitant) add('most_hesitant');
		if (category.id === fastest) add('fastest');
		if (category.id === busiest) add('busiest_nominations');
		return { categoryId: category.id, stats };
	});
}

/** 3 ou 4 faits tirés au hasard (mélange de Fisher-Yates), sans modifier le lot. */
export function pickStats(stats: Stat[], random = Math.random): Stat[] {
	const count = random() < 0.5 ? 3 : 4;
	const pool = [...stats];
	for (let i = pool.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[pool[i], pool[j]] = [pool[j], pool[i]];
	}
	return pool.slice(0, count);
}
