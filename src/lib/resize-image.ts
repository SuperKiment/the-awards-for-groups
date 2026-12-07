import type { SubmitFunction } from '$app/forms';

const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.85;

/**
 * Réduit l'image à 1280 px sur son plus grand côté et la ré-encode en JPEG (ce qui retire l'EXIF).
 * Retourne le fichier d'origine si le navigateur ne sait pas le décoder : le serveur tranchera.
 */
export async function resizeImage(file: File): Promise<File> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		return file;
	}
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	const context = canvas.getContext('2d')!;
	// Fond blanc : le JPEG n'a pas de transparence.
	context.fillStyle = '#fff';
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	const blob = await new Promise<Blob | null>((done) =>
		canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY)
	);
	return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
}

/** Pour `use:enhance` : remplace le champ `photo` par sa version redimensionnée avant l'envoi. */
export const resizePhotoOnSubmit: SubmitFunction = async ({ formData }) => {
	const photo = formData.get('photo');
	if (photo instanceof File && photo.size > 0) formData.set('photo', await resizeImage(photo));
};
