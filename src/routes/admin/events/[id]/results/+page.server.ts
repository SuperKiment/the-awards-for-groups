import { error } from '@sveltejs/kit';
import { categoryTitle } from '#lib/category-title.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { effectivePhase, getEvent } from '#lib/server/events.js';
import { getResults } from '#lib/server/results.js';
import { statText } from '#lib/server/stat-text.js';
import { getCategoryStats } from '#lib/server/stats.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, setHeaders }) => {
	const event = getEvent(Number(params.id));
	if (!event) error(404);
	// Les résultats changent à chaque vote : jamais de cache.
	setHeaders({ 'Cache-Control': 'no-store' });
	const { categories, voters } = getResults(event.id);
	const stats = getCategoryStats(event.id);
	return {
		event: { id: event.id, name: event.name },
		provisional: effectivePhase(event) === 'voting',
		voters,
		categories: categories.map((category) => ({
			id: category.id,
			title: categoryTitle(category, getLocale()),
			finalists: category.finalists.map((finalist) => ({
				id: finalist.id,
				name: finalist.name,
				votes: finalist.votes,
				isWinner: category.winners.some((winner) => winner.id === finalist.id)
			})),
			isTie: category.winners.length > 1,
			hasVotes: category.winners.length > 0,
			expressed: category.expressed,
			abstentions: category.abstentions,
			// Tous les faits marquants : l'animateur choisit ce qu'il raconte.
			stats: stats.find((s) => s.categoryId === category.id)?.stats.map(statText) ?? []
		}))
	};
};
