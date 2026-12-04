-- Schéma initial : comptes admin, événements, catégories, votants, nominés, nominations, votes.
-- Horodatages : texte ISO UTC `YYYY-MM-DD HH:MM:SS`. Booléens : 0/1.

CREATE TABLE admins (
	id INTEGER PRIMARY KEY,
	email TEXT NOT NULL UNIQUE COLLATE NOCASE,
	password_hash TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;

-- id = sha256 hex du jeton du cookie (le jeton en clair n'est jamais stocké)
CREATE TABLE admin_sessions (
	id TEXT PRIMARY KEY,
	admin_id INTEGER NOT NULL REFERENCES admins (id) ON DELETE CASCADE,
	expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX admin_sessions_admin_id ON admin_sessions (admin_id);

CREATE TABLE admin_invites (
	token_hash TEXT PRIMARY KEY,
	created_by INTEGER NOT NULL REFERENCES admins (id) ON DELETE CASCADE,
	expires_at TEXT NOT NULL,
	used_at TEXT
) STRICT;
CREATE INDEX admin_invites_created_by ON admin_invites (created_by);

CREATE TABLE events (
	id INTEGER PRIMARY KEY,
	slug TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	phase TEXT NOT NULL DEFAULT 'draft'
		CHECK (phase IN ('draft', 'nominations', 'voting', 'closed', 'reveal')),
	vote_deadline TEXT,
	finalists_count INTEGER NOT NULL DEFAULT 5 CHECK (finalists_count BETWEEN 4 AND 6),
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;

-- title_i18n : JSON des traductions du titre, ex. {"en":"Funniest"}
CREATE TABLE categories (
	id INTEGER PRIMARY KEY,
	event_id INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	title TEXT NOT NULL,
	title_i18n TEXT NOT NULL DEFAULT '{}'
) STRICT;
CREATE INDEX categories_event_id ON categories (event_id);

-- token_hash = sha256 hex du jeton du QR code
CREATE TABLE voters (
	id INTEGER PRIMARY KEY,
	event_id INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
	token_hash TEXT NOT NULL UNIQUE,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;
CREATE INDEX voters_event_id ON voters (event_id);

-- name_key = nom normalisé, sert à fusionner les doublons dans une catégorie
CREATE TABLE nominees (
	id INTEGER PRIMARY KEY,
	category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	name_key TEXT NOT NULL,
	photo_path TEXT,
	is_finalist INTEGER NOT NULL DEFAULT 0,
	hidden INTEGER NOT NULL DEFAULT 0,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	UNIQUE (category_id, name_key)
) STRICT;

CREATE TABLE nominations (
	id INTEGER PRIMARY KEY,
	voter_id INTEGER NOT NULL REFERENCES voters (id) ON DELETE CASCADE,
	category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
	nominee_id INTEGER NOT NULL REFERENCES nominees (id) ON DELETE CASCADE,
	photo_path TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	UNIQUE (voter_id, category_id)
) STRICT;
CREATE INDEX nominations_category_id ON nominations (category_id);
CREATE INDEX nominations_nominee_id ON nominations (nominee_id);

CREATE TABLE votes (
	voter_id INTEGER NOT NULL REFERENCES voters (id) ON DELETE CASCADE,
	category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
	nominee_id INTEGER NOT NULL REFERENCES nominees (id) ON DELETE CASCADE,
	updated_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (voter_id, category_id)
) STRICT;
CREATE INDEX votes_category_id ON votes (category_id);
CREATE INDEX votes_nominee_id ON votes (nominee_id);
