import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import Database from 'better-sqlite3';
import { db } from './db';

export const VOTER_COOKIE = 'voter';
export const VOTER_MAX_AGE = 30 * 24 * 3600;

/** Le cookie est limité au chemin de l'événement : un invité par navigateur et par événement. */
export const voterCookieOptions = (slug: string) =>
	({
		path: `/e/${slug}`,
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: VOTER_MAX_AGE
	}) as const;

export interface Voter {
	id: number;
	event_id: number;
}

type Handle = Database.Database;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Crée un votant et retourne son jeton à mettre en cookie (seul son hash est stocké). */
export function createVoter(eventId: number, database: Handle = db()): string {
	const token = randomBytes(32).toString('base64url');
	database
		.prepare('INSERT INTO voters (event_id, token_hash) VALUES (?, ?)')
		.run(eventId, sha256(token));
	return token;
}

export function getVoter(
	event: { id: number },
	token: string,
	database: Handle = db()
): Voter | null {
	return (
		(database
			.prepare('SELECT id, event_id FROM voters WHERE event_id = ? AND token_hash = ?')
			.get(event.id, sha256(token)) as Voter | undefined) ?? null
	);
}

/** Votant du cookie, créé (et cookie posé) s'il est absent ou invalide pour cet événement. */
export function resolveVoter(
	event: { id: number; slug: string },
	cookies: Pick<Cookies, 'get' | 'set'>,
	database: Handle = db()
): Voter {
	const token = cookies.get(VOTER_COOKIE);
	const voter = token ? getVoter(event, token, database) : null;
	if (voter) return voter;
	const created = createVoter(event.id, database);
	cookies.set(VOTER_COOKIE, created, voterCookieOptions(event.slug));
	return getVoter(event, created, database)!;
}
