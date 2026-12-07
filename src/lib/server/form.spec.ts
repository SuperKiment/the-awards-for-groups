import { describe, expect, it } from 'vitest';
import { field } from './form';

describe('field', () => {
	const form = new FormData();
	form.set('email', 'a@x.io');
	form.set('upload', new File(['x'], 'x.txt'));

	it('retourne la valeur texte', () => {
		expect(field(form, 'email')).toBe('a@x.io');
	});

	it('retourne une chaîne vide si le champ est absent ou n’est pas du texte', () => {
		expect(field(form, 'absent')).toBe('');
		expect(field(form, 'upload')).toBe('');
	});
});
