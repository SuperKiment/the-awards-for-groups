-- Abstention (#14) et statistiques de révélation (#15).

-- Date du dernier bulletin envoyé : distingue « a voté en passant tout » de « n'a jamais voté ».
ALTER TABLE voters ADD COLUMN ballot_submitted_at TEXT;
-- Bulletins envoyés avant cette migration : date du dernier vote connu.
UPDATE voters SET ballot_submitted_at = (SELECT MAX(updated_at) FROM votes WHERE votes.voter_id = voters.id);

-- Temps cumulé (ms) pendant lequel la catégorie était visible à l'écran du votant.
CREATE TABLE vote_dwell (
	voter_id INTEGER NOT NULL REFERENCES voters (id) ON DELETE CASCADE,
	category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
	ms INTEGER NOT NULL,
	PRIMARY KEY (voter_id, category_id)
) STRICT;
CREATE INDEX vote_dwell_category_id ON vote_dwell (category_id);
