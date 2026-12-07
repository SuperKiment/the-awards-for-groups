import { error, fail } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { categoryTitle } from '#lib/category-title.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { effectivePhase, getEventBySlug, listCategories } from '#lib/server/events.js';
import { field } from '#lib/server/form.js';
import { MAX_NAME_LENGTH, listVoterNominations, proposeNominee } from '#lib/server/nominations.js';
import { deletePhoto, savePhoto } from '#lib/server/photos.js';
import { VOTER_COOKIE, getVoter, resolveVoter } from '#lib/server/voters.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, cookies }) => {
	const event = getEventBySlug(params.slug);
	if (!event) error(404);
	const voter = resolveVoter(event, cookies);
	const phase = effectivePhase(event);
	const mine = phase === 'nominations' ? listVoterNominations(voter.id) : [];
	return {
		name: event.name,
		phase,
		maxNameLength: MAX_NAME_LENGTH,
		// Un invité ne reçoit que ses propres propositions, jamais celles des autres.
		categories:
			phase === 'nominations'
				? listCategories(event.id).map((category) => {
						const proposal = mine.find((n) => n.category_id === category.id);
						return {
							id: category.id,
							title: categoryTitle(category, getLocale()),
							proposal: proposal && {
								name: proposal.name,
								photoUrl: proposal.photo_path
									? `/e/${event.slug}/photo/${proposal.photo_path}`
									: null
							}
						};
					})
				: [],
		qrSvg: await QRCode.toString(`${url.origin}/e/${event.slug}`, { type: 'svg' })
	};
};

export const actions: Actions = {
	propose: async ({ params, request, cookies }) => {
		const event = getEventBySlug(params.slug);
		const token = cookies.get(VOTER_COOKIE);
		const voter = event && token ? getVoter(event, token) : null;
		if (!event || !voter) error(404);

		const form = await request.formData();
		const categoryId = Number(field(form, 'category'));
		const upload = form.get('photo');
		let photo: string | null = null;
		if (upload instanceof File && upload.size > 0) {
			const saved = await savePhoto(event.slug, upload);
			if (!saved.ok) return fail(400, { categoryId, error: saved.reason });
			photo = saved.file;
		}
		const result = proposeNominee(event, voter.id, {
			categoryId,
			name: field(form, 'name'),
			photo
		});
		if (!result.ok) {
			if (photo) deletePhoto(event.slug, photo);
			return fail(400, { categoryId, error: result.reason });
		}
		return { categoryId, saved: true };
	}
};
