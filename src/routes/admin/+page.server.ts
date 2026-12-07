import { error, fail, redirect } from '@sveltejs/kit';
import { createInvite } from '#lib/server/auth.js';
import { createEvent, listEvents } from '#lib/server/events.js';
import { field } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

// Le handle d'auth redirige déjà vers /login ; le `!` ne sert qu'à typer.
export const load: PageServerLoad = ({ locals }) => ({
	email: locals.admin!.email,
	events: listEvents().map(({ id, name, phase }) => ({ id, name, phase }))
});

export const actions: Actions = {
	invite: ({ locals, url }) => {
		if (!locals.admin) error(401);
		return { inviteUrl: `${url.origin}/invite/${createInvite(locals.admin.id)}` };
	},

	createEvent: async ({ request }) => {
		const name = field(await request.formData(), 'name').trim();
		if (!name) return fail(400, { error: 'name_required' as const });
		redirect(303, `/admin/events/${createEvent(name).id}`);
	}
};
