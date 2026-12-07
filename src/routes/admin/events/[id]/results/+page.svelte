<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="wide">
	<a href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>{data.event.name}</a>
	<h1>{m.admin_results_title()}</h1>

	{#if data.provisional}
		<p role="alert" class="warning">{m.admin_results_provisional()}</p>
	{/if}
	<p>{m.admin_results_voters({ count: data.voters })}</p>

	{#each data.categories as category (category.id)}
		<section class="card">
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
	.votes,
	th:last-child {
		text-align: right;
		width: 1%;
		white-space: nowrap;
		overflow-wrap: normal;
	}
	.winner {
		background: rgb(212 175 55 / 0.14);
		font-weight: 700;
	}
	.winner td:first-child {
		color: var(--gold-hover);
	}
	.badge {
		margin-left: 0.3rem;
		font-weight: 600;
	}
</style>
