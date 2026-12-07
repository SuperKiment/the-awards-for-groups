<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link
		rel="preload"
		href="/fonts/Anton-Regular.woff2"
		as="font"
		type="font/woff2"
		crossorigin=""
	/>
</svelte:head>

{@render children()}
