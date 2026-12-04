import { error } from '@sveltejs/kit';
import { createInvite } from '#lib/server/auth.js';
import type { Actions, PageServerLoad } from './$types';

// Le handle d'auth redirige déjà vers /login ; le `!` ne sert qu'à typer.
export const load: PageServerLoad = ({ locals }) => ({ email: locals.admin!.email });

export const actions: Actions = {
	invite: ({ locals, url }) => {
		if (!locals.admin) error(401);
		return { inviteUrl: `${url.origin}/invite/${createInvite(locals.admin.id)}` };
	}
};
