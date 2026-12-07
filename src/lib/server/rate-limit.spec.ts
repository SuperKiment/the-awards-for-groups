import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
	it('bloque après le nombre maximal d’échecs', () => {
		const limiter = createRateLimiter(3, 1000);

		for (let i = 0; i < 2; i++) limiter.recordFailure('ip');
		expect(limiter.isBlocked('ip')).toBe(false);

		limiter.recordFailure('ip');
		expect(limiter.isBlocked('ip')).toBe(true);
	});

	it('compte chaque clé séparément', () => {
		const limiter = createRateLimiter(1, 1000);

		limiter.recordFailure('a');

		expect(limiter.isBlocked('b')).toBe(false);
	});

	it('oublie les échecs hors de la fenêtre', () => {
		let time = 0;
		const limiter = createRateLimiter(1, 1000, () => time);
		limiter.recordFailure('ip');

		time = 1001;

		expect(limiter.isBlocked('ip')).toBe(false);
	});

	it('remet à zéro après reset', () => {
		const limiter = createRateLimiter(1, 1000);
		limiter.recordFailure('ip');

		limiter.reset('ip');

		expect(limiter.isBlocked('ip')).toBe(false);
	});
});
