<script lang="ts">
	import Plates from './Plates.svelte';
	import { describeLoad, type Kilograms } from './plates.js';

	type Props = { loads: readonly Kilograms[] };

	let { loads }: Props = $props();
</script>

<section>
	<h4>Gym bar vs meet bar</h4>
	<p>
		Gym bar is 20 kg with no collars. Meet bar plus collars is 25 kg, so you load one black (2.5 kg)
		less per side. The total on the bar is the same.
	</p>
	<table>
		<thead>
			<tr>
				<th scope="col">Load</th>
				<th scope="col">Gym (no collars)</th>
				<th scope="col">Meet (+ collars)</th>
			</tr>
		</thead>
		<tbody>
			{#each loads as kg (kg)}
				<tr>
					<td class="load">{describeLoad(kg)}</td>
					<td><Plates {kg} setup="gym" /></td>
					<td><Plates {kg} setup="meet" /></td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	section {
		margin: 0 0 12px;
	}

	h4 {
		margin: 0 0 2px;
		font-size: 0.92rem;
	}

	p {
		margin: 0 0 6px;
		color: var(--muted);
		font-size: 0.82rem;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.86rem;
	}

	th,
	td {
		padding: 3px 6px 3px 0;
		text-align: left;
		vertical-align: middle;
	}

	th {
		font-weight: 500;
		color: var(--muted);
	}

	.load {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
