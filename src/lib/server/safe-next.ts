/** Destination de redirection après login : chemin local uniquement, sinon `/admin`. */
export function safeNext(next: string | null): string {
	return next?.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
		? next
		: '/admin';
}
