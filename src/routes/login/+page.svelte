<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<main>
	<h1>{m.login_title()}</h1>
	<form method="POST">
		<label>
			{m.login_email()}
			<input type="email" name="email" value={form?.email ?? ''} autocomplete="username" required />
		</label>
		<label>
			{m.login_password()}
			<input type="password" name="password" autocomplete="current-password" required />
		</label>
		{#if form?.error === 'invalid'}
			<p role="alert">{m.login_error_invalid()}</p>
		{:else if form?.error === 'rate_limited'}
			<p role="alert">{m.login_error_rate_limited()}</p>
		{/if}
		<button>{m.login_submit()}</button>
	</form>
</main>

<style>
	main {
		max-width: 24rem;
		margin: 0 auto;
		padding: 1rem;
	}
	form,
	label {
		display: grid;
		gap: 0.5rem;
	}
	form {
		gap: 1rem;
	}
	input,
	button {
		font: inherit;
		padding: 0.6rem;
	}
	[role='alert'] {
		color: #b00020;
		margin: 0;
	}
</style>
