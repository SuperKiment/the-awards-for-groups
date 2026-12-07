import { error } from '@sveltejs/kit';
import { effectivePhase, getEventBySlug } from '#lib/server/events.js';
import { photoResponse } from '#lib/server/photos.js';
import { db } from '#lib/server/db.js';
import type { RequestHandler } from './$types';

/** Photo d'un finaliste visible une fois le vote ouvert. */
const isVisibleFinalistPhoto = (eventId: number, file: string) =>
	!!db()
		.prepare(
			`SELECT 1 FROM nominees n JOIN categories c ON c.id = n.category_id
			 WHERE c.event_id = ? AND n.photo_path = ? AND n.is_finalist = 1 AND n.hidden = 0`
		)
		.get(eventId, file);

export const GET: RequestHandler = ({ params, locals }) => {
	const event = getEventBySlug(params.slug);
	if (!event) error(404);
	if (!locals.admin) {
		const voteOpen = ['voting', 'closed', 'reveal'].includes(effectivePhase(event));
		if (!voteOpen || !isVisibleFinalistPhoto(event.id, params.file)) error(404);
	}
	return photoResponse(event.slug, params.file);
};
