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
	<h1>{m.admin_title()}</h1>
	<p>{m.admin_logged_in_as({ email: data.email })}</p>
	<form method="POST" action="/logout">
		<button>{m.admin_logout()}</button>
	</form>

	<section>
		<h2>{m.admin_events_title()}</h2>
		{#if data.events.length === 0}
			<p>{m.admin_events_empty()}</p>
		{:else}
			<ul>
				{#each data.events as event (event.id)}
					<li>
						<a href={resolve('/admin/events/[id]', { id: String(event.id) })}>{event.name}</a>
						<small>{phaseLabels[event.phase]()}</small>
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
			<button>{m.admin_event_create()}</button>
		</form>
	</section>

	<section>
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
</main>

<style>
	main {
		max-width: 32rem;
		margin: 0 auto;
		padding: 1rem;
	}
	section {
		margin-top: 2rem;
		display: grid;
		gap: 0.75rem;
	}
	label,
	form {
		display: grid;
		gap: 0.25rem;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.5rem;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.6rem;
		border: 1px solid #ccc;
		border-radius: 0.4rem;
	}
	[role='alert'] {
		color: #b00020;
		margin: 0;
	}
	input,
	button {
		font: inherit;
		padding: 0.6rem;
	}
</style>
