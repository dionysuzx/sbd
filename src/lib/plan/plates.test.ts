import { describe, expect, it } from 'vitest';
import { describeLoad, describePlates, isEmptyBar, platesPerSide, totalKg } from './plates.js';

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
		expect(platesPerSide(20, 'meet')).toBeUndefined();
	});
});

describe('isEmptyBar', () => {
	it('is only the bare 20 kg bar', () => {
		expect(isEmptyBar(20)).toBe(true);
		expect(isEmptyBar(25)).toBe(false);
	});
});

describe('describeLoad', () => {
	it('shows kilos first with pounds to the nearest half pound', () => {
		expect(describeLoad(20)).toBe('20 kg (44 lb)');
		expect(describeLoad(137.5)).toBe('137.5 kg (303 lb)');
		expect(describeLoad(150)).toBe('150 kg (330.5 lb)');
	});
});

describe('meet-week collar chart loads', () => {
	it('loads one black (2.5 kg) less per side on the meet bar', () => {
		const chart: Record<number, readonly [string, string]> = {
			70: ['red', 'blue, black'],
			100: ['red, yellow', 'red, green, black'],
			120: ['red, red', 'red, blue, black'],
			130: ['red, red, white', 'red, red, black'],
			137.5: ['red, red, white, black, chrome', 'red, red, white, chrome']
		};
		for (const [kg, [gym, meet]] of Object.entries(chart)) {
			expect(colors(Number(kg), 'gym')).toBe(gym);
			expect(colors(Number(kg), 'meet')).toBe(meet);
		}
	});
});

describe('totalKg', () => {
	it('adds plates twice plus the gym or meet bar, so 137.5 is not the same plate stack', () => {
		const gym = platesPerSide(137.5, 'gym')!;
		const meet = platesPerSide(137.5, 'meet')!;
		expect(describePlates(gym)).toBe('red, red, white, black, chrome');
		expect(describePlates(meet)).toBe('red, red, white, chrome');
		expect(totalKg(gym, 'gym')).toBe(137.5);
		expect(totalKg(meet, 'meet')).toBe(137.5);
		expect(totalKg(meet, 'gym')).toBe(132.5);
	});
});
