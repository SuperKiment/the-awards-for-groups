<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import Mascot from '#lib/components/Mascot.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Slide =
		| { kind: 'title' }
		| { kind: 'nominees'; category: Category }
		| { kind: 'winners'; category: Category }
		| { kind: 'thanks' };
	type Category = Extract<PageProps['data'], { allowed: true }>['categories'][number];

	const slides = $derived<Slide[]>(
		data.allowed
			? [
					{ kind: 'title' },
					...data.categories.flatMap((category): Slide[] => [
						{ kind: 'nominees', category },
						{ kind: 'winners', category }
					]),
					{ kind: 'thanks' }
				]
			: []
	);
	// Couleur d'aplat : titre tone-1, merci tone-3, sinon une couleur par catégorie.
	const tone = (s: Slide) =>
		s.kind === 'title'
			? 1
			: s.kind === 'thanks'
				? 3
				: data.allowed
					? (data.categories.indexOf(s.category) % 4) + 2
					: 1;
	let index = $state(0);
	const slide = $derived(slides[index]);

	const go = (to: number) => (index = Math.min(Math.max(to, 0), slides.length - 1));

	function toggleFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen();
		else void document.documentElement.requestFullscreen().catch(() => {});
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const next = [' ', 'ArrowRight', 'PageDown'];
		const previous = ['ArrowLeft', 'PageUp'];
		if (next.includes(e.key)) go(index + 1);
		else if (previous.includes(e.key)) go(index - 1);
		else if (e.key === 'Home') go(0);
		else if (e.key.toLowerCase() === 'f') toggleFullscreen();
		else return;
		e.preventDefault();
	}

	// Confettis déterministes : positions, délais et couleurs dérivés de l'index.
	const confetti = Array.from({ length: 40 }, (_, i) => ({
		left: (i * 37) % 100,
		delay: ((i * 13) % 20) / 10,
		duration: 3 + ((i * 7) % 20) / 10,
		color: ['#fff8ec', '#fff15e', '#ffc2d1', '#111'][i % 4]
	}));
</script>

<svelte:head>
	<title>{data.event.name}</title>
</svelte:head>
<svelte:window {onkeydown} />

{#if !data.allowed}
	<main class="wrap stack">
		<h1>{m.admin_present_blocked_title()}</h1>
		<p>{m.admin_present_blocked()}</p>
		<a href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>{data.event.name}</a>
	</main>
{:else}
	<!-- Navigation clavier gérée sur window. -->
	<div class="stage" role="presentation" onclick={() => go(index + 1)}>
		{#key index}
			<section class="slide {slide.kind} tone-{tone(slide)}">
				{#if slide.kind === 'title'}
					<h1>{data.event.name}</h1>
					<Mascot pose="point" class="mascot-side" />
					<p class="hint">{m.present_hint()}</p>
				{:else if slide.kind === 'nominees'}
					<p class="kicker">{m.present_nominees()}</p>
					<h2>{slide.category.title}</h2>
					<ul class="cards">
						{#each slide.category.finalists as finalist (finalist.id)}
							<li>
								{@render photo(finalist)}
								<span class="name">{finalist.name}</span>
							</li>
						{/each}
					</ul>
				{:else if slide.kind === 'winners'}
					{@const winners = slide.category.winners}
					<h2 class="small">{slide.category.title}</h2>
					{#if winners.length === 0}
						<p class="no-votes">{m.present_no_votes()}</p>
					{:else}
						{#each confetti as piece, i (i)}
							<i
								class="confetti"
								style:left="{piece.left}%"
								style:animation-delay="{piece.delay}s"
								style:animation-duration="{piece.duration}s"
								style:background={piece.color}
							></i>
						{/each}
						<Mascot pose="cheer" class="mascot-cheer" />
						<p class="kicker">
							{winners.length > 1 ? m.present_tie() : m.present_winner()}
						</p>
						<ul
							class="cards podium"
							class:with-stats={slide.category.stats.length}
							style:--n={winners.length}
						>
							{#each winners as winner (winner.id)}
								<li>
									{@render photo(winner)}
									<span class="name">{winner.name}</span>
								</li>
							{/each}
						</ul>
						{#if slide.category.stats.length}
							<ul class="stats">
								{#each slide.category.stats as stat, i (stat)}
									<li style:--i={i}>{stat}</li>
								{/each}
							</ul>
						{/if}
					{/if}
				{:else}
					<h1>{m.present_thanks()}</h1>
					<Mascot pose="cheer" class="mascot-side" />
				{/if}
			</section>
		{/key}
		<span class="counter">{index + 1} / {slides.length}</span>
	</div>
{/if}

{#snippet photo(person: { name: string; photoUrl: string | null })}
	{#if person.photoUrl}
		<img src={person.photoUrl} alt={m.present_photo_alt({ name: person.name })} />
	{:else}
		<span class="placeholder" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</span>
	{/if}
{/snippet}

<style>
	/* Unité u = 1/100 de la largeur d'un écran 16:9 : tout est dimensionné en u pour rester lisible de loin. */
	.stage {
		--u: min(1vw, 1.7778vh);
		position: fixed;
		inset: 0;
		overflow: hidden;
		cursor: pointer;
		user-select: none;
		background: var(--ink);
	}
	.slide {
		position: relative;
		width: 100%;
		height: 100%;
		padding: calc(var(--u) * 3) calc(var(--u) * 5);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: calc(var(--u) * 2.2);
		text-align: center;
		background: var(--bg);
		color: var(--text);
		animation: fade-in 0.5s ease-out;
		isolation: isolate;
	}
	.slide h1,
	.slide h2 {
		color: var(--fg);
		line-height: 0.85;
	}
	.slide h1 {
		font-size: calc(var(--u) * 10);
	}
	.slide h2 {
		font-size: calc(var(--u) * 7);
	}
	.slide h2.small {
		font-size: calc(var(--u) * 3.6);
	}
	/* Titre et merci : texte géant à gauche, mascotte à droite. */
	.title,
	.thanks {
		flex-direction: row;
		justify-content: space-between;
		text-align: left;
		gap: calc(var(--u) * 4);
	}
	.title h1,
	.thanks h1 {
		flex: 1;
	}
	.slide.thanks h1 {
		font-size: calc(var(--u) * 14);
		line-height: 0.92;
	}
	.slide :global(.mascot-side) {
		flex: none;
		width: calc(var(--u) * 24);
	}
	.slide :global(.mascot-cheer) {
		position: absolute;
		left: calc(var(--u) * 3);
		bottom: calc(var(--u) * 3);
		width: calc(var(--u) * 13);
	}
	.kicker,
	.hint,
	.counter {
		font-family: var(--mono);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.kicker {
		padding: calc(var(--u) * 0.5) calc(var(--u) * 1.6);
		font-size: calc(var(--u) * 1.8);
		color: var(--ink);
		background: var(--cream);
		border: calc(var(--u) * 0.2) solid var(--ink);
		border-radius: 999px;
		box-shadow: calc(var(--u) * 0.3) calc(var(--u) * 0.3) 0 var(--ink);
	}
	.hint {
		position: absolute;
		left: calc(var(--u) * 5);
		bottom: calc(var(--u) * 3);
		font-size: calc(var(--u) * 1.2);
	}
	.counter {
		position: absolute;
		right: calc(var(--u) * 1.5);
		bottom: calc(var(--u) * 1);
		font-size: calc(var(--u) * 1.1);
		opacity: 0.7;
	}

	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		width: 100%;
		display: flex;
		justify-content: center;
		gap: calc(var(--u) * 2);
	}
	.cards li {
		flex: 0 1 calc(var(--u) * 16);
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: calc(var(--u) * 1);
		padding: calc(var(--u) * 0.9);
		color: var(--ink);
		background: var(--cream);
		border: calc(var(--u) * 0.25) solid var(--ink);
		border-radius: calc(var(--u) * 1.2);
		box-shadow: calc(var(--u) * 0.5) calc(var(--u) * 0.5) 0 var(--ink);
	}
	.cards img,
	.placeholder {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border: calc(var(--u) * 0.25) solid var(--ink);
		border-radius: calc(var(--u) * 0.7);
	}
	.placeholder {
		display: grid;
		place-items: center;
		font: calc(var(--u) * 7) var(--display);
		color: var(--ink);
		background: var(--accent);
	}
	.name {
		font-family: var(--display);
		font-size: calc(var(--u) * 2.2);
		line-height: 1.1;
		text-transform: uppercase;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	/* Révélation : un emplacement par gagnant, photo et nom adaptés au nombre d'ex æquo. */
	.podium {
		--slot: calc((var(--u) * 70 - var(--u) * 2 * (var(--n) - 1)) / var(--n));
		animation: reveal 0.9s cubic-bezier(0.2, 1.4, 0.4, 1) 0.3s both;
	}
	.podium li {
		flex-basis: var(--slot);
		padding: 0;
		background: none;
		border: 0;
		box-shadow: none;
		color: var(--fg);
	}
	.podium img,
	.podium .placeholder {
		width: min(calc(var(--u) * 24), 100%);
		border-width: calc(var(--u) * 0.35);
		background-color: var(--cream);
		box-shadow: calc(var(--u) * 0.8) calc(var(--u) * 0.8) 0 var(--ink);
	}
	.podium .name {
		font-size: calc(var(--u) * max(3, 9 - 2 * var(--n)));
		line-height: 1.05;
	}
	.podium.with-stats img,
	.podium.with-stats .placeholder {
		width: min(calc(var(--u) * 18), 100%);
	}
	/* Faits marquants : autocollants qui apparaissent l'un après l'autre, après la révélation. */
	.stats {
		margin: 0;
		padding: 0;
		list-style: none;
		max-width: calc(var(--u) * 66);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: calc(var(--u) * 1) calc(var(--u) * 1.4);
	}
	.stats li {
		padding: calc(var(--u) * 0.5) calc(var(--u) * 1.3);
		font: 800 calc(var(--u) * 1.75) / 1.2 var(--sans);
		color: var(--ink);
		background: var(--cream);
		border: calc(var(--u) * 0.2) solid var(--ink);
		border-radius: calc(var(--u) * 0.8);
		box-shadow: calc(var(--u) * 0.3) calc(var(--u) * 0.3) 0 var(--ink);
		transform: rotate(calc((var(--i) - 1.5) * 1.6deg));
		animation: sticker 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) calc(1.6s + var(--i) * 0.5s) both;
	}
	.stats li:nth-child(even) {
		background: var(--accent);
	}
	.no-votes {
		font: calc(var(--u) * 7) / 0.9 var(--display);
		text-transform: uppercase;
		color: var(--fg);
	}
	.confetti {
		position: absolute;
		top: -3%;
		width: calc(var(--u) * 0.9);
		height: calc(var(--u) * 1.6);
		z-index: -1;
		opacity: 0;
		border: 2px solid var(--ink);
		animation: fall linear infinite;
		pointer-events: none;
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: scale(0.6) rotate(-4deg);
		}
	}
	@keyframes sticker {
		from {
			opacity: 0;
			transform: scale(0.2) rotate(-20deg);
		}
	}
	@keyframes fall {
		0% {
			opacity: 1;
			transform: translateY(0) rotate(0);
		}
		100% {
			opacity: 1;
			transform: translateY(105vh) rotate(540deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.slide,
		.podium,
		.stats li,
		.confetti {
			animation: none;
		}
		.confetti {
			display: none;
		}
	}
</style>
