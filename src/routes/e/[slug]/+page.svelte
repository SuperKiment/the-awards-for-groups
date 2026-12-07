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
