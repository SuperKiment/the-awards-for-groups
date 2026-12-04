import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { authenticate } from './auth';

let databasePath: string;

const run = (email: string, password: string) =>
	spawnSync('node', ['scripts/create-admin.js', email], {
		env: { ...process.env, DATABASE_PATH: databasePath, ADMIN_PASSWORD: password },
		encoding: 'utf8'
	});

beforeEach(() => {
	databasePath = join(mkdtempSync(join(tmpdir(), 'create-admin-')), 'awards.db');
});

describe('scripts/create-admin.js', () => {
	it('crée un admin sur une base vierge (migrations comprises)', () => {
		const result = run('a@x.io', 'mot-de-passe-long');

		expect(result.status, result.stderr).toBe(0);
		const database = new Database(databasePath);
		expect(authenticate('a@x.io', 'mot-de-passe-long', database)).toMatchObject({
			email: 'a@x.io'
		});
	});

	it('refuse un mot de passe de moins de 10 caractères', () => {
		const result = run('a@x.io', 'court');

		expect(result.status).toBe(1);
		expect(result.stderr).toContain('10');
	});

	it('refuse un email déjà utilisé', () => {
		run('a@x.io', 'mot-de-passe-long');

		const result = run('A@x.io', 'mot-de-passe-long');

		expect(result.status).toBe(1);
		expect(result.stderr).toContain('déjà');
	});
});
