import { describe, expect, it } from 'vitest';
import { markerShape } from '#lib/chart/palette.js';
import { exercises, findVariation, isUnilateral, loadKindOf, variationIndex } from './exercise.js';

describe('hamstring curl', () => {
	const curl = exercises['hamstring-curl'];

	it('is one exercise with seated and lying variations', () => {
		expect(curl.name).toBe('Hamstring curl');
		expect(curl.variations.map((variation) => variation.id)).toEqual(['seated', 'lying']);
	});

	it('uses a circle for seated and a triangle for lying', () => {
		expect(markerShape(variationIndex(curl, findVariation(curl, 'seated')))).toBe('circle');
		expect(markerShape(variationIndex(curl, findVariation(curl, 'lying')))).toBe('triangle');
	});
});

describe('reverse Nordic', () => {
	it('is always band-assisted and takes no pound load', () => {
		const exercise = exercises['reverse-nordic'];
		expect(exercise.name).toBe('Banded reverse Nordic');
		expect(loadKindOf(exercise)).toBe('band');
		expect(exercise.variations).toEqual([]);
	});
});

describe('squat', () => {
	it('has high-bar, low-bar belted, and paused variations', () => {
		expect(exercises.squat.variations.map((variation) => variation.id)).toEqual([
			'high-bar',
			'low-bar-belted',
			'paused'
		]);
	});
});

describe('deadlift', () => {
	const deadlift = exercises.deadlift;

	it('is one exercise with conventional, paused, and sumo variations', () => {
		expect(deadlift.variations.map((variation) => variation.id)).toEqual([
			'conventional',
			'paused',
			'sumo'
		]);
	});

	it('uses a circle for conventional and a triangle for paused', () => {
		expect(markerShape(variationIndex(deadlift, findVariation(deadlift, 'conventional')))).toBe(
			'circle'
		);
		expect(markerShape(variationIndex(deadlift, findVariation(deadlift, 'paused')))).toBe(
			'triangle'
		);
	});
});

describe('half-kneeling Pallof press', () => {
	const pallof = exercises['half-kneeling-pallof-press'];

	it('is a weighted, unilateral accessory with a band variation', () => {
		expect(pallof.name).toBe('Half-kneeling Pallof press with rotation');
		expect(loadKindOf(pallof)).toBe('weight');
		expect(isUnilateral(pallof)).toBe(true);
		expect(pallof.variations.map((variation) => variation.id)).toEqual(['band']);
	});

	it('treats the band variation as a band load so it is not plotted by weight', () => {
		const band = findVariation(pallof, 'band');
		expect(band).toEqual({ id: 'band', label: 'Band', load: 'band' });
		expect(loadKindOf(pallof, band)).toBe('band');
	});
});
