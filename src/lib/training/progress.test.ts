import { describe, expect, it } from 'vitest';
import { TrainingLog } from '#lib/data-files/training-log.js';
import { exercises } from './exercise.js';
import { headlineSet, progressSeries, summarizePoint } from './progress.js';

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
			['5 reps', [215, 221]],
			['8 reps', [190]]
		]);
	});

	it('connects same-variation points in the same rep range with one trend line', () => {
		const series = progressSeries(exercises.deadlift, deadlifts);
		const conventionalTriples = series.find(
			({ count, points }) =>
				count === 3 && points.every((point) => point.top.variation?.id === 'conventional')
		);
		expect(conventionalTriples?.points.map((point) => point.value)).toEqual([300, 305]);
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
			lines: ['215 lb', '1 × 5'],
			details: ['RPE 7', '+ 1 set at 205 lb', 'Comp standard']
		});
	});
});
