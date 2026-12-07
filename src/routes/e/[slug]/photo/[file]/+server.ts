import { error } from '@sveltejs/kit';
import { getEventBySlug } from '#lib/server/events.js';
import { listVoterNominations } from '#lib/server/nominations.js';
import { photoResponse } from '#lib/server/photos.js';
import { VOTER_COOKIE, getVoter } from '#lib/server/voters.js';
import type { RequestHandler } from './$types';

/** Un invité ne peut relire que les photos de ses propres propositions (le cookie est limité à /e/<slug>). */
export const GET: RequestHandler = ({ params, cookies }) => {
	const event = getEventBySlug(params.slug);
	const token = cookies.get(VOTER_COOKIE);
	const voter = event && token ? getVoter(event, token) : null;
	if (!event || !voter) error(404);
	if (!listVoterNominations(voter.id).some((n) => n.photo_path === params.file)) error(404);
	return photoResponse(event.slug, params.file);
};
