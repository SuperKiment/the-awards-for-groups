// Les échéances sont saisies à l'heure de Paris et stockées en UTC `YYYY-MM-DD HH:MM:SS`.

const parisFormat = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Europe/Paris',
	hourCycle: 'h23',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit'
});

/** Heure murale de Paris à l'instant donné, exprimée comme si elle était en UTC (ms). */
function parisWallClock(date: Date): number {
	const parts = Object.fromEntries(parisFormat.formatToParts(date).map((p) => [p.type, p.value]));
	return Date.UTC(
		+parts.year,
		+parts.month - 1,
		+parts.day,
		+parts.hour,
		+parts.minute,
		+parts.second
	);
}

const isoSeconds = (value: Date) => value.toISOString().slice(0, 19);

/** `YYYY-MM-DDTHH:mm` (heure de Paris) → `YYYY-MM-DD HH:MM:SS` (UTC), null si vide ou invalide. */
export function parisToUtc(local: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
	const wall = new Date(`${local}:00Z`);
	if (Number.isNaN(wall.getTime()) || isoSeconds(wall) !== `${local}:00`) return null;
	// Deux passes : le décalage doit être évalué à l'instant UTC final (changement d'heure).
	let utc = wall;
	for (let i = 0; i < 2; i++) {
		utc = new Date(wall.getTime() - (parisWallClock(utc) - utc.getTime()));
	}
	return isoSeconds(utc).replace('T', ' ');
}

/** `YYYY-MM-DD HH:MM:SS` (UTC) → `YYYY-MM-DDTHH:mm` (heure de Paris), chaîne vide si null. */
export function utcToParis(utc: string | null): string {
	if (!utc) return '';
	return isoSeconds(new Date(parisWallClock(new Date(`${utc.replace(' ', 'T')}Z`)))).slice(0, 16);
}
