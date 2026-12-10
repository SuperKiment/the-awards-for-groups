import { error, fail } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { categoryDescription, categoryTitle } from '#lib/category-title.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { effectivePhase, getEventBySlug, listCategories } from '#lib/server/events.js';
import { field } from '#lib/server/form.js';
import { MAX_NAME_LENGTH, listVoterNominations, proposeNominee } from '#lib/server/nominations.js';
import { deletePhoto, savePhoto } from '#lib/server/photos.js';
import { VOTER_COOKIE, getVoter, resolveVoter } from '#lib/server/voters.js';
import {
	SKIP,
	getVoterVotes,
	hasSubmittedBallot,
	listFinalists,
	recordDwell,
	submitVotes,
	type Choice
} from '#lib/server/votes.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, cookies }) => {
	const event = getEventBySlug(params.slug);
	if (!event) error(404);
	const voter = resolveVoter(event, cookies);
	const phase = effectivePhase(event);
	const mine = phase === 'nominations' ? listVoterNominations(voter.id) : [];
	const hasVote = phase === 'voting' || phase === 'closed' || phase === 'reveal';
	const finalists = hasVote ? listFinalists(event.id) : [];
	const votes = hasVote ? getVoterVotes(voter) : {};
	// Bulletin déjà envoyé : une catégorie sans vote a été passée.
	const submitted = hasVote && hasSubmittedBallot(voter);
	const toChoice = (finalist: (typeof finalists)[number]) => ({
		id: finalist.id,
		name: finalist.name,
		photoUrl: finalist.photo_path ? `/photos/${event.slug}/${finalist.photo_path}` : null
	});
	return {
		name: event.name,
		phase,
		maxNameLength: MAX_NAME_LENGTH,
		slug: event.slug,
		submitted,
		// Un invité ne reçoit que ses propres propositions, jamais celles des autres.
		categories:
			phase === 'nominations'
				? listCategories(event.id).map((category) => {
						const proposal = mine.find((n) => n.category_id === category.id);
						return {
							id: category.id,
							title: categoryTitle(category, getLocale()),
							description: categoryDescription(category, getLocale()),
							proposal: proposal && {
								name: proposal.name,
								photoUrl: proposal.photo_path
									? `/e/${event.slug}/photo/${proposal.photo_path}`
									: null
							}
						};
					})
				: [],
		// Échéance affichée à l'heure de Paris, dans la langue de l'invité.
		voteDeadline:
			phase === 'voting' && event.vote_deadline
				? new Intl.DateTimeFormat(getLocale(), {
						timeZone: 'Europe/Paris',
						dateStyle: 'short',
						timeStyle: 'short'
					}).format(new Date(`${event.vote_deadline.replace(' ', 'T')}Z`))
				: null,
		// Aucun score ni décompte : seulement les finalistes et le choix de l'invité.
		ballot: hasVote
			? listCategories(event.id).map((category) => {
					const options = finalists.filter((f) => f.category_id === category.id).map(toChoice);
					const choice = options.find((o) => o.id === votes[category.id]) ?? null;
					return {
						id: category.id,
						title: categoryTitle(category, getLocale()),
						description: categoryDescription(category, getLocale()),
						finalists: phase === 'voting' ? options : [],
						choice,
						skipped: submitted && !choice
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
	},

	vote: async ({ params, request, cookies }) => {
		const event = getEventBySlug(params.slug);
		const token = cookies.get(VOTER_COOKIE);
		const voter = event && token ? getVoter(event, token) : null;
		if (!event || !voter) error(404);

		const form = await request.formData();
		const choices: Record<number, Choice> = {};
		const dwell: Record<number, number> = {};
		for (const category of listCategories(event.id)) {
			const value = field(form, `category-${category.id}`);
			choices[category.id] = value === SKIP ? SKIP : Number(value);
			// Temps de lecture mesuré côté client (absent sans JS).
			dwell[category.id] = Number(field(form, `dwell-${category.id}`));
		}
		const result = submitVotes(event, voter, choices);
		if (result.ok) {
			recordDwell(voter, dwell);
			return { voted: true };
		}
		if (result.reason === 'missing') {
			const missing = listCategories(event.id)
				.filter((category) => result.categoryIds.includes(category.id))
				.map((category) => categoryTitle(category, getLocale()));
			return fail(400, { voteError: result.reason, missing });
		}
		return fail(400, { voteError: result.reason });
	}
};
