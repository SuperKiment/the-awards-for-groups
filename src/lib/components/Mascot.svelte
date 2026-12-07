<script lang="ts">
	// Mascotte originale : une coupe-trophée crème à gros yeux noirs.
	let {
		pose = 'point',
		class: className = ''
	}: { pose?: 'peek' | 'cheer' | 'point'; class?: string } = $props();

	// peek : seulement le haut de la coupe, mains posées sur le bord bas du cadre.
	const viewBox = $derived(pose === 'peek' ? '0 8 200 112' : '0 0 200 190');
</script>

<svg class="mascot {pose} {className}" {viewBox} aria-hidden="true" focusable="false">
	<g class="bob" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
		<!-- Bras derrière le corps -->
		<g fill="none">
			{#if pose === 'cheer'}
				<path d="M56 78 Q32 66 28 30" />
				<path d="M144 78 Q168 66 172 30" />
			{:else if pose === 'peek'}
				<path d="M56 82 Q38 92 36 112" />
				<path d="M144 82 Q162 92 164 112" />
			{:else}
				<path d="M58 92 Q40 104 52 118" />
				<path d="M142 82 Q164 80 176 64" />
			{/if}
		</g>

		<!-- Anses : trait noir épais recouvert d'un trait crème = anse à contour -->
		<g fill="none">
			<path d="M54 52 C24 50 22 92 60 100" stroke-width="15" />
			<path d="M146 52 C176 50 178 92 140 100" stroke-width="15" />
			<path d="M54 52 C24 50 22 92 60 100" stroke="#fff8ec" stroke-width="5" />
			<path d="M146 52 C176 50 178 92 140 100" stroke="#fff8ec" stroke-width="5" />
		</g>

		{#if pose !== 'peek'}
			<!-- Pied et socle -->
			<rect x="88" y="126" width="24" height="24" fill="#fff8ec" />
			<rect x="68" y="148" width="64" height="14" rx="4" fill="#fff8ec" />
			<rect x="56" y="160" width="88" height="20" rx="6" fill="#111" />
		{/if}

		<!-- Coupe -->
		<path d="M50 40 H150 V62 C150 104 128 130 100 130 C72 130 50 104 50 62 Z" fill="#fff8ec" />
		<rect x="42" y="30" width="116" height="16" rx="8" fill="#fff8ec" />
		<path d="M64 54 C62 78 68 96 80 108" fill="none" stroke="#fff" stroke-width="6" opacity="0.9" />

		<!-- Joues -->
		<g stroke="none" fill="#ff8fa3">
			<ellipse cx="68" cy="94" rx="8" ry="4.5" />
			<ellipse cx="132" cy="94" rx="8" ry="4.5" />
		</g>

		<!-- Yeux brillants -->
		<g class="eyes" stroke="none">
			<ellipse cx="82" cy="74" rx="11" ry="14" fill="#111" />
			<ellipse cx="118" cy="74" rx="11" ry="14" fill="#111" />
			<circle cx="86" cy="68" r="4.5" fill="#fff" />
			<circle cx="122" cy="68" r="4.5" fill="#fff" />
			<circle cx="79" cy="81" r="2" fill="#fff" />
			<circle cx="115" cy="81" r="2" fill="#fff" />
		</g>

		<!-- Bouche -->
		{#if pose === 'cheer'}
			<path d="M88 94 H112 Q112 112 100 112 Q88 112 88 94 Z" fill="#111" />
			<path
				d="M93 106 Q100 100 107 106 Q104 111 100 111 Q96 111 93 106 Z"
				fill="#ff8fa3"
				stroke="none"
			/>
		{:else}
			<path d="M91 95 Q100 104 109 95" fill="none" />
		{/if}

		<!-- Mains -->
		<g fill="#fff8ec">
			{#if pose === 'cheer'}
				<circle cx="28" cy="24" r="9" />
				<circle cx="172" cy="24" r="9" />
			{:else if pose === 'peek'}
				<ellipse cx="36" cy="114" rx="11" ry="8" />
				<ellipse cx="164" cy="114" rx="11" ry="8" />
			{:else}
				<circle cx="52" cy="120" r="8" />
				<path d="M176 64 L192 52" stroke-width="7" />
				<circle cx="176" cy="64" r="9" />
			{/if}
		</g>

		{#if pose === 'cheer'}
			<!-- Étincelles -->
			<g fill="#fff15e">
				<path d="M100 2 L104 12 L114 14 L104 17 L100 27 L96 17 L86 14 L96 12 Z" />
				<path d="M10 64 L13 71 L20 73 L13 75 L10 82 L7 75 L0 73 L7 71 Z" stroke-width="3" />
				<path
					d="M190 64 L193 71 L200 73 L193 75 L190 82 L187 75 L180 73 L187 71 Z"
					stroke-width="3"
				/>
			</g>
		{/if}
	</g>
</svg>

<style>
	.mascot {
		display: block;
		overflow: visible;
	}
	.bob {
		animation: bob 2.4s ease-in-out infinite;
	}
	.peek {
		overflow: hidden;
	}
	.eyes {
		transform-box: fill-box;
		transform-origin: center;
		animation: blink 4.5s infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-4px);
		}
	}
	@keyframes blink {
		0%,
		94%,
		100% {
			transform: scaleY(1);
		}
		97% {
			transform: scaleY(0.1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bob,
		.eyes {
			animation: none;
		}
	}
</style>
