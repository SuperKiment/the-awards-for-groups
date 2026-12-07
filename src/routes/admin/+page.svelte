<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { phaseLabels } from '#lib/phase-labels.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copied = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(form?.inviteUrl ?? '');
		copied = true;
	}
</script>

<main>
	<header class="block tone-1 admin-head">
		<h1>{m.admin_title()}</h1>
		<p>{m.admin_logged_in_as({ email: data.email })}</p>
		<form method="POST" action="/logout">
			<button>{m.admin_logout()}</button>
		</form>
	</header>

	<div class="wrap stack">
		<section class="panel">
			<h2>{m.admin_events_title()}</h2>
			{#if data.events.length === 0}
				<p>{m.admin_events_empty()}</p>
			{:else}
				<ul class="list">
					{#each data.events as event (event.id)}
						<li class="event">
							<a href={resolve('/admin/events/[id]', { id: String(event.id) })}>{event.name}</a>
							<span class="badge">{phaseLabels[event.phase]()}</span>
						</li>
					{/each}
				</ul>
			{/if}
			<form method="POST" action="?/createEvent">
				<label>
					{m.admin_event_name()}
					<input name="name" required />
				</label>
				{#if form?.error === 'name_required'}
					<p role="alert">{m.admin_error_name_required()}</p>
				{/if}
				<button class="primary">{m.admin_event_create()}</button>
			</form>
		</section>

		<section class="panel">
			<h2>{m.admin_invite_title()}</h2>
			<p>{m.admin_invite_help()}</p>
			<form method="POST" action="?/invite">
				<button>{m.admin_invite_create()}</button>
			</form>
			{#if form?.inviteUrl}
				<label>
					{m.admin_invite_link()}
					<input readonly value={form.inviteUrl} onfocus={(e) => e.currentTarget.select()} />
				</label>
				<button type="button" onclick={copy}>
					{copied ? m.admin_invite_copied() : m.admin_invite_copy()}
				</button>
			{/if}
		</section>
	</div>
</main>

<style>
	.event {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding-bottom: 0.9rem;
		border-bottom: 2px solid var(--ink);
	}
	.event a {
		font-size: 1.1rem;
	}
</style>
