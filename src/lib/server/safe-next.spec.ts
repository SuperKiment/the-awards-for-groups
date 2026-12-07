import { describe, expect, it } from 'vitest';
import { safeNext } from './safe-next';

describe('safeNext', () => {
	it('garde un chemin local', () => {
		expect(safeNext('/admin/events?x=1')).toBe('/admin/events?x=1');
	});

	it.each([null, '', 'admin', 'https://evil.io', '//evil.io', '/\\evil.io'])(
		'retombe sur /admin pour %j',
		(next) => {
			expect(safeNext(next)).toBe('/admin');
		}
	);
});
