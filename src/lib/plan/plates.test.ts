import { describe, expect, it } from 'vitest';
import { describeLoad, describePlates, platesPerSide } from './plates.js';

const colors = (kg: number, setup: 'gym' | 'meet') => {
	const side = platesPerSide(kg, setup);
	return side && describePlates(side);
};

describe('platesPerSide', () => {
	it('loads a collarless 20 kg gym bar', () => {
		expect(colors(137.5, 'gym')).toBe('red, red, white, black, chrome');
		expect(colors(120, 'gym')).toBe('red, red');
		expect(colors(20, 'gym')).toBe('empty bar');
	});

	it('subtracts the 2.5 kg meet collars before plates', () => {
		expect(colors(137.5, 'meet')).toBe('red, red, white, chrome');
		expect(colors(150, 'meet')).toBe('red, red, green, black');
		expect(colors(25, 'meet')).toBe('empty bar');
	});

	it('rejects loads the plates cannot build', () => {
		expect(platesPerSide(101, 'gym')).toBeUndefined();
		expect(platesPerSide(22.5, 'meet')).toBeUndefined();
	});
});

describe('describeLoad', () => {
	it('shows kilos with rounded pounds', () => {
		expect(describeLoad(150)).toBe('150 kg (331 lb)');
	});
});
