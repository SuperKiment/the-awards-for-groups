/**
 * Chronomètre du temps passé sur chaque catégorie du bulletin : ne tourne que si la catégorie
 * est à l'écran et la page visible. `take` rend les cumuls (ms entières) et les remet à zéro.
 */
export function createDwellTimer(now = () => performance.now()) {
	const total = new Map<number, number>();
	const since = new Map<number, number>();
	const onScreen = new Set<number>();
	let pageVisible = true;

	const stop = (id: number) => {
		const start = since.get(id);
		if (start === undefined) return;
		total.set(id, (total.get(id) ?? 0) + now() - start);
		since.delete(id);
	};
	const sync = (id: number) => {
		if (onScreen.has(id) && pageVisible) {
			if (!since.has(id)) since.set(id, now());
		} else stop(id);
	};

	return {
		setOnScreen(id: number, visible: boolean) {
			if (visible) onScreen.add(id);
			else onScreen.delete(id);
			sync(id);
		},
		setPageVisible(visible: boolean) {
			pageVisible = visible;
			for (const id of new Set([...onScreen, ...since.keys()])) sync(id);
		},
		take(): Record<number, number> {
			for (const id of [...since.keys()]) stop(id);
			const result = Object.fromEntries([...total].map(([id, ms]) => [id, Math.round(ms)]));
			total.clear();
			for (const id of onScreen) sync(id);
			return result;
		}
	};
}
