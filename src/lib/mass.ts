import type { z } from 'zod';

export type Pounds = number & z.$brand<'Pounds'>;

const POUNDS_PER_KILOGRAM = 2.20462;

export function kilogramsToPounds(kilograms: number): number {
	return kilograms * POUNDS_PER_KILOGRAM;
}

function poundsToKilograms(pounds: number): number {
	return pounds / POUNDS_PER_KILOGRAM;
}

const roundToHalf = (value: number): number => Math.round(value * 2) / 2;

/**
 * A logged pound load as kilograms, to the nearest 0.5 kg. Kg loads were stored
 * as lb rounded to the nearest 0.5 lb, so this recovers the original kg exactly
 * (308.5 lb reads as 140 kg).
 */
export function kilogramsOf(pounds: number): number {
	return roundToHalf(poundsToKilograms(pounds));
}

/** A kilogram load as pounds, to the nearest 0.5 lb, the way kg loads are logged. */
export function poundsOf(kilograms: number): number {
	return roundToHalf(kilogramsToPounds(kilograms));
}

export function formatPounds(pounds: number): string {
	return String(Math.round(pounds * 10) / 10);
}

export function formatKilograms(pounds: number): string {
	return poundsToKilograms(pounds).toFixed(1);
}

/** A barbell load logged in pounds, shown kg first: "140 kg (308.5 lb)". */
export function formatBarbellLoad(pounds: number): string {
	return `${kilogramsOf(pounds)} kg (${formatPounds(pounds)} lb)`;
}

/** A barbell load planned in kilograms, shown kg first: "140 kg (308.5 lb)". */
export function formatKilogramLoad(kilograms: number): string {
	return `${kilograms} kg (${formatPounds(poundsOf(kilograms))} lb)`;
}
