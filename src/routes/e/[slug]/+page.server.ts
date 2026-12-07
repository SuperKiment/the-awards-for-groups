import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { effectivePhase, getEventBySlug } from '#lib/server/events.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
	const event = getEventBySlug(params.slug);
	if (!event) error(404);
	return {
		name: event.name,
		phase: effectivePhase(event),
		qrSvg: await QRCode.toString(`${url.origin}/e/${event.slug}`, { type: 'svg' })
	};
};
