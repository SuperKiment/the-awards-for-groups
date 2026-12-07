import { error } from '@sveltejs/kit';
import { categoryTitle } from '#lib/category-title.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { effectivePhase, getEvent } from '#lib/server/events.js';
import { getResults } from '#lib/server/results.js';
import { statText } from '#lib/server/stat-text.js';
import { getCategoryStats, pickStats } from '#lib/server/stats.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, setHeaders }) => {
	const event = getEvent(Number(params.id));
	if (!event) error(404);
	setHeaders({ 'Cache-Control': 'no-store' });
	const summary = { id: event.id, name: event.name };
	const phase = effectivePhase(event);
	if (phase !== 'closed' && phase !== 'reveal') return { event: summary, allowed: false as const };

	const locale = getLocale();
	const toSlide = (finalist: { id: number; name: string; photo_path: string | null }) => ({
		id: finalist.id,
		name: finalist.name,
		photoUrl: finalist.photo_path ? `/photos/${event.slug}/${finalist.photo_path}` : null
	});
	const stats = getCategoryStats(event.id);
	return {
		event: summary,
		allowed: true as const,
		// Aucun décompte envoyé au client. Les finalistes sont triés par nom : l'ordre du classement trahirait le gagnant.
		categories: getResults(event.id).categories.map((category) => ({
			id: category.id,
			title: categoryTitle(category, locale),
			finalists: category.finalists
				.map(toSlide)
				.sort((a, b) => a.name.localeCompare(b.name, locale)),
			winners: category.winners.map(toSlide),
			// Seuls les faits choisis partent au client, déjà rédigés : 3 ou 4 tirés à chaque chargement.
			stats: category.winners.length
				? pickStats(
						// L'égalité est déjà annoncée par le bandeau « Ex æquo ».
						(stats.find((s) => s.categoryId === category.id)?.stats ?? []).filter(
							(stat) => stat.key !== 'tie'
						)
					).map(statText)
				: []
		}))
	};
};
