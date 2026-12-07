<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main>
	<a href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>{data.event.name}</a>
	<h1>{m.admin_results_title()}</h1>

	{#if data.provisional}
		<p role="alert">{m.admin_results_provisional()}</p>
	{/if}
	<p>{m.admin_results_voters({ count: data.voters })}</p>

	{#each data.categories as category (category.id)}
		<section>
			<h2>{category.title}</h2>
			{#if !category.hasVotes}
				<p>{m.admin_results_none()}</p>
			{/if}
			<table>
				<thead>
					<tr>
						<th scope="col">{m.admin_results_finalist()}</th>
						<th scope="col">{m.admin_results_votes()}</th>
					</tr>
				</thead>
				<tbody>
					{#each category.finalists as finalist (finalist.id)}
						<tr class:winner={finalist.isWinner}>
							<td>
								{finalist.name}
								{#if finalist.isWinner}
									<span class="badge">
										{category.isTie ? m.admin_results_tie() : m.admin_results_winner()}
									</span>
								{/if}
							</td>
							<td class="votes">{finalist.votes}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/each}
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
	h2 {
		margin: 0;
	}
	table {
		border-collapse: collapse;
		width: 100%;
	}
	th,
	td {
		padding: 0.5rem;
		border-bottom: 1px solid #ccc;
		text-align: left;
	}
	.votes,
	th:last-child {
		text-align: right;
		width: 1%;
	}
	.winner {
		background: #fff4cc;
		font-weight: bold;
	}
	.badge {
		display: inline-block;
		margin-left: 0.3rem;
		padding: 0.1rem 0.4rem;
		border: 1px solid #b8860b;
		border-radius: 0.8rem;
		font-size: 0.8rem;
		font-weight: normal;
	}
	[role='alert'] {
		padding: 0.6rem;
		border: 1px solid #b8860b;
		background: #fff4cc;
		border-radius: 0.4rem;
	}
</style>
