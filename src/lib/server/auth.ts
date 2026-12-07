import { createHash, randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { db } from './db';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE = 7 * 24 * 3600;

export const sessionCookieOptions = {
	path: '/',
	httpOnly: true,
	sameSite: 'lax',
	secure: process.env.NODE_ENV === 'production',
	maxAge: SESSION_MAX_AGE
} as const;

export interface Admin {
	id: number;
	email: string;
}

export type AcceptInviteResult =
	{ ok: true; adminId: number } | { ok: false; reason: 'invalid_invite' | 'email_taken' };

type Handle = Database.Database;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

// Hash factice : vérifié quand l'email est inconnu, pour que la durée ne révèle pas son existence.
const DUMMY_HASH = hashPassword('dummy');

export function createAdmin(email: string, password: string, database: Handle = db()): number {
	const { lastInsertRowid } = database
		.prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)')
		.run(email, hashPassword(password));
	return Number(lastInsertRowid);
}

export function authenticate(
	email: string,
	password: string,
	database: Handle = db()
): Admin | null {
	const row = database
		.prepare('SELECT id, email, password_hash FROM admins WHERE email = ?')
		.get(email) as (Admin & { password_hash: string }) | undefined;
	const valid = verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
	return row && valid ? { id: row.id, email: row.email } : null;
}

/** Crée une session de 7 jours et retourne le jeton à mettre en cookie (seul son hash est stocké). */
export function createSession(adminId: number, database: Handle = db()): string {
	const token = newToken();
	database
		.prepare(
			"INSERT INTO admin_sessions (id, admin_id, expires_at) VALUES (?, ?, datetime('now', '+7 days'))"
		)
		.run(sha256(token), adminId);
	return token;
}

/** Retourne l'admin de la session, ou null. Supprime la session si elle est expirée. */
export function validateSession(token: string, database: Handle = db()): Admin | null {
	const id = sha256(token);
	database
		.prepare("DELETE FROM admin_sessions WHERE id = ? AND expires_at <= datetime('now')")
		.run(id);
	const admin = database
		.prepare(
			'SELECT a.id, a.email FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.id = ?'
		)
		.get(id) as Admin | undefined;
	return admin ?? null;
}

export function deleteSession(token: string, database: Handle = db()): void {
	database.prepare('DELETE FROM admin_sessions WHERE id = ?').run(sha256(token));
}

/** Crée une invitation de 48 h et retourne son jeton (seul son hash est stocké). */
export function createInvite(adminId: number, database: Handle = db()): string {
	const token = newToken();
	database
		.prepare(
			"INSERT INTO admin_invites (token_hash, created_by, expires_at) VALUES (?, ?, datetime('now', '+48 hours'))"
		)
		.run(sha256(token), adminId);
	return token;
}

export function isInviteUsable(token: string, database: Handle = db()): boolean {
	return !!database
		.prepare(
			"SELECT 1 FROM admin_invites WHERE token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')"
		)
		.get(sha256(token));
}

/** Consomme l'invitation et crée l'admin dans une même transaction : un échec laisse l'invitation intacte. */
export function acceptInvite(
	token: string,
	email: string,
	password: string,
	database: Handle = db()
): AcceptInviteResult {
	try {
		return database.transaction((): AcceptInviteResult => {
			const { changes } = database
				.prepare(
					"UPDATE admin_invites SET used_at = datetime('now') WHERE token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')"
				)
				.run(sha256(token));
			if (changes === 0) return { ok: false, reason: 'invalid_invite' };
			return { ok: true, adminId: createAdmin(email, password, database) };
		})();
	} catch (error) {
		if (error instanceof Database.SqliteError && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
			return { ok: false, reason: 'email_taken' };
		}
		throw error;
	}
}
