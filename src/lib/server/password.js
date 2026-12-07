// Module JS pur : importé aussi par scripts/create-admin.js, qui tourne sans compilation.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const MIN_PASSWORD_LENGTH = 10;

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

/**
 * Hash un mot de passe. Format : `scrypt$N$r$p$sel$hash` (sel et hash en base64).
 * @param {string} password
 * @returns {string}
 */
export function hashPassword(password) {
	const salt = randomBytes(16);
	const hash = scryptSync(password, salt, KEY_LENGTH, { N, r: R, p: P });
	return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

/**
 * Vérifie un mot de passe contre un hash produit par `hashPassword`. Ne lève jamais.
 * @param {string} password
 * @param {string} stored
 * @returns {boolean}
 */
export function verifyPassword(password, stored) {
	const [scheme, n, r, p, salt, hash] = stored.split('$');
	if (scheme !== 'scrypt' || !hash) return false;
	const expected = Buffer.from(hash, 'base64');
	try {
		const actual = scryptSync(password, Buffer.from(salt, 'base64'), expected.length, {
			N: Number(n),
			r: Number(r),
			p: Number(p)
		});
		return timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}
