import { createHash } from 'node:crypto';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	acceptInvite,
	authenticate,
	createAdmin,
	createInvite,
	createSession,
	deleteSession,
	isInviteUsable,
	validateSession
} from './auth';
import { migrate } from './db';
import { verifyPassword } from './password.js';

let database: Database.Database;
let adminId: number;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const count = (table: string) =>
	(database.prepare(`SELECT count(*) AS c FROM ${table}`).get() as { c: number }).c;

beforeEach(() => {
	database = new Database(':memory:');
	database.pragma('foreign_keys = ON');
	migrate(database, 'migrations');
	adminId = createAdmin('admin@x.io', 'mot-de-passe-long', database);
});

describe('createAdmin / authenticate', () => {
	it('stocke un hash et non le mot de passe', () => {
		const row = database.prepare('SELECT password_hash FROM admins').get() as {
			password_hash: string;
		};

		expect(row.password_hash).not.toContain('mot-de-passe-long');
		expect(verifyPassword('mot-de-passe-long', row.password_hash)).toBe(true);
	});

	it('authentifie avec le bon couple, sans tenir compte de la casse de l’email', () => {
		expect(authenticate('ADMIN@x.io', 'mot-de-passe-long', database)).toEqual({
			id: adminId,
			email: 'admin@x.io'
		});
	});

	it('refuse un mauvais mot de passe', () => {
		expect(authenticate('admin@x.io', 'faux', database)).toBeNull();
	});

	it('refuse un email inconnu', () => {
		expect(authenticate('inconnu@x.io', 'mot-de-passe-long', database)).toBeNull();
	});
});

describe('sessions', () => {
	it('retourne un jeton de 43 caractères base64url et stocke son sha256', () => {
		const token = createSession(adminId, database);

		expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
		const row = database.prepare('SELECT id FROM admin_sessions').get();
		expect(row).toEqual({ id: sha256(token) });
	});

	it('valide un jeton valide', () => {
		const token = createSession(adminId, database);

		expect(validateSession(token, database)).toEqual({ id: adminId, email: 'admin@x.io' });
	});

	it('expire la session à 7 jours', () => {
		createSession(adminId, database);

		const row = database
			.prepare(
				"SELECT expires_at > datetime('now', '+6 days', '+23 hours') AS ok, expires_at < datetime('now', '+7 days', '+1 minute') AS lt FROM admin_sessions"
			)
			.get();

		expect(row).toEqual({ ok: 1, lt: 1 });
	});

	it('refuse un jeton inconnu', () => {
		expect(validateSession('inconnu', database)).toBeNull();
	});

	it('refuse et supprime une session expirée', () => {
		const token = createSession(adminId, database);
		database.exec("UPDATE admin_sessions SET expires_at = datetime('now', '-1 second')");

		expect(validateSession(token, database)).toBeNull();
		expect(count('admin_sessions')).toBe(0);
	});

	it('invalide le jeton après deleteSession', () => {
		const token = createSession(adminId, database);

		deleteSession(token, database);

		expect(validateSession(token, database)).toBeNull();
	});
});

describe('invitations', () => {
	it('stocke le sha256 du jeton, valable 48 h', () => {
		const token = createInvite(adminId, database);

		const row = database
			.prepare(
				"SELECT token_hash, created_by, expires_at > datetime('now', '+47 hours', '+59 minutes') AS ok, expires_at < datetime('now', '+48 hours', '+1 minute') AS lt FROM admin_invites"
			)
			.get();
		expect(row).toEqual({ token_hash: sha256(token), created_by: adminId, ok: 1, lt: 1 });
	});

	it('reconnaît une invitation utilisable, puis plus après usage ou expiration', () => {
		const token = createInvite(adminId, database);
		expect(isInviteUsable(token, database)).toBe(true);
		expect(isInviteUsable('inconnu', database)).toBe(false);

		database.exec("UPDATE admin_invites SET expires_at = datetime('now', '-1 second')");
		expect(isInviteUsable(token, database)).toBe(false);

		database.exec("UPDATE admin_invites SET expires_at = datetime('now', '+1 hour')");
		acceptInvite(token, 'b@x.io', 'autre-mot-de-passe', database);
		expect(isInviteUsable(token, database)).toBe(false);
	});

	it('crée un admin et marque l’invitation utilisée', () => {
		const token = createInvite(adminId, database);

		const result = acceptInvite(token, 'b@x.io', 'autre-mot-de-passe', database);

		expect(result).toEqual({ ok: true, adminId: expect.any(Number) as number });
		expect(authenticate('b@x.io', 'autre-mot-de-passe', database)).not.toBeNull();
		expect(database.prepare('SELECT used_at FROM admin_invites').get()).not.toEqual({
			used_at: null
		});
	});

	it('refuse une invitation déjà utilisée', () => {
		const token = createInvite(adminId, database);
		acceptInvite(token, 'b@x.io', 'autre-mot-de-passe', database);

		expect(acceptInvite(token, 'c@x.io', 'autre-mot-de-passe', database)).toEqual({
			ok: false,
			reason: 'invalid_invite'
		});
		expect(count('admins')).toBe(2);
	});

	it('refuse une invitation expirée', () => {
		const token = createInvite(adminId, database);
		database.exec("UPDATE admin_invites SET expires_at = datetime('now', '-1 second')");

		expect(acceptInvite(token, 'b@x.io', 'autre-mot-de-passe', database)).toEqual({
			ok: false,
			reason: 'invalid_invite'
		});
	});

	it('refuse un jeton inconnu', () => {
		expect(acceptInvite('inconnu', 'b@x.io', 'autre-mot-de-passe', database)).toEqual({
			ok: false,
			reason: 'invalid_invite'
		});
	});

	it('refuse un email déjà pris et laisse l’invitation utilisable', () => {
		const token = createInvite(adminId, database);

		expect(acceptInvite(token, 'ADMIN@x.io', 'autre-mot-de-passe', database)).toEqual({
			ok: false,
			reason: 'email_taken'
		});
		expect(acceptInvite(token, 'b@x.io', 'autre-mot-de-passe', database).ok).toBe(true);
	});
});
