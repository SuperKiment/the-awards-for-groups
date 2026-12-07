import { performance } from 'node:perf_hooks';
// Test de charge du vote : N invités votent en même temps.
// Usage : BASE_URL=http://localhost:3000 node scripts/load-test-votes.js <slug> [nombre d'invités]
const baseUrl = process.env.BASE_URL ?? 'http://localhost:3000';
const slug = process.argv[2];
const guests = Number(process.argv[3] ?? 65);
if (!slug) {
	console.error(
		'Usage : BASE_URL=http://localhost:3000 node scripts/load-test-votes.js <slug> [N]'
	);
	process.exit(1);
}
const pageUrl = `${baseUrl}/e/${slug}`;

/** Ouvre la page invité : retourne le cookie `voter` et un choix aléatoire par catégorie (~10 % « je passe »). */
/** @returns {Promise<{ cookie: string, body: URLSearchParams }>} */
async function openGuest() {
	const response = await fetch(pageUrl);
	const cookie = response.headers.getSetCookie().map((c) => c.split(';')[0])[0];
	const html = await response.text();
	if (!cookie || !html.includes('?/vote'))
		throw new Error(`page de vote indisponible (${response.status})`);
	/** @type {Map<string, string[]>} */
	const options = new Map();
	for (const [, name, value] of html.matchAll(
		/<input[^>]*name="(category-\d+)"[^>]*value="(\d+)"/g
	)) {
		options.set(name, [...(options.get(name) ?? []), value]);
	}
	const body = new URLSearchParams();
	for (const [name, values] of options)
		body.set(
			name,
			Math.random() < 0.1 ? 'skip' : values[Math.floor(Math.random() * values.length)]
		);
	return { cookie, body };
}

/** @param {{ cookie: string, body: URLSearchParams }} guest */
async function vote({ cookie, body }) {
	const start = performance.now();
	const response = await fetch(`${pageUrl}?/vote`, {
		method: 'POST',
		redirect: 'manual',
		headers: {
			Origin: new URL(baseUrl).origin,
			Accept: 'text/html',
			'Content-Type': 'application/x-www-form-urlencoded',
			Cookie: cookie
		},
		body
	});
	await response.text();
	return { status: response.status, ms: performance.now() - start };
}

const prepared = await Promise.all(Array.from({ length: guests }, openGuest));
const start = performance.now();
const results = await Promise.all(prepared.map(vote));
const total = performance.now() - start;

/** @type {Record<number, number>} */
const counts = {};
for (const { status } of results) counts[status] = (counts[status] ?? 0) + 1;
const sorted = results.map((r) => r.ms).sort((a, b) => a - b);
const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
console.log(`${guests} invités, ${[...prepared[0].body.keys()].length} catégories`);
console.log('statuts :', counts);
console.log(
	`p95 : ${p95.toFixed(0)} ms, max : ${sorted[sorted.length - 1].toFixed(0)} ms, total : ${total.toFixed(0)} ms`
);
