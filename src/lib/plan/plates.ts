import type { z } from 'zod';
import { formatPounds, kilogramsToPounds } from '#lib/mass.js';

export type Kilograms = number & z.$brand<'Kilograms'>;

export type Plate = {
	readonly kg: number;
	readonly color: 'red' | 'blue' | 'yellow' | 'green' | 'white' | 'black' | 'chrome';
};

/** Standard calibrated kilo plates, heaviest first. */
export const plates: readonly Plate[] = [
	{ kg: 25, color: 'red' },
	{ kg: 20, color: 'blue' },
	{ kg: 15, color: 'yellow' },
	{ kg: 10, color: 'green' },
	{ kg: 5, color: 'white' },
	{ kg: 2.5, color: 'black' },
	{ kg: 1.25, color: 'chrome' }
];

export type BarSetup = 'gym' | 'meet';

/** Bare 20 kg bar, no plates and no collars. Used for empty-bar warm-ups. */
export const EMPTY_BAR_KG = 20;

/** David's gym: 20 kg bar, no collars. Meet attempts: 20 kg bar plus a 2.5 kg collar each side. */
export const barWeight: { readonly [S in BarSetup]: number } = { gym: 20, meet: 25 };

export const barLabels: { readonly [S in BarSetup]: string } = {
	gym: 'Gym bar 20 kg, no collars',
	meet: 'Meet bar + collars 25 kg'
};

export const COLLAR_NOTE = 'Meet bar has 2.5 kg collars: drop one black per side vs the gym.';

export const EMPTY_BAR_LABEL = 'Empty 20 kg bar, no collars';

export function totalKg(side: readonly Plate[], setup: BarSetup): number {
	return barWeight[setup] + side.reduce((sum, plate) => sum + plate.kg, 0) * 2;
}

export function isEmptyBar(kg: number): boolean {
	return kg === EMPTY_BAR_KG;
}

/** Plates for one side, heaviest first, or undefined when the load can't be built. */
export function platesPerSide(kg: number, setup: BarSetup): readonly Plate[] | undefined {
	let remaining = (kg - barWeight[setup]) / 2;
	if (remaining < 0) return undefined;
	const side: Plate[] = [];
	for (const plate of plates) {
		while (remaining >= plate.kg - 1e-9) {
			side.push(plate);
			remaining -= plate.kg;
		}
	}
	return Math.abs(remaining) < 1e-9 ? side : undefined;
}

export function describePlates(side: readonly Plate[]): string {
	return side.length === 0 ? 'empty bar' : side.map((plate) => plate.color).join(', ');
}

export function describeLoad(kg: number): string {
	return `${kg} kg (${formatPounds(Math.round(kilogramsToPounds(kg)))} lb)`;
}
