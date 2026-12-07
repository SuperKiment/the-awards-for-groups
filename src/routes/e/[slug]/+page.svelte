<script lang="ts">
	import { enhance } from '$app/forms';
	import { resizePhotoOnSubmit } from '#lib/resize-image.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeNames } from '#lib/locale-names.js';
	import { getLocale, locales, setLocale } from '#lib/paraglide/runtime.js';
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

	const hasVoted = $derived(data.ballot.some((category) => category.choice));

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

	{#if data.phase === 'nominations'}
		<p>{m.nominations_intro()}</p>
		{#each data.categories as category (category.id)}
			<section class="category">
				<h2>{category.title}</h2>
				{#if category.proposal}
					<p class="mine">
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
					<button>{category.proposal ? m.nominations_change() : m.nominations_submit()}</button>
					{#if form?.categoryId === category.id}
						{#if form.error}
							<p role="alert">{errors[form.error]()}</p>
						{:else if form.saved}
							<p>{m.nominations_saved()}</p>
						{/if}
					{/if}
				</form>
			</section>
		{/each}
	{:else if data.phase === 'voting'}
		<p>{m.vote_intro()}</p>
		{#if data.voteDeadline}
			<p class="deadline">{m.vote_deadline({ deadline: data.voteDeadline })}</p>
		{/if}
		<form method="POST" action="?/vote" use:enhance class="ballot">
			{#each data.ballot as category (category.id)}
				<fieldset class="category">
					<legend>{category.title}</legend>
					{#each category.finalists as finalist (finalist.id)}
						<label class="card">
							<input
								type="radio"
								name="category-{category.id}"
								value={finalist.id}
								checked={category.choice?.id === finalist.id}
							/>
							<span class="card-body">
								{#if finalist.photoUrl}
									<img src={finalist.photoUrl} alt="" />
								{:else}
									<span class="initials" aria-hidden="true">{initials(finalist.name)}</span>
								{/if}
								<span class="card-name">{finalist.name}</span>
							</span>
						</label>
					{/each}
				</fieldset>
			{/each}
			<button class="submit">{hasVoted ? m.vote_change() : m.vote_submit()}</button>
			{#if form?.voteError}
				<p role="alert">
					{#if form.voteError === 'missing'}
						{m.vote_error_missing({ categories: form.missing?.join(', ') ?? '' })}
					{:else}
						{voteErrors[form.voteError]()}
					{/if}
				</p>
			{:else if form?.voted}
				<p role="status">{m.vote_saved()}</p>
			{/if}
		</form>
	{:else if data.phase === 'closed' || data.phase === 'reveal'}
		{#each data.ballot as category (category.id)}
			<section class="category">
				<h2>{category.title}</h2>
				<p class="mine">
					{#if category.choice}
						{#if category.choice.photoUrl}
							<img src={category.choice.photoUrl} alt="" />
						{/if}
						{m.vote_your_choice({ name: category.choice.name })}
					{:else}
						{m.vote_no_choice()}
					{/if}
				</p>
			</section>
		{/each}
	{/if}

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
	.category {
		margin-top: 1.5rem;
		padding: 0.75rem;
		border: 1px solid #ccc;
		border-radius: 0.4rem;
		text-align: left;
	}
	.category h2 {
		margin: 0 0 0.5rem;
	}
	.mine {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 0.5rem;
	}
	.mine img {
		width: 3rem;
		height: 3rem;
		object-fit: cover;
		border-radius: 0.3rem;
	}
	form,
	label {
		display: grid;
		gap: 0.5rem;
	}
	.deadline {
		font-weight: bold;
	}
	fieldset.category {
		margin-inline: 0;
		min-width: 0;
		display: grid;
		gap: 0.5rem;
	}
	legend {
		padding: 0 0.25rem;
		font-weight: bold;
	}
	.card {
		position: relative;
		gap: 0;
	}
	/* Radio masqué visuellement mais focalisable ; la carte entière est la zone de tap. */
	.card input {
		position: absolute;
		opacity: 0;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		cursor: pointer;
	}
	.card-body {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 4.5rem;
		padding: 0.5rem;
		border: 2px solid #ccc;
		border-radius: 0.5rem;
	}
	.card input:checked + .card-body {
		border-color: #1a56db;
		background: #e8f0fe;
	}
	.card input:focus-visible + .card-body {
		outline: 2px solid #1a56db;
		outline-offset: 2px;
	}
	.card img,
	.initials {
		flex: none;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 0.4rem;
	}
	.card img {
		object-fit: cover;
	}
	.initials {
		display: grid;
		place-items: center;
		background: #ddd;
		font-weight: bold;
	}
	.card-name {
		font-size: 1.1rem;
		text-align: left;
	}
	.submit {
		margin-top: 1rem;
		padding: 0.9rem;
		font-weight: bold;
	}
	input {
		font: inherit;
		padding: 0.6rem;
	}
	[role='alert'] {
		color: #b00020;
		margin: 0;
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
