<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<main>
	<h1>{m.login_title()}</h1>
	<form method="POST" class="card">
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
