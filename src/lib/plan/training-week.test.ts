import { describe, expect, it } from 'vitest';
import type { CalendarDate } from '#lib/calendar-date.js';
import type { Meet } from '#lib/competition/meet.js';
import { ProgramWeeks } from '#lib/data-files/program-weeks.js';
import {
	describeDose,
	displayedGear,
	describeMinutesOut,
	describeRpe,
	describeWeek,
	currentBlock,
	type TrainingBlock,
	gearFor,
	weekIndexFor
} from './training-week.js';

const meet: Meet = { name: 'King Prime Classic', date: '2026-12-12' as CalendarDate };

const weeks = ProgramWeeks.parse([
	{ start: '2026-11-23', phase: 'build', days: [] },
	{ start: '2026-11-30', phase: 'taper', days: [] },
	{ start: '2026-12-07', phase: 'meet-week', days: [] }
]);

const indexOn = (date: string) => weekIndexFor(weeks, date as CalendarDate);

describe('weekIndexFor', () => {
	it('picks the week containing today, Monday through Sunday', () => {
		expect(indexOn('2026-11-30')).toBe(1);
		expect(indexOn('2026-12-06')).toBe(1);
		expect(indexOn('2026-12-07')).toBe(2);
	});

	it('clamps to the first or last week outside the plan', () => {
		expect(indexOn('2026-11-01')).toBe(0);
		expect(indexOn('2027-01-04')).toBe(2);
	});
});

describe('describeWeek', () => {
	const block: TrainingBlock = { name: 'Meet prep', predicted: false, weeks };

	it('labels the date range, week of the block, phase, and whole weeks until the meet', () => {
		expect(weeks.map((_, index) => describeWeek(block, index, meet))).toEqual([
			'Nov 23 – 29 · Week 1 of 3 · Build · 2 weeks out',
			'Nov 30 – Dec 6 · Week 2 of 3 · Taper · 1 week out',
			'Dec 7 – 13 · Week 3 of 3 · Meet week'
		]);
	});

	it('drops the weeks-out count once the meet is behind', () => {
		const [after] = ProgramWeeks.parse([{ start: '2026-12-14', phase: 'preload', days: [] }]);
		expect(describeWeek({ name: 'Post-meet', predicted: true, weeks: [after] }, 0, meet)).toBe(
			'Dec 14 – 20 · Preload'
		);
	});
});

describe('currentBlock', () => {
	it('shows the newest block', () => {
		const older: TrainingBlock = { name: 'Old', predicted: false, weeks };
		const newer: TrainingBlock = { name: 'New', predicted: true, weeks };
		expect(currentBlock([older, newer])?.name).toBe('New');
		expect(currentBlock([older])?.name).toBe('Old');
	});
});

describe('prescriptions', () => {
	const [week] = ProgramWeeks.parse([
		{
			start: '2026-11-16',
			phase: 'build',
			days: [
				{
					date: '2026-11-16',
					title: 'Squat',
					work: [
						{ exercise: 'squat', sets: 2, reps: 8, rpe: '<=8' },
						{ exercise: 'copenhagen', sets: 3, seconds: 30 },
						{ exercise: 'bird-dog-row', sets: 3, reps: 8, rpe: '7-8' },
						{ exercise: 'pull-up', sets: 4, reps: '8-10', rpe: 8.5 },
						{ exercise: 'bench', sets: 4, reps: 5, rpe: 'close to failure' }
					]
				}
			]
		}
	]);
	const work = week.days[0]!.work;

	it('describes sets and reps, per side and in seconds where the exercise needs it', () => {
		expect(work.map(describeDose)).toEqual([
			'2 × 8',
			'3 × 30s/side',
			'3 × 8/side',
			'4 × 8–10',
			'4 × 5'
		]);
	});

	it('describes RPE targets as exact, ranges, caps, or cues', () => {
		expect(work.map((item) => item.rpe && describeRpe(item.rpe))).toEqual([
			'@≤8',
			undefined,
			'@7–8',
			'@8.5',
			'close to failure'
		]);
	});
});

describe('gearFor', () => {
	const squat = { sleeves: 60, belt: 110, wraps: 125 } as const;
	const bench = { wraps: 100 } as const;
	const deadlift = { belt: 120 } as const;

	it('turns each piece of gear on at its threshold and keeps it on', () => {
		expect(gearFor(20, squat)).toEqual([]);
		expect(gearFor(60, squat)).toEqual(['sleeves']);
		expect(gearFor(110, squat)).toEqual(['sleeves', 'belt']);
		expect(gearFor(125, squat)).toEqual(['sleeves', 'belt', 'wraps']);
		expect(gearFor(150, squat)).toEqual(['sleeves', 'belt', 'wraps']);
		expect(gearFor(85, bench)).toEqual([]);
		expect(gearFor(100, bench)).toEqual(['wraps']);
		expect(gearFor(120, bench)).toEqual(['wraps']);
		expect(gearFor(100, deadlift)).toEqual([]);
		expect(gearFor(120, deadlift)).toEqual(['belt']);
		expect(gearFor(150, deadlift)).toEqual(['belt']);
		expect(gearFor(150, undefined)).toEqual([]);
	});
});

describe('displayedGear', () => {
	const deadlift = { belt: 120 } as const;
	const grip = { hookFrom: 120 } as const;

	it('adds hook from hookFrom onward, sourced from grip not the gear map', () => {
		expect(displayedGear(100, deadlift, grip)).toEqual([]);
		expect(displayedGear(120, deadlift, grip)).toEqual(['belt', 'hook']);
		expect(displayedGear(137.5, deadlift, grip)).toEqual(['belt', 'hook']);
		expect(displayedGear(150, deadlift, grip)).toEqual(['belt', 'hook']);
		expect(displayedGear(120, deadlift)).toEqual(['belt']);
	});
});

describe('describeMinutesOut', () => {
	it('says how many minutes remain until the opener', () => {
		expect(describeMinutesOut(40 as never)).toBe('40 min');
		expect(describeMinutesOut(9 as never)).toBe('9 min');
	});
});
