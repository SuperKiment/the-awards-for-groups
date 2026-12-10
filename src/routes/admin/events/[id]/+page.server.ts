import { error, fail, redirect } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { locales } from '#lib/paraglide/runtime.js';
import {
	PHASES,
	addCategory,
	deleteCategory,
	deleteEvent,
	effectivePhase,
	getEvent,
	listCategories,
	moveCategory,
	setPhase,
	updateCategory,
	updateEvent
} from '#lib/server/events.js';
import { field } from '#lib/server/form.js';
import { parisToUtc, utcToParis } from '#lib/server/paris-time.js';
import type { Actions, PageServerLoad } from './$types';

// Locales traduisibles : le français est le titre de référence.
const translationLocales = locales.filter((locale) => locale !== 'fr');

function eventId(params: { id: string }): number {
	const id = Number(params.id);
	if (!Number.isInteger(id) || !getEvent(id)) error(404);
	return id;
}

const translations = (form: FormData, name: string) =>
	Object.fromEntries(
		translationLocales.map((locale) => [locale, field(form, `${name}_${locale}`)])
	);

export const load: PageServerLoad = async ({ params, url }) => {
	const event = getEvent(eventId(params))!;
	const publicUrl = `${url.origin}/e/${event.slug}`;
	const index = PHASES.indexOf(event.phase);
	return {
		previousPhase: PHASES[index - 1],
		nextPhase: PHASES[index + 1],
		event: {
			id: event.id,
			name: event.name,
			phase: event.phase,
			effectivePhase: effectivePhase(event),
			deadline: utcToParis(event.vote_deadline),
			finalistsCount: event.finalists_count
		},
		categories: listCategories(event.id).map((c) => ({
			id: c.id,
			title: c.title,
			translations: JSON.parse(c.title_i18n) as Record<string, string>,
			description: c.description,
			descriptionTranslations: JSON.parse(c.description_i18n) as Record<string, string>
		})),
		publicUrl,
		qrSvg: await QRCode.toString(publicUrl, { type: 'svg' }),
		translationLocales
	};
};

export const actions: Actions = {
	update: async ({ params, request }) => {
		const id = eventId(params);
		const form = await request.formData();
		const deadlineInput = field(form, 'deadline');
		const voteDeadline = deadlineInput ? parisToUtc(deadlineInput) : null;
		if (deadlineInput && !voteDeadline) return fail(400, { error: 'deadline_invalid' as const });
		const result = updateEvent(id, {
			name: field(form, 'name'),
			voteDeadline,
			finalistsCount: Number(field(form, 'finalists'))
		});
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true };
	},

	addCategory: async ({ params, request }) => {
		const form = await request.formData();
		const result = addCategory(
			eventId(params),
			field(form, 'title'),
			translations(form, 'title'),
			field(form, 'description'),
			translations(form, 'description')
		);
		if (!result.ok) return fail(400, { error: result.reason });
	},

	updateCategory: async ({ params, request }) => {
		eventId(params);
		const form = await request.formData();
		const result = updateCategory(
			Number(field(form, 'id')),
			field(form, 'title'),
			translations(form, 'title'),
			field(form, 'description'),
			translations(form, 'description')
		);
		if (!result.ok) return fail(400, { error: result.reason });
	},

	deleteCategory: async ({ params, request }) => {
		eventId(params);
		const result = deleteCategory(Number(field(await request.formData(), 'id')));
		if (!result.ok) return fail(400, { error: result.reason });
	},

	moveCategory: async ({ params, request }) => {
		eventId(params);
		const form = await request.formData();
		const direction = field(form, 'direction');
		if (direction !== 'up' && direction !== 'down') error(400);
		const result = moveCategory(Number(field(form, 'id')), direction);
		if (!result.ok) return fail(400, { error: result.reason });
	},

	setPhase: async ({ params, request }) => {
		const id = eventId(params);
		const requested = field(await request.formData(), 'phase');
		const phase = PHASES.find((p) => p === requested);
		if (!phase) error(400);
		const result = setPhase(id, phase);
		if (!result.ok) return fail(400, { error: result.reason });
	},

	deleteEvent: ({ params }) => {
		deleteEvent(eventId(params));
		redirect(303, '/admin');
	}
};
