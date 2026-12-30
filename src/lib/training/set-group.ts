import type { z } from 'zod';
import { formatBarbellLoad, formatPounds, type Pounds } from '#lib/mass.js';
import { isBarbellLift, type Exercise, type Measure, type Variation } from './exercise.js';

export type Rpe = number & z.$brand<'Rpe'>;

export type Count = number & z.$brand<'Count'>;

export type Load =
	| { readonly kind: 'weight'; readonly pounds: Pounds }
	| { readonly kind: 'added-to-bodyweight'; readonly pounds: Pounds }
	| { readonly kind: 'bodyweight' }
	| { readonly kind: 'band' };

export type Effort = {
	readonly measure: Measure;
	readonly count: Count;
	readonly perSide: boolean;
};

export type SetGroup = {
	readonly sets: Count;
	readonly effort: Effort;
	readonly load: Load;
	readonly rpe?: Rpe;
	readonly variation?: Variation;
	readonly warmup: boolean;
	readonly note?: string;
};

export function loadPounds(load: Load): number | undefined {
	return load.kind === 'weight' || load.kind === 'added-to-bodyweight' ? load.pounds : undefined;
}

function describeEffort({ measure, count, perSide }: Effort): string {
	return `${count}${measure === 'seconds' ? 's' : ''}${perSide ? '/side' : ''}`;
}

export function describeVolume(group: SetGroup): string {
	return `${group.sets} × ${describeEffort(group.effort)}`;
}

export function describeLoad(load: Load, exercise: Exercise): string {
	switch (load.kind) {
		case 'weight':
			return isBarbellLift(exercise)
				? formatBarbellLoad(load.pounds)
				: `${formatPounds(load.pounds)} lb`;
		case 'added-to-bodyweight':
			return `Bodyweight + ${formatPounds(load.pounds)} lb`;
		case 'bodyweight':
			return 'Bodyweight';
		case 'band':
			return 'Band';
	}
}

/** Compact table cell: barbell loads kg first, everything else in lb. */
export function abbreviateLoad(load: Load, exercise: Exercise): string {
	switch (load.kind) {
		case 'weight':
			return isBarbellLift(exercise) ? formatBarbellLoad(load.pounds) : formatPounds(load.pounds);
		case 'added-to-bodyweight':
			return `BW + ${formatPounds(load.pounds)}`;
		case 'bodyweight':
			return 'BW';
		case 'band':
			return 'Band';
	}
}
