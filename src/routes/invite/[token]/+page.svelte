<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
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
	<h1>{m.invite_title()}</h1>
	{#if !data.usable || form?.error === 'invalid_invite'}
		<p role="alert">{m.invite_error_invalid_invite()}</p>
	{:else}
		<form method="POST">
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
			<button>{m.invite_submit()}</button>
		</form>
	{/if}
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
