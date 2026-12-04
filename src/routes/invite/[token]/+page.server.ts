import { fail, redirect } from '@sveltejs/kit';
import {
	SESSION_COOKIE,
	acceptInvite,
	createSession,
	isInviteUsable,
	sessionCookieOptions
} from '#lib/server/auth.js';
import { field } from '#lib/server/form.js';
import { MIN_PASSWORD_LENGTH } from '#lib/server/password.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => ({
	usable: isInviteUsable(params.token),
	minPassword: MIN_PASSWORD_LENGTH
});

export const actions: Actions = {
	default: async ({ request, params, cookies }) => {
		const form = await request.formData();
		const email = field(form, 'email').trim();
		const password = field(form, 'password');
		const failWith = (error: string) => fail(400, { error, email });

		if (!email.includes('@')) return failWith('email_invalid');
		if (password.length < MIN_PASSWORD_LENGTH) return failWith('password_short');
		if (password !== field(form, 'confirm')) return failWith('password_mismatch');

		const result = acceptInvite(params.token, email, password);
		if (!result.ok) return failWith(result.reason);

		cookies.set(SESSION_COOKIE, createSession(result.adminId), sessionCookieOptions);
		redirect(303, '/admin');
	}
};
