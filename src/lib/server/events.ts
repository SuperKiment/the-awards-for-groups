import { randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { db } from './db';
import { removeEventPhotos } from './photos';

export const PHASES = ['draft', 'nominations', 'voting', 'closed', 'reveal'] as const;
export type Phase = (typeof PHASES)[number];

export interface EventRow {
	id: number;
	slug: string;
	name: string;
	phase: Phase;
	/** UTC `YYYY-MM-DD HH:MM:SS`, null sans échéance. */
	vote_deadline: string | null;
	finalists_count: number;
	created_at: string;
}

export interface CategoryRow {
	id: number;
	event_id: number;
	position: number;
	title: string;
	/** JSON `{ "en": "…" }` ; seules les traductions non vides sont stockées. */
	title_i18n: string;
	/** Description courte, vide si absente. */
	description: string;
	/** JSON `{ "en": "…" }`, comme `title_i18n`. */
	description_i18n: string;
}

type Failure<Reason extends string> = { ok: false; reason: Reason };
type Handle = Database.Database;
type CategoryResult = { ok: true } | Failure<'not_found' | 'locked'>;

// Slug public de l'événement : 60 bits aléatoires, il fait office de secret du lien d'invitation.
const newSlug = () => randomBytes(8).toString('base64url').slice(0, 10);

export function createEvent(name: string, database: Handle = db()): { id: number; slug: string } {
	const slug = newSlug();
	const { lastInsertRowid } = database
		.prepare('INSERT INTO events (slug, name) VALUES (?, ?)')
		.run(slug, name.trim());
	return { id: Number(lastInsertRowid), slug };
}

export function listEvents(database: Handle = db()): EventRow[] {
	return database.prepare('SELECT * FROM events ORDER BY id DESC').all() as EventRow[];
}

export function getEvent(id: number, database: Handle = db()): EventRow | null {
	return (database.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow) ?? null;
}

export function getEventBySlug(slug: string, database: Handle = db()): EventRow | null {
	return (database.prepare('SELECT * FROM events WHERE slug = ?').get(slug) as EventRow) ?? null;
}

export function updateEvent(
	id: number,
	input: { name: string; voteDeadline: string | null; finalistsCount: number },
	database: Handle = db()
): { ok: true } | Failure<'not_found' | 'name_required' | 'finalists_invalid'> {
	const name = input.name.trim();
	if (!name) return { ok: false, reason: 'name_required' };
	if (
		!Number.isInteger(input.finalistsCount) ||
		input.finalistsCount < 4 ||
		input.finalistsCount > 6
	) {
		return { ok: false, reason: 'finalists_invalid' };
	}
	const { changes } = database
		.prepare('UPDATE events SET name = ?, vote_deadline = ?, finalists_count = ? WHERE id = ?')
		.run(name, input.voteDeadline, input.finalistsCount, id);
	return changes ? { ok: true } : { ok: false, reason: 'not_found' };
}

/** Supprime l'événement (cascade SQL) et son dossier de photos. */
export function deleteEvent(id: number, database: Handle = db()): void {
	const event = getEvent(id, database);
	database.prepare('DELETE FROM events WHERE id = ?').run(id);
	// Dossier nommé d'après le slug : les ids peuvent être réutilisés après suppression.
	if (event) removeEventPhotos(event.slug);
}

/** Phase vue par les invités : le vote est clos dès que l'échéance est passée. */
export function effectivePhase(
	event: Pick<EventRow, 'phase' | 'vote_deadline'>,
	now: Date = new Date()
): Phase {
	if (event.phase === 'voting' && event.vote_deadline) {
		if (new Date(`${event.vote_deadline.replace(' ', 'T')}Z`) <= now) return 'closed';
	}
	return event.phase;
}

/** Vrai si une catégorie a moins de 2 finalistes non masqués : pas de vote possible. */
const hasThinCategory = (eventId: number, database: Handle) =>
	!!database
		.prepare(
			`SELECT 1 FROM categories c WHERE c.event_id = ? AND
			 (SELECT COUNT(*) FROM nominees WHERE category_id = c.id AND is_finalist = 1 AND hidden = 0) < 2`
		)
		.get(eventId);

/** Avance ou recule d'une seule phase ; on ne quitte pas le brouillon sans catégorie. */
export function setPhase(
	eventId: number,
	phase: Phase,
	database: Handle = db()
):
	| { ok: true }
	| Failure<'not_found' | 'invalid_transition' | 'no_categories' | 'not_enough_finalists'> {
	const event = getEvent(eventId, database);
	if (!event) return { ok: false, reason: 'not_found' };
	if (Math.abs(PHASES.indexOf(phase) - PHASES.indexOf(event.phase)) !== 1) {
		return { ok: false, reason: 'invalid_transition' };
	}
	if (event.phase === 'draft' && listCategories(eventId, database).length === 0) {
		return { ok: false, reason: 'no_categories' };
	}
	if (event.phase === 'nominations' && phase === 'voting' && hasThinCategory(eventId, database)) {
		return { ok: false, reason: 'not_enough_finalists' };
	}
	database.prepare('UPDATE events SET phase = ? WHERE id = ?').run(phase, eventId);
	return { ok: true };
}

export function listCategories(eventId: number, database: Handle = db()): CategoryRow[] {
	return database
		.prepare('SELECT * FROM categories WHERE event_id = ? ORDER BY position')
		.all(eventId) as CategoryRow[];
}

const i18nJson = (translations: Record<string, string>) =>
	JSON.stringify(
		Object.fromEntries(
			Object.entries(translations)
				.map(([locale, text]) => [locale, text.trim()])
				.filter(([, text]) => text)
		)
	);

/** Les catégories ne sont modifiables qu'en brouillon. */
function categoryContext(categoryId: number, database: Handle) {
	return database
		.prepare(
			'SELECT c.event_id, c.position, e.phase FROM categories c JOIN events e ON e.id = c.event_id WHERE c.id = ?'
		)
		.get(categoryId) as { event_id: number; position: number; phase: Phase } | undefined;
}

export function addCategory(
	eventId: number,
	title: string,
	titleI18n: Record<string, string>,
	description: string,
	descriptionI18n: Record<string, string>,
	database: Handle = db()
): { ok: true; id: number } | Failure<'not_found' | 'locked' | 'title_required'> {
	const event = getEvent(eventId, database);
	if (!event) return { ok: false, reason: 'not_found' };
	if (event.phase !== 'draft') return { ok: false, reason: 'locked' };
	if (!title.trim()) return { ok: false, reason: 'title_required' };
	const { lastInsertRowid } = database
		.prepare(
			'INSERT INTO categories (event_id, position, title, title_i18n, description, description_i18n) VALUES (?, (SELECT COALESCE(MAX(position), 0) + 1 FROM categories WHERE event_id = ?), ?, ?, ?, ?)'
		)
		.run(
			eventId,
			eventId,
			title.trim(),
			i18nJson(titleI18n),
			description.trim(),
			i18nJson(descriptionI18n)
		);
	return { ok: true, id: Number(lastInsertRowid) };
}

export function updateCategory(
	id: number,
	title: string,
	titleI18n: Record<string, string>,
	description: string,
	descriptionI18n: Record<string, string>,
	database: Handle = db()
): CategoryResult | Failure<'title_required'> {
	const category = categoryContext(id, database);
	if (!category) return { ok: false, reason: 'not_found' };
	if (category.phase !== 'draft') return { ok: false, reason: 'locked' };
	if (!title.trim()) return { ok: false, reason: 'title_required' };
	database
		.prepare(
			'UPDATE categories SET title = ?, title_i18n = ?, description = ?, description_i18n = ? WHERE id = ?'
		)
		.run(title.trim(), i18nJson(titleI18n), description.trim(), i18nJson(descriptionI18n), id);
	return { ok: true };
}

export function deleteCategory(id: number, database: Handle = db()): CategoryResult {
	const category = categoryContext(id, database);
	if (!category) return { ok: false, reason: 'not_found' };
	if (category.phase !== 'draft') return { ok: false, reason: 'locked' };
	database.prepare('DELETE FROM categories WHERE id = ?').run(id);
	return { ok: true };
}

/** Échange la position avec la catégorie voisine ; sans effet en bout de liste. */
export function moveCategory(
	id: number,
	direction: 'up' | 'down',
	database: Handle = db()
): CategoryResult {
	const category = categoryContext(id, database);
	if (!category) return { ok: false, reason: 'not_found' };
	if (category.phase !== 'draft') return { ok: false, reason: 'locked' };
	const [comparison, order] = direction === 'up' ? ['<', 'DESC'] : ['>', 'ASC'];
	const neighbor = database
		.prepare(
			`SELECT id, position FROM categories WHERE event_id = ? AND position ${comparison} ? ORDER BY position ${order} LIMIT 1`
		)
		.get(category.event_id, category.position) as { id: number; position: number } | undefined;
	if (neighbor) {
		const setPosition = database.prepare('UPDATE categories SET position = ? WHERE id = ?');
		database.transaction(() => {
			setPosition.run(neighbor.position, id);
			setPosition.run(category.position, neighbor.id);
		})();
	}
	return { ok: true };
}
