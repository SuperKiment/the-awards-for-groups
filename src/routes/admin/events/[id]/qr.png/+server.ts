import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { getEvent } from '#lib/server/events.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
	const event = getEvent(Number(params.id));
	if (!event) error(404);
	const png = await QRCode.toBuffer(`${url.origin}/e/${event.slug}`, { type: 'png', width: 1024 });
	return new Response(new Uint8Array(png), {
		headers: {
			'Content-Type': 'image/png',
			'Content-Disposition': `attachment; filename="qr-${event.slug}.png"`
		}
	});
};
