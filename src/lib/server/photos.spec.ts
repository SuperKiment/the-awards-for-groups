import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	MAX_PHOTO_BYTES,
	PHOTO_FILE,
	deletePhoto,
	detectImage,
	photoResponse,
	removeEventPhotos,
	savePhoto,
	uploadsDir
} from './photos';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = Uint8Array.from([
	...[0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4],
	...[0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]
]);

const file = (bytes: Uint8Array, name = 'x.jpg', type = 'image/jpeg') =>
	new File([bytes as BlobPart], name, { type });

beforeEach(() => {
	process.env.UPLOADS_DIR = mkdtempSync(join(tmpdir(), 'uploads-'));
});

describe('detectImage', () => {
	it('reconnaît JPEG, PNG et WebP par leurs octets magiques', () => {
		expect(detectImage(JPEG)).toMatchObject({ ext: 'jpg', mime: 'image/jpeg' });
		expect(detectImage(PNG)).toMatchObject({ ext: 'png', mime: 'image/png' });
		expect(detectImage(WEBP)).toMatchObject({ ext: 'webp', mime: 'image/webp' });
	});

	it('refuse tout le reste', () => {
		expect(detectImage(new TextEncoder().encode('hello world, not an image'))).toBeNull();
		expect(detectImage(new Uint8Array())).toBeNull();
	});
});

describe('savePhoto', () => {
	it('enregistre sous un nom aléatoire avec la bonne extension, sans croire le type client', async () => {
		const result = await savePhoto('slug1', file(PNG, 'a.jpg', 'image/jpeg'));

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.file).toMatch(PHOTO_FILE);
		expect(result.file.endsWith('.png')).toBe(true);
		expect(readFileSync(join(uploadsDir('slug1'), result.file))).toEqual(Buffer.from(PNG));
	});

	it('refuse un fichier texte renommé en .jpg', async () => {
		const result = await savePhoto('slug1', file(new TextEncoder().encode('texte'), 'a.jpg'));

		expect(result).toEqual({ ok: false, reason: 'photo_invalid' });
		expect(existsSync(uploadsDir('slug1'))).toBe(false);
	});

	it('refuse un fichier de plus de 3 Mo', async () => {
		const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
		big.set(JPEG);

		expect(await savePhoto('slug1', file(big))).toEqual({ ok: false, reason: 'photo_too_large' });
	});

	it('génère des noms distincts', async () => {
		const a = await savePhoto('slug1', file(JPEG));
		const b = await savePhoto('slug1', file(JPEG));

		expect(a.ok && b.ok && a.file !== b.file).toBe(true);
	});
});

describe('suppression', () => {
	it('deletePhoto supprime le fichier et ignore un fichier absent ou au nom invalide', async () => {
		const saved = await savePhoto('slug1', file(JPEG));
		if (!saved.ok) throw new Error('save');

		deletePhoto('slug1', saved.file);
		expect(existsSync(join(uploadsDir('slug1'), saved.file))).toBe(false);
		expect(() => deletePhoto('slug1', saved.file)).not.toThrow();
		expect(() => deletePhoto('slug1', '../../etc/passwd')).not.toThrow();
	});

	it('removeEventPhotos supprime le dossier de l’événement', async () => {
		await savePhoto('slug1', file(JPEG));

		removeEventPhotos('slug1');

		expect(existsSync(uploadsDir('slug1'))).toBe(false);
	});
});

describe('photoResponse', () => {
	it('sert le fichier avec type, nosniff et cache privé', async () => {
		const saved = await savePhoto('slug1', file(JPEG));
		if (!saved.ok) throw new Error('save');

		const response = photoResponse('slug1', saved.file);

		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('image/jpeg');
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
		expect(response.headers.get('cache-control')).toBe('private, max-age=3600');
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(JPEG);
	});

	it('répond 404 pour un fichier absent, un nom invalide ou une tentative de traversée', () => {
		writeFileSync(join(process.env.UPLOADS_DIR!, 'secret.jpg'), 'x');

		expect(photoResponse('slug1', 'AAAAAAAAAAAAAAAAAAAAAA.jpg').status).toBe(404);
		expect(photoResponse('slug1', '..%2F..%2Fsecret.jpg').status).toBe(404);
		expect(photoResponse('slug1', '../secret.jpg').status).toBe(404);
		expect(photoResponse('..', 'AAAAAAAAAAAAAAAAAAAAAA.jpg').status).toBe(404);
	});
});
