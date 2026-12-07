/** Valeur texte d'un champ de formulaire, chaîne vide si absent ou si c'est un fichier. */
export function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}
