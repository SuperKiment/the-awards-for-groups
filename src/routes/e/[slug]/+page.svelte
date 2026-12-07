<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localeNames } from '#lib/locale-names.js';
	import { getLocale, locales, setLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const phaseMessages = {
		draft: () => m.event_phase_draft(),
		nominations: () => m.event_phase_nominations(),
		voting: () => m.event_phase_voting(),
		closed: () => m.event_phase_closed(),
		reveal: () => m.event_phase_closed()
	};
</script>

<main>
	<h1>{data.name}</h1>
	<p>{phaseMessages[data.phase]()}</p>

	<section>
		<h2>{m.event_share()}</h2>
		<div class="qr">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG généré côté serveur -->
			{@html data.qrSvg}
		</div>
	</section>

	<nav aria-label={m.event_language()}>
		{#each locales as locale (locale)}
			<button aria-pressed={locale === getLocale()} onclick={() => setLocale(locale)}>
				{localeNames[locale]}
			</button>
		{/each}
	</nav>
</main>

<style>
	main {
		max-width: 24rem;
		margin: 0 auto;
		padding: 1rem;
		text-align: center;
	}
	h2 {
		font-size: 1rem;
	}
	.qr {
		width: min(100%, 14rem);
		margin: 0 auto;
	}
	.qr :global(svg) {
		width: 100%;
		height: auto;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	button {
		font: inherit;
		padding: 0.5rem 0.75rem;
	}
	button[aria-pressed='true'] {
		font-weight: bold;
	}
</style>
