<script lang="ts">
	// Accueil animé + mini tutoriel du vote, affiché une fois par appareil et par événement.
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import Mascot from './Mascot.svelte';

	let { eventName, storageKey }: { eventName: string; storageKey: string } = $props();

	const steps = [
		{ tone: 1 },
		{ tone: 2, title: () => m.tuto_step1_title(), text: () => m.tuto_step1_text() },
		{ tone: 3, title: () => m.tuto_step2_title(), text: () => m.tuto_step2_text() },
		{ tone: 4, title: () => m.tuto_step3_title(), text: () => m.tuto_step3_text() }
	];
	const last = steps.length - 1;

	let open = $state(false);
	let step = $state(0);
	let dialog = $state<HTMLElement>();
	let previousFocus: HTMLElement | null = null;
	let touchX: number | null = null;

	/** Ouvre le dialogue ; « Comment voter ? » saute l'accueil et va au tutoriel. */
	export async function show(from = 0) {
		previousFocus = document.activeElement as HTMLElement | null;
		step = from;
		open = true;
		await tick();
		dialog?.focus();
	}

	function close() {
		open = false;
		try {
			localStorage.setItem(storageKey, '1');
		} catch {
			// Stockage indisponible (navigation privée) : l'accueil reviendra, sans gravité.
		}
		previousFocus?.focus();
	}

	const go = (to: number) => (step = Math.min(Math.max(to, 0), last));
	const next = () => (step === last ? close() : go(step + 1));

	onMount(() => {
		let seen = '1';
		try {
			seen = localStorage.getItem(storageKey) ?? '';
		} catch {
			// Pas de stockage : on n'impose pas l'accueil à chaque visite.
		}
		if (!seen) void show();
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowRight') go(step + 1);
		else if (e.key === 'ArrowLeft') go(step - 1);
		else if (e.key === 'Tab' && dialog) {
			// Focus piégé dans le dialogue.
			const focusable = [...dialog.querySelectorAll<HTMLElement>('button')];
			const first = focusable[0];
			const end = focusable[focusable.length - 1];
			if (e.shiftKey && document.activeElement === first) end.focus();
			else if (!e.shiftKey && document.activeElement === end) first.focus();
			else return;
		} else return;
		e.preventDefault();
	}

	function ontouchend(e: TouchEvent) {
		if (touchX === null) return;
		const dx = e.changedTouches[0].clientX - touchX;
		touchX = null;
		if (Math.abs(dx) > 50) go(step + (dx < 0 ? 1 : -1));
	}

	$effect(() => {
		if (!open) return;
		// Fond figé pendant l'affichage.
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = '';
		};
	});
</script>

{#if open}
	{@const current = steps[step]}
	<div
		bind:this={dialog}
		class="overlay tone-{current.tone}"
		role="dialog"
		aria-modal="true"
		aria-label={m.tuto_label()}
		tabindex="-1"
		{onkeydown}
		ontouchstart={(e) => (touchX = e.touches[0].clientX)}
		{ontouchend}
	>
		<button type="button" class="skip" onclick={close}>{m.tuto_skip()}</button>

		{#key step}
			<div class="step" aria-live="polite">
				{#if step === 0}
					<Mascot pose="cheer" class="hello" />
					<p class="welcome">{m.welcome_title()}</p>
					<h2 class="display">{eventName}</h2>
					<p class="lead">{m.welcome_lead()}</p>
				{:else}
					<div class="scene" aria-hidden="true">
						{#if step === 1}
							<span class="demo card">
								<span class="pic"></span><span class="demo-name">Alice</span>
							</span>
							<span class="demo card picked">
								<span class="pic"></span><span class="demo-name">Bruno</span>
								<span class="tick">✓</span>
							</span>
							<Mascot pose="point" class="pointer" />
						{:else if step === 2}
							<span class="demo card">
								<span class="pic"></span><span class="demo-name">Camille</span>
							</span>
							<span class="demo pass picked">
								<span class="pic pass-pic">?</span>{m.vote_skip()}
								<span class="tick">✓</span>
							</span>
							<Mascot pose="point" class="pointer" />
						{:else}
							<span class="fake-button">{m.vote_submit()}</span>
							<span class="chip">✎ {m.vote_change()}</span>
							<Mascot pose="point" class="pointer low" />
						{/if}
					</div>
					<p class="count">{step} / {last}</p>
					<h2 class="display medium">{current.title?.()}</h2>
					<p class="lead">{current.text?.()}</p>
				{/if}
			</div>
		{/key}

		<div class="nav">
			<p class="dots" role="img" aria-label={m.tuto_step({ n: step + 1, total: steps.length })}>
				{#each steps as item, i (i)}
					<span class:on={item === current}></span>
				{/each}
			</p>
			<button type="button" class="primary next" onclick={next}>
				{step === last ? m.tuto_start() : m.tuto_next()}
			</button>
		</div>
	</div>
{/if}

<style>
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 10;
		display: grid;
		grid-template-rows: auto 1fr auto;
		padding: max(1rem, env(safe-area-inset-top)) max(1.25rem, calc((100% - 34rem) / 2))
			max(1.5rem, env(safe-area-inset-bottom));
		background: var(--bg);
		color: var(--text);
		overflow-y: auto;
		overscroll-behavior: contain;
		transition: background-color 0.3s;
	}
	.overlay:focus {
		outline: none;
	}
	.skip {
		justify-self: end;
		min-height: 2.4rem;
		padding: 0.3rem 0.9rem;
		font: 700 0.75rem var(--mono);
		letter-spacing: 0.06em;
		border-width: 2px;
		box-shadow: 2px 2px 0 var(--ink);
	}
	.step {
		align-self: center;
		display: grid;
		gap: 1rem;
		justify-items: start;
		padding-block: 1rem;
		animation: slide-in 0.35s ease-out;
	}
	.welcome {
		font: 1.1rem var(--mono);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 0.3rem 0.8rem;
		color: var(--ink);
		background: var(--cream);
		border: var(--line);
		border-radius: 999px;
		box-shadow: var(--shadow);
		animation: pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) 0.5s both;
	}
	.step .display {
		font-size: clamp(2.8rem, 13vw, 6rem);
		animation: rise 0.6s ease-out 0.7s both;
	}
	.step .display.medium {
		font-size: clamp(2.6rem, 13vw, 5rem);
		animation: none;
	}
	.lead {
		font-size: 1.15rem;
		font-weight: 600;
		line-height: 1.4;
		max-width: 26rem;
	}
	.step :global(.hello) {
		width: 7.5rem;
		animation: bounce-in 0.8s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}
	.count {
		font: 700 0.8rem var(--mono);
		letter-spacing: 0.08em;
	}

	/* Illustrations faites de morceaux de l'interface. */
	.scene {
		position: relative;
		width: 100%;
		display: grid;
		gap: 0.7rem;
		padding: 0.25rem 5.5rem 0.25rem 0;
	}
	.scene :global(.pointer) {
		position: absolute;
		right: -0.5rem;
		top: 50%;
		width: 6.5rem;
		transform: translateY(-30%) scaleX(-1);
	}
	.scene :global(.pointer.low) {
		top: 0;
		transform: translateY(-10%) scaleX(-1);
	}
	.demo {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		min-height: 3.8rem;
		padding: 0.5rem 2.8rem 0.5rem 0.5rem;
		font: 700 0.95rem/1.2 var(--sans);
		color: var(--ink);
	}
	.demo-name {
		font: 1.3rem/1 var(--display);
		text-transform: uppercase;
	}
	.pic {
		flex: none;
		width: 2.8rem;
		height: 2.8rem;
		background: var(--white) radial-gradient(circle at 50% 38%, #bbb 0 28%, transparent 29%);
		border: var(--line);
		border-radius: 0.5rem;
	}
	.pass {
		background: color-mix(in srgb, var(--cream) 80%, transparent);
		border: 3px dashed var(--ink);
		border-radius: var(--radius);
	}
	.pass-pic {
		display: grid;
		place-items: center;
		font: 1.4rem var(--display);
		background: transparent;
		border-style: dashed;
	}
	.picked {
		background: var(--accent);
		animation: press 0.4s ease-out 0.5s both;
	}
	.tick {
		position: absolute;
		right: 0.6rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		font: 900 1rem/1 var(--sans);
		color: var(--cream);
		background: var(--ink);
		border-radius: 50%;
		animation: pop 0.4s cubic-bezier(0.2, 1.6, 0.4, 1) 0.7s both;
	}
	.fake-button {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 3.4rem;
		font: 800 1rem var(--sans);
		letter-spacing: 0.03em;
		text-transform: uppercase;
		color: var(--ink);
		background: var(--accent);
		border: var(--line);
		border-radius: 999px;
		box-shadow: var(--shadow);
		animation: press 0.4s ease-out 0.6s both;
	}

	.nav {
		display: grid;
		gap: 1rem;
		justify-items: center;
	}
	.dots {
		display: flex;
		gap: 0.5rem;
	}
	.dots span {
		width: 0.75rem;
		height: 0.75rem;
		background: transparent;
		border: 2px solid var(--text);
		border-radius: 50%;
		transition: width 0.2s;
	}
	.dots .on {
		width: 2rem;
		background: var(--text);
		border-radius: 999px;
	}
	.next {
		width: 100%;
		min-height: 3.6rem;
		font-size: 1.1rem;
	}

	@keyframes slide-in {
		from {
			opacity: 0;
			transform: translateX(1.5rem);
		}
	}
	@keyframes bounce-in {
		0% {
			opacity: 0;
			transform: translateY(-60%) scale(0.4) rotate(-12deg);
		}
		60% {
			opacity: 1;
			transform: translateY(6%) scale(1.08) rotate(4deg);
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(1.5rem);
		}
	}
	@keyframes press {
		50% {
			transform: translate(2px, 2px);
			box-shadow: 1px 1px 0 var(--ink);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.step,
		.welcome,
		.step .display,
		.step :global(.hello),
		.picked,
		.tick,
		.fake-button {
			animation: none;
		}
	}
</style>
