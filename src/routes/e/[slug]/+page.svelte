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
	<header>
		<h1>{data.name}</h1>
		<p class="phase">{phaseMessages[data.phase]()}</p>
	</header>

	{#if data.phase === 'nominations'}
		<p class="intro">{m.nominations_intro()}</p>
		{#each data.categories as category (category.id)}
			<section class="card">
				<h2>{category.title}</h2>
				{#if category.proposal}
					<p class="mine">
						{#if category.proposal.photoUrl}
							<img
								class="avatar"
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
							<p class="msg success">{m.nominations_saved()}</p>
						{/if}
					{/if}
				</form>
			</section>
		{/each}
	{:else if data.phase === 'voting'}
		<p class="intro">{m.vote_intro()}</p>
		{#if data.voteDeadline}
			<p class="deadline warning msg">{m.vote_deadline({ deadline: data.voteDeadline })}</p>
		{/if}
		<form method="POST" action="?/vote" use:enhance class="ballot">
			{#each data.ballot as category (category.id)}
				<fieldset>
					<legend>{category.title}</legend>
					{#each category.finalists as finalist (finalist.id)}
						<label class="choice">
							<input
								type="radio"
								name="category-{category.id}"
								value={finalist.id}
								checked={category.choice?.id === finalist.id}
							/>
							<span class="choice-body">
								{#if finalist.photoUrl}
									<img class="avatar" src={finalist.photoUrl} alt="" />
								{:else}
									<span class="initials" aria-hidden="true">{initials(finalist.name)}</span>
								{/if}
								<span class="choice-name">{finalist.name}</span>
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
			<section class="card">
				<h2>{category.title}</h2>
				<p class="mine">
					{#if category.choice}
						{#if category.choice.photoUrl}
							<img class="avatar" src={category.choice.photoUrl} alt="" />
						{/if}
						{m.vote_your_choice({ name: category.choice.name })}
					{:else}
						{m.vote_no_choice()}
					{/if}
				</p>
			</section>
		{/each}
	{/if}

	<section class="card share">
		<h2>{m.event_share()}</h2>
		<div class="qr">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG généré côté serveur -->
			{@html data.qrSvg}
		</div>
	</section>

	<nav aria-label={m.event_language()}>
		{#each locales as locale (locale)}
			<button class="pill" aria-pressed={locale === getLocale()} onclick={() => setLocale(locale)}>
				{localeNames[locale]}
			</button>
		{/each}
	</nav>
</main>

<style>
	header,
	.share {
		text-align: center;
	}
	.phase {
		margin-top: 0.5rem;
		color: var(--muted);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		font-size: 0.85rem;
	}
	.intro {
		text-align: center;
		color: var(--muted);
	}
	.deadline {
		text-align: center;
		font-weight: 600;
	}
	.mine {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.mine img {
		width: 3.5rem;
		height: 3.5rem;
	}
	.ballot {
		gap: var(--space);
	}
	.choice {
		position: relative;
		gap: 0;
		color: var(--text);
		font-size: 1rem;
	}
	/* Radio masqué visuellement mais focalisable ; la carte entière est la zone de tap. */
	.choice input {
		position: absolute;
		opacity: 0;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		cursor: pointer;
	}
	.choice-body {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 4.5rem;
		padding: 0.5rem 0.75rem;
		background: var(--bg-1);
		border: 2px solid var(--border);
		border-radius: var(--radius);
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.choice input:checked + .choice-body {
		border-color: var(--gold-hover);
		background: rgb(212 175 55 / 0.22);
		box-shadow: 0 0 1rem rgb(212 175 55 / 0.3);
	}
	.choice input:checked + .choice-body::after {
		content: '✓';
		margin-left: auto;
		color: var(--gold-hover);
		font-size: 1.4rem;
		font-weight: 700;
	}
	.choice input:focus-visible + .choice-body {
		box-shadow: var(--focus);
	}
	.choice img,
	.initials {
		width: 3.5rem;
		height: 3.5rem;
	}
	.initials {
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 2px solid var(--border);
		background: var(--surface-2);
		color: var(--gold);
		font-family: var(--serif);
		font-weight: 700;
	}
	.choice input:checked + .choice-body .initials {
		border-color: var(--gold);
	}
	.choice-name {
		font-size: 1.1rem;
		overflow-wrap: anywhere;
	}
	.submit {
		margin-top: 0.5rem;
		min-height: 3.25rem;
		font-size: 1.1rem;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.pill {
		padding: 0.25rem 1rem;
		font-size: 0.9rem;
		font-weight: 600;
		border-radius: 999px;
		color: var(--gold-hover);
		background: transparent;
	}
	.pill[aria-pressed='true'] {
		color: var(--gold-ink);
		background: var(--gold);
	}
</style>
