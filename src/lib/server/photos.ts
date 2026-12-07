import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

/** Nom de fichier généré par `savePhoto` : 16 octets aléatoires en base64url + extension. */
export const PHOTO_FILE = /^[A-Za-z0-9_-]{22}\.(jpg|png|webp)$/;
const SLUG = /^[A-Za-z0-9_-]+$/;

const IMAGE_TYPES = {
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp'
} as const;
type Extension = keyof typeof IMAGE_TYPES;

export const uploadsDir = (slug: string) => join(process.env.UPLOADS_DIR ?? 'data/uploads', slug);

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
	signature.every((byte, i) => bytes[offset + i] === byte);

/** Type réel de l'image d'après ses octets magiques ; le type annoncé par le client est ignoré. */
export function detectImage(bytes: Uint8Array): { ext: Extension; mime: string } | null {
	let ext: Extension | null = null;
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) ext = 'jpg';
	else if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ext = 'png';
	else if (
		startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
		startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
	) {
		ext = 'webp';
	}
	return ext && { ext, mime: IMAGE_TYPES[ext] };
}

/** Enregistre la photo sous un nom aléatoire et retourne ce nom (c'est lui qui est stocké en base). */
export async function savePhoto(
	slug: string,
	photo: File
): Promise<
	{ ok: true; file: string } | { ok: false; reason: 'photo_too_large' | 'photo_invalid' }
> {
	if (photo.size > MAX_PHOTO_BYTES) return { ok: false, reason: 'photo_too_large' };
	const bytes = new Uint8Array(await photo.arrayBuffer());
	const image = detectImage(bytes);
	if (!image) return { ok: false, reason: 'photo_invalid' };
	const file = `${randomBytes(16).toString('base64url')}.${image.ext}`;
	mkdirSync(uploadsDir(slug), { recursive: true });
	writeFileSync(join(uploadsDir(slug), file), bytes);
	return { ok: true, file };
}

export function deletePhoto(slug: string, file: string): void {
	if (!SLUG.test(slug) || !PHOTO_FILE.test(file)) return;
	rmSync(join(uploadsDir(slug), file), { force: true });
}

export function removeEventPhotos(slug: string): void {
	if (SLUG.test(slug)) rmSync(uploadsDir(slug), { recursive: true, force: true });
}

/** Réponse HTTP d'une photo ; 404 si le nom est invalide ou le fichier absent. */
export function photoResponse(slug: string, file: string): Response {
	const match = PHOTO_FILE.exec(file);
	const path = match && SLUG.test(slug) ? join(uploadsDir(slug), file) : null;
	if (!match || !path || !existsSync(path)) return new Response(null, { status: 404 });
	return new Response(readFileSync(path), {
		headers: {
			'Content-Type': IMAGE_TYPES[match[1] as Extension],
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'private, max-age=3600'
		}
	});
}
