<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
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
		color: ['#d4af37', '#f5e6a8', '#ffffff', '#b8860b'][i % 4]
	}));
</script>

<svelte:head>
	<title>{data.event.name}</title>
</svelte:head>
<svelte:window {onkeydown} />

{#if !data.allowed}
	<main class="blocked">
		<h1>{m.admin_present_blocked_title()}</h1>
		<p>{m.admin_present_blocked()}</p>
		<a href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>{data.event.name}</a>
	</main>
{:else}
	<!-- Navigation clavier gérée sur window. -->
	<div class="stage" role="presentation" onclick={() => go(index + 1)}>
		{#key index}
			<section class="slide {slide.kind}">
				{#if slide.kind === 'title'}
					<h1>{data.event.name}</h1>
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
						<p class="kicker">
							{winners.length > 1 ? m.present_tie() : m.present_winner()}
						</p>
						<ul class="cards podium" style:--n={winners.length}>
							{#each winners as winner (winner.id)}
								<li>
									{@render photo(winner)}
									<span class="name">{winner.name}</span>
								</li>
							{/each}
						</ul>
					{/if}
				{:else}
					<h1>{m.present_thanks()}</h1>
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
	.blocked {
		max-width: 32rem;
		margin: 0 auto;
		padding: 1rem;
	}

	/* Unité u = 1/100 de la largeur d'un écran 16:9 : tout est dimensionné en u pour rester lisible de loin. */
	.stage {
		--u: min(1vw, 1.7778vh);
		--gold: #d4af37;
		position: fixed;
		inset: 0;
		overflow: hidden;
		cursor: pointer;
		user-select: none;
		display: grid;
		place-items: center;
		color: #f7f3e8;
		font-family: Georgia, 'Times New Roman', serif;
		background: radial-gradient(ellipse at 50% 35%, #2a2140 0%, #14101f 55%, #08060d 100%);
	}
	.slide {
		position: relative;
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		padding: calc(var(--u) * 3) calc(var(--u) * 5);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: calc(var(--u) * 2.5);
		text-align: center;
		animation: fade-in 0.6s ease-out;
		isolation: isolate;
	}
	h1,
	h2,
	p {
		margin: 0;
	}
	h1 {
		font-size: calc(var(--u) * 8);
		line-height: 1.15;
		color: var(--gold);
		text-shadow: 0 0 calc(var(--u) * 3) rgb(212 175 55 / 0.35);
		overflow-wrap: anywhere;
	}
	.title::before,
	.title::after,
	.thanks::before,
	.thanks::after {
		content: '';
		width: calc(var(--u) * 20);
		height: calc(var(--u) * 0.2);
		background: linear-gradient(90deg, transparent, var(--gold), transparent);
	}
	h2 {
		font-size: calc(var(--u) * 5.5);
		line-height: 1.15;
		color: var(--gold);
		overflow-wrap: anywhere;
	}
	h2.small {
		font-size: calc(var(--u) * 3.6);
	}
	.kicker {
		font-size: calc(var(--u) * 2.6);
		letter-spacing: 0.25em;
		text-transform: uppercase;
		color: #cfc6e6;
	}
	.hint {
		position: absolute;
		bottom: calc(var(--u) * 3);
		font-size: calc(var(--u) * 1.4);
		color: #8d85a6;
	}
	.counter {
		position: absolute;
		right: calc(var(--u) * 1.5);
		bottom: calc(var(--u) * 1);
		font-family: system-ui, sans-serif;
		font-size: calc(var(--u) * 1.2);
		color: rgb(255 255 255 / 0.3);
	}

	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		width: 100%;
		display: flex;
		justify-content: center;
		gap: calc(var(--u) * 2.5);
	}
	.cards li {
		flex: 0 1 calc(var(--u) * 16);
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: calc(var(--u) * 1.2);
	}
	.cards img,
	.placeholder {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 50%;
		border: calc(var(--u) * 0.25) solid var(--gold);
		box-shadow: 0 0 calc(var(--u) * 2.5) rgb(212 175 55 / 0.25);
		box-sizing: border-box;
	}
	.placeholder {
		display: grid;
		place-items: center;
		font-size: calc(var(--u) * 5);
		color: var(--gold);
		background: #241b38;
	}
	.name {
		font-size: calc(var(--u) * 2.4);
		line-height: 1.2;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	/* Révélation : un emplacement par gagnant, photo et nom adaptés au nombre d'ex æquo. */
	.podium {
		--slot: calc((var(--u) * 90 - var(--u) * 2.5 * (var(--n) - 1)) / var(--n));
		animation: reveal 1.1s cubic-bezier(0.2, 1.3, 0.4, 1) 0.4s both;
	}
	.podium li {
		flex-basis: var(--slot);
	}
	.podium img,
	.podium .placeholder {
		width: min(calc(var(--u) * 22), 100%);
		border-width: calc(var(--u) * 0.45);
		animation: glow 2.2s ease-in-out 1.2s infinite alternate;
	}
	.podium .name {
		font-size: calc(var(--u) * max(2.4, 6 - 1.2 * var(--n)));
		color: var(--gold);
	}
	.no-votes {
		font-size: calc(var(--u) * 7);
		color: #cfc6e6;
	}
	.confetti {
		position: absolute;
		top: -3%;
		width: calc(var(--u) * 0.9);
		height: calc(var(--u) * 1.6);
		z-index: -1;
		opacity: 0;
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
			transform: scale(0.6);
		}
	}
	@keyframes glow {
		to {
			box-shadow: 0 0 calc(var(--u) * 6) rgb(212 175 55 / 0.8);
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
		.podium img,
		.podium .placeholder,
		.confetti {
			animation: none;
		}
		.confetti {
			display: none;
		}
	}
</style>
