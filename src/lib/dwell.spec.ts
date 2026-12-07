import { describe, expect, it } from 'vitest';
import { createDwellTimer } from './dwell';

describe('createDwellTimer', () => {
	let clock = 0;
	const timer = () => createDwellTimer(() => clock);

	it('cumule le temps où chaque catégorie est à l’écran', () => {
		clock = 0;
		const dwell = timer();
		dwell.setOnScreen(1, true);
		clock = 1000;
		dwell.setOnScreen(2, true);
		clock = 1500;
		dwell.setOnScreen(1, false);
		clock = 4000;

		expect(dwell.take()).toEqual({ 1: 1500, 2: 3000 });
	});

	it('ne compte pas le temps où la page est cachée', () => {
		clock = 0;
		const dwell = timer();
		dwell.setOnScreen(1, true);
		clock = 1000;
		dwell.setPageVisible(false);
		clock = 9000;
		dwell.setPageVisible(true);
		clock = 9500;

		expect(dwell.take()).toEqual({ 1: 1500 });
	});

	it('repart de zéro après take, en continuant de mesurer ce qui est à l’écran', () => {
		clock = 0;
		const dwell = timer();
		dwell.setOnScreen(1, true);
		clock = 1000;
		dwell.take();
		clock = 1700;

		expect(dwell.take()).toEqual({ 1: 700 });
	});
});
