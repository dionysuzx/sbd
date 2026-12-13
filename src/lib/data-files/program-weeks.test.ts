import { describe, expect, it } from 'vitest';
import committedBlocks from '../../../data/program-blocks.json';
import {
	describeRpe,
	displayedGear,
	gearFor,
	isBarWarmUp,
	lastBarWarmUp
} from '#lib/plan/training-week.js';
import { ProgramBlocks, ProgramWeeks } from './program-weeks.js';

const blockNamed = (name: string) => {
	const block = committedBlocks.find((candidate) => candidate.name === name);
	if (block === undefined) throw new Error(`no committed block named ${name}`);
	return block;
};
const committedWeeks = blockNamed('King Prime Classic prep').weeks;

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
	it('accepts the committed meet-prep plan from Nov 9 through meet week', () => {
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

	const lift = (exercise: string, warmUps: number[], attempts: number[]) => ({
		exercise,
		warmUps: warmUps.map((kg, index) => ({
			kg,
			reps: 1,
			minutesBeforeOpener: (warmUps.length - index) * 5
		})),
		attempts: attempts.map((kg) => ({ kg }))
	});
	const meetWeek = (lifts: unknown) =>
		week({
			start: '2026-12-07',
			phase: 'meet-week',
			days: [
				{
					date: '2026-12-12',
					title: 'Meet',
					work: [],
					meet: { timingNote: 'Count attempts on the scoreboard.', lifts }
				}
			]
		});
	const goodLifts = [
		lift('squat', [60, 137.5], [150, 160, 167.5]),
		lift('bench', [50, 110], [120, 125, 130]),
		lift('deadlift', [70, 137.5], [150, 162.5, 170])
	];

	it('checks that meet-day warm-ups and attempts climb', () => {
		expect(issuesFor([meetWeek(goodLifts)])).toEqual([]);
		expect(issuesFor([meetWeek([goodLifts[1], goodLifts[0], goodLifts[2]])])).not.toEqual([]);
		expect(
			issuesFor([
				meetWeek([lift('squat', [60, 150], [150, 160, 167.5]), goodLifts[1], goodLifts[2]])
			])
		).toEqual(['the last warm-up must be lighter than the opener']);
		expect(
			issuesFor([
				meetWeek([lift('squat', [60, 137.5], [150, 147.5, 167.5]), goodLifts[1], goodLifts[2]])
			])
		).toEqual(['attempts must climb']);
		expect(
			issuesFor([
				meetWeek([lift('squat', [60, 137.5], [151, 160, 167.5]), goodLifts[1], goodLifts[2]])
			])
		).toEqual(['load must build from kilo plates on a 20 kg bar with 2.5 kg collars']);
		expect(
			issuesFor([
				meetWeek([lift('squat', [20, 137.5], [150, 160, 167.5]), goodLifts[1], goodLifts[2]])
			])
		).toEqual([]);
		expect(
			issuesFor([
				meetWeek([
					{
						exercise: 'squat',
						warmUps: [{ kg: 20, reps: 1, minutesBeforeOpener: 10 }],
						attempts: [{ kg: 20 }, { kg: 160 }, { kg: 167.5 }]
					},
					goodLifts[1],
					goodLifts[2]
				])
			])
		).toContain('load must build from kilo plates on a 20 kg bar with 2.5 kg collars');
	});

	it('allows a movement warm-up before loaded sets and requires times to count down', () => {
		const withPvc = {
			...goodLifts[2],
			warmUps: [
				{ name: 'Banded PVC hip hinge', reps: '8-10', minutesBeforeOpener: 15 },
				{ kg: 70, reps: 5, minutesBeforeOpener: 10 },
				{ kg: 137.5, reps: 1, minutesBeforeOpener: 5 }
			]
		};
		expect(issuesFor([meetWeek([goodLifts[0], goodLifts[1], withPvc])])).toEqual([]);
		expect(
			issuesFor([
				meetWeek([
					{
						...goodLifts[0],
						warmUps: [
							...goodLifts[0].warmUps,
							{ name: 'Banded PVC hip hinge', reps: 8, minutesBeforeOpener: 1 }
						]
					},
					goodLifts[1],
					goodLifts[2]
				])
			])
		).toEqual(['loaded warm-ups must follow any movement warm-ups']);
		expect(
			issuesFor([
				meetWeek([
					{
						...goodLifts[0],
						warmUps: goodLifts[0].warmUps.map((set) => ({ ...set, minutesBeforeOpener: 10 }))
					},
					goodLifts[1],
					goodLifts[2]
				])
			])
		).toEqual(['warm-up times must count down toward the opener']);
	});

	it('starts squat and bench from the empty bar, and deadlift from a banded PVC hinge', () => {
		const meet = ProgramWeeks.parse(committedWeeks)
			.at(-1)!
			.days.find((day) => day.meet)!.meet!;
		const shown = (set: (typeof meet.lifts)[number]['warmUps'][number]) =>
			isBarWarmUp(set)
				? [set.kg, set.reps, set.minutesBeforeOpener]
				: [set.name, set.reps, set.minutesBeforeOpener];
		expect(meet.lifts[0]!.warmUps.map(shown)).toEqual([
			[20, { min: 5, max: 10 }, 25],
			[60, { min: 5, max: 5 }, 22],
			[90, { min: 3, max: 3 }, 19],
			[110, { min: 2, max: 2 }, 15],
			[125, { min: 1, max: 1 }, 11],
			[137.5, { min: 1, max: 1 }, 7]
		]);
		expect(meet.lifts[1]!.warmUps.map(shown)).toEqual([
			[20, { min: 10, max: 10 }, 22],
			[50, { min: 5, max: 5 }, 20],
			[70, { min: 3, max: 3 }, 18],
			[85, { min: 2, max: 2 }, 14],
			[100, { min: 1, max: 1 }, 10],
			[110, { min: 1, max: 1 }, 6]
		]);
		expect(meet.lifts[2]!.warmUps.map(shown)).toEqual([
			['Banded PVC hip hinge', { min: 8, max: 10 }, 20],
			[70, { min: 5, max: 5 }, 18],
			[100, { min: 3, max: 3 }, 15],
			[120, { min: 1, max: 1 }, 11],
			[137.5, { min: 1, max: 1 }, 7]
		]);
	});

	it('marks squat, bench, and deadlift gear from the right loads onward', () => {
		const meet = ProgramWeeks.parse(committedWeeks)
			.at(-1)!
			.days.find((day) => day.meet)!.meet!;
		const [squat, bench, deadlift] = meet.lifts;
		expect(squat.gear).toEqual({ sleeves: 60, belt: 110, wraps: 125 });
		expect(
			squat.warmUps.filter(isBarWarmUp).map((set) => [set.kg, gearFor(set.kg, squat.gear)])
		).toEqual([
			[20, []],
			[60, ['sleeves']],
			[90, ['sleeves']],
			[110, ['sleeves', 'belt']],
			[125, ['sleeves', 'belt', 'wraps']],
			[137.5, ['sleeves', 'belt', 'wraps']]
		]);
		expect(squat.attempts.map((attempt) => gearFor(attempt.kg, squat.gear))).toEqual([
			['sleeves', 'belt', 'wraps'],
			['sleeves', 'belt', 'wraps'],
			['sleeves', 'belt', 'wraps']
		]);
		expect(bench.gear).toEqual({ wraps: 100 });
		expect(
			bench.warmUps.filter(isBarWarmUp).map((set) => [set.kg, gearFor(set.kg, bench.gear)])
		).toEqual([
			[20, []],
			[50, []],
			[70, []],
			[85, []],
			[100, ['wraps']],
			[110, ['wraps']]
		]);
		expect(bench.attempts.map((attempt) => gearFor(attempt.kg, bench.gear))).toEqual([
			['wraps'],
			['wraps'],
			['wraps']
		]);
		expect(deadlift.gear).toEqual({ belt: 120 });
		expect(deadlift.grip).toEqual({ hookFrom: 120 });
		expect(
			deadlift.warmUps.map((set) =>
				isBarWarmUp(set)
					? [set.kg, displayedGear(set.kg, deadlift.gear, deadlift.grip)]
					: [set.name, []]
			)
		).toEqual([
			['Banded PVC hip hinge', []],
			[70, []],
			[100, []],
			[120, ['belt', 'hook']],
			[137.5, ['belt', 'hook']]
		]);
		expect(
			deadlift.attempts.map((attempt) => displayedGear(attempt.kg, deadlift.gear, deadlift.grip))
		).toEqual([
			['belt', 'hook'],
			['belt', 'hook'],
			['belt', 'hook']
		]);
	});

	it("matches Mon/Wed singles to meet-day last warm-ups, per Sina's plan", () => {
		const planned = ProgramWeeks.parse(committedWeeks).at(-1)!;
		const meet = planned.days.find((day) => day.meet)!.meet!;
		const lastWarmUp = Object.fromEntries(
			meet.lifts.map((plannedLift) => [
				plannedLift.exercise.id,
				lastBarWarmUp(plannedLift.warmUps)!.kg
			])
		);
		const singles = planned.days.flatMap((day) =>
			day.work.filter((item) => item.effort.count.max === 1 && item.kg !== undefined)
		);
		const firstSingle = (id: string) => singles.find((item) => item.exercise.id === id)!.kg;
		expect(firstSingle('squat')).toBe(lastWarmUp.squat);
		expect(firstSingle('bench')).toBe(lastWarmUp.bench);
		expect(firstSingle('deadlift')).toBe(lastWarmUp.deadlift);
	});

	it('packs a PVC pipe and band for the deadlift warm-up', () => {
		const friday = ProgramWeeks.parse(committedWeeks)
			.at(-1)!
			.days.find((day) => day.date === '2026-12-11')!;
		expect(friday.note).toMatch(/PVC pipe and band/);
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

describe('ProgramBlocks', () => {
	const block = (name: string, start: string) => ({
		name,
		weeks: [{ start, phase: 'build', days: [] }]
	});
	const blockIssues = (blocks: unknown) => {
		const result = ProgramBlocks.safeParse(blocks);
		return result.success ? [] : result.error.issues.map((issue) => issue.message);
	};

	it('accepts the committed blocks, oldest first', () => {
		const blocks = ProgramBlocks.parse(committedBlocks);
		expect(
			blocks.map((planned) => [planned.name, planned.predicted, planned.weeks.length])
		).toEqual([
			['King Prime Classic prep', false, 5],
			['Post-meet block 1 (predicted)', true, 3]
		]);
	});

	it('rejects a block that starts before the previous one ends', () => {
		expect(blockIssues([block('A', '2026-11-16'), block('B', '2026-11-16')])).toEqual([
			'B must start after A ends'
		]);
		expect(blockIssues([block('A', '2026-11-16'), block('B', '2026-11-23')])).toEqual([]);
	});

	it('starts the predicted post-meet block the Monday after the meet, as preload then build', () => {
		const predicted = ProgramBlocks.parse(committedBlocks).at(-1)!;
		expect(predicted.weeks.map((planned) => [planned.start, planned.phase])).toEqual([
			['2026-12-14', 'preload'],
			['2026-12-21', 'build'],
			['2026-12-28', 'build']
		]);
	});

	it("keeps Sina's week shape and labels every non-training day Rest", () => {
		const predicted = ProgramBlocks.parse(committedBlocks).at(-1)!;
		for (const planned of predicted.weeks) {
			expect(planned.days.map((day) => day.title)).toEqual([
				'Squat',
				'Comp bench',
				'Rest',
				'Deadlift',
				'Rest',
				'Squat + bench',
				'Rest'
			]);
			for (const day of planned.days) {
				expect(day.work.length === 0).toBe(day.title === 'Rest');
			}
		}
	});

	it('runs an RPE wave across the predicted block with a light preload week', () => {
		const predicted = ProgramBlocks.parse(committedBlocks).at(-1)!;
		const rpeOf = (index: number, exercise: string) => {
			const item = predicted.weeks[index]!.days.flatMap((day) => day.work).find(
				(work) => work.exercise.id === exercise
			)!;
			return item.rpe && describeRpe(item.rpe);
		};
		expect([0, 1, 2].map((index) => rpeOf(index, 'squat'))).toEqual(['@6–7', '@7.5–8', '@8.5']);
		expect([0, 1, 2].map((index) => rpeOf(index, 'incline-dumbbell-press'))).toEqual([
			'@7–8',
			'@9',
			'@9'
		]);
		expect([0, 1, 2].map((index) => rpeOf(index, 'rfe-lunge'))).toEqual(['@7–8', '@7–8', '@7–8']);
	});
});
