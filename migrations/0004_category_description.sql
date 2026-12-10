-- Description courte optionnelle des catégories.
-- description_i18n : JSON des traductions de la description, ex. {"en":"The one who makes us laugh"}

ALTER TABLE categories ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE categories ADD COLUMN description_i18n TEXT NOT NULL DEFAULT '{}';
