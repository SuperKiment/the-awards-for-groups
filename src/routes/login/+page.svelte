<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Mascot from '#lib/components/Mascot.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<main>
	<header class="block tone-1 hero">
		<h1 class="display">{m.login_title()}</h1>
		<Mascot pose="peek" class="peek" />
	</header>
	<div class="wrap">
		<form method="POST" class="panel">
			<label>
				{m.login_email()}
				<input
					type="email"
					name="email"
					value={form?.email ?? ''}
					autocomplete="username"
					required
				/>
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
			<button class="primary">{m.login_submit()}</button>
		</form>
	</div>
</main>
