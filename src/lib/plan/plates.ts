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

/** David's gym: 20 kg bar, no collars. Meet: 20 kg bar plus a 2.5 kg collar each side. */
const emptyBar: { readonly [S in BarSetup]: number } = { gym: 20, meet: 25 };

/** Plates for one side, heaviest first, or undefined when the load can't be built. */
export function platesPerSide(kg: number, setup: BarSetup): readonly Plate[] | undefined {
	let remaining = (kg - emptyBar[setup]) / 2;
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
