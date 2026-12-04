<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copied = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(form!.inviteUrl);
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
	label {
		display: grid;
		gap: 0.25rem;
	}
	input,
	button {
		font: inherit;
		padding: 0.6rem;
	}
</style>
