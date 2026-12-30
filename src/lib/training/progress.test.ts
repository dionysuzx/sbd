import { describe, expect, it } from 'vitest';
import { TrainingLog } from '#lib/data-files/training-log.js';
import { exercises } from './exercise.js';
import { headlineSet, progressAxisLabel, progressSeries, summarizePoint } from './progress.js';

const bench = TrainingLog.parse([
	{
		date: '2026-11-06',
		exercise: 'bench',
		source: 'trainer-log',
		setGroups: [
			{ sets: 1, reps: 5, load: 205, rpe: 5.5, variation: 'paused' },
			{ sets: 1, reps: 5, load: 215, rpe: 7, variation: 'paused' },
			{ sets: 3, reps: 8, load: 190, variation: 'paused' }
		]
	},
	{
		date: '2026-11-10',
		exercise: 'bench',
		source: 'trainer-log',
		setGroups: [{ sets: 1, reps: 5, load: 221, rpe: 7, variation: 'paused' }]
	}
]);

const hamstringWarmup = TrainingLog.parse([
	{
		date: '2026-11-07',
		exercise: 'hamstring-curl',
		source: 'trainer-log',
		setGroups: [{ sets: 1, reps: 10, load: 50, variation: 'seated', warmup: true }]
	}
]);

const hamstringCurls = TrainingLog.parse([
	{
		date: '2026-11-04',
		exercise: 'hamstring-curl',
		source: 'trainer-log',
		setGroups: [{ sets: 2, reps: 12, load: 90, rpe: 6, variation: 'seated' }]
	},
	{
		date: '2026-11-14',
		exercise: 'hamstring-curl',
		source: 'trainer-log',
		setGroups: [
			{ sets: 2, reps: 12, load: 35, rpe: 6, variation: 'lying' },
			{ sets: 2, reps: 12, load: 45, rpe: 8, variation: 'lying' }
		]
	}
]);

const pallof = TrainingLog.parse([
	{
		date: '2026-11-16',
		exercise: 'half-kneeling-pallof-press',
		source: 'trainer-log',
		setGroups: [{ sets: 3, reps: 10, variation: 'band' }]
	},
	{
		date: '2026-11-19',
		exercise: 'half-kneeling-pallof-press',
		source: 'trainer-log',
		setGroups: [
			{ sets: 1, reps: 10, load: 30 },
			{ sets: 1, reps: 10, load: 40 },
			{ sets: 1, reps: 10, load: 50 }
		]
	},
	{
		date: '2026-11-23',
		exercise: 'half-kneeling-pallof-press',
		source: 'trainer-log',
		setGroups: [{ sets: 3, reps: 10, load: 30 }]
	}
]);
const deadlifts = TrainingLog.parse([
	{
		date: '2026-11-14',
		exercise: 'deadlift',
		source: 'trainer-log',
		setGroups: [{ sets: 3, reps: 3, load: 300, variation: 'conventional' }]
	},
	{
		date: '2026-11-21',
		exercise: 'deadlift',
		source: 'trainer-log',
		setGroups: [
			{ sets: 3, reps: 2, load: 319.5, variation: 'conventional' },
			{ sets: 2, reps: 3, load: 242.5, variation: 'paused' }
		]
	},
	{
		date: '2026-11-28',
		exercise: 'deadlift',
		source: 'trainer-log',
		setGroups: [{ sets: 3, reps: 3, load: 305, variation: 'conventional' }]
	},
	{
		date: '2026-12-26',
		exercise: 'deadlift',
		source: 'trainer-log',
		setGroups: [{ sets: 3, reps: 3, load: 264.5, variation: 'sumo' }]
	}
]);

describe('progressSeries', () => {
	it('plots the heaviest working set per day, one series per rep count', () => {
		const series = progressSeries(exercises.bench, bench);
		expect(series.map(({ label, points }) => [label, points.map((point) => point.value)])).toEqual([
			['5 reps', [97.5, 100]],
			['8 reps', [86]]
		]);
	});

	it('connects same-variation points in the same rep range with one trend line', () => {
		const series = progressSeries(exercises.deadlift, deadlifts);
		const conventionalTriples = series.find(
			({ count, points }) =>
				count === 3 && points.every((point) => point.top.variation?.id === 'conventional')
		);
		expect(conventionalTriples?.points.map((point) => point.value)).toEqual([136, 138.5]);
	});

	it('does not connect different variations in the same rep range with one trend line', () => {
		const triples = progressSeries(exercises.deadlift, deadlifts).filter(
			({ count }) => count === 3
		);
		expect(triples.map(({ points }) => points.map((point) => point.top.variation?.id))).toEqual([
			['conventional', 'conventional'],
			['paused'],
			['sumo']
		]);
		for (const { points } of triples) {
			expect(new Set(points.map((point) => point.top.variation?.id)).size).toBe(1);
		}
	});

	it('leaves warm-ups off the chart', () => {
		expect(progressSeries(exercises['hamstring-curl'], hamstringWarmup)).toEqual([]);
	});

	it('keeps seated and lying hamstring curls in separate series at the same rep count', () => {
		const series = progressSeries(exercises['hamstring-curl'], hamstringCurls);
		expect(series.map(({ label, points }) => [label, points.map((point) => point.value)])).toEqual([
			['12 reps', [90]],
			['12 reps', [45]]
		]);
		expect(series.map(({ points }) => points.map((point) => point.top.variation?.id))).toEqual([
			['seated'],
			['lying']
		]);
	});

	it('plots cable Pallof presses by weight and leaves the band session off the chart', () => {
		const series = progressSeries(exercises['half-kneeling-pallof-press'], pallof);
		expect(series.map(({ label, points }) => [label, points.map((point) => point.value)])).toEqual([
			['10 reps', [50, 30]]
		]);
	});
});

describe('headlineSet', () => {
	it('picks the heaviest working set', () => {
		expect(headlineSet(bench[0])).toMatchObject({ load: { pounds: 215 } });
	});

	it('falls back to the first set when the day was only a warm-up', () => {
		expect(headlineSet(hamstringWarmup[0])).toBe(hamstringWarmup[0].setGroups[0]);
	});
});

describe('summarizePoint', () => {
	it('describes the top set and the lighter sets at the same rep count', () => {
		const [fiveReps] = progressSeries(exercises.bench, bench);
		expect(summarizePoint(fiveReps.points[0])).toEqual({
			title: 'Fri, Nov 6, 2026',
			lines: ['97.5 kg (215 lb)', '1 × 5'],
			details: ['RPE 7', '+ 1 set at 93 kg (205 lb)', 'Comp standard']
		});
	});
});

describe('progress units', () => {
	it('labels barbell axes in kg and accessory axes in lb', () => {
		expect(progressAxisLabel(exercises.squat)).toBe('Weight (kg)');
		expect(progressAxisLabel(exercises.deadlift)).toBe('Weight (kg)');
		expect(progressAxisLabel(exercises['seated-pin-press'])).toBe('Weight (kg)');
		expect(progressAxisLabel(exercises['leg-press'])).toBe('Weight (lb)');
		expect(progressAxisLabel(exercises.dip)).toBe('Added weight (lb)');
	});

	it('plots the seated pin press, a barbell accessory, in kg', () => {
		const pinPress = TrainingLog.parse([
			{
				date: '2026-12-02',
				exercise: 'seated-pin-press',
				source: 'trainer-log',
				setGroups: [{ sets: 1, reps: 5, load: 140 }]
			}
		]);
		const [series] = progressSeries(exercises['seated-pin-press'], pinPress);
		expect(series.points.map((point) => point.value)).toEqual([63.5]);
		expect(summarizePoint(series.points[0]).lines[0]).toBe('63.5 kg (140 lb)');
	});

	it('keeps plotting machine accessories in lb', () => {
		const [series] = progressSeries(exercises['hamstring-curl'], hamstringCurls);
		expect(series.points.map((point) => point.value)).toEqual([90]);
	});
});
