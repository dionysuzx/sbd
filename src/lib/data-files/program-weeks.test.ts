import { describe, expect, it } from 'vitest';
import committedWeeks from '../../../data/program-weeks.json';
import { describeRpe } from '#lib/plan/training-week.js';
import { ProgramWeeks } from './program-weeks.js';

const week = (overrides: Record<string, unknown> = {}) => ({
	start: '2026-11-16',
	phase: 'build',
	days: [
		{
			date: '2026-11-16',
			title: 'Squat',
			work: [{ exercise: 'squat', sets: 1, reps: 5, rpe: 7 }]
		}
	],
	...overrides
});

const issuesFor = (weeks: unknown) => {
	const result = ProgramWeeks.safeParse(weeks);
	return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('ProgramWeeks', () => {
	it('accepts the committed plan from Nov 9 through meet week', () => {
		const weeks = ProgramWeeks.parse(committedWeeks);
		expect(weeks.map((planned) => planned.start)).toEqual([
			'2026-11-09',
			'2026-11-16',
			'2026-11-23',
			'2026-11-30',
			'2026-12-07'
		]);
	});

	it('plans RPE and volume, never pound loads', () => {
		expect(
			issuesFor([
				week({
					days: [{ ...week().days[0], work: [{ exercise: 'squat', sets: 1, reps: 5, load: 245 }] }]
				})
			])
		).not.toEqual([]);
	});

	it('plans kilo loads only for barbell lifts in meet week', () => {
		const withKg = (phase: string, exercise: string, kg: number) =>
			week({
				start: '2026-12-07',
				phase,
				days: [{ date: '2026-12-07', title: 'Lift', work: [{ exercise, sets: 1, reps: 1, kg }] }]
			});
		expect(issuesFor([withKg('meet-week', 'deadlift', 137.5)])).toEqual([]);
		expect(issuesFor([withKg('build', 'deadlift', 137.5)])).toEqual([
			'loads are planned only in meet week; other weeks go by RPE'
		]);
		expect(issuesFor([withKg('meet-week', 'curl', 20)])).toEqual(['Curl is not a barbell lift']);
		expect(issuesFor([withKg('meet-week', 'deadlift', 101)])).toEqual([
			'load must build from kilo plates on a collarless 20 kg bar'
		]);
	});

	it('checks that meet-day warm-ups and attempts climb', () => {
		const lift = (exercise: string, warmUps: number[], attempts: number[]) => ({
			exercise,
			warmUps: warmUps.map((kg) => ({ kg, reps: 1 })),
			attempts: attempts.map((kg) => ({ kg }))
		});
		const meetWeek = (meet: unknown) =>
			week({
				start: '2026-12-07',
				phase: 'meet-week',
				days: [{ date: '2026-12-12', title: 'Meet', work: [], meet }]
			});
		const good = [
			lift('squat', [60, 137.5], [150, 160, 167.5]),
			lift('bench', [50, 110], [120, 125, 130]),
			lift('deadlift', [70, 137.5], [150, 162.5, 170])
		];
		expect(issuesFor([meetWeek(good)])).toEqual([]);
		expect(issuesFor([meetWeek([good[1], good[0], good[2]])])).not.toEqual([]);
		expect(
			issuesFor([meetWeek([lift('squat', [60, 150], [150, 160, 167.5]), good[1], good[2]])])
		).toEqual(['the last warm-up must be lighter than the opener']);
		expect(
			issuesFor([meetWeek([lift('squat', [60, 137.5], [150, 147.5, 167.5]), good[1], good[2]])])
		).toEqual(['attempts must climb']);
		expect(
			issuesFor([meetWeek([lift('squat', [60, 137.5], [151, 160, 167.5]), good[1], good[2]])])
		).toEqual(['load must build from kilo plates on a 20 kg bar with 2.5 kg collars']);
		expect(
			issuesFor([meetWeek([lift('squat', [20, 137.5], [150, 160, 167.5]), good[1], good[2]])])
		).toEqual([]);
		expect(
			issuesFor([
				meetWeek([
					{
						exercise: 'squat',
						warmUps: [{ kg: 20, reps: 1 }],
						attempts: [{ kg: 20 }, { kg: 160 }, { kg: 167.5 }]
					},
					good[1],
					good[2]
				])
			])
		).toContain('load must build from kilo plates on a 20 kg bar with 2.5 kg collars');
	});

	it('starts each lift from the empty bar, with a fuller deadlift ramp', () => {
		const meet = ProgramWeeks.parse(committedWeeks)
			.at(-1)!
			.days.find((day) => day.meet)!.meet!;
		expect(meet[0].warmUps.map((set) => [set.kg, set.reps])).toEqual([
			[20, { min: 5, max: 10 }],
			[60, { min: 5, max: 5 }],
			[90, { min: 3, max: 3 }],
			[110, { min: 2, max: 2 }],
			[125, { min: 1, max: 1 }],
			[137.5, { min: 1, max: 1 }]
		]);
		expect(meet[1].warmUps.map((set) => [set.kg, set.reps])).toEqual([
			[20, { min: 10, max: 10 }],
			[50, { min: 5, max: 5 }],
			[70, { min: 3, max: 3 }],
			[85, { min: 2, max: 2 }],
			[100, { min: 1, max: 1 }],
			[110, { min: 1, max: 1 }]
		]);
		expect(meet[2].warmUps.map((set) => [set.kg, set.reps])).toEqual([
			[20, { min: 8, max: 10 }],
			[70, { min: 5, max: 5 }],
			[100, { min: 3, max: 3 }],
			[120, { min: 1, max: 1 }],
			[137.5, { min: 1, max: 1 }]
		]);
	});

	it("matches Mon/Wed singles to meet-day last warm-ups, per Sina's plan", () => {
		const meetWeek = ProgramWeeks.parse(committedWeeks).at(-1)!;
		const meet = meetWeek.days.find((day) => day.meet)!.meet!;
		const lastWarmUp = Object.fromEntries(
			meet.map((lift) => [lift.exercise.id, lift.warmUps.at(-1)!.kg])
		);
		const singles = meetWeek.days.flatMap((day) =>
			day.work.filter((item) => item.effort.count.max === 1 && item.kg !== undefined)
		);
		const firstSingle = (id: string) => singles.find((item) => item.exercise.id === id)!.kg;
		expect(firstSingle('squat')).toBe(lastWarmUp.squat);
		expect(firstSingle('bench')).toBe(lastWarmUp.bench);
		expect(firstSingle('deadlift')).toBe(lastWarmUp.deadlift);
	});

	it('rejects a week that does not start on Monday', () => {
		expect(issuesFor([week({ start: '2026-11-17', days: [] })])).toEqual([
			'a week starts on a Monday'
		]);
	});

	it('rejects a day outside its week or out of order', () => {
		const day = (date: string) => ({ date, title: 'Rest', work: [] });
		expect(issuesFor([week({ days: [day('2026-11-23')] })])).toEqual([
			'2026-11-23 is outside the week of 2026-11-16'
		]);
		expect(issuesFor([week({ days: [day('2026-11-18'), day('2026-11-17')] })])).toEqual([
			'2026-11-17 must come after 2026-11-18'
		]);
	});

	it('rejects a gap between weeks', () => {
		expect(issuesFor([week(), week({ start: '2026-11-30', days: [] })])).toEqual([
			'the week of 2026-11-30 must directly follow the week of 2026-11-16'
		]);
	});

	it('rejects reps for an exercise measured in seconds', () => {
		const copenhagen = { exercise: 'copenhagen', sets: 3, reps: 30 };
		expect(issuesFor([week({ days: [{ ...week().days[0], work: [copenhagen] }] })])).toEqual([
			'Copenhagen is prescribed in seconds'
		]);
	});

	it('rejects malformed RPE targets and backwards ranges', () => {
		const withRpe = (rpe: unknown) =>
			week({ days: [{ ...week().days[0], work: [{ exercise: 'squat', sets: 1, reps: 5, rpe }] }] });
		expect(issuesFor([withRpe('8-7')])).not.toEqual([]);
		expect(issuesFor([withRpe('hard')])).not.toEqual([]);
		expect(issuesFor([withRpe('<=8')])).toEqual([]);
		expect(issuesFor([withRpe('close to failure')])).toEqual([]);
	});

	it("applies Sina's weekly RPE targets on the committed meet plan", () => {
		const planned = ProgramWeeks.parse(committedWeeks);
		const shown = (start: string) =>
			Object.fromEntries(
				planned
					.find((week) => week.start === start)!
					.days.flatMap((day) =>
						day.work.map((item) => [
							`${day.date} ${item.exercise.name} ${item.sets}×${item.effort.count.min}${item.effort.count.max === item.effort.count.min ? '' : `–${item.effort.count.max}`}`,
							item.rpe && describeRpe(item.rpe)
						])
					)
			);

		expect(shown('2026-11-16')).toMatchObject({
			'2026-11-16 Squat 1×2': '@7.5–8',
			'2026-11-16 Squat 3×5': '@7.5–8',
			'2026-11-16 RFE lunge 3×8': '@7–8',
			'2026-11-16 Leg press 3×8': '@7–8',
			'2026-11-16 Quad extension 2×15': '@7–8',
			'2026-11-16 Half-kneeling Pallof press with rotation 3×10': undefined,
			'2026-11-17 Bench 4×5': '@7.5–8',
			'2026-11-17 Incline dumbbell press 3×6': '@9',
			'2026-11-19 Deadlift 3×5': '@7.5–8',
			'2026-11-21 Squat 3×1': '@7.5–8',
			'2026-11-21 Bench 3×2': '@7.5–8',
			'2026-11-21 Deadlift 3×2': '@7.5–8'
		});
		expect(shown('2026-11-23')).toMatchObject({
			'2026-11-23 Squat 2×2': '@8.5',
			'2026-11-23 Squat 2×5': '@8.5',
			'2026-11-24 Bench 4×5': 'close to failure',
			'2026-11-26 Deadlift 3×5': '@8.5',
			'2026-11-28 Squat 3×1': '@8.5',
			'2026-11-28 Bench 3×2': 'close to failure',
			'2026-11-28 Deadlift 3×2': '@8.5',
			'2026-11-23 RFE lunge 3×8': '@7–8',
			'2026-11-24 Incline dumbbell press 3×6': '@9'
		});
		expect(shown('2026-11-30')).toMatchObject({
			'2026-11-30 Squat 3×2': '@7.5–8',
			'2026-11-30 Squat 1×5': '@7.5–8',
			'2026-12-01 Bench 4×5': '@7.5–8',
			'2026-12-03 Deadlift 3×5': '@7.5–8',
			'2026-12-05 Squat 3×1': '@7.5–8',
			'2026-12-05 Bench 3×2': '@7.5–8',
			'2026-12-05 Deadlift 1×1': '@7.5–8'
		});
	});

	it("uses Sina's week shape: squat, bench, rest, deadlift, rest, SBD, rest", () => {
		const planned = ProgramWeeks.parse(committedWeeks);
		for (const start of ['2026-11-16', '2026-11-23', '2026-11-30'] as const) {
			expect(planned.find((week) => week.start === start)!.days.map((day) => day.title)).toEqual([
				'Squat',
				'Comp bench',
				'Rest',
				'Deadlift',
				'Rest',
				'SBD',
				'Rest'
			]);
		}
	});
});
