<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Mascot from '#lib/components/Mascot.svelte';
</script>

<main>
	<header class="block tone-1 hero">
		<h1 class="display">{m.app_title()}</h1>
		<Mascot pose="peek" class="peek" />
	</header>
</main>
