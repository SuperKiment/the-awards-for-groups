import { describe, expect, it } from 'vitest';
import { statText } from './stat-text';

describe('statText', () => {
	it('accorde le pluriel et insère la valeur', () => {
		expect(statText({ key: 'voters', value: 1 })).toBe('1 votant');
		expect(statText({ key: 'voters', value: 12 })).toBe('12 votants');
		expect(statText({ key: 'last_vote', value: '23:42' })).toBe('Dernier vote à 23:42');
		expect(statText({ key: 'fastest' })).toBe('La catégorie la plus vite votée\u00a0!');
	});
});
