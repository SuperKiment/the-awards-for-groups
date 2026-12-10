import { describe, expect, it } from 'vitest';
import { categoryDescription, categoryTitle } from './category-title';

const category = {
	title: 'Le plus drôle',
	title_i18n: '{"en":"Funniest","es":""}',
	description: 'Celui qui nous fait rire',
	description_i18n: '{"en":"The one who makes us laugh","es":""}'
};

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

describe('categoryDescription', () => {
	it('retourne la traduction de la langue demandée', () => {
		expect(categoryDescription(category, 'en')).toBe('The one who makes us laugh');
	});

	it('retombe sur la description française si la traduction est vide ou absente', () => {
		expect(categoryDescription(category, 'es')).toBe('Celui qui nous fait rire');
		expect(categoryDescription(category, 'de')).toBe('Celui qui nous fait rire');
	});

	it('retourne une chaîne vide si aucune description', () => {
		expect(categoryDescription({ description: '', description_i18n: '{}' }, 'en')).toBe('');
	});
});
