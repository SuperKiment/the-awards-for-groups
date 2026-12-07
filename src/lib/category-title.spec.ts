import { describe, expect, it } from 'vitest';
import { categoryTitle } from './category-title';

const category = { title: 'Le plus drôle', title_i18n: '{"en":"Funniest","es":""}' };

describe('categoryTitle', () => {
	it('retourne la traduction de la langue demandée', () => {
		expect(categoryTitle(category, 'en')).toBe('Funniest');
	});

	it('retombe sur le titre français si la traduction est vide ou absente', () => {
		expect(categoryTitle(category, 'es')).toBe('Le plus drôle');
		expect(categoryTitle(category, 'de')).toBe('Le plus drôle');
	});

	it('retourne le titre français pour fr', () => {
		expect(categoryTitle(category, 'fr')).toBe('Le plus drôle');
	});
});
