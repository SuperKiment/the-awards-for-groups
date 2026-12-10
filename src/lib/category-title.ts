type Translated = {
	title: string;
	title_i18n: string;
	description: string;
	description_i18n: string;
};

const translate = (fallback: string, i18n: string, locale: string) =>
	(JSON.parse(i18n) as Record<string, string>)[locale] || fallback;

/** Titre d'une catégorie dans la langue demandée ; titre français si la traduction est absente ou vide. */
export function categoryTitle(category: Pick<Translated, 'title' | 'title_i18n'>, locale: string) {
	return translate(category.title, category.title_i18n, locale);
}

/** Description d'une catégorie dans la langue demandée ; description française si la traduction est absente ou vide. */
export function categoryDescription(
	category: Pick<Translated, 'description' | 'description_i18n'>,
	locale: string
) {
	return translate(category.description, category.description_i18n, locale);
}
