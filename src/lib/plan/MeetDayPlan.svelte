<script lang="ts">
	import LinkedText from './LinkedText.svelte';
	import Plates from './Plates.svelte';
	import { describeLoad } from './plates.js';
	import type { MeetLiftPlan } from './training-week.js';

	type Props = { lifts: readonly MeetLiftPlan[] };

	let { lifts }: Props = $props();

	const attemptLabels = ['Opener', '2nd', '3rd'] as const;
</script>

<p class="setup">
	Meet bar: 20 kg + 2.5 kg collar each side. No collars in the warm-up room? Add a black per side.
</p>

{#each lifts as lift (lift.exercise.id)}
	<section>
		<h4>{lift.exercise.name}</h4>
		{#if lift.note}<p class="note"><LinkedText text={lift.note} /></p>{/if}
		<table>
			<tbody>
				{#each lift.warmUps as set, index (index)}
					<tr>
						<th scope="row">{index === lift.warmUps.length - 1 ? 'Last warm-up' : 'Warm-up'}</th>
						<td class="load">{describeLoad(set.kg)} × {set.reps}</td>
						<td><Plates kg={set.kg} setup="meet" /></td>
					</tr>
					{#if set.note}
						<tr class="sub"><td></td><td colspan="2" class="note">{set.note}</td></tr>
					{/if}
				{/each}
				{#each lift.attempts as attempt, index (index)}
					<tr class="attempt">
						<th scope="row">{attemptLabels[index]}</th>
						<td class="load">{describeLoad(attempt.kg)}</td>
						<td><Plates kg={attempt.kg} setup="meet" /></td>
					</tr>
					{#if attempt.note}
						<tr class="sub"><td></td><td colspan="2" class="note">{attempt.note}</td></tr>
					{/if}
					{#each attempt.options as option (option.kg)}
						<tr class="sub">
							<td class="note">or</td>
							<td class="load">{describeLoad(option.kg)} <span class="note">{option.when}</span></td
							>
							<td><Plates kg={option.kg} setup="meet" /></td>
						</tr>
					{/each}
				{/each}
			</tbody>
		</table>
	</section>
{/each}

<style>
	.setup {
		margin-top: 6px;
	}

	.setup,
	.note {
		margin-bottom: 0;
		color: var(--muted);
		font-size: 0.82rem;
	}

	section {
		margin-top: 10px;
	}

	h4 {
		margin: 0 0 2px;
		font-size: 0.92rem;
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
		vertical-align: top;
	}

	th {
		font-weight: 500;
		color: var(--muted);
		white-space: nowrap;
	}

	.load {
		font-variant-numeric: tabular-nums;
	}

	.attempt th,
	.attempt .load {
		font-weight: 700;
		color: var(--text);
	}

	.attempt:first-of-type th,
	.attempt td {
		border-top: 1px solid var(--border);
	}

	.sub td {
		padding-top: 0;
	}
</style>
