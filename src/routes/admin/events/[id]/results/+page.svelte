<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main>
	<header class="block tone-1 admin-head">
		<a class="chip" href={resolve('/admin/events/[id]', { id: String(data.event.id) })}>
			{data.event.name}
		</a>
		<h1>{m.admin_results_title()}</h1>
		<p>{m.admin_results_voters({ count: data.voters })}</p>
	</header>

	<div class="wrap stack">
		{#if data.provisional}
			<p role="alert">{m.admin_results_provisional()}</p>
		{/if}

		{#each data.categories as category (category.id)}
			<section class="results">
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
	</div>
</main>

<style>
	.results {
		display: grid;
		gap: 0.75rem;
	}
	.votes,
	th:last-child {
		text-align: right;
		width: 1%;
	}
	.votes {
		font: 1.4rem/1 var(--display);
	}
	.winner td {
		background: #ffd83d;
		font-weight: 800;
	}
	.badge {
		margin-left: 0.3rem;
	}
</style>
