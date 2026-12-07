<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Mascot from '#lib/components/Mascot.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const errors: Record<string, () => string> = {
		invalid_invite: () => m.invite_error_invalid_invite(),
		email_taken: () => m.invite_error_email_taken(),
		email_invalid: () => m.invite_error_email_invalid(),
		password_short: () => m.invite_error_password_short({ min: data.minPassword }),
		password_mismatch: () => m.invite_error_password_mismatch()
	};
</script>

<main>
	<header class="block tone-1 hero">
		<h1 class="display">{m.invite_title()}</h1>
		<Mascot pose="peek" class="peek" />
	</header>
	<div class="wrap">
		{#if !data.usable || form?.error === 'invalid_invite'}
			<p role="alert">{m.invite_error_invalid_invite()}</p>
		{:else}
			<form method="POST" class="panel">
				<label>
					{m.invite_email()}
					<input
						type="email"
						name="email"
						value={form?.email ?? ''}
						autocomplete="username"
						required
					/>
				</label>
				<label>
					{m.invite_password({ min: data.minPassword })}
					<input
						type="password"
						name="password"
						minlength={data.minPassword}
						autocomplete="new-password"
						required
					/>
				</label>
				<label>
					{m.invite_password_confirm()}
					<input type="password" name="confirm" autocomplete="new-password" required />
				</label>
				{#if form?.error}
					<p role="alert">{errors[form.error]()}</p>
				{/if}
				<button class="primary">{m.invite_submit()}</button>
			</form>
		{/if}
	</div>
</main>
