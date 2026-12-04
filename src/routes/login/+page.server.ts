import { fail, redirect } from '@sveltejs/kit';
import {
	SESSION_COOKIE,
	authenticate,
	createSession,
	sessionCookieOptions
} from '#lib/server/auth.js';
import { field } from '#lib/server/form.js';
import { createRateLimiter } from '#lib/server/rate-limit.js';
import { safeNext } from '#lib/server/safe-next.js';
import type { Actions, PageServerLoad } from './$types';

// 10 échecs par IP sur 15 minutes
const limiter = createRateLimiter(10, 15 * 60 * 1000);

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.admin) redirect(303, safeNext(url.searchParams.get('next')));
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const ip = getClientAddress();
		if (limiter.isBlocked(ip)) return fail(429, { error: 'rate_limited' as const, email: '' });

		const form = await request.formData();
		const email = field(form, 'email').trim();
		const admin = authenticate(email, field(form, 'password'));
		if (!admin) {
			limiter.recordFailure(ip);
			return fail(400, { error: 'invalid' as const, email });
		}

		limiter.reset(ip);
		cookies.set(SESSION_COOKIE, createSession(admin.id), sessionCookieOptions);
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
