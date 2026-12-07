/** Titre d'une catégorie dans la langue demandée ; titre français si la traduction est absente ou vide. */
export function categoryTitle(
	category: { title: string; title_i18n: string },
	locale: string
): string {
	const translations = JSON.parse(category.title_i18n) as Record<string, string>;
	return translations[locale] || category.title;
}
