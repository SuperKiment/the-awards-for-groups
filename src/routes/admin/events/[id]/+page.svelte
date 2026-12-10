<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { localeNames } from '#lib/locale-names.js';
	import { phaseLabels } from '#lib/phase-labels.js';
	import type { Locale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copied = $state(false);

	const errors: Record<string, () => string> = {
		name_required: () => m.admin_error_name_required(),
		finalists_invalid: () => m.admin_error_finalists_invalid(),
		deadline_invalid: () => m.admin_error_deadline_invalid(),
		title_required: () => m.admin_error_title_required(),
		locked: () => m.admin_error_locked(),
		no_categories: () => m.admin_error_no_categories(),
		invalid_transition: () => m.admin_error_invalid_transition(),
		not_enough_finalists: () => m.admin_error_not_enough_finalists(),
		not_found: () => m.admin_error_not_found()
	};
	const editable = $derived(data.event.phase === 'draft');

	const confirmSubmit = (message: string) => (e: SubmitEvent) => {
		if (!confirm(message)) e.preventDefault();
	};

	async function copy() {
		await navigator.clipboard.writeText(data.publicUrl);
		copied = true;
	}
</script>

<main>
	<header class="block tone-1 admin-head">
		<a class="chip" href={resolve('/admin')}>{m.admin_event_back()}</a>
		<h1>{data.event.name}</h1>
	</header>

	<div class="wrap stack">
		{#if form?.error}
			<p role="alert">{errors[form.error]()}</p>
		{/if}

		<section class="panel">
			<h2>{m.admin_phase_title()} : {phaseLabels[data.event.phase]()}</h2>
			{#if data.event.effectivePhase !== data.event.phase}
				<p>{m.admin_phase_deadline_passed()}</p>
			{/if}
			<div class="row">
				{#each [{ phase: data.previousPhase, label: m.admin_phase_previous }, { phase: data.nextPhase, label: m.admin_phase_next }] as step (step.label)}
					{#if step.phase}
						<form
							method="POST"
							action="?/setPhase"
							onsubmit={confirmSubmit(m.admin_phase_confirm({ phase: phaseLabels[step.phase]() }))}
						>
							<input type="hidden" name="phase" value={step.phase} />
							<button class:primary={step.phase === data.nextPhase}>
								{step.label({ phase: phaseLabels[step.phase]() })}
							</button>
						</form>
					{/if}
				{/each}
			</div>
		</section>

		<nav class="panel links">
			<a class="btn" href={resolve('/admin/events/[id]/nominees', { id: String(data.event.id) })}>
				{m.admin_nominees_link()}
			</a>
			<a class="btn" href={resolve('/admin/events/[id]/results', { id: String(data.event.id) })}>
				{m.admin_results_link()}
			</a>
			<a
				class="btn primary"
				href={resolve('/admin/events/[id]/present', { id: String(data.event.id) })}
			>
				{m.admin_present_link()}
			</a>
			<small>{m.admin_present_hint()}</small>
		</nav>

		<section class="panel">
			<h2>{m.admin_share_title()}</h2>
			<label>
				{m.admin_share_link()}
				<input readonly value={data.publicUrl} onfocus={(e) => e.currentTarget.select()} />
			</label>
			<button type="button" onclick={copy}>
				{copied ? m.admin_invite_copied() : m.admin_invite_copy()}
			</button>
			<div class="qr" role="img" aria-label={m.admin_qr_alt()}>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG généré côté serveur -->
				{@html data.qrSvg}
			</div>
			<a href={resolve('/admin/events/[id]/qr.png', { id: String(data.event.id) })} download>
				{m.admin_qr_download()}
			</a>
		</section>

		<section class="panel">
			<h2>{m.admin_event_name()}</h2>
			<form method="POST" action="?/update">
				<label>
					{m.admin_event_name()}
					<input name="name" value={data.event.name} required />
				</label>
				<label>
					{m.admin_event_deadline()}
					<input type="datetime-local" name="deadline" value={data.event.deadline} />
					<small>{m.admin_event_deadline_help()}</small>
				</label>
				<label>
					{m.admin_event_finalists()}
					<input
						type="number"
						name="finalists"
						min="4"
						max="6"
						value={data.event.finalistsCount}
						required
					/>
				</label>
				<button class="primary">{m.admin_event_save()}</button>
				{#if form?.saved}
					<p class="success">{m.admin_event_saved()}</p>
				{/if}
			</form>
		</section>

		<section class="panel">
			<h2>{m.admin_categories_title()}</h2>
			{#if !editable}
				<p>{m.admin_categories_locked()}</p>
			{/if}
			{#if data.categories.length === 0}
				<p>{m.admin_categories_empty()}</p>
			{/if}
			<ul class="list">
				{#each data.categories as category (category.id)}
					<li class="category">
						<strong>{category.title}</strong>
						{#if category.description}<small>{category.description}</small>{/if}
						{#if editable}
							<div class="row">
								{#each [{ direction: 'up', label: m.admin_category_up() }, { direction: 'down', label: m.admin_category_down() }] as move (move.direction)}
									<form method="POST" action="?/moveCategory">
										<input type="hidden" name="id" value={category.id} />
										<input type="hidden" name="direction" value={move.direction} />
										<button>{move.label}</button>
									</form>
								{/each}
								<form
									method="POST"
									action="?/deleteCategory"
									onsubmit={confirmSubmit(m.admin_category_delete_confirm())}
								>
									<input type="hidden" name="id" value={category.id} />
									<button class="danger">{m.admin_category_delete()}</button>
								</form>
							</div>
							<details>
								<summary>{m.admin_category_edit()}</summary>
								{@render categoryForm('updateCategory', m.admin_category_save(), category)}
							</details>
						{/if}
					</li>
				{/each}
			</ul>
			{#if editable}
				<h3>{m.admin_category_add()}</h3>
				{@render categoryForm('addCategory', m.admin_category_add())}
			{/if}
		</section>

		<form
			method="POST"
			action="?/deleteEvent"
			onsubmit={confirmSubmit(m.admin_event_delete_confirm())}
		>
			<button class="danger">{m.admin_event_delete()}</button>
		</form>
	</div>
</main>

{#snippet categoryForm(
	action: string,
	submitLabel: string,
	category?: {
		id: number;
		title: string;
		translations: Record<string, string>;
		description: string;
		descriptionTranslations: Record<string, string>;
	}
)}
	<form method="POST" action="?/{action}">
		{#if category}
			<input type="hidden" name="id" value={category.id} />
		{/if}
		<label>
			{m.admin_category_title()} ({localeNames.fr})
			<input name="title" value={category?.title ?? ''} required />
		</label>
		{#each data.translationLocales as locale (locale)}
			<label>
				{m.admin_category_title()} ({localeNames[locale as Locale]})
				<input name="title_{locale}" value={category?.translations[locale] ?? ''} />
			</label>
		{/each}
		<label>
			{m.admin_category_description()} ({localeNames.fr})
			<input name="description" value={category?.description ?? ''} />
		</label>
		{#each data.translationLocales as locale (locale)}
			<label>
				{m.admin_category_description()} ({localeNames[locale as Locale]})
				<input
					name="description_{locale}"
					value={category?.descriptionTranslations[locale] ?? ''}
				/>
			</label>
		{/each}
		<button>{submitLabel}</button>
	</form>
{/snippet}

<style>
	.links {
		justify-items: start;
	}
	.category {
		display: grid;
		gap: 0.75rem;
		padding-bottom: 0.9rem;
		border-bottom: 2px solid var(--ink);
	}
	.category strong {
		font: 1.3rem/1 var(--display);
		text-transform: uppercase;
	}
</style>
