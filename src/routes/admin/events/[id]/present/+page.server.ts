import { error } from '@sveltejs/kit';
import { categoryTitle } from '#lib/category-title.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { effectivePhase, getEvent } from '#lib/server/events.js';
import { getResults } from '#lib/server/results.js';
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
			winners: category.winners.map(toSlide)
		}))
	};
};
