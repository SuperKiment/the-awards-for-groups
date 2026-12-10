<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { resizePhotoOnSubmit } from '#lib/resize-image.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeNames } from '#lib/locale-names.js';
	import { getLocale, locales, setLocale } from '#lib/paraglide/runtime.js';
	import Mascot from '#lib/components/Mascot.svelte';
	import WelcomeTutorial from '#lib/components/WelcomeTutorial.svelte';
	import { createDwellTimer } from '#lib/dwell.js';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const errors: Record<string, () => string> = {
		name_required: () => m.nominations_error_name_required(),
		name_too_long: () => m.nominations_error_name_too_long({ max: data.maxNameLength }),
		photo_too_large: () => m.nominations_error_photo_too_large(),
		photo_invalid: () => m.nominations_error_photo_invalid(),
		wrong_phase: () => m.nominations_error_wrong_phase(),
		not_found: () => m.nominations_error_not_found()
	};

	const voteErrors: Record<string, () => string> = {
		wrong_phase: () => m.vote_error_wrong_phase(),
		invalid_choice: () => m.vote_error_invalid_choice(),
		unknown_voter: () => m.nominations_error_not_found()
	};

	const initials = (name: string) =>
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => word[0])
			.join('')
			.toUpperCase();

	let tutorial = $state<{ show: (from?: number) => Promise<void> }>();

	// Temps passé sur chaque catégorie (≥ 50 % visible, page au premier plan), envoyé avec le bulletin.
	const dwell = createDwellTimer();
	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					const visible =
						entry.intersectionRatio >= 0.5 ||
						entry.intersectionRect.height >= window.innerHeight / 2;
					dwell.setOnScreen(Number((entry.target as HTMLElement).dataset.dwell), visible);
				}
			},
			{ threshold: [0, 0.25, 0.5, 0.75, 1] }
		);
		for (const node of document.querySelectorAll('[data-dwell]')) observer.observe(node);
		return () => observer.disconnect();
	});
	const sendDwell: SubmitFunction = ({ formData }) => {
		for (const [id, ms] of Object.entries(dwell.take())) formData.set(`dwell-${id}`, String(ms));
	};

	const phaseMessages = {
		draft: () => m.event_phase_draft(),
		nominations: () => m.event_phase_nominations(),
		voting: () => m.event_phase_voting(),
		closed: () => m.event_phase_closed(),
		reveal: () => m.event_phase_closed()
	};

	// Une couleur d'aplat par catégorie ; tone-1 reste à l'en-tête.
	const tone = (i: number) => `tone-${(i % 4) + 2}`;
</script>

<svelte:document onvisibilitychange={() => dwell.setPageVisible(!document.hidden)} />

<main>
	<header class="block tone-1 hero">
		<p class="chip">{phaseMessages[data.phase]()}</p>
		<h1 class="display">{data.name}</h1>
		<Mascot pose="peek" class="peek" />
	</header>

	{#if data.phase === 'nominations'}
		<p class="wrap intro">{m.nominations_intro()}</p>
		{#each data.categories as category, i (category.id)}
			<section class="block {tone(i)}">
				<h2 class="display medium">{category.title}</h2>
				{#if category.description}<p class="category-description">{category.description}</p>{/if}
				<p class="category-description disclaimer">{m.category_disclaimer()}</p>
				{#if category.proposal}
					<p class="mine card">
						{#if category.proposal.photoUrl}
							<img
								src={category.proposal.photoUrl}
								alt={m.nominations_photo_alt({ name: category.proposal.name })}
							/>
						{/if}
						{m.nominations_mine({ name: category.proposal.name })}
					</p>
				{/if}
				<form
					method="POST"
					action="?/propose"
					enctype="multipart/form-data"
					class="panel"
					use:enhance={resizePhotoOnSubmit}
				>
					<input type="hidden" name="category" value={category.id} />
					<label>
						{m.nominations_name()}
						<input
							name="name"
							value={category.proposal?.name ?? ''}
							maxlength={data.maxNameLength}
							required
						/>
					</label>
					<label>
						{m.nominations_photo()}
						<input type="file" name="photo" accept="image/*" />
					</label>
					<button class="primary">
						{category.proposal ? m.nominations_change() : m.nominations_submit()}
					</button>
					{#if form?.categoryId === category.id}
						{#if form.error}
							<p role="alert">{errors[form.error]()}</p>
						{:else if form.saved}
							<p class="success">{m.nominations_saved()}</p>
						{/if}
					{/if}
				</form>
			</section>
		{/each}
	{:else if data.phase === 'voting'}
		<WelcomeTutorial bind:this={tutorial} eventName={data.name} storageKey="welcome-{data.slug}" />
		<div class="wrap intro">
			<button type="button" class="how" onclick={() => tutorial?.show(1)}>{m.vote_how()}</button>
			<p>{m.vote_intro()}</p>
			{#if data.voteDeadline}
				<p class="chip">{m.vote_deadline({ deadline: data.voteDeadline })}</p>
			{/if}
		</div>
		<form method="POST" action="?/vote" use:enhance={sendDwell} class="ballot">
			{#each data.ballot as category, i (category.id)}
				<fieldset class="block {tone(i)}" data-dwell={category.id}>
					<legend class="display medium">{category.title}</legend>
					{#if category.description}<p class="category-description">{category.description}</p>{/if}
					<p class="category-description disclaimer">{m.category_disclaimer()}</p>
					{#each category.finalists as finalist (finalist.id)}
						<label class="choice">
							<input
								type="radio"
								name="category-{category.id}"
								value={finalist.id}
								checked={category.choice?.id === finalist.id}
							/>
							<span class="card">
								{#if finalist.photoUrl}
									<img src={finalist.photoUrl} alt="" />
								{:else}
									<span class="initials" aria-hidden="true">{initials(finalist.name)}</span>
								{/if}
								<span class="card-name">{finalist.name}</span>
							</span>
						</label>
					{/each}
					<label class="choice pass">
						<input
							type="radio"
							name="category-{category.id}"
							value="skip"
							checked={category.skipped}
						/>
						<span class="card">
							<span class="initials" aria-hidden="true">?</span>
							<span class="pass-text">
								{m.vote_skip()}
								<small>{m.vote_skip_hint()}</small>
							</span>
						</span>
					</label>
				</fieldset>
			{/each}
			<div class="wrap submit">
				<button class="primary">{data.submitted ? m.vote_change() : m.vote_submit()}</button>
				{#if form?.voteError}
					<p role="alert">
						{#if form.voteError === 'missing'}
							{m.vote_error_missing({ categories: form.missing?.join(', ') ?? '' })}
						{:else}
							{voteErrors[form.voteError]()}
						{/if}
					</p>
				{:else if form?.voted}
					<p role="status" class="success">{m.vote_saved()}</p>
				{/if}
			</div>
		</form>
	{:else if data.phase === 'closed' || data.phase === 'reveal'}
		{#each data.ballot as category, i (category.id)}
			<section class="block {tone(i)}">
				<h2 class="display medium">{category.title}</h2>
				<p class="mine card">
					{#if category.choice}
						{#if category.choice.photoUrl}
							<img src={category.choice.photoUrl} alt="" />
						{/if}
						{m.vote_your_choice({ name: category.choice.name })}
					{:else if category.skipped}
						{m.vote_skipped()}
					{:else}
						{m.vote_no_choice()}
					{/if}
				</p>
			</section>
		{/each}
	{/if}

	<section class="wrap share">
		<h2 class="display medium">{m.event_share()}</h2>
		<div class="qr">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG généré côté serveur -->
			{@html data.qrSvg}
		</div>
		<nav class="pills" aria-label={m.event_language()}>
			{#each locales as locale (locale)}
				<button aria-pressed={locale === getLocale()} onclick={() => setLocale(locale)}>
					{localeNames[locale]}
				</button>
			{/each}
		</nav>
	</section>
</main>

<style>
	.intro {
		display: grid;
		gap: 0.75rem;
		font-size: 1.05rem;
	}
	.block {
		display: grid;
		gap: 1.25rem;
	}
	.category-description {
		margin: 0;
		font-size: 1.2rem;
		opacity: 0.85;
	}
	.disclaimer {
		color: var(--fg);
	}
	.mine {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem;
		font-weight: 700;
	}
	.mine img {
		width: 3.5rem;
		height: 3.5rem;
		object-fit: cover;
		border: var(--line);
		border-radius: 0.6rem;
	}
	/* Fieldset en aplat : la légende flotte pour se comporter comme un titre. */
	fieldset.block {
		gap: 0.9rem;
		border-radius: 0;
		box-shadow: none;
		border-bottom: var(--line);
	}
	legend.display {
		float: left;
		width: 100%;
		padding: 0;
		margin-bottom: 0.4rem;
		font-family: var(--display);
		letter-spacing: 0.01em;
	}
	.choice {
		position: relative;
		display: block;
		font: inherit;
		text-transform: none;
		letter-spacing: normal;
	}
	/* Radio masqué visuellement mais focalisable ; la carte entière est la zone de tap. */
	.choice input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.choice .card {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-height: 5rem;
		padding: 0.6rem 3.2rem 0.6rem 0.6rem;
		position: relative;
		transition:
			transform 0.08s,
			box-shadow 0.08s;
	}
	.choice input:checked + .card {
		background: var(--accent);
		transform: translate(2px, 2px);
		box-shadow: 2px 2px 0 var(--ink);
	}
	.choice input:checked + .card::after {
		content: '✓';
		position: absolute;
		right: 0.8rem;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		font: 900 1.2rem/1 var(--sans);
		color: var(--cream);
		background: var(--ink);
		border-radius: 50%;
	}
	.choice input:focus-visible + .card {
		outline: 3px solid var(--cream);
		outline-offset: 2px;
		box-shadow: 0 0 0 8px var(--ink);
	}
	.choice img,
	.initials {
		flex: none;
		width: 3.75rem;
		height: 3.75rem;
		border: var(--line);
		border-radius: 0.6rem;
	}
	.choice img {
		object-fit: cover;
	}
	.initials {
		display: grid;
		place-items: center;
		font: 1.4rem var(--display);
		background: var(--white);
	}
	.card-name {
		font: 1.5rem/1 var(--display);
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	/* « Je passe » : carte plus légère, en pointillés, sans ombre. */
	.pass .card {
		min-height: 4rem;
		background: color-mix(in srgb, var(--cream) 78%, transparent);
		border-style: dashed;
		box-shadow: none;
	}
	.pass .initials {
		width: 2.75rem;
		height: 2.75rem;
		background: transparent;
		border-style: dashed;
	}
	.pass-text {
		display: grid;
		gap: 0.1rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.pass-text small {
		font-size: 0.8rem;
		opacity: 0.8;
	}
	.choice.pass input:checked + .card {
		border-style: solid;
	}
	.how {
		justify-self: start;
		min-height: 0;
		padding: 0;
		font: 700 0.9rem var(--sans);
		letter-spacing: normal;
		text-transform: none;
		text-decoration: underline 3px;
		text-underline-offset: 0.2em;
		background: none;
		border: 0;
		box-shadow: none;
	}
	.how:is(:hover, :active) {
		transform: none;
		box-shadow: none;
		text-decoration-color: var(--accent);
	}
	.submit {
		display: grid;
		gap: 0.9rem;
	}
	.submit button {
		width: 100%;
		min-height: 3.6rem;
		font-size: 1.1rem;
	}
	.share {
		display: grid;
		justify-items: center;
		gap: 1.5rem;
		padding-block: 2.5rem 3rem;
		text-align: center;
	}
	.share h2 {
		font-size: clamp(2.4rem, 11vw, 4.5rem);
	}
</style>
