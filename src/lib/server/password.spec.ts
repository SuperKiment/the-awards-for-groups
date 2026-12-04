import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
	it('accepte le bon mot de passe', () => {
		expect(verifyPassword('correct horse battery', hashPassword('correct horse battery'))).toBe(
			true
		);
	});

	it('refuse un mauvais mot de passe', () => {
		expect(verifyPassword('autre chose', hashPassword('correct horse battery'))).toBe(false);
	});

	it('produit un hash différent à chaque appel (sel aléatoire)', () => {
		expect(hashPassword('mot-de-passe')).not.toBe(hashPassword('mot-de-passe'));
	});

	it('stocke les paramètres scrypt dans le hash', () => {
		expect(hashPassword('mot-de-passe')).toMatch(/^scrypt\$\d+\$\d+\$\d+\$[^$]+\$[^$]+$/);
	});

	it('refuse sans lever un hash mal formé', () => {
		expect(verifyPassword('x', 'pas-un-hash')).toBe(false);
		expect(verifyPassword('x', 'bcrypt$1$2$3$4$5')).toBe(false);
	});
});
