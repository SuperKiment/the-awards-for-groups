import { describe, expect, it } from 'vitest';
import { parisToUtc, utcToParis } from './paris-time';

describe('parisToUtc', () => {
	it('convertit l’heure d’hiver (UTC+1)', () => {
		expect(parisToUtc('2026-01-15T20:30')).toBe('2026-01-15 19:30:00');
	});

	it('convertit l’heure d’été (UTC+2)', () => {
		expect(parisToUtc('2026-07-15T20:30')).toBe('2026-07-15 18:30:00');
	});

	it('gère le passage heure d’été → hiver (dernier dimanche d’octobre)', () => {
		expect(parisToUtc('2026-10-25T04:00')).toBe('2026-10-25 03:00:00');
	});

	it('retourne null pour une valeur vide ou invalide', () => {
		expect(parisToUtc('')).toBeNull();
		expect(parisToUtc('demain')).toBeNull();
		expect(parisToUtc('2026-13-45T99:99')).toBeNull();
	});
});

describe('utcToParis', () => {
	it('affiche l’heure de Paris au format datetime-local', () => {
		expect(utcToParis('2026-01-15 19:30:00')).toBe('2026-01-15T20:30');
		expect(utcToParis('2026-07-15 18:30:00')).toBe('2026-07-15T20:30');
	});

	it('retourne une chaîne vide sans échéance', () => {
		expect(utcToParis(null)).toBe('');
	});
});
