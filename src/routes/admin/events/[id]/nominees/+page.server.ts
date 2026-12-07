import { error, fail } from '@sveltejs/kit';
import { getEvent, listCategories } from '#lib/server/events.js';
import { field } from '#lib/server/form.js';
import {
	addNominee,
	listNominees,
	mergeNominees,
	preselectFinalists,
	setFinalist,
	setHidden,
	setNomineePhoto
} from '#lib/server/moderation.js';
import { MAX_NAME_LENGTH } from '#lib/server/nominations.js';
import { deletePhoto, savePhoto } from '#lib/server/photos.js';
import type { Actions, PageServerLoad } from './$types';

function eventFor(params: { id: string }) {
	const event = getEvent(Number(params.id));
	if (!event) error(404);
	return event;
}

export const load: PageServerLoad = ({ params }) => {
	const event = eventFor(params);
	const nominees = listNominees(event.id);
	return {
		event: {
			id: event.id,
			slug: event.slug,
			name: event.name,
			finalistsCount: event.finalists_count
		},
		editable: event.phase === 'draft' || event.phase === 'nominations',
		maxNameLength: MAX_NAME_LENGTH,
		categories: listCategories(event.id).map((category) => ({
			id: category.id,
			title: category.title,
			nominees: nominees
				.filter((n) => n.category_id === category.id)
				.map((n) => ({
					id: n.id,
					name: n.name,
					photo: n.photo_path,
					photos: n.photos,
					count: n.count,
					isFinalist: !!n.is_finalist,
					hidden: !!n.hidden
				}))
		}))
	};
};

const id = (form: FormData, name: string) => Number(field(form, name));

export const actions: Actions = {
	preselect: ({ params }) => {
		const result = preselectFinalists(eventFor(params).id);
		if (!result.ok) return fail(400, { error: result.reason });
	},

	setFinalist: async ({ params, request }) => {
		eventFor(params);
		const form = await request.formData();
		const result = setFinalist(id(form, 'id'), field(form, 'value') === '1');
		if (!result.ok) return fail(400, { error: result.reason });
	},

	setHidden: async ({ params, request }) => {
		eventFor(params);
		const form = await request.formData();
		const result = setHidden(id(form, 'id'), field(form, 'value') === '1');
		if (!result.ok) return fail(400, { error: result.reason });
	},

	merge: async ({ params, request }) => {
		eventFor(params);
		const form = await request.formData();
		const result = mergeNominees(id(form, 'id'), id(form, 'target'));
		if (!result.ok) return fail(400, { error: result.reason });
	},

	setPhoto: async ({ params, request }) => {
		eventFor(params);
		const form = await request.formData();
		const result = setNomineePhoto(id(form, 'id'), field(form, 'photo'));
		if (!result.ok) return fail(400, { error: result.reason });
	},

	add: async ({ params, request }) => {
		const event = eventFor(params);
		const form = await request.formData();
		const upload = form.get('photo');
		let photo: string | null = null;
		if (upload instanceof File && upload.size > 0) {
			const saved = await savePhoto(event.slug, upload);
			if (!saved.ok) return fail(400, { error: saved.reason });
			photo = saved.file;
		}
		const result = addNominee(id(form, 'category'), field(form, 'name'), photo);
		if (!result.ok) {
			if (photo) deletePhoto(event.slug, photo);
			return fail(400, { error: result.reason });
		}
	}
};
