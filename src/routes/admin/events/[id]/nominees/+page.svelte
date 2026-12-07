<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { resizePhotoOnSubmit } from '#lib/resize-image.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const errors: Record<string, () => string> = {
		wrong_phase: () => m.admin_error_wrong_phase(),
		not_found: () => m.admin_error_not_found(),
		hidden: () => m.admin_error_nominee_hidden(),
		photo_invalid: () => m.admin_error_photo_invalid(),
		photo_too_large: () => m.admin_error_photo_too_large(),
		name_required: () => m.admin_error_name_required(),
		name_too_long: () => m.admin_error_name_too_long({ max: data.maxNameLength }),
		invalid_merge: () => m.admin_error_invalid_merge()
	};

	const photoUrl = (file: string) => `/photos/${data.event.slug}/${file}`;

	const confirmSubmit = (message: string) => (e: SubmitEvent) => {
		if (!confirm(message)) e.preventDefault();
	};
</script>

<main class="wide">
	<a href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>{data.event.name}</a>
	<h1>{m.admin_nominees_title()}</h1>

	{#if form?.error}
		<p role="alert">{errors[form.error]()}</p>
	{/if}

	{#if !data.editable}
		<p>{m.admin_nominees_locked()}</p>
	{:else}
		<form
			method="POST"
			action="?/preselect"
			onsubmit={confirmSubmit(m.admin_nominees_preselect_confirm())}
		>
			<button class="secondary">
				{m.admin_nominees_preselect()} ({data.event.finalistsCount})
			</button>
		</form>
	{/if}

	{#each data.categories as category (category.id)}
		<section class="card">
			<h2>{category.title}</h2>
			{#if category.nominees.length === 0}
				<p>{m.admin_nominees_empty()}</p>
			{/if}
			<ul class="list">
				{#each category.nominees as nominee (nominee.id)}
					<li class:muted={nominee.hidden}>
						<div class="head">
							{#if nominee.photo}
								<img
									class="avatar"
									src={photoUrl(nominee.photo)}
									alt={m.admin_nominee_photo_alt({ name: nominee.name })}
								/>
							{/if}
							<div>
								<strong>{nominee.name}</strong>
								<div class="muted-text">{m.admin_nominee_count({ count: nominee.count })}</div>
								<div>
									{#if nominee.isFinalist}<span class="badge">
											{m.admin_nominee_finalist()}
										</span>{/if}
									{#if nominee.hidden}<span class="badge">{m.admin_nominee_hidden()}</span>{/if}
								</div>
							</div>
						</div>
						{#if data.editable}
							<div class="row">
								<form method="POST" action="?/setFinalist" use:enhance>
									<input type="hidden" name="id" value={nominee.id} />
									<input type="hidden" name="value" value={nominee.isFinalist ? 0 : 1} />
									<button class="secondary">
										{nominee.isFinalist
											? m.admin_nominee_finalist_remove()
											: m.admin_nominee_finalist_add()}
									</button>
								</form>
								<form method="POST" action="?/setHidden" use:enhance>
									<input type="hidden" name="id" value={nominee.id} />
									<input type="hidden" name="value" value={nominee.hidden ? 0 : 1} />
									<button class="secondary">
										{nominee.hidden ? m.admin_nominee_show() : m.admin_nominee_hide()}
									</button>
								</form>
							</div>
							{#if category.nominees.length > 1}
								<form
									method="POST"
									action="?/merge"
									class="row"
									onsubmit={confirmSubmit(m.admin_nominee_merge_confirm())}
								>
									<input type="hidden" name="id" value={nominee.id} />
									<select name="target" required aria-label={m.admin_nominee_merge()}>
										<option value="">{m.admin_nominee_merge()}</option>
										{#each category.nominees.filter((other) => other.id !== nominee.id) as other (other.id)}
											<option value={other.id}>{other.name}</option>
										{/each}
									</select>
									<button class="secondary">{m.admin_nominee_merge_submit()}</button>
								</form>
							{/if}
							{#if nominee.photos.length > 1}
								<div class="row">
									{#each nominee.photos as file (file)}
										<form method="POST" action="?/setPhoto">
											<input type="hidden" name="id" value={nominee.id} />
											<input type="hidden" name="photo" value={file} />
											<button class="photo secondary" disabled={file === nominee.photo}>
												<img src={photoUrl(file)} alt={m.admin_nominee_photo_choose()} />
											</button>
										</form>
									{/each}
								</div>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
			{#if data.editable}
				<details>
					<summary>{m.admin_nominee_add()}</summary>
					<form
						method="POST"
						action="?/add"
						enctype="multipart/form-data"
						use:enhance={resizePhotoOnSubmit}
					>
						<input type="hidden" name="category" value={category.id} />
						<label>
							{m.admin_nominee_name()}
							<input name="name" maxlength={data.maxNameLength} required />
						</label>
						<label>
							{m.admin_nominee_photo()}
							<input type="file" name="photo" accept="image/*" />
						</label>
						<button>{m.admin_nominee_add()}</button>
					</form>
				</details>
			{/if}
		</section>
	{/each}
</main>

<style>
	.muted {
		opacity: 0.6;
	}
	.head {
		display: flex;
		gap: 0.75rem;
		align-items: center;
	}
	.head img {
		width: 4rem;
		height: 4rem;
	}
	.photo {
		padding: 0.2rem;
		border-radius: 50%;
	}
	.photo img {
		width: 2.5rem;
		height: 2.5rem;
		display: block;
		border: 0;
		box-shadow: none;
	}
	.photo:disabled {
		opacity: 1;
		background: rgb(212 175 55 / 0.25);
	}
	select {
		flex: 1;
		width: auto;
		min-width: 0;
	}
</style>
