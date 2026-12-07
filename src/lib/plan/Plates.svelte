<script lang="ts">
	import { barLabels, platesPerSide, type BarSetup } from './plates.js';

	type Props = { kg: number; setup: BarSetup };

	let { kg, setup }: Props = $props();

	const side = $derived(platesPerSide(kg, setup) ?? []);
</script>

<span class="plates" aria-label="{barLabels[setup]}, plates per side">
	{#each side as plate, index (index)}
		<span class="plate {plate.color}" title="{plate.color} {plate.kg} kg">{plate.kg}</span>
	{:else}
		<span class="empty">empty bar</span>
	{/each}
	<span class="per-side">/side</span>
	<span class="bar-label">{barLabels[setup]}</span>
</span>

<style>
	.plates {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
	}

	.plate {
		min-width: 1.9em;
		padding: 1px 4px;
		border-radius: 4px;
		border: 1px solid rgb(0 0 0 / 0.15);
		text-align: center;
		font-weight: 600;
		color: #fff;
	}

	.red {
		background: #dc2626;
	}

	.blue {
		background: #2563eb;
	}

	.yellow {
		background: #facc15;
		color: #111827;
	}

	.green {
		background: #16a34a;
	}

	.white {
		background: #fff;
		color: #111827;
	}

	.black {
		background: #111827;
	}

	.chrome {
		background: linear-gradient(135deg, #e5e7eb, #9ca3af);
		color: #111827;
	}

	.empty,
	.per-side,
	.bar-label {
		color: var(--muted);
	}

	.bar-label {
		margin-left: 4px;
		font-weight: 600;
		white-space: nowrap;
	}
</style>
