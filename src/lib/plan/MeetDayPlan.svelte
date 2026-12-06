<script lang="ts">
	import LinkedText from './LinkedText.svelte';
	import Plates from './Plates.svelte';
	import { describeLoad, isEmptyBar } from './plates.js';
	import { describeCount, type MeetLiftPlan, type WarmUp } from './training-week.js';

	type Props = { lifts: readonly MeetLiftPlan[] };

	let { lifts }: Props = $props();

	const attemptLabels = ['Opener', '2nd', '3rd'] as const;

	function warmUpLabel(set: WarmUp, index: number, last: number): string {
		if (isEmptyBar(set.kg)) return 'Empty bar';
		return index === last ? 'Last warm-up' : 'Warm-up';
	}
</script>

<p class="setup">
	Meet loads are the bar's total weight on a 20 kg bar plus 2.5 kg collars each side (25 kg before
	plates). The numbers are the same as in the gym; the collars are already in that total, so you
	load a black (2.5 kg) less per side than you would on the bare 20 kg gym bar. Monday and Wednesday
	use that gym bar, no collars. If a warm-up bar has no collars, add a black per side to hit the
	listed number. Empty-bar sets are just the 20 kg bar (44 lb), no collars.
</p>

{#each lifts as lift (lift.exercise.id)}
	<section>
		<h4>{lift.exercise.name}</h4>
		{#if lift.note}<p class="note"><LinkedText text={lift.note} /></p>{/if}
		<table>
			<tbody>
				{#each lift.warmUps as set, index (index)}
					<tr>
						<th scope="row">{warmUpLabel(set, index, lift.warmUps.length - 1)}</th>
						<td class="load">{describeLoad(set.kg)} × {describeCount(set.reps)}</td>
						<td>
							{#if !isEmptyBar(set.kg)}
								<Plates kg={set.kg} setup="meet" />
							{/if}
						</td>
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
