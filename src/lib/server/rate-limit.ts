/** Limiteur en mémoire : `max` échecs par clé sur une fenêtre glissante de `windowMs`. */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
	const failures = new Map<string, number[]>();

	const recent = (key: string) => {
		const times = (failures.get(key) ?? []).filter((time) => time > now() - windowMs);
		if (times.length) failures.set(key, times);
		else failures.delete(key);
		return times;
	};

	return {
		isBlocked: (key: string) => recent(key).length >= max,
		recordFailure: (key: string) => failures.set(key, [...recent(key), now()]),
		reset: (key: string) => failures.delete(key)
	};
}
